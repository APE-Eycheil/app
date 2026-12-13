# Gestion des comptes — pending

Goal: l'administrateur gère tous les comptes depuis l'appli (valider, refuser, rôles, désactiver, créer, mot de passe provisoire, supprimer, trésorier, code d'invitation, journal), sans passer par Supabase ; chacun voit et corrige son compte (cahier §4, §5.12).
Docs written: `supabase/CLAUDE.md`, `js/CLAUDE.md`, `css/CLAUDE.md`, `tests/CLAUDE.md`, `AI/Architecture.md`, `cahier-des-charges.md` §4.3, `TroobleshootingLogs.md`.

## Fait (2026-12-09)
- Migrations 0004, 0005, 0006 écrites **et appliquées** ; Edge Function `admin-comptes` v2 déployée (`verify_jwt` false, contrôle dans le code).
- Code : `data.js`, `auth.js`, `nav.js`, `account.js`, `admin.js`, `admin.css`, `index.html`, `?v=6`, `CACHE_VERSION = 6`.
- Tests verts : `supabase/tests/0001` (11/11), `0004` (24/24), `tests/comptes.py` (28/28), `tests/recuperation_mdp.py` (13/13). Capture 360 px vérifiée. Comptes de test supprimés (reste : le compte de Félicien seul).

## Reste
- [x] Commit + push sur `main` (2026-12-11, demandé par Félicien).
- [ ] Après push : test en ligne (Chromium réel, compte de test) des vues « Comptes » et « Mon compte » (vues « Comptes » / « Mon compte » : à la main par Félicien, 2026-12-13). `comptes.py`, `recuperation_mdp.py --connexion`, `inscription.py` verts sur la vraie base le 2026-12-13.

## Notes de session
- 2026-12-09 : conflits avec la maquette **tranchés en faveur du code** (cahier §14) : espace admin et code d'invitation réservés aux admins, code haché. Rien à changer pour pousser. Plus tard, avec la navigation de la maquette (barre du bas, menu Plus) : « Comptes » et « Mon compte » passent dans Plus et prennent le style de la maquette (liste → fiche d'un compte), mêmes fonctions.
- Barre du haut serrée à 360 px avec 4 boutons (Accueil, Mon compte, Comptes, Se déconnecter) : à revoir avec la maquette de Félicien.
- Le journal contient des lignes « [TEST] » issues des tests (auteur vidé à la suppression des comptes) : non effacées volontairement (un journal ne s'efface pas).
- Supabase annonce la fin des clés « legacy » (`anon` JWT de `js/config.js`) fin 2026 : passer à la clé publishable (`sb_publishable_…`) bientôt ; l'Edge Function lit déjà les nouvelles clés si présentes.
- Advisor « Leaked password protection » désactivé (option Auth ; vérifier si disponible en offre gratuite).
