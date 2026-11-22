# Récupération de mot de passe — pending

Goal: qu'un membre qui a oublié son mot de passe le change seul par un lien reçu par mail, et que tout compte connecté puisse changer le sien (le premier mot de passe de Félicien est temporaire, posé par SQL le 2026-11-22).
Docs written: `js/CLAUDE.md` (section « Mot de passe oublié »), `AI/Architecture.md` (Auth), `supabase/CLAUDE.md` (réglages).

## Code (à implémenter)
- [ ] `index.html` — `section#view-forgot` (champ `#forgot-email`, `#forgot-info`, `#forgot-error`), `section#view-reset` (`#reset-password`, `#reset-password2`, `#reset-error`) ; lien `#btn-to-forgot` sous le formulaire de connexion, bouton `#btn-change-password` sur `view-home`, retour `#btn-forgot-back`. Champs `autocomplete="new-password"` sur la vue reset.
- [ ] `js/data.js` — `requestPasswordReset(email)` (`db.auth.resetPasswordForEmail`, `redirectTo` = `location.origin + location.pathname`), `updatePassword(pw)` (`db.auth.updateUser`), `onPasswordRecovery(cb)` (`db.auth.onAuthStateChange`, événement `PASSWORD_RECOVERY`).
- [ ] `js/auth.js` — `onForgotSubmit` (message identique que l'e-mail existe ou non), `onResetSubmit` (2 champs identiques, 8 caractères min, puis `signOut` + `showView('login')` + message), branchement de `onPasswordRecovery` vers `view-reset` avant tout `enterWith`.
- [ ] `js/nav.js` / `js/app.js` — vues `forgot` et `reset` dans `showView` (sans bouton de navigation) ; brancher les formulaires et boutons.
- [ ] `index.html`, `sw.js` — incrémenter `?v=` partout et `CACHE_VERSION`.
- [ ] `css/CLAUDE.md` — seulement si un composant nouveau est ajouté (réutiliser `form-input`, `btn--link`, `form-info`, `form-error`).

## Base / Supabase (à la main, sur les deux projets)
- [ ] Authentication → URL Configuration : Site URL et Redirect URLs (adresse de l'appli avec `/app/`, `http://localhost:8080/`), voir `supabase/CLAUDE.md`.
- [ ] Authentication → Email Templates → « Reset Password » : texte en français, lien `{{ .ConfirmationURL }}`.
- [ ] Aucune migration SQL : rien à changer en base.

## Vérifier
- [ ] `tests/recuperation_mdp.py` (Playwright, compte de test, Supabase de test) : écran « mot de passe oublié », message identique pour un e-mail inconnu, écran de changement ; le lien du mail ne se teste pas en headless (à faire à la main une fois).
- [ ] À la main sur l'appli en ligne : demande → mail reçu (vérifier les courriers indésirables) → lien → nouveau mot de passe → reconnexion avec le nouveau, refus de l'ancien.
- [ ] Un compte `en_attente` qui change son mot de passe reste refusé à la connexion (statut contrôlé par `enterWith`).
- [ ] Rate limit des mails : un deuxième envoi rapproché affiche un message d'attente sans fuite d'information.
- [ ] Félicien : se connecter avec le mot de passe temporaire, puis le changer via « Changer mon mot de passe ».
