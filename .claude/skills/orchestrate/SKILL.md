---
name: orchestrate
description: Piloter l'étape 4 d'un AI/Pending par des agents. Cette session reste un petit chef d'orchestre qui ne lit ni le Pending ni le code ; un agent neuf par lot charge lui-même son contexte, code et teste ; l'orchestrateur répond aux questions, vérifie, commite, fait auditer et enchaîne jusqu'à une version utilisable. À utiliser quand Félicien dit « orchestre », « orchestrate », « pilote l'appli », « continue l'app en orchestrateur ». Argument (optionnel) : nom du Pending, lot où reprendre, ou limite (« jusqu'à l'étape 3 »).
---

# Orchestrate

L'invoquer = le go de Félicien pour l'étape 4, sa demande d'agents, et « autonomie totale » au sens du `CLAUDE.md` racine. Les règles absolues restent entières.

## Le contexte reste petit
Dans cette session : ce skill, la section « État » du `CLAUDE.md` racine, une ligne par lot, les rapports des agents (120 mots). Jamais : le Pending, les docs, le code, un `git diff`, un journal de test. Ce que le brief d'un agent contient est écrit ici, donc payé ici à chaque tour : le brief fait quatre lignes, l'agent charge le reste lui-même (`agent.md` de ce dossier).

Le Pending est le seul canal entre les lots, écrit par les agents (cases, décisions, ce que le lot suivant doit savoir). L'orchestrateur ne le modifie pas. Un crash ou un `/clear` ne perd rien : `/orchestrate` repart de la première case non cochée.

## Rôles
- **Orchestrateur** : choisit le lot, briefe, répond, vérifie, commite. Pas de code.
- **`dev`** : un lot, agent neuf (`general-purpose`, `model: sonnet` ; `opus` pour un lot de base / RLS ou `data*.js`). Repris par SendMessage seulement pour la réponse à sa `QUESTION` ou pour finir son rapport ; travail nouveau → agent neuf.
- **`audit`** : agent neuf, `opus`, lecture seule, jamais celui qui a codé.

## Boucle
Première ligne : `Orchestration de <Pending>.`

**Suite** = dernière ligne du rapport précédent ; au départ, ou si elle manque : `grep -n "^- \[ \]" AI/Pending/<nom>.md` (les cases, pas le fichier).

1. **Lot** = une étape numérotée de `## Code`, ou un item de base / de test. Brief, quatre lignes et rien d'autre :
   ```
   Lis d'abord .claude/skills/orchestrate/agent.md (C:\Users\Felou\Documents\APE\app) et suis-le.
   Pending: AI/Pending/<nom>.md
   Lot: <l'item, cité tel quel> | Rôle: dev
   Notes: <réponses, défauts ou rouge à traiter ; sinon « aucune »>
   ```
   Un agent à la fois sur la page (`index.html`, `sw.js`, `js/`, `css/`, `?v=`). En parallèle, dans le même message, seulement un lot de base (`supabase/`) à côté d'un lot de page. Fin du tour, attendre le rapport.
2. **Rapport** :
   - `DONE` → vérifier (ci-dessous), commit local, Suite.
   - `QUESTION` → trancher d'après le rapport (ses options, son choix, « État », une section de doc au plus ; jamais le code), répondre au même agent, qui l'écrit dans le Pending (et les docs si la conception change). Cas de « Demander à Félicien » → lui poser la question telle quelle, en lançant un lot qui n'en dépend pas.
   - `PARTIAL` → commit de ce qui est vert, agent neuf sur le reste.
   - `RED` → un agent neuf, `Notes` = le rouge. Encore rouge → le dire à Félicien, passer à un lot indépendant s'il y en a, sinon s'arrêter.
   - `BLOCKED` → corriger ce que la raison nomme (brief, Pending par un `dev`), ou nommer ce qui attend Félicien et continuer.
3. **Vérifier un `DONE`**, sans lire le code : `git status --short` (seuls les fichiers du rapport) ; `grep -o "?v=[0-9]*" index.html | sort | uniq -c` (un seul numéro) ; le rapport donne un nombre de tests verts. Test non lancé = lot non fini : même agent, « lance et rapporte ».
4. **Audit** : après un lot de base / RLS, et une fois à la fin de l'étape visible avant de proposer le push. Brief identique, `Rôle: audit`, `Notes:` = fichiers des rapports. `FIX FIRST` → défauts entiers en `Notes` d'un `dev` neuf (il vérifie que chacun est réel, corrige, écrit le reste en items), puis tests.
5. **Fin** : plus de case → un `dev` avec `Notes: finir` (Pending supprimé, `CLAUDE.md` conformes au code, section « État » à jour). Fonctionnalité suivante sans docs ni Pending → un `dev` écrit d'abord l'étape 3 de la porte (docs + Pending) ; l'orchestrateur tranche ses questions, puis boucle.

Commit : local, après chaque lot vert, message court en français nommant le lot. Section « État » du `CLAUDE.md` racine mise à jour par l'agent de fin ou par le skill `wrap-up` (contexte qui grossit, fin de phase, Félicien qui arrête).

## Demander à Félicien
L'orchestrateur tranche tout le reste. Une question (AskUserQuestion, groupées) seulement pour :
- contredire une décision du cahier ou de la maquette ;
- qui voit quoi (droits, photos, données personnelles) quand les docs ne le disent pas ;
- supprimer ou réécrire des données existantes en base, migration qui casse l'existant ;
- importer des données réelles (import vitrine) ;
- pousser sur `main` (= mise en ligne) : le proposer quand une étape visible est verte et auditée, avec ce qui change pour les utilisateurs. Après accord : `git fetch origin main`, push, puis un `dev` fait le test en ligne (Chromium, 360 px, `AI/Testing.md`) et la comparaison avec la maquette. Régression en ligne : lot de correction avant tout autre.

## Compte rendu
Par lot, une ligne : lot, statut, tests. À l'arrêt : ce qui est construit, décisions prises à la place de Félicien, ce qui l'attend (push, questions), commité / poussé ou non.
