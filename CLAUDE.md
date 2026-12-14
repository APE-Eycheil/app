# CLAUDE.md — Appli de l'APE d'Eycheil

## Projet
Appli web (PWA) d'organisation de l'APE d'Eycheil : événements, tâches, listes, dépenses + justificatifs, présence, créneaux de bénévoles. Mobile d'abord, tout en français, 0 €. Besoins : `cahier-des-charges.md` (v0.2, source de vérité fonctionnelle : rôles, statuts de dépenses, phases). Utilisateur = Félicien, trésorier. Dossier « mère » de l'asso : `C:\Users\Felou\Documents\APE\` (tresorerie/, taches/, synthese/).

## Workflow (chaque fonctionnalité) — PORTE OBLIGATOIRE
Par défaut. Dérogation, pour cette demande seulement : l'utilisateur demande directement le code (« code-le », « fais-le direct », « quick fix ») → on code tout de suite, sans docs ni Pending. Un objectif ou une idée sans demande de code n'est pas une dérogation.

1. **Pourquoi** — l'utilisateur donne le but. Aucun fichier écrit.
2. **Comment** — on discute l'approche, ou il la dicte. Aucun fichier écrit.
3. **Écrire** — le `CLAUDE.md` de chaque dossier de code touché, rédigé comme si la fonctionnalité existait (carte, intention, invariants). Puis UN fichier temporaire `AI/Pending/<Feature>.md` (ligne `Goal:` = le Pourquoi, puis tout le reste à faire ; modèle : `AI/Pending/README.md`). Stop : l'utilisateur relit.
   Test de tri de chaque info : *encore vraie et utile après livraison ?* Oui → `CLAUDE.md` du dossier feuille concerné. Non (étapes ponctuelles, valeurs à copier) → Pending seulement.
4. **Faire** — sur le go de l'utilisateur : implémenter ce que disent les docs, cocher le Pending, le supprimer quand il est vide, corriger tout CLAUDE.md qui a dérivé. Tests écrits et lancés (`AI/Testing.md`).

