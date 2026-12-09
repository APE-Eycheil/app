# Récupération de mot de passe — pending

Goal: qu'un membre qui a oublié son mot de passe le change seul par un lien reçu par mail, et que tout compte connecté puisse changer le sien (le premier mot de passe de Félicien est temporaire, posé par SQL le 2026-11-22).
Docs written: `js/CLAUDE.md` (section « Mot de passe oublié »), `AI/Architecture.md` (Auth), `supabase/CLAUDE.md` (réglages).

## Code
Fait (2026-12-09), `?v=5`. Écart avec la première version des docs : `isPasswordRecoveryLink()` au lieu de `onPasswordRecovery` (événement émis trop tard par supabase-js) ; bouton « Annuler » sur `view-reset`. Docs à jour.

## Base / Supabase (à la main)
- [ ] Authentication → Sign In / Providers → Email : « Confirm email » désactivé (réactivé le 2026-12-09, bloque l'inscription).
- [ ] Authentication → URL Configuration : Site URL `https://ape-eycheil.github.io/app/` ; Redirect URLs `https://ape-eycheil.github.io/app/` et `http://localhost:8080/`.
- [x] Mail « Reset Password » : modèle anglais gardé (choix de Félicien, 2026-12-09) ; phrase d'explication sur `view-forgot`.
- [x] Aucune migration SQL : rien à changer en base.

## Vérifier
- [x] `tests/recuperation_mdp.py` sans compte : 13/13 OK (2026-12-09).
- [ ] `tests/recuperation_mdp.py --connexion MAIL` : il faut un compte de test validé (`inscription.py` demande `APE_TEST_CODE`, puis validation SQL).
- [ ] Test en ligne (Chromium réel) après déploiement.
- [ ] À la main sur l'appli en ligne : demande → mail reçu (vérifier les courriers indésirables) → lien → nouveau mot de passe → reconnexion avec le nouveau, refus de l'ancien.
- [ ] Un compte `en_attente` qui change son mot de passe reste refusé à la connexion (statut contrôlé par `enterWith`).
- [x] Rate limit des mails : message unique (mentionne « nouvel envoi après une minute »), identique au 2e envoi.
- [ ] Félicien : se connecter avec le mot de passe temporaire, puis le changer via « Changer mon mot de passe ».
