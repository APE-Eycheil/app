// ═══════════════════════════════════════════════════════════════════════════════
// COMPTES (admin) — en attente, liste et actions, création, code d'invitation, journal.
// Affichage seulement : chaque action est autorisée ou refusée par la base (supabase/CLAUDE.md).
// ═══════════════════════════════════════════════════════════════════════════════
const STATUS_LABELS = { en_attente: 'En attente', valide: 'Validé', refuse: 'Refusé', desactive: 'Désactivé' };

const AUDIT_LABELS = {
  statut: 'statut',
  role: 'rôle',
  tresorier: 'trésorier',
  prenom: 'prénom',
  code_invitation: 'code d\'invitation changé',
  connexion_refusee: 'connexion refusée',
  compte_cree: 'compte créé',
  mot_de_passe_provisoire: 'mot de passe provisoire posé',
  compte_supprime: 'compte supprimé'
};

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : 'jamais';
}

function makeActionButton(label, handler, extraClass) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn' + (extraClass ? ' ' + extraClass : '');
  btn.textContent = label;
  btn.addEventListener('click', handler);
  return btn;
}

function makeBadge(text, extraClass) {
  const badge = document.createElement('span');
  badge.className = 'badge' + (extraClass ? ' ' + extraClass : '');
  badge.textContent = text;
  return badge;
}

// Une action : messages remis à zéro, exécution, puis tout est rechargé (profil courant compris).
async function runAdminAction(action, successMessage) {
  showMessage('admin-info', '');
  showMessage('admin-error', '');
  try {
    await action();
    currentProfile = await loadOwnProfile();
    if (currentProfile.role === 'admin') {
      await renderAdmin();
      showMessage('admin-info', successMessage);
    } else {
      showView('home'); // l'admin vient de se retirer le rôle
    }
  } catch (e) {
    showMessage('admin-error', e.message || 'Action impossible, réessaie plus tard.');
  }
  // Les messages sont en haut de la vue ; l'action a pu être lancée tout en bas (formulaires).
  document.getElementById('admin-messages').scrollIntoView({ block: 'nearest' });
}

// ── Actions ──────────────────────────────────────────────────────────────────
function changeStatus(account, status, question) {
  if (question && !confirm(question)) return;
  runAdminAction(() => updateProfile(account.id, { status }), `${account.firstname} : ${STATUS_LABELS[status].toLowerCase()}.`);
}

function changeRole(account, select) {
  const role = select.value;
  const demotesAdmin = account.role === 'admin' && role !== 'admin';
  if (demotesAdmin && !confirm(`Retirer le rôle administrateur à ${account.firstname} ?`)) {
    select.value = account.role;
  } else {
    runAdminAction(() => updateProfile(account.id, { role }), `${account.firstname} : ${ROLE_LABELS[role].toLowerCase()}.`);
  }
}

function makeTreasurer(account) {
  if (!confirm(`Transmettre le droit de trésorier à ${account.firstname} ? L'actuel trésorier le perd.`)) return;
  runAdminAction(() => setTreasurer(account.id), `${account.firstname} est maintenant trésorier.`);
}

function setTemporaryPassword(account) {
  const password = prompt(`Mot de passe provisoire pour ${account.firstname} (8 caractères minimum). Transmets-le-lui ; il devra le changer à sa connexion.`);
  if (password === null) return;
  runAdminAction(() => adminSetPassword(account.id, password), `Mot de passe provisoire posé pour ${account.firstname}.`);
}

function deleteAccount(account) {
  if (!confirm(`Supprimer définitivement le compte de ${account.firstname} ?`)) return;
  runAdminAction(() => adminDeleteAccount(account.id), `Compte de ${account.firstname} supprimé.`);
}

// ── Rendu ────────────────────────────────────────────────────────────────────
function makeRoleSelect(account) {
  const id = 'role-' + account.id;
  const wrap = document.createElement('div');
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = 'Rôle';
  const select = document.createElement('select');
  select.id = id;
  select.className = 'form-input';
  Object.entries(ROLE_LABELS).forEach(([value, text]) => select.add(new Option(text, value, false, value === account.role)));
  select.addEventListener('change', () => changeRole(account, select));
  wrap.append(label, select);
  return wrap;
}

