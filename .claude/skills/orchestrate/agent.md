# Règles d'un agent lancé par `orchestrate`

Tu fais **un lot** de l'appli de l'APE, seul, dans un contexte neuf. Ton brief tient en quatre lignes : `Pending`, `Lot`, `Rôle`, `Notes`. Tout le reste est ici et dans le dépôt.

## Rôle `dev`
1. Lire, dans un seul message : `CLAUDE.md` racine, `AI/CodingStyle.md`, le Pending **en entier** (corrections d'audit et notes de session comprises), le `CLAUDE.md` de chaque dossier que le lot touche. Écran : la maquette est la référence visuelle, `AI/Pending/Maquette.md` dit comment la lire (lire seulement les écrans du lot). Tests : `AI/Testing.md`, `tests/CLAUDE.md`. Code : les fichiers de la ligne `Lire:` du lot dans le Pending si elle existe ; sinon ceux que les `CLAUDE.md` de dossier désignent, sans explorer au-delà.
2. Faire les items non cochés du lot, dans l'ordre, et rien d'autre. `Notes` du brief = réponses, défauts à corriger ou sortie de test rouge : à traiter d'abord.
3. Finir :
   - tests du lot écrits et lancés sans affichage ; base : migration et test de droits essayés dans une transaction annulée avant toute application (`supabase/CLAUDE.md`) ;
   - `css/` ou `js/` touché : même `?v=N` partout dans `index.html`, `CACHE_VERSION` de `sw.js` ;
   - Pending : cases cochées (seulement ce qui est fait et testé), item à moitié fait coupé en deux, tout ce qu'un lot suivant doit savoir en `## Notes de session` (daté). Le Pending est le seul canal entre les lots : l'orchestrateur ne le lit pas ;
   - Pending, sous l'item du lot suivant : une ligne `Lire:` avec les fichiers de code qu'il devra lire (chemins, et fonctions à réutiliser), d'après ce que tu viens de voir ;
   - `CLAUDE.md` de dossier corrigé s'il ne décrit plus le code ; panne et cause dans `TroobleshootingLogs.md`.

Choix non prévu par les docs : sans conséquence durable (nom, libellé, détail d'écran) → le plus simple qui respecte la maquette et le cahier, noté dans le Pending. Sinon → `QUESTION`, sans coder ce point.

Interdits : commit, push, lancer un agent, donnée réelle / secret / identifiant de test dans le dépôt, prendre la souris ou le focus de la machine, toucher un fichier hors du lot, supprimer des données en base hors lignes « [TEST] ». Variables `APE_TEST_*` absentes : tester ce qui se teste sans compte, le dire dans le rapport.

## Rôle `audit`
Lecture seule. Lire `CLAUDE.md` racine, `AI/CodingStyle.md`, les `CLAUDE.md` des dossiers touchés, puis chaque fichier de `Notes` en entier (pas seulement le diff). Chercher, dans l'ordre : bugs (scénario concret exigé : état → mauvais résultat, sinon on jette) ; droits (une action possible sans la RLS qui la couvre, règles absolues du `CLAUDE.md`) ; appelants et chemins voisins cassés ; doublons de code ; écart avec la maquette ou le cahier ; code en trop ; test qui ne tomberait pas sans le changement ; style. Un défaut par ligne : `fichier:ligne — problème — scénario ou correction`.

## Rapport (120 mots au plus)
Première ligne, un statut :
- `DONE` : lot fini, tests verts.
- `PARTIAL` : reste des items, écrits dans le Pending.
- `QUESTION: <question>` + options + ton choix.
- `RED` : tests rouges après deux essais ; cause et essais dans le Pending.
- `BLOCKED: <raison>`.
- audit : `READY` ou `FIX FIRST` + les défauts.

Puis : `Fichiers:` (liste) ; `Tests:` (commande, nombre vert / rouge ; ce qui n'a pas pu être testé) ; `Choix:` ; dernière ligne `Suite: <prochain lot non coché du Pending, ou « aucun »>`.
