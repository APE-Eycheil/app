# Troubleshooting

Pièges rencontrés et post-mortems : ce qui a cassé, pourquoi, comment l'éviter.

## Inscription : un mauvais code d'invitation arrive en `unexpected_failure`
- **Symptôme** : l'API REST brute renvoie « Code d'invitation invalide », mais `supabase-js` donne `AuthApiError` « Database error saving new user », code `unexpected_failure`.
- **Cause** : le trigger `check_invite_code` lève une exception ; GoTrue la masque côté client.
- **À faire** : se baser sur `error.code` (`SIGNUP_ERROR_MESSAGES` dans `js/auth.js`), jamais sur `error.message`.

## Le code d'invitation restait dans `raw_user_meta_data`
- **Cause** : GoTrue réécrit les métadonnées après l'insertion ; effacer le code dans le trigger `before insert` ne suffit pas.
- **À faire** : trigger `z_strip_invite_code` sur `insert or update of raw_user_meta_data` (`0002_inscription`).

## Tests Playwright : la redirection de `config.js` disparaît après un rechargement
- **Cause** : le service worker du site prend la main au rechargement ; ses requêtes ne passent pas par `page.route`, la page retombe sur le projet réel.
- **À faire** : contexte avec `service_workers='block'` (`tests/inscription.py`).

## `.invalid` refusé à l'inscription
- **Symptôme** : `email_address_invalid` sur `prenom@ape.invalid` tant que la confirmation par mail était active ; accepté une fois désactivée. L'identifiant est devenu l'e-mail réel (cahier §4.4).

## La confirmation par mail s'est réactivée (2026-12-09)
- **Symptôme** : `tests/inscription.py` échoue ; `.invalid` refusé, puis `over_email_send_rate_limit` (429) sur `example.com`. Journal Auth : `user_confirmation_requested` à chaque inscription, config Auth rechargée juste avant.
- **Cause** : option « Confirm email » de nouveau active (probablement en touchant Authentication pendant les réglages du mot de passe oublié). Un vrai parent qui s'inscrit tombe alors sur « Inscription impossible » dès que la limite de mails (quelques par heure) est atteinte.
- **À faire** : après tout passage dans Authentication, vérifier Sign In / Providers → Email → « Confirm email » **désactivé** ; relancer `tests/inscription.py`. Journal : `query_logs` source `auth_logs`.
- **Récupération de mot de passe** : elle envoie, elle, un vrai mail et consomme la même limite ; ne pas la tester en boucle sur des adresses existantes.

## Fournisseur Email coupé au lieu de « Confirm email » (2026-12-09)
- **Symptôme** : plus de connexion ni de mail de récupération ; l'appli affiche quand même « Si un compte existe… » (message volontairement identique). API : `email_provider_disabled`, « Email logins are disabled ».
- **Cause** : dans Sign In / Providers → Email, l'interrupteur « Enable Email provider » désactivé au lieu de « Confirm email ».
- **À faire** : après tout réglage Auth, contrôler `GET /auth/v1/settings` (`supabase/CLAUDE.md`) ; en cas de doute sur un envoi, journal `auth_logs` filtré sur `/recover`.

## Droits implicites d'`anon` / `authenticated` sur toutes les tables (2026-12-09)
- **Symptôme** : `information_schema.role_table_grants` montrait `INSERT, UPDATE, DELETE, TRUNCATE…` pour `anon` et `authenticated` sur `profiles` et `audit_log`, malgré « Automatically expose new tables » désactivé et les `grant` précis des migrations.
- **Cause** : `pg_default_acl` du schéma `public` (rôle `postgres`) accorde tout aux deux rôles sur chaque nouvelle table et `EXECUTE` sur chaque fonction. Seules les RLS protégeaient (le test `anon : lecture refusée` passait grâce au `revoke` sur `is_validated()`, pas sur la table).
- **À faire** : `0005_droits_par_defaut` (déjà appliquée). Toute nouvelle table : `grant` explicites ; vérifier après migration avec `role_table_grants`.

## Compte créé par l'API admin : « Code d'invitation invalide » (2026-12-09)
- **Symptôme** : `auth.admin.createUser` avec `app_metadata: { created_by_admin: true }` échoue (`unexpected_failure`, journal Auth : « Code d'invitation invalide »).
- **Cause** : GoTrue insère la ligne `auth.users` sans `app_metadata` personnalisé et ne l'écrit qu'ensuite ; le trigger `before insert` ne voit rien.
- **À faire** : ticket posé avant l'appel dans une table réservée à la clé secrète (`0006_creation_par_admin`). Ne jamais se fier à `app_metadata` dans un trigger d'insertion.

## Page d'un événement : une tâche ajoutée « disparaît » de `currentEvent` (2026-12-13)
- **Symptôme** : sur la vraie base, « Annuler » du bandeau Bravo ne décoche rien ; la tâche est à l'écran mais absente de `currentEvent` (compteurs faux, gestes suivants perdus).
- **Cause** : rouvrir un événement déjà chargé affiche l'ancien `currentEvent` pendant que `reloadEvent` relit la base ; un geste fait dans cet intervalle écrit dans l'ancien objet, puis la relecture (partie avant l'écriture) remplace `currentEvent` sans lui. Invisible avec les faux serveurs (réponse immédiate), réel en 4G.
- **À faire** : `refreshSection` relit tout si le thème n'est plus dans `currentEvent` ; `reloadEvent` n'applique que la lecture la plus récente (`js/checklist.js`, `js/events.js`, `?v=18`). Un test sur la vraie base attend `currentEvent.id` puis relit la base en boucle plutôt qu'un délai fixe.

## Thème sombre : titres des cartes d'événement noirs sur fond sombre
- **Symptôme** : sur Android en thème sombre (2026-12-14), « Vie de l'asso », « Fête de Noël 2026 » presque invisibles ; rien en thème clair.
- **Cause** : la carte est un `<button>` ; un contrôle ne prend pas la couleur de la page (couleur système, noire), et le clair la masquait.
- **À faire** : `css/reset.css` donne `color: inherit; font: inherit` à `button, input, textarea, select` ; regarder chaque nouvelle vue aussi en sombre.
