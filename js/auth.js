// ═══════════════════════════════════════════════════════════════════════════════
// AUTH — connexion par e-mail + mot de passe, inscription avec code d'invitation (cahier §4).
// Le statut « validé » est contrôlé par les RLS ; cette page ne fait qu'orienter l'utilisateur.
// ═══════════════════════════════════════════════════════════════════════════════
let currentProfile = null;

const REFUSAL_MESSAGES = {
  en_attente: 'Compte en attente de validation par un administrateur.',
  refuse: 'Demande d\'accès refusée.',
  desactive: 'Compte désactivé.'
};

// Un code d'invitation faux fait échouer le trigger de la base : le client ne reçoit que `unexpected_failure`.
const SIGNUP_ERROR_MESSAGES = {
  unexpected_failure: 'Code d\'invitation invalide.',
  user_already_exists: 'Cet e-mail est déjà inscrit.',
  weak_password: 'Mot de passe trop court (8 caractères minimum).',
  email_address_invalid: 'Adresse e-mail invalide.'
};

// Compte validé : accueil, ou choix d'un mot de passe s'il est provisoire (posé par un admin).
// Sinon : tentative journalisée pour les admins, déconnexion, message à afficher renvoyé.
async function enterWith(profile) {
  let refusal = '';
  if (profile.status !== 'valide') {
    await logRefusedLogin().catch(() => {}); // le journal ne doit jamais bloquer le message
    await signOut();
    refusal = REFUSAL_MESSAGES[profile.status];
  } else if (profile.must_change_password) {
    showView('reset'); // sans currentProfile : ni barre ni accueil tant que le mot de passe est provisoire
    showMessage('reset-info', 'Mot de passe provisoire : choisis ton propre mot de passe pour continuer.');
  } else {
    currentProfile = profile;
    showView('home');
  }
  return refusal;
}

async function restoreSession() {
  const profile = await loadOwnProfile();
  if (profile) showMessage('login-error', await enterWith(profile));
}

async function logout() {
  await signOut();
  currentProfile = null;
  showView('login');
}

async function onLoginSubmit(event) {
  event.preventDefault();
  showMessage('login-info', '');
  showMessage('login-error', '');
  try {
    await signIn(
      document.getElementById('login-email').value.trim(),
      document.getElementById('login-password').value
    );
    showMessage('login-error', await enterWith(await loadOwnProfile()));
  } catch (e) {
    showMessage('login-error', 'Connexion impossible : e-mail ou mot de passe incorrect.');
  }
}

async function onSignupSubmit(event) {
  event.preventDefault();
  showMessage('signup-error', '');
  try {
    await signUp(
      document.getElementById('signup-firstname').value.trim(),
      document.getElementById('signup-email').value.trim(),
      document.getElementById('signup-password').value,
      document.getElementById('signup-code').value.trim()
    );
    await signOut(); // l'inscription ouvre une session, mais le compte reste en attente
    event.target.reset();
    showView('login');
    showMessage('login-info', 'Demande envoyée. Tu pourras te connecter dès qu\'un administrateur aura validé ton compte.');
  } catch (e) {
    showMessage('signup-error', SIGNUP_ERROR_MESSAGES[e.code] || 'Inscription impossible, réessaie plus tard.');
  }
}

// ── Mot de passe oublié / nouveau mot de passe ───────────────────────────────
// Même message que l'e-mail existe ou non, erreur comprise (limite d'envoi incluse) : rien ne révèle un compte.
const FORGOT_MESSAGE = 'Si un compte existe pour cet e-mail, un lien vient d\'être envoyé. Pense à regarder dans les courriers indésirables. Nouvel envoi possible après une minute.';

const RESET_ERROR_MESSAGES = {
  same_password: 'Le nouveau mot de passe doit être différent de l\'ancien.',
  weak_password: 'Mot de passe trop court (8 caractères minimum).'
};

async function onForgotSubmit(event) {
  event.preventDefault();
  try {
    await requestPasswordReset(document.getElementById('forgot-email').value.trim());
  } catch (e) {
    // volontairement ignoré : voir FORGOT_MESSAGE
  }
  showMessage('forgot-info', FORGOT_MESSAGE);
}

// Après le changement : déconnexion, puis reconnexion normale qui repasse par enterWith (statut contrôlé).
async function onResetSubmit(event) {
  event.preventDefault();
  showMessage('reset-error', '');
  const password = document.getElementById('reset-password').value;
  if (password !== document.getElementById('reset-password2').value) {
    showMessage('reset-error', 'Les deux mots de passe ne sont pas identiques.');
  } else {
    try {
      await updatePassword(password);
      await clearMustChangePassword();
      event.target.reset();
      showMessage('reset-info', '');
      await logout();
      showMessage('login-info', 'Mot de passe changé. Connecte-toi avec le nouveau.');
    } catch (e) {
      showMessage('reset-error', RESET_ERROR_MESSAGES[e.code] || 'Changement impossible : le lien a peut-être expiré. Redemande un lien.');
    }
  }
}

// Depuis « Mon compte », retour à « Mon compte » ; depuis le lien du mail ou un mot de passe provisoire,
// la session est fermée.
async function cancelReset() {
  document.getElementById('reset-form').reset();
  showMessage('reset-error', '');
  showMessage('reset-info', '');
  if (currentProfile) showView('account');
  else await logout();
}
