// ═══════════════════════════════════════════════════════════════════════════════
// COMPTES (admin) — en attente, liste et actions, création, code d'invitation, journal.
// Affichage seulement : chaque action est autorisée ou refusée par la base (supabase/CLAUDE.md).
// ═══════════════════════════════════════════════════════════════════════════════
const STATUS_LABELS = { en_attente: 'En attente', valide: 'Validé', refuse: 'Refusé', desactive: 'Désactivé' };

const STATUS_PILL_CLASSES = { en_attente: 'pill--soon', refuse: 'pill--late', desactive: 'pill--late' };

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

function makePill(text, extraClass) {
  const pill = document.createElement('span');
  pill.className = 'pill' + (extraClass ? ' ' + extraClass : '');
  pill.textContent = text;
  return pill;
}

// Une action : messages remis à zéro, exécution, puis tout est rechargé (profil courant compris).
async function runAdminAction(action, successMessage) {
  closeSheet(); // la fiche d'un compte se ferme : le résultat s'affiche en haut de la vue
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
// Les actions destructives passent par la confirmation en place (`makeConfirmedAction`, ui.js), jamais par `confirm()`.
function changeStatus(account, status) {
  runAdminAction(() => updateProfile(account.id, { status }), `${account.firstname} : ${STATUS_LABELS[status].toLowerCase()}.`);
}

function changeRole(account, role) {
  runAdminAction(() => updateProfile(account.id, { role }), `${account.firstname} : ${ROLE_LABELS[role].toLowerCase()}.`);
}

function makeTreasurer(account) {
  runAdminAction(() => setTreasurer(account.id), `${account.firstname} est maintenant trésorier.`);
}

function setTemporaryPassword(account) {
  const password = prompt(`Mot de passe provisoire pour ${account.firstname} (8 caractères minimum). Transmets-le-lui ; il devra le changer à sa connexion.`);
  if (password === null) return;
  runAdminAction(() => adminSetPassword(account.id, password), `Mot de passe provisoire posé pour ${account.firstname}.`);
}

function deleteAccount(account) {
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
  // Retirer le rôle admin : le choix est annulé, la confirmation en place pose le nouveau rôle.
  let confirmation = null;
  select.addEventListener('change', () => {
    const role = select.value;
    if (confirmation) confirmation.remove();
    if (account.role === 'admin' && role !== 'admin') {
      select.value = account.role;
      confirmation = makeConfirmedAction(`Passer ${account.firstname} en ${ROLE_LABELS[role].toLowerCase()}`, `Retirer le rôle administrateur à ${account.firstname} ?`, 'Oui, retirer', () => changeRole(account, role));
      wrap.append(confirmation);
    } else {
      changeRole(account, role);
    }
  });
  wrap.append(label, select);
  return wrap;
}

// Boutons de la fiche selon le statut ; jamais de désactivation ni de suppression de son propre compte.
function makeAccountActions(account) {
  const isSelf = account.id === currentProfile.id;
  const row = document.createElement('div');
  row.className = 'btn-row';
  if (account.status === 'valide') {
    if (!isSelf) row.append(makeActionButton('Mot de passe provisoire', () => setTemporaryPassword(account), 'btn--admin'));
    if (!account.is_treasurer) row.append(makeConfirmedAction('Désigner trésorier', `Transmettre le droit de trésorier à ${account.firstname} ? L'actuel trésorier le perd.`, 'Oui, transmettre', () => makeTreasurer(account)));
    if (!isSelf) row.append(makeConfirmedAction('Désactiver', `Désactiver le compte de ${account.firstname} ? Il ne pourra plus se connecter.`, 'Oui, désactiver', () => changeStatus(account, 'desactive')));
  } else {
    row.append(makeActionButton('Réactiver', () => changeStatus(account, 'valide'), 'btn--admin'));
  }
  if (!isSelf && account.status !== 'valide') {
    row.append(makeConfirmedAction('Supprimer', `Supprimer définitivement le compte de ${account.firstname} ?`, 'Oui, supprimer', () => deleteAccount(account)));
  }
  return row;
}

function makeAccountPills(account) {
  const pills = document.createElement('span');
  pills.className = 'account-row__pills';
  pills.append(account.status === 'valide'
    ? makePill(ROLE_LABELS[account.role])
    : makePill(STATUS_LABELS[account.status], STATUS_PILL_CLASSES[account.status]));
  if (account.is_treasurer) pills.append(makePill('Trésorier'));
  if (account.must_change_password) pills.append(makePill('Mot de passe provisoire', 'pill--soon'));
  return pills;
}

// Fiche d'un compte, en feuille : coordonnées, rôle, actions.
function openAccountSheet(account) {
  const meta = document.createElement('p');
  meta.className = 'account-meta';
  meta.textContent = `${account.email} · inscrit le ${formatDateTime(account.created_at)} · dernière connexion : ${formatDateTime(account.last_sign_in_at)}`;
  const content = [makeAccountPills(account), meta];
  if (account.status === 'valide' && account.id !== currentProfile.id) content.push(makeRoleSelect(account));
  content.push(makeAccountActions(account));
  openSheet(account.firstname, ...content);
}

// Une ligne par compte : initiale, prénom, rôle ou statut, › ; en attente : Valider / Refuser directement.
function makeAccountRow(account) {
  const row = document.createElement('article');
  row.className = 'card account-row';
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = account.firstname.charAt(0).toUpperCase();
  const text = document.createElement('span');
  text.className = 'account-row__text';
  const name = document.createElement('span');
  name.className = 'account-row__name';
  name.textContent = account.firstname;
  text.append(name, makeAccountPills(account));
  if (account.status === 'en_attente') {
    const summary = document.createElement('div');
    summary.className = 'account-row__open';
    summary.append(avatar, text);
    const buttons = document.createElement('div');
    buttons.className = 'btn-row account-row__pending';
    buttons.append(
      makeActionButton('Valider', () => changeStatus(account, 'valide'), 'btn--accent'),
      makeConfirmedAction('Refuser', `Refuser la demande de ${account.firstname} ?`, 'Oui, refuser', () => changeStatus(account, 'refuse'))
    );
    row.append(summary, buttons);
  } else {
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'account-row__open';
    open.setAttribute('aria-label', `Fiche de ${account.firstname}`);
    open.append(avatar, text, '›');
    open.addEventListener('click', () => openAccountSheet(account));
    row.append(open);
  }
  return row;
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

  document.getElementById('admin-pending').replaceChildren(...pending.map(makeAccountRow));
  document.getElementById('admin-pending-empty').hidden = pending.length > 0;
  document.getElementById('admin-accounts').replaceChildren(...others.map(makeAccountRow));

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