Règles de la porte :
- Pas de code pour une fonctionnalité tant que l'étape 3 n'est pas sur disque, sauf dérogation.
- Étape 4 depuis un contexte vidé : on part des docs et du Pending. Sinon, première ligne : `Contexte non vidé — docs + discussion.` Un changement de conception retourne dans les docs.
- Exempt : fautes / commentaires, lancer des tests, répondre à une question, revert.
- Autonomie totale (« débrouille-toi », « je suis absent ») : plus d'arrêt, on enchaîne plan → code → tests jusqu'au bout.
- Pilotage par agents (« orchestre », « pilote l'appli ») : skill `.claude/skills/orchestrate/` (vaut autonomie totale ; commit local par lot vert, push sur accord).
- Arrêt avant `/clear` (« wrap-up », « on s'arrête là ») : skill `.claude/skills/wrap-up/`. Reprise par « Continue l'app » : section « État » ci-dessous, puis le Pending.

## Règles
- Avant d'écrire du code : lire `AI/CodingStyle.md`. Pour planifier ou répondre : non.
- Navigation par les docs : ce fichier → `CLAUDE.md` du dossier → fichiers. Explorer en aveugle seulement pour une zone non documentée.
- **Aucun fichier mémoire.** Un fait durable va dans le fichier du tableau « Où va un fait » ; une règle énoncée par l'utilisateur (« toujours… », « jamais… ») y est écrite, pas retenue.
- Lancer, commiter, pousser, déployer : seulement sur demande de Félicien. Petit changement : rendre le code et dire que ce n'est pas testé dans un navigateur.
- Tests : headless en amont, puis test dans un vrai Chromium sur l'appli en ligne avec le compte de test (`AI/Testing.md`). Ne jamais prendre la souris / le focus de la machine de Félicien sans demande ; jamais d'identifiants de test dans le dépôt.
- Une méthode ou un fait durable qui sort de la conversation (comment changer un réglage, etc.) : le documenter directement dans le bon fichier, sans demander.
- Écrire dans le dépôt uniquement du code et des docs ; scratch, rapports, essais → scratchpad de session.
- Pièges et post-mortems → `TroobleshootingLogs.md`, pas dans les CLAUDE.md.
- Instructions données à Félicien : complètes et exécutables telles quelles. Chemin exact des menus, valeur exacte à saisir ou à coller (adresse, texte), bouton final (« Save »). Jamais « mettre l'adresse de l'appli » sans l'afficher.

### Règles absolues (héritées du dossier APE)
- **Dépôt public** : aucun secret, aucune donnée réelle, aucune photo, aucun téléphone / IBAN / mot de passe. Seule la clé publique (anon) Supabase peut apparaître.
- Prénoms uniquement ; pas de nom d'enfant ni de donnée de santé.
- Une dépense n'est `pointé banque` que si justificatif joint (ou « archivé par le trésorier ») **et** référence de relevé saisie. Seul le trésorier vérifie et pointe.
- RLS (règles de sécurité de la base) écrites et testées **avant** les écrans qui utilisent les données.
- Ne jamais renommer l'organisation GitHub `APE-Eycheil` ni le dépôt `app` (le QR code casserait). Chemins toujours **relatifs** (l'appli vit sous `/app/`).

## Où va un fait
| Type de fait | Fichier |
|---|---|
| Fonctionnement d'un dossier / fichier, invariant, ordre | `CLAUDE.md` du dossier feuille |
| Conception transverse (données, rôles, auth, stockage photos) | `AI/Architecture.md` |
| Style de code, réutilisation, conventions | `AI/CodingStyle.md` |
| Tests, droits par rôle, parcours | `AI/Testing.md` |
| Besoins fonctionnels, phases, décisions de Félicien | `cahier-des-charges.md` |
| Ce qui a cassé et pourquoi | `TroobleshootingLogs.md` |
| Ce dont seule cette fonctionnalité a besoin (étapes ponctuelles, réglages Supabase à faire à la main) | `AI/Pending/<Feature>.md` |
| Comment l'agent doit se comporter | ce fichier |

## Écrire un CLAUDE.md
- Une carte, pas une documentation : ligne d'objet, tableau fichier → rôle en une ligne, puis seulement ce que le code ne dit pas (intention, pourquoi, invariants, ordre, liens entre classes).
- Concis : fragments, pas de phrases. La bonne façon de faire, jamais l'historique « ne fais pas X ».
- ≥ 3 fichiers du même genre → sous-dossier avec son propre `CLAUDE.md`. Chaque doc assez petit pour être lu en entier.
- Chaque fait à un seul endroit ; ailleurs, on y renvoie.

## Où sont les choses
| Besoin | Fichier |
|---|---|
| JS (accès données, vues, helpers) | `js/CLAUDE.md` |
| CSS (tokens, composants, vues) | `css/CLAUDE.md` |
| Base, RLS, migrations, réglages Supabase | `supabase/CLAUDE.md` |
| Parcours de test Playwright | `tests/CLAUDE.md` |
| Docs thématiques de l'agent | `AI/CLAUDE.md` |
| Travail restant d'une fonctionnalité | `AI/Pending/` |

## Stack
HTML / CSS / JS **sans build ni framework**, scripts classiques (`<script src>`), fonctions globales, pas de modules ES ni npm à l'exécution (modèle : ChooseYourScore). **Supabase** (auth, Postgres + RLS, stockage privé) via client CDN en version figée. **GitHub Pages** (`https://ape-eycheil.github.io/app/`). PWA : `manifest.webmanifest` + `sw.js`.

## Cache : toujours incrémenter `?v=`
Dans `index.html`, chaque `<link rel="stylesheet">` et `<script src>` porte `?v=N`. À chaque modification d'un fichier de `css/` ou `js/`, **incrémenter N partout (même numéro)**, et `CACHE_VERSION` dans `sw.js`. Sinon les téléphones gardent d'anciens fichiers.

## Git
Avant de commencer : `git fetch origin main`, partir de `origin/main`. Commit et push **directement sur `main`**, sans branche ni PR, seulement quand Félicien le demande (push sur `main` = mise en ligne sur Pages). Une phase du cahier (§10) = une version utilisable.

## État
Phase 0 terminée (2026-11-22) : Pages en ligne, migrations 0001-0003 sur le projet Supabase (projet de test supprimé : tests sur le réel jusqu'à la prod), connexion par e-mail validée sur Android et en Playwright, RLS testées (`supabase/tests/`). Tous les comptes au nom de Félicien (seul propriétaire). Reste : test iPhone (à faire avec une première version fonctionnelle). Point ouvert (cahier §14) : photos visibles du bureau ou non. Récupération de mot de passe livrée (2026-12-09) : validée à la main par Félicien, `tests/inscription.py` et `tests/recuperation_mdp.py --connexion` verts. Phase 1 en cours : **checklists par thème + modèles + import vitrine de la fête de Noël** (décidé le 2026-12-09, cahier §5.2 / 5.2 bis / §12) : docs écrites (étape 3), plan validé le 2026-12-11 ; travail restant dans `AI/Pending/Checklists.md`. **Gestion des comptes** (cahier §4, §5.12) codée et testée le 2026-12-09, poussée sur `main` le 2026-12-11, déplacée dans Plus le 2026-12-11 : reste le test sur l'appli en ligne avec compte, `AI/Pending/GestionComptes.md`. Reste ensuite pour la phase 1 : présence. **Maquette interactive** de toute l'appli (artefact Claude hors dépôt) **validée le 2026-12-09 comme référence de l'appli**, sauf comptes et mot de passe où le code fait foi (maquette alignée dessus) ; rôle administrateur = tous les droits, badge « Admin » réservé aux admins (cahier §14). Écrans de la maquette reportés dans les docs le 2026-12-10 (`js/`, `css/`, `supabase/` CLAUDE.md, Architecture, cahier §5.5 / §6 / §14 « Découpage ») : plan validé par Félicien le 2026-12-11 (vocabulaire écran : « tâche », « check-list »). **Checklists codées le 2026-12-11** (orchestration) : migrations 0007-0010 appliquées (0009 : « Vie de l'asso » protégée ; 0010 : titres de modèles uniques ; test de droits 0007 : 109 ok, 0008 : 7 ok) ; étapes 1-6 (socle visuel, navigation, accueil, Coup d'pouce, événements, check-lists, historique, modèles, nouvel événement), auditées et corrigées, alignées sur la maquette ; tests sans compte verts ; **poussé et en ligne** (`?v=17`, test en ligne sans compte vert). **Tests avec compte verts le 2026-12-13** (`checklist.py` en local et `--en-ligne`, `comptes.py`, `recuperation_mdp.py --connexion`, `inscription.py`) ; course de `reloadEvent` corrigée, **`?v=18` en ligne**. **Import vitrine de la fête de Noël fait le 2026-12-14** (40 tâches, bilan encore ouvert). **Retours de Félicien du 2026-12-14** : onglet « À faire » par défaut sur un événement, Coup d'pouce = page « où aider » (événements terminés compris), 3 tâches à prendre en direct sur l'accueil ; **codé, testé sans compte et en ligne le 2026-12-14** (`?v=19`, commit `aad6755` ; thème sombre corrigé, espaces insécables) ; reste `AI/Pending/AFaireEtCoupDePouce.md` § Vérifier. **Prochaine étape** : retours de Félicien sur la v19 (accueil, À faire de Noël, Coup d'pouce, thème sombre) et `tests/checklist.py` avec comptes, puis suite des retours des tests à la main (`AI/Pending/Checklists.md` § « Vérifier » ; comptes de test « [TEST] » à supprimer ensuite) ; puis la présence (fin de phase 1).
