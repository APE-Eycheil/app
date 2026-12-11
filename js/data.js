// ═══════════════════════════════════════════════════════════════════════════════
// DATA — avec les autres fichiers data-*.js, seul accès à Supabase ; le reste de l'appli
// appelle ces fonctions. Ici : client, outils communs, authentification, comptes.
// ═══════════════════════════════════════════════════════════════════════════════
let db = null;
let arrivedByRecoveryLink = false;

// ── Outils communs ───────────────────────────────────────────────────────────
// Erreurs de la base traduites ; celles de nos triggers et RPC sont déjà en français.
const DATABASE_ERROR_MESSAGES = {
  '42501': 'Action refusée : tes droits ne le permettent pas.',
  '23502': 'Texte vide ou trop long.',
  '23514': 'Texte vide ou trop long.',
  '23505': 'Déjà enregistré.'
};

function translateError(error) {
  // Doublon de titre de modèle : message de la RPC (0010) ou nom de l'index unique.
  const isTemplateTitle = error.code === '23505'
    && /templates_title_unique|Un modèle porte déjà ce titre/.test(`${error.message} ${error.details}`);
  const message = isTemplateTitle ? 'Un modèle porte déjà ce titre.' : DATABASE_ERROR_MESSAGES[error.code];
  return message ? Object.assign(new Error(message), { code: error.code }) : error;
}

// Données d'une requête ou d'un appel RPC, erreur levée sinon.
async function runQuery(query) {
  const { data, error } = await query;
  if (error) throw translateError(error);
  return data;
}

// Une RLS qui refuse un update / delete ne lève pas d'erreur : elle ne touche aucune ligne.
// D'où le .select() et le compte des lignes touchées.
async function expectRows(query, expected = 1) {
  const rows = await runQuery(query.select());
  if (rows.length !== expected) throw new Error('Action refusée, ou élément supprimé entre-temps : recharge la page.');
  return rows;
}

// Seules les colonnes accordées à la page (droits par colonne : une autre = « permission denied ») ;
// champ vide → null (dates, heure, texte facultatif).
function pickFields(object, fields) {
  const picked = {};
  fields.filter(field => field in object).forEach(field => {
    picked[field] = object[field] === '' ? null : object[field];
  });
  return picked;
}

async function loadOwnId() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) throw new Error('Session expirée : reconnecte-toi.');
  return session.user.id;
}

function initData() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false;
  // Lu avant createClient, qui efface le fragment de l'URL. L'événement PASSWORD_RECOVERY
  // arrive trop tard (après getSession) pour empêcher restoreSession d'ouvrir l'accueil.
  arrivedByRecoveryLink = location.hash.includes('type=recovery');
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return true;
}

// Vrai si l'appli a été ouverte par le lien « mot de passe oublié » d'un mail.
function isPasswordRecoveryLink() {
  return arrivedByRecoveryLink;
}

// ── Authentification ─────────────────────────────────────────────────────────
async function signIn(email, password) {
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

// Le code d'invitation voyage en métadonnée : la base le vérifie puis l'efface (0002_inscription).
async function signUp(firstname, email, password, inviteCode) {
  const { error } = await db.auth.signUp({
    email,
    password,
    options: { data: { firstname, invite_code: inviteCode } }
  });
  if (error) throw error;
}

async function signOut() {
  await db.auth.signOut();
}

// Le lien du mail ramène sur l'adresse actuelle de l'appli (sous /app/ en ligne, localhost en test).
async function requestPasswordReset(email) {
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw error;
}

// Session requise : celle du lien de récupération, ou celle du compte connecté.
async function updatePassword(password) {
  const { error } = await db.auth.updateUser({ password });
  if (error) throw error;
}

// Profil du compte connecté, ou null sans session.
async function loadOwnProfile() {
  const { data: { session } } = await db.auth.getSession();
  let profile = null;
  if (session) {
    const { data, error } = await db.from('profiles').select('*').eq('id', session.user.id).single();
    if (error) throw error;
    profile = data;
  }
  return profile;
}

// ── Gestion des comptes (droits vérifiés par la base : supabase/CLAUDE.md) ────
// Erreurs des RPC : messages en français levés par la base, affichés tels quels.
async function callRpc(name, args) {
  return runQuery(db.rpc(name, args));
}

// Admins seulement : profils + e-mail + dernière connexion.
async function loadAccounts() {
  return callRpc('admin_list_accounts');
}

// Statut et rôle uniquement (seules colonnes modifiables depuis la page).
async function updateProfile(id, fields) {
  await expectRows(db.from('profiles').update(fields).eq('id', id));
}

async function setTreasurer(id) {
  await callRpc('set_treasurer', { p_id: id });
}

async function setInviteCode(code) {
  await callRpc('set_invite_code', { p_code: code });
}

async function loadAuditLog() {
  return runQuery(db.from('audit_log').select('*').order('id', { ascending: false }).limit(50));
}

async function updateOwnFirstname(firstname) {
  await callRpc('update_own_firstname', { p_firstname: firstname });
}

async function clearMustChangePassword() {
  await callRpc('clear_must_change_password');
}

async function logRefusedLogin() {
  await callRpc('log_refused_login');
}

// Edge Function admin-comptes : actions qui exigent la clé secrète, gardée côté Supabase.
async function invokeAdminAccounts(body) {
  const { data, error } = await db.functions.invoke('admin-comptes', { body });
  if (error) {
    let message = '';
    try {
      message = (await error.context.json()).error;
    } catch (e) {
      // réponse sans JSON (réseau, fonction absente) : message générique ci-dessous
    }
    throw new Error(message || 'Action impossible, réessaie plus tard.');
  }
  return data;
}

async function adminCreateAccount(firstname, email, password) {
  return invokeAdminAccounts({ action: 'creer', firstname, email, password });
}

async function adminSetPassword(id, password) {
  return invokeAdminAccounts({ action: 'mot_de_passe', id, password });
}

async function adminDeleteAccount(id) {
  return invokeAdminAccounts({ action: 'supprimer', id });
}
