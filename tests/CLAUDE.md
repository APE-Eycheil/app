# tests/

Parcours Playwright (Chromium headless), exécutés sur l'unique projet Supabase (avant la mise en production ; comptes et données fictifs, supprimés après). Principes : `AI/Testing.md`.

| Fichier | Parcours |
|---|---|
| `navigation.py` | Sans compte ni base (profil et fonctions de `data.js` remplacés par des faux dans la page) : barres du haut et du bas, onglets, retour (flèche et bouton du téléphone, fragment de l'URL conservé), Plus, vue Comptes et fiche en feuille, popups Merci / Au revoir / Bravo, 360 px sans défilement horizontal, déconnexion. Aucune variable d'environnement |
| `utils.py` | Sans compte ni base : fonctions de date de `utils.js` évaluées dans la page, sous trois fuseaux (heure d'été, fin de mois, bissextile). Aucune variable d'environnement |
| `inscription.py` | Inscription (mauvais code refusé, bon code accepté) → compte `en_attente` refusé à la connexion ; avec `--connexion MAIL` : compte validé → accueil, session restaurée, déconnexion |
| `recuperation_mdp.py` | Mot de passe oublié (message identique pour un e-mail inconnu, même au 2e envoi), lien de récupération simulé (vue « nouveau mot de passe », accueil jamais ouvert, annuler) ; avec `--connexion MAIL` : changement depuis l'accueil, ancien refusé, nouveau accepté, puis remise du mot de passe d'origine. Pas besoin de `APE_TEST_CODE` |
| `checklist.py` | Avec `--admin --bureau --membre` (comptes de test, comme `comptes.py`) : le bureau crée un événement « [TEST] » en reprenant un modèle (dates recalculées) → ajouter, éditer, cocher (+ « Annuler »), réordonner, supprimer une tâche → le membre prend une tâche dans Coup d'pouce (popup Merci), la voit dans « Mes coups de pouce en cours », se retire (« Finalement, je reste »), ne peut pas cocher la tâche d'un autre → l'admin désigne quelqu'un (« Qui s'en occupe… ») → check-list enregistrée comme modèle → suppression de l'événement « [TEST] » |
| `comptes.py` | Avec `--admin MAIL --membre MAIL --attente MAIL` (comptes de test admin validé, membre validé, en attente ; mot de passe commun dans `APE_TEST_PASSWORD`) : connexion en attente refusée et journalisée ; le membre ne voit pas « Comptes » ; l'admin (Plus › Espace admin) valide/refuse un compte en attente, ouvre la fiche d'un compte (feuille) pour changer un rôle, crée un compte, pose un mot de passe provisoire (nouveau mot de passe imposé à la connexion), désactive, supprime, lit le journal ; « Mon compte » : changement de prénom. Ne change pas le code d'invitation (ce serait le vrai) |

## Mode d'emploi
- Variables d'environnement `APE_TEST_URL`, `APE_TEST_KEY` (anon du projet), `APE_TEST_CODE` : jamais dans le dépôt.
- Le script sert le dépôt sur un port local et redirige `js/config.js` vers l'URL/clé données par ces variables (un autre projet si un jour il y en a un de test).
- Validation du compte entre les deux passes : `update public.profiles set status = 'valide'` sur le projet (le script ne le fait pas). Comptes `test-xxxx@ape.invalid` supprimés après (`delete from auth.users where email = '…'`). `.invalid` n'est accepté que si « Confirm email » est désactivé (`supabase/CLAUDE.md`).
- Prérequis hors dépôt : `pip install playwright`, `python -m playwright install chromium`.

## Comptes de test sans code d'invitation
Pour `comptes.py` : SQL sur le projet (MCP `execute_sql`) — pour chaque compte, `insert into public.admin_account_tickets (email)` puis insertion dans `auth.users` (mot de passe `extensions.crypt(…, gen_salt('bf'))`, `email_confirmed_at = now()`, colonnes de jetons à `''`) et `auth.identities` (`provider = 'email'`), puis `update public.profiles` (rôle, statut, `must_change_password = false`). Mot de passe tiré au hasard dans le scratchpad, jamais écrit ailleurs. Suppression après : `delete from auth.users where email like 'test-%@ape.invalid'` (le journal garde ses lignes, auteur vidé).
