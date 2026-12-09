# tests/

Parcours Playwright (Chromium headless), exécutés sur l'unique projet Supabase (avant la mise en production ; comptes et données fictifs, supprimés après). Principes : `AI/Testing.md`.

| Fichier | Parcours |
|---|---|
| `inscription.py` | Inscription (mauvais code refusé, bon code accepté) → compte `en_attente` refusé à la connexion ; avec `--connexion MAIL` : compte validé → accueil, session restaurée, déconnexion |
| `recuperation_mdp.py` | Mot de passe oublié (message identique pour un e-mail inconnu, même au 2e envoi), lien de récupération simulé (vue « nouveau mot de passe », accueil jamais ouvert, annuler) ; avec `--connexion MAIL` : changement depuis l'accueil, ancien refusé, nouveau accepté, puis remise du mot de passe d'origine. Pas besoin de `APE_TEST_CODE` |

## Mode d'emploi
- Variables d'environnement `APE_TEST_URL`, `APE_TEST_KEY` (anon du projet), `APE_TEST_CODE` : jamais dans le dépôt.
- Le script sert le dépôt sur un port local et redirige `js/config.js` vers l'URL/clé données par ces variables (un autre projet si un jour il y en a un de test).
- Validation du compte entre les deux passes : `update public.profiles set status = 'valide'` sur le projet (le script ne le fait pas). Comptes `test-xxxx@ape.invalid` supprimés après (`delete from auth.users where email = '…'`). `.invalid` n'est accepté que si « Confirm email » est désactivé (`supabase/CLAUDE.md`).
- Prérequis hors dépôt : `pip install playwright`, `python -m playwright install chromium`.