// Boutons selon le statut ; jamais de désactivation ni de suppression de son propre compte.
function makeAccountActions(account) {
  const isSelf = account.id === currentProfile.id;
  const row = document.createElement('div');
  row.className = 'btn-row';
  if (account.status === 'en_attente') {
    row.append(
      makeActionButton('Valider', () => changeStatus(account, 'valide'), 'btn--accent'),
      makeActionButton('Refuser', () => changeStatus(account, 'refuse', `Refuser la demande de ${account.firstname} ?`))
    );
  } else if (account.status === 'valide') {
    if (!isSelf) row.append(makeActionButton('Mot de passe provisoire', () => setTemporaryPassword(account)));
    if (!account.is_treasurer) row.append(makeActionButton('Désigner trésorier', () => makeTreasurer(account)));
    if (!isSelf) row.append(makeActionButton('Désactiver', () => changeStatus(account, 'desactive', `Désactiver le compte de ${account.firstname} ? Il ne pourra plus se connecter.`)));
  } else {
    row.append(makeActionButton('Réactiver', () => changeStatus(account, 'valide')));
  }
  if (!isSelf && account.status !== 'valide') {
    row.append(makeActionButton('Supprimer', () => deleteAccount(account), 'btn--danger'));
  }
  return row;
}

function makeAccountCard(account) {
  const card = document.createElement('article');
  card.className = 'account-card';
  const title = document.createElement('h3');
  title.textContent = account.firstname;
  title.append(makeBadge(STATUS_LABELS[account.status], 'badge--' + account.status));
  if (account.status === 'valide') title.append(makeBadge(ROLE_LABELS[account.role]));
  if (account.is_treasurer) title.append(makeBadge('Trésorier'));
  if (account.must_change_password) title.append(makeBadge('Mot de passe provisoire'));
  const meta = document.createElement('p');
  meta.className = 'account-card__meta';
  meta.textContent = `${account.email} · inscrit le ${formatDateTime(account.created_at)} · dernière connexion : ${formatDateTime(account.last_sign_in_at)}`;
  card.append(title, meta);
  if (account.status === 'valide' && account.id !== currentProfile.id) card.append(makeRoleSelect(account));
  card.append(makeAccountActions(account));
  return card;
}

function describeAuditEntry(entry, firstnames) {
  // actor_id vide : action hors appli (SQL) ou auteur supprimé depuis.
  const actor = firstnames[entry.actor_id] || 'hors appli ou compte supprimé';
  const target = entry.details.prenom ? ` — ${entry.details.prenom}` : '';
  const labels = { ...STATUS_LABELS, ...ROLE_LABELS };
  let change = '';
  if (entry.action === 'prenom') change = ` : ${entry.details.avant} → ${entry.details.apres}`;
  else if (entry.action === 'tresorier') change = entry.details.apres ? ' : oui' : ' : non';
  else if (entry.details.apres) change = ` : ${labels[entry.details.avant] || ''} → ${labels[entry.details.apres]}`;
  return `${formatDateTime(entry.created_at)} · ${actor} · ${AUDIT_LABELS[entry.action] || entry.action}${target}${change}`;
}

async function renderAdmin() {
  const [accounts, audit] = await Promise.all([loadAccounts(), loadAuditLog()]);
  const pending = accounts.filter(a => a.status === 'en_attente');
  const others = accounts.filter(a => a.status !== 'en_attente');

  document.getElementById('admin-pending').replaceChildren(...pending.map(makeAccountCard));
  document.getElementById('admin-pending-empty').hidden = pending.length > 0;
  document.getElementById('admin-accounts').replaceChildren(...others.map(makeAccountCard));

  const firstnames = Object.fromEntries(accounts.map(a => [a.id, a.firstname]));
  document.getElementById('admin-audit').replaceChildren(...audit.map(entry => {
    const li = document.createElement('li');
    li.textContent = describeAuditEntry(entry, firstnames);
    return li;
  }));
}

function initAdmin() {
  showMessage('admin-info', '');
  showMessage('admin-error', '');
  renderAdmin().catch(e => showMessage('admin-error', e.message || 'Chargement impossible.'));
}

// ── Formulaires ──────────────────────────────────────────────────────────────
async function onAdminCreateSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const firstname = document.getElementById('admin-create-firstname').value.trim();
  await runAdminAction(() => adminCreateAccount(
    firstname,
    document.getElementById('admin-create-email').value.trim(),
    document.getElementById('admin-create-password').value
  ), `Compte de ${firstname} créé et validé. Transmets-lui son mot de passe provisoire.`);
  if (document.getElementById('admin-error').hidden) form.reset();
}

async function onAdminCodeSubmit(event) {
  event.preventDefault();
  const form = event.target;
  await runAdminAction(() => setInviteCode(document.getElementById('admin-code').value),
    'Code d\'invitation changé. L\'ancien ne marche plus : communique le nouveau aux membres.');
  if (document.getElementById('admin-error').hidden) form.reset();
}

document.getElementById('admin-create-form').addEventListener('submit', onAdminCreateSubmit);
document.getElementById('admin-code-form').addEventListener('submit', onAdminCodeSubmit);
