# À faire et Coup d'pouce — pending

Goal: retrouver tout de suite ce qui reste à faire (onglet « À faire » de l'événement) et où aider (Coup d'pouce = tout ce qui attend quelqu'un, mis en avant dès l'accueil) ; retours des tests à la main de Félicien, 2026-12-14.
Docs written: `js/CLAUDE.md` (table, Accès aux données, Accueil, Coup d'pouce, Événements, « À faire »), `css/CLAUDE.md` (home.css, checklist.css), `AI/Architecture.md`, `cahier-des-charges.md` (§5.2 Vues, §14 « Décidé le 2026-12-14 »).

## Code (à implémenter)
- [x] `js/data-checklists.js` — `loadOpenItems` : événements non annulés (`status <> 'annule'`) au lieu de `OPEN_EVENT_STATUSES` ; garder la constante si elle sert ailleurs (grep).
- [x] `js/todo.js` (nouveau) — `renderTodo(panel, event)` : ordre et bloc « Faites (n) » selon `js/CLAUDE.md` § « À faire ».
- [x] `js/events.js` — `EVENT_TABS` : `todo` « À faire » en premier, `checklist` libellé « Check-lists » ; `currentEventTab = 'todo'` par défaut et à l'ouverture d'un événement (ligne ~129) ; `renderEventPanel` branche `todo`.
- [x] `js/item-edit.js` / `js/checklist.js` — `buildItem` : nom de la check-list dans `.item__meta` quand on est dans À faire (paramètre ou `currentEventTab`) ; `refreshSection` : réaffiche tout le panneau si l'onglet est `todo`.
- [x] `js/home.js` — bloc « À prendre en priorité » (3 premières de `openItems`, `.home-take`), bouton « Je m'en occupe » → `takeItem` (pouce.js) puis `initHome()` ; texte → `openItemDetail`.
- [x] `css/checklist.css`, `css/home.css` — `.todo-list`, `.item__section`, bloc « Faites », `.home-take`.
- [x] Thème sombre (capture de Félicien, 2026-12-14) : titres des cartes d'événement noirs sur fond sombre. Cause : `.event-card` est un `<button>`, qui n'hérite pas de la couleur du texte. `css/reset.css` : `button, input, textarea, select { color: inherit; font: inherit; }` ; puis repasser les vues en sombre (captures Playwright `color_scheme='dark'`) et retirer les `color: inherit` devenus inutiles. Entrée dans `TroobleshootingLogs.md`.
- [x] Ponctuation : espace insécable avant `!`, `?`, `:`, `;` dans les textes de l'écran (« merci\u00a0! » passait seul à la ligne sur l'accueil) ; règle dans `AI/CodingStyle.md`.
- [x] `index.html` — `<script src="js/todo.js?v=N">` après `checklist.js` ; `?v=` 18 → 19 partout ; `sw.js` : `CACHE_VERSION` (+ `todo.js` dans la liste mise en cache si elle existe).

## Vérifier
- [x] `tests/data.py` : filtre Coup d'pouce (ligne d'un événement terminé proposée, d'un annulé non) ; syntaxe de la requête modifiée.
- [x] `tests/pouce.py` : accueil « À prendre en priorité » (3 max, prendre en direct + Merci, bloc absent si vide).
- [x] Ajouté à `tests/events_ui.py` : onglet À faire par défaut, ordre (retard, échéance, sans date), nom de check-list, cocher → passe dans « Faites (n) », Annuler (« Tout est fait » non testé) ; ligne de `tests/CLAUDE.md` à jour.
- [x] `tests/checklist.py` : `open_event` passe sur « Check-lists ».
- [ ] `python tests/checklist.py --admin MAIL --bureau MAIL --membre MAIL` puis même commande avec `--en-ligne` (v19 en ligne) : pas lancé le 2026-12-14, `APE_TEST_PASSWORD` absent de la session (à demander à Félicien ; comptes « [TEST] » Adèle admin, Bruno bureau, Maya membre, e-mails en base).
- [ ] Sur la vraie base : « Noter ventes et restes » et « Bilan » (Noël, terminé) apparaissent dans Coup d'pouce et sur l'accueil.
- [ ] Test à la main de Félicien sur la v19 en ligne (poussée le 2026-12-14, `aad6755`), thème sombre compris : accueil (« 2 tâches attendent quelqu'un », bloc « À prendre en priorité »), cartes d'événement lisibles, Noël ouvert sur « À faire » (2 tâches, « Faites (38) » replié), bandeau de Coup d'pouce lisible.

## Notes de session
- Cause du « Coup d'pouce vide » vu par Félicien : seules tâches non faites = les 2 de Noël, importé « terminé » ; l'ancienne règle cachait les événements terminés.
- « Tâches en cours sur l'accueil » : déjà là (« Mes coups de pouce en cours ») ; compris comme : les tâches à prendre se prennent en direct depuis l'accueil. Question posée à Félicien, pas de réponse : à confirmer avec ses retours.
- Captures clair / sombre : script jetable du scratchpad (perdu au /clear) ; refaire avec Playwright `color_scheme='dark'` + FAKES de `tests/events_ui.py` et `tests/pouce.py`.
- 2026-12-14 : codé ; tests sans compte verts (utils 45, navigation 32, events_ui 63, newevent 21, pouce 30, data 68) ; captures 360 px clair / sombre de toutes les vues regardées : en plus des titres, bandeau « Personne ne s'en occupe encore », pastille « à désigner » et icône du bouton Coup d'pouce illisibles en sombre → jeton `--orange-bg-text`.
