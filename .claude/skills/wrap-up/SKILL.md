---
name: wrap-up
description: Arrêter proprement la tâche en cours, prêt pour /clear. Finir les petites choses en cours, laisser le code cohérent, écrire dans le Pending et les docs tout ce que seule cette conversation sait, puis donner la phrase de reprise. À utiliser quand Félicien dit « wrap-up », « on s'arrête là », « range tout », « prépare un clear », « je veux te relancer de zéro ». Argument : nom du Pending (optionnel) ou ce qu'il faut finir d'abord.
---

# Wrap-up

But : après `/clear`, un agent neuf à qui Félicien dit « Continue l'app » reprend sans rien perdre ni refaire. Il lit `CLAUDE.md` (section « État », « Prochaine étape ») puis le Pending. Aucun travail nouveau ne commence ici.

## 1. Arrêter
- Travail en arrière-plan de cette conversation (tests Playwright, serveur `http.server`, agents) : presque fini → attendre son résultat ; sinon l'arrêter. Le résultat, ou « arrêté, pas lancé », va dans le Pending.
- Fermer seulement ce que cette conversation a ouvert (serveur local sur 8081-8083, navigateur headless). Jamais une fenêtre de Félicien.

## 2. Finir ou garer
Lister ce qui est ouvert : la modification en cours, les demandes de Félicien pas encore faites, les cases non cochées.
- **Finir** : quelques lignes, sans décision ni fichier nouveau à explorer ; et tout ce qui laisse l'appli cassée (fonction appelée mais pas définie, élément HTML manquant, `?v=` pas incrémenté partout).
- **Garer** : tout le reste, en item du Pending. Ne jamais annuler du travail pour avoir un état propre sans demander.

Peu de tokens : le but est un code cohérent, pas prouvé.
- `css/` ou `js/` touché → même `?v=N` partout dans `index.html` (`grep -o "?v=[0-9]*" index.html | sort | uniq -c`) et `CACHE_VERSION` de `sw.js` à jour.
- Pas de test lancé ici, pas d'agent. Code changé depuis le dernier test vert → la commande du test va, non cochée, dans `## Vérifier` du Pending.

## 3. Écrire
Modèle et règles du Pending : `AI/Pending/README.md`. Comparer avec `git status` et `git diff`, pas avec la mémoire de la conversation. Les autres changements de l'arbre appartiennent à Félicien ou à une autre session : ne pas les toucher.

**Pending** (l'argument, sinon celui de cette conversation) :
- Aucun, et du travail reste → le créer. Aucun, et rien ne reste → rien. Tout fait → le supprimer.
- Cocher ce qui est fait, vérifié dans le code. Item à moitié fait → le couper : la partie faite cochée, le reste en nouvel item.
- Items restants dans l'ordre de réalisation, chacun faisable sans cette conversation : fichier, fonction, ce qu'elle doit faire, valeurs données par Félicien.
- **Réglages à la main pour Félicien** : instructions complètes (lien du tableau de bord, chemin exact des menus, valeur exacte à coller, bouton final).
- `## Notes de session` : ce que seule la conversation sait. Décisions prises et pourquoi, essais ratés et pourquoi, cause trouvée d'un problème ouvert, questions en attente de Félicien.
- `## Vérifier` : la commande de test de la fonctionnalité (`python tests/<parcours>.py`), cochée seulement si elle est passée sur le code tel qu'il est. Échec connu noté à côté. Ce qui manque pour la lancer (variables `APE_TEST_*`, compte de test, réglage Supabase) : écrit, sans la valeur.
- `Docs written` liste chaque `CLAUDE.md` / `AI/*.md` dont le travail restant dépend.
- **Jamais** dans le Pending ni ailleurs dans le dépôt (public) : code d'invitation, mot de passe, e-mail réel, clé autre que l'anon. Écrire « à demander à Félicien ».

**`CLAUDE.md` racine, section « État »** : ce qui est fait, ce qui reste, et la **Prochaine étape** (le Pending à reprendre, ou la phase du cahier §10). C'est par là que « Continue l'app » repart.

**Docs** : un fait durable appris ou une conception changée pendant la session → son fichier (tableau « Où va un fait » du `CLAUDE.md` racine) ; une panne et sa cause → `TroobleshootingLogs.md`. Un `CLAUDE.md` qui ne décrit plus le code ou le plan → corrigé.

**Plusieurs fonctionnalités dans la conversation** : un Pending chacune.

**Git** : commit et push directement sur `main` (règle Git du `CLAUDE.md`) seulement si Félicien l'a demandé dans cette conversation ou en argument. Sinon, dire ce qui n'est pas commité.

## Compte rendu
Court, en français :
- **Fini** maintenant, une ligne chacun.
- **Reste**, une ligne chacun, la prochaine étape d'abord.
- **État** : tests lancés et résultat, ou « pas lancé, dans le Pending » ; commité / poussé ou non.
- **À décider ou à faire par Félicien** : questions ouvertes et réglages à la main, aussi dans le Pending.
- Dernière ligne : `Prêt pour /clear. Reprise : « Continue l'app »` (prochaine étape : `<Pending ou phase>`). Rien ne reste → `Prêt pour /clear. Rien en cours.` Quelque chose bloque → le dire à la place.
