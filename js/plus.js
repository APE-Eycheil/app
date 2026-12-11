// ═══════════════════════════════════════════════════════════════════════════════
// PLUS — carte du compte, menu, « Espace admin » (admins seulement : droits contrôlés par la base).
// ═══════════════════════════════════════════════════════════════════════════════
function initPlus() {
  const isAdmin = currentProfile.role === 'admin';
  document.getElementById('plus-initial').textContent = currentProfile.firstname.charAt(0).toUpperCase();
  document.getElementById('plus-name').textContent = currentProfile.firstname;
  document.getElementById('plus-role').textContent = describeRole(currentProfile);
  document.getElementById('nav-admin').hidden = !isAdmin;
  showMessage('plus-pending-count', '');
  if (isAdmin) {
    loadAccounts()
      .then(accounts => {
        const pending = accounts.filter(a => a.status === 'en_attente').length;
        showMessage('plus-pending-count', pending ? String(pending) : '');
      })
      .catch(() => {}); // compteur facultatif : la vue « Comptes » affichera l'erreur
  }
}

document.getElementById('nav-account').addEventListener('click', () => showView('account'));
document.getElementById('nav-templates').addEventListener('click', () => showView('templates'));
document.getElementById('nav-admin').addEventListener('click', () => showView('admin'));
document.getElementById('btn-logout').addEventListener('click', () => logout());
