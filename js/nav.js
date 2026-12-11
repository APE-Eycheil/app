// ═══════════════════════════════════════════════════════════════════════════════
// NAVIGATION — une vue = <section id="view-xxx" class="view">
// ═══════════════════════════════════════════════════════════════════════════════
const NAV_BUTTONS = { home: 'nav-home', account: 'nav-account', admin: 'nav-admin' };

function showView(name) {
  document.querySelectorAll('.view').forEach(el => { el.hidden = true; });
  document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));

  document.getElementById('view-' + name).hidden = false;
  document.getElementById('topbar').hidden = !currentProfile;
  // Affichage seulement : les droits d'administration sont contrôlés par la base.
  document.getElementById('nav-admin').hidden = currentProfile?.role !== 'admin';

  const navId = NAV_BUTTONS[name];
  if (navId) document.getElementById(navId).classList.add('active');

  if (name === 'account') initAccount();
  if (name === 'admin') initAdmin();
}

document.getElementById('nav-home').addEventListener('click', () => showView('home'));
document.getElementById('nav-account').addEventListener('click', () => showView('account'));
document.getElementById('nav-admin').addEventListener('click', () => showView('admin'));
document.getElementById('btn-logout').addEventListener('click', () => logout());
