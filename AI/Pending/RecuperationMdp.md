# Récupération de mot de passe — pending

Goal: qu'un membre qui a oublié son mot de passe le change seul par un lien reçu par mail, et que tout compte connecté puisse changer le sien (le premier mot de passe de Félicien est temporaire, posé par SQL le 2026-11-22).
Docs written: `js/CLAUDE.md` (section « Mot de passe oublié »), `AI/Architecture.md` (Auth), `supabase/CLAUDE.md` (réglages).

## Code
Fait (2026-12-09), `?v=5`. Écart avec la première version des docs : `isPasswordRecoveryLink()` au lieu de `onPasswordRecovery` (événement émis trop tard par supabase-js) ; bouton « Annuler » sur `view-reset`. Docs à jour.

## Base / Supabase (à la main)
- [ ] « Confirm email » désactivé : https://supabase.com/dashboard/project/jsmryphsglopkeorxmas → Authentication → Sign In / Providers → section **User Signups** en haut de la page → **Confirm email** off (laisser **Allow new users to sign up** on) → Save changes. Pas dans le panneau Email.
- [ ] Panneau Email (même page, ligne Email) : **Minimum password length** = 8 (était 6 le 2026-12-09) → Save. Contrôle : `GET <SUPABASE_URL>/auth/v1/settings` doit donner `mailer_autoconfirm: true` (encore `false` le 2026-12-09 en fin de session).
- [x] Authentication → URL Configuration : Site URL `https://ape-eycheil.github.io/app/` ; Redirect URLs `https://ape-eycheil.github.io/app/` et `http://localhost:8080/`.
- [x] Mail « Reset Password » : modèle anglais gardé (choix de Félicien, 2026-12-09) ; phrase d'explication sur `view-forgot`.
- [x] Aucune migration SQL : rien à changer en base.

## Vérifier
- [x] `tests/recuperation_mdp.py` sans compte : 13/13 OK (2026-12-09).
- [ ] `tests/recuperation_mdp.py --connexion MAIL` : d'abord « Confirm email » off, puis `python tests/inscription.py` (crée `test-xxxx@ape.invalid`, code d'invitation à demander à Félicien → `APE_TEST_CODE`), `update public.profiles set status = 'valide'` sur ce compte (MCP `execute_sql`), lancer `inscription.py --connexion MAIL` et `recuperation_mdp.py --connexion MAIL`, puis supprimer le compte (`delete from auth.users where email = '<mail du test>'`). `APE_TEST_URL` / `APE_TEST_KEY` : valeurs de `js/config.js`.
- [ ] Test en ligne (Chromium réel) après déploiement.
- [x] À la main sur l'appli en ligne : demande → mail reçu (Félicien, 2026-12-09 : « ça fonctionne »). À confirmer avec lui : lien → nouveau mot de passe → reconnexion faits ?
- [ ] Un compte `en_attente` qui change son mot de passe reste refusé à la connexion (statut contrôlé par `enterWith`).
- [x] Rate limit des mails : message unique (mentionne « nouvel envoi après une minute »), identique au 2e envoi.
- [ ] Félicien : se connecter avec le mot de passe temporaire, puis le changer via « Changer mon mot de passe ».

## Notes de session
- 2026-12-09 : code, docs, commits poussés directement sur `main` (plus de branche ni de PR). Branche `claude/recuperation-mdp` supprimée.
- Mail de récupération en anglais (« Reset your password ») : modèles non modifiables sans SMTP personnalisé ; Félicien garde l'anglais. Option écartée pour l'instant : SMTP via le Gmail de l'APE (mot de passe d'application).
- Le fournisseur Email a été coupé par erreur pendant les réglages (connexions et envois refusés, `email_provider_disabled`) ; remis par Félicien. Voir `TroobleshootingLogs.md`.
- Limite Supabase : 2 mails par heure pour tout le projet ; ne pas tester la récupération en boucle.
