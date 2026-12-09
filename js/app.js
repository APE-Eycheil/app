// ═══════════════════════════════════════════════════════════════════════════════
// APP — point d'entrée
// ═══════════════════════════════════════════════════════════════════════════════
document.getElementById('login-form').addEventListener('submit', onLoginSubmit);
document.getElementById('signup-form').addEventListener('submit', onSignupSubmit);
document.getElementById('btn-to-signup').addEventListener('click', () => showView('signup'));
document.getElementById('btn-to-login').addEventListener('click', () => showView('login'));
document.getElementById('forgot-form').addEventListener('submit', onForgotSubmit);
document.getElementById('reset-form').addEventListener('submit', onResetSubmit);
document.getElementById('btn-to-forgot').addEventListener('click', () => showView('forgot'));
document.getElementById('btn-forgot-back').addEventListener('click', () => showView('login'));
document.getElementById('btn-change-password').addEventListener('click', () => showView('reset'));
document.getElementById('btn-reset-cancel').addEventListener('click', () => cancelReset());

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

showView('login');
if (!initData()) {
  showMessage('login-error', 'Appli en cours de mise en place : base de données pas encore configurée.');
} else if (isPasswordRecoveryLink()) {
  showView('reset'); // pas de restoreSession : la session du lien ne doit pas ouvrir l'accueil
} else {
  restoreSession().catch(() => {}); // hors ligne ou session expirée : on reste sur la connexion
}
