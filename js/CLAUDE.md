# js/

Scripts classiques chargés par `index.html` dans cet ordre (avec `?v=N`). Fonctions globales, pas de modules ES.

| Fichier | Rôle |
|---|---|
| `config.js` | URL + clé publique Supabase |
| `utils.js` | Fonctions pures : `escapeHtml` |
| `ui.js` | Helpers DOM partagés : `showMessage`, `makeReorderBtns`, `syncReorderBtns`, `setReorderDisabled` |
| `data.js` | **Seul accès à Supabase** : `initData()`, auth (`signIn`, `signUp`, `signOut`, `loadOwnProfile`, `requestPasswordReset`, `updatePassword`, `isPasswordRecoveryLink`), puis `loadX()/saveX()` asynchrones par table |
| `auth.js` | Connexion par e-mail, inscription (prénom, e-mail, mot de passe, code), déconnexion, `currentProfile`, mot de passe oublié / nouveau mot de passe |
| `nav.js` | `showView(name)`, `NAV_BUTTONS` ; barre du haut visible seulement avec `currentProfile` (compte validé entré par `enterWith`) |
| `app.js` | Point d'entrée : branche les formulaires, service worker, première vue |

## Ajouter une vue
Une vue = `<section id="view-xxx" class="view">` dans `index.html` + `js/xxx.js` (fonction `initXxx()`) + entrée dans `NAV_BUTTONS` + une ligne `if (name === 'xxx') initXxx();` dans `showView` + bouton `#nav-xxx`. Même numéro `?v=` pour le nouveau script.

## Mot de passe oublié
- Vues : `view-forgot` (saisie de l'e-mail) et `view-reset` (nouveau mot de passe). Lien « Mot de passe oublié ? » sur `view-login` ; bouton « Changer mon mot de passe » sur `view-home` ouvre aussi `view-reset`.
- `requestPasswordReset(email)` envoie le mail ; `redirectTo` = `location.origin + location.pathname` (relatif à `/app/`, jamais écrit en dur). Le message affiché est **toujours le même**, que l'e-mail existe ou non (pas de fuite sur les comptes).
- Le lien du mail rouvre l'appli avec une session de récupération (`type=recovery` dans le fragment de l'URL). `isPasswordRecoveryLink()` (lu par `initData` avant `createClient`, qui efface le fragment) → `app.js` ouvre `view-reset` **au lieu de** `restoreSession` : tant que le nouveau mot de passe n'est pas posé, `enterWith` n'est pas appelé. L'événement `PASSWORD_RECOVERY` n'est pas utilisé : supabase-js l'émet après `getSession`, trop tard.
- « Annuler » sur `view-reset` : retour à l'accueil si `currentProfile`, sinon déconnexion (ferme la session du lien).
- Message de `view-forgot` identique même en cas d'erreur (limite d'envoi comprise) : la limite « une minute par compte » révélerait sinon qu'un compte existe.
- `updatePassword(pw)` (8 caractères minimum) puis `signOut()` et retour à `view-login` avec un message : se reconnecter passe de nouveau par `enterWith` (statut contrôlé).

## Invariants
- Une vue ne parle jamais à Supabase directement : elle appelle `data.js`.
- `initData()` renvoie `false` tant que le projet n'est pas configuré : l'appli affiche alors un message au lieu de planter.
- Les droits réels sont dans les RLS ; `currentProfile.role` ne sert qu'à afficher ou masquer.
