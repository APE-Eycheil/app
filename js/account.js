// ═══════════════════════════════════════════════════════════════════════════════
// MON COMPTE — prénom, rôle, accès au changement de mot de passe.
// ═══════════════════════════════════════════════════════════════════════════════
const ROLE_LABELS = { membre: 'Membre', bureau: 'Bureau', admin: 'Administrateur' };

function initAccount() {
  showMessage('account-info', '');
  showMessage('account-error', '');
  document.getElementById('account-firstname').value = currentProfile.firstname;
  document.getElementById('account-role').textContent =
    ROLE_LABELS[currentProfile.role] + (currentProfile.is_treasurer ? ' · trésorier' : '');
}

async function onAccountSubmit(event) {
  event.preventDefault();
  showMessage('account-info', '');
  showMessage('account-error', '');
  try {
    await updateOwnFirstname(document.getElementById('account-firstname').value);
    currentProfile = await loadOwnProfile();
    initAccount();
    showMessage('account-info', 'Prénom enregistré.');
  } catch (e) {
    showMessage('account-error', e.message || 'Enregistrement impossible, réessaie plus tard.');
  }
}

document.getElementById('account-form').addEventListener('submit', onAccountSubmit);
document.getElementById('btn-change-password').addEventListener('click', () => showView('reset'));
