# Checklists — pending

Goal: tout ce qu'il faut faire pour un événement (tâches comme achats), listé par thème, facile à lire, cocher, modifier et compléter ; des modèles génériques pour ne pas tout réinventer ; la fête de Noël 2026 organisée par Lucille sert de vitrine et de test.
Docs written: `cahier-des-charges.md` §5.2, 5.2 bis, 5.4, §6, §10, §12, §14 ; `AI/Architecture.md` (Événements et checklists) ; `js/CLAUDE.md` ; `css/CLAUDE.md` ; `supabase/CLAUDE.md` ; `tests/CLAUDE.md`. Depuis le 2026-12-10, ce Pending couvre toute la phase 1 de la maquette hors présence (navigation, accueil, Coup d'pouce, événements, checklist, modèles, Plus, popups).

## Base / Supabase
- [x] 0007 écrite, essayée (migration + test dans une transaction annulée : 96 lignes `ok`), appliquée le 2026-12-11 ; advisors : seul `is_bureau` s'ajoute aux « SECURITY DEFINER » attendus. Toutes les corrections de l'audit côté base y sont (droits par colonne, journal sans clé cassée, `on delete`, index, `offset_days`, « Vie de l'asso » unique, uid nul).
- [x] `supabase/migrations/0008_modeles_initiaux.sql` : modèles ci-dessous (validés, voir la section) + événement « Vie de l'asso » (type `asso`, sans date). Essayée (migration + `supabase/tests/0008_modeles_initiaux.sql` dans une transaction annulée : 7 `ok`), appliquée le 2026-12-11, test relancé après application : 7 `ok`.

## Corrections issues de l'audit du 2026-12-11 (côté page, restantes)
- [x] `data.js` : `.select()` après chaque update / delete, erreur si 0 ligne (une RLS qui refuse ne lève pas d'erreur) : `expectRows` (2026-12-11, `updateProfile` compris). Fichier séparé `data-checklists.js` ; invariant « seuls `data.js` / `data-*.js` parlent à Supabase » (`js/CLAUDE.md`, `AI/CodingStyle.md`).
- [ ] `item-edit.js` séparé de `checklist.js` (taille) : avec l'étape 4.
- [x] `nav.js` : appels paresseux (`init` en flèches), pas deux `const` globales de même nom ; bouton retour du téléphone : `history.pushState` / `popstate` sans changer l'adresse (fragment conservé), testé par `tests/navigation.py` (2026-12-11). Reste à vérifier à la main : lien de récupération réel sur téléphone.
- [x] `utils.js` : dates `AAAA-MM-JJ` découpées à la main (jamais `new Date('AAAA-MM-JJ')` ni `toISOString()`), test `tests/utils.py` vert (2026-12-11). Libellés : « Jour J », compte à rebours « Dans 93 jours » (maquette).
- [x] Étape 1 : `tests/inscription.py` et `tests/recuperation_mdp.py` adaptés (Plus avant `#btn-logout` / `#nav-account`).
- [ ] Les relancer (`--connexion`) avec `APE_TEST_*` : pas lancés le 2026-12-11 (variables absentes), `py_compile` seulement.
- [ ] `sw.js` : seulement `CACHE_VERSION` (la coquille ne met en cache ni CSS ni JS) ; `?v=` incrémenté à chaque poussée intermédiaire.
- [ ] Page : bouton « Supprimer » d'une tâche visible pour son auteur et le bureau seulement ; `confirm()` avant de supprimer une check-list ; états vides partout ; checklist rechargée à l'ouverture et au retour au premier plan (`visibilitychange`) ; 360 px : grille de la barre du bas selon le nombre d'onglets, titre coupé, badge court, pastille « Je m'en occupe » sous le texte.
- [x] (2026-12-11) `loadLastEdition(type, currentEvent?)` : dernier `start_date` (nuls à la fin), avec thèmes, autre que l'événement courant ; Historique : strictement antérieur.
- [ ] Bibliothèque : titre du thème gardé par défaut quand on l'enregistre comme modèle (fusion par titre).
- [ ] `tests/checklist.py` : modifier la date d'un événement « [TEST] » (échéances décalées), renommer / supprimer une check-list.
- Réponses de Félicien (2026-12-11) reportées dans le cahier §14, `supabase/`, `js/` CLAUDE.md et Architecture.

## Modèles initiaux (J-x ; validés le 2026-12-11 par l'orchestrateur sur délégation de Félicien, modifiables ensuite dans l'appli)
- **Décision et partenaire** : J-45 Recevoir la proposition, donner son avis au groupe · J-44 Sondage de disponibilités · J-40 Répondre au partenaire (date limite) · J-30 Réunion : menu, prix, meneurs · J-28 Relayer l'info aux familles (mot dans les cahiers, IME…)
- **Nourriture faite maison** : J-30 Décider le menu (sucré, salé) · J-14 Estimer les quantités (parts par plat × fréquentation) · J-13 Fixer une recette commune par plat (date limite des recettes) · J-13 Sondage « qui cuisine combien » · J-9 Répartir : chaque cuisinier fait 2 fois la même recette · J-9 Compléter avec le groupe de parents volontaires · J-9 Date limite de la liste de courses · J-8 Passer la commande groupée · J-3 Envoyer la recette à chaque cuisinier · J-1 Remettre à chaque cuisinier son sac d'ingrédients · J-1 Acheter les produits frais · J Récupérer les plats · J+1 Noter ventes et restes
- **Boissons** : J-14 Choisir boissons et fournisseur · J-21 Arrêté de débit de boissons à la mairie (si alcool) · J-8 Commander (négocier la reprise des non-ouverts) · J-6 Fixer les prix de vente · J-3 Gobelets, pailles, frigo · J+3 Rendre les non-ouverts, récupérer l'avoir
- **Matériel** : J-14 Lister le matériel et qui l'apporte · J-7 Vérifier l'électricité du lieu (rallonges, multiprises) · J-6 Nappes et décoration de table · J-3 Retrouver la boîte à dons · J-1 Déposer le matériel sur place
- **Caisse** : J-6 Affiches de prix · J-3 Préparer le ou les fonds de caisse · J Compter la caisse en fin d'événement · J+3 Déposer à la banque, remettre factures et tickets au trésorier
- **Bénévoles** : J-7 Sondage « mise en place / tenue du stand » · J-3 Répartir les postes (un par stand) · J-1 Désigner la personne responsable sur place (clés)
- **Communication** : J-30 Affiche et flyers · J-21 Mot aux familles dans les cahiers · J-21 Diffusion (groupes, commerçants, réseaux)
- **Rangement et bilan** : J Ranger au local · J+7 Bilan : chiffres, ce qui a marché, à prévoir la prochaine fois

## Code
- [ ] Lire `AI/CodingStyle.md`.
Ordre conseillé (chaque étape laisse une appli utilisable) :
- [x] 1. Socle visuel (fait le 2026-12-11, `?v=7`, sauf `tests/comptes.py` non lancé : voir la ligne dessous) : `css/variables.css` (palette de `css/CLAUDE.md`, versions sombres à dériver), `css/components.css`, `css/layout.css` (barre du haut, barre du bas), `css/popups.css`, `js/popups.js`, `js/nav.js` (`VIEWS`, retour, onglet actif), `js/plus.js` + `view-plus` ; « Mon compte » et « Comptes » déplacés dans Plus, vue « Comptes » au style de la maquette (fiche en feuille ; mêmes fonctions de `data.js`) ; `tests/comptes.py` adapté et vert.
- [ ] 1 bis. Lancer `tests/comptes.py` (comptes de test) : adapté à Plus et à la fiche en feuille, jamais exécuté (variables `APE_TEST_*` absentes).
- [x] 2. (fait le 2026-12-11, `?v=8`) `js/utils.js` : `addDays`, `dayOffset`, `formatOffset`, `formatShortDate`, `isOverdue`, compte à rebours (« dans 2 jours », « J-93 »).
  Lire: `js/utils.js` (11 lignes, seulement `escapeHtml` : ajouter les fonctions de date à la suite), `tests/CLAUDE.md` (test de `utils.js` : le faire dans Playwright en évaluant les fonctions dans la page, comme `tests/navigation.py`).
- [x] 3. (fait le 2026-12-11, `?v=9`) `js/data.js` + `js/data-checklists.js` : fonctions listées dans `js/CLAUDE.md` ; `tests/data.py` vert (faux client + syntaxe de chaque requête contre l'API, sans compte).
- [ ] 3 bis. Avec comptes de test (`APE_TEST_*`), vérifier sur de vraies lignes ce que `tests/data.py` ne voit pas (syntaxe seule) : alias `mine:item_assignees!inner` + filtre `mine.profile_id` de `loadMyItems` (les autres personnes restent dans `assignees`), filtre imbriqué `sections.events.status` de `loadOpenItems`, ordre imbriqué `referencedTable: 'sections.items'`, `profiles!done_by` → `done_by_name`. Couvert par `tests/checklist.py` (étape 4) : le lancer.
  Lire: `supabase/migrations/0007_checklists.sql` (tables, colonnes accordées, `apply_template`, `save_section_as_template`, `create_event`), `supabase/migrations/0008_modeles_initiaux.sql` (modèles et « Vie de l'asso » déjà en base : la page ne crée jamais « Vie de l'asso »).
- [ ] 4. `js/events.js`, `js/checklist.js`, `js/history.js`, `js/templates.js` ; vues `view-events`, `view-event`, `view-templates` ; `css/events.css`, `css/checklist.css`.
  Lire: `js/CLAUDE.md` (« Accès aux données » : formes rendues), `js/data-checklists.js` (`loadEvents`, `loadEventChecklist`, `loadEventLog`, `loadLastEdition(type, event)`, `saveItem`, `setItemDone`, `claimItem` / `unclaimItem`, `setItemAssignees`, `savePositions`, `loadLineLibrary`, `loadProfiles`, `loadTemplates`, `applyTemplate`, `saveSectionAsTemplate`), `js/utils.js` (`formatOffset`, `formatShortDate`, `formatCountdown`, `isOverdue`, `addDays`), `js/popups.js` (`openSheet`, `showThanks`, `showBye`, `showBravo`, `makeElement`, `makeButton`), `js/ui.js` (`showMessage`, `makeReorderBtns`, `syncReorderBtns`), `js/nav.js` (`VIEWS`, `TABS`), `js/plus.js` (ajouter « Modèles de check-lists »), `tests/navigation.py` (faux profil et fausses fonctions de données dans la page), `tests/data.py`.
- [ ] 5. `js/newevent.js` + `view-newevent`.
- [ ] 6. `js/pouce.js` + `view-pouce`, `css/pouce.css` ; `js/home.js` + `css/home.css`.
- [ ] `index.html` : nouveaux scripts et feuilles, `?v=7` partout ; `sw.js` : `CACHE_VERSION` + nouveaux fichiers dans la liste mise en cache.
- Hors de ce Pending (phases suivantes, cahier §14 « Découpage ») : cloche et rappels, onglets Présence / Créneaux / Dépenses, créneaux dans Coup d'pouce, résumé WhatsApp, « Agir pour ».

## Import vitrine (données réelles : jamais dans le dépôt)
- [ ] Après le 11/12 et le bilan : script SQL dans le scratchpad à partir de `../synthese/retours-evenements/2026-12-11_fete-de-noel.md` : événement « Fête de Noël 2026 » (2026-12-11, terminé), un thème par modèle appliqué, lignes concrètes (15 cakes, 54 œufs, nappe…), personnes en `other_people` (prénoms seulement ; comptes liés plus tard), tout coché, leçons de l'événement.
- [ ] Exécuter par MCP `execute_sql` après accord de Félicien ; vérifier dans l'appli.

## Vérifier
- [x] `supabase/tests/0007_checklists_rls.sql` tout `ok` (2026-12-11).
- [ ] `tests/checklist.py` vert (compte bureau de test ; données « [TEST] » supprimées).
- [ ] Test en ligne (Chromium, 360 px) : page de l'événement Noël lisible, ligne en retard visible, ajout / coche / édition.
- [ ] `tests/checklist.py` couvre aussi : création d'un événement « [TEST] » en reprenant un modèle (dates recalculées), prise d'une ligne depuis Coup d'pouce (popup Merci), retrait (popup, « Finalement, je reste »), coche + « Annuler », ligne d'un autre non cochable par un membre.
- [ ] Comparaison écran par écran avec la maquette à 390 px (captures Playwright).

## Notes de session
- 2026-12-11 (lot 3, données) : `data.js` garde client, auth, comptes et les outils communs (`runQuery`, `expectRows(query, n = 1)`, `pickFields`, `translateError`, `loadOwnId`, `callRpc`) ; tout le reste dans `data-checklists.js` (≈ 230 lignes). Choix :
  - `saveEvent(event)` modifie seulement (création = `createEvent`) ; `saveX(objet)` insère sans `id`, modifie sinon, n'envoie que les colonnes accordées présentes dans l'objet (`''` → `null`) : la vue peut passer l'objet lu, les champs calculés (`assignees`, `itemCount`…) ne partent pas.
  - `loadEventChecklist(id)` rend l'événement lui-même avec ses check-lists (pas de `loadEvent` à part) : en-tête, chiffres et onglets depuis une seule lecture.
  - `loadLastEdition(type, currentEvent?)` : « avec thèmes » compris comme « rend ses check-lists et tâches », pas comme « seulement un événement qui en a » ; Historique : passer l'événement courant.
  - `loadMyItems` rend tout (faites comprises, événements terminés compris) : `home.js` / `pouce.js` filtrent (`event.status`, `done`).
  - `loadLineLibrary` rend aussi `details` et `offset_days` (le J-x du modèle d'abord) : l'ajout en un toucher peut les reprendre.
  - Erreurs : 42501, 23502, 23505, 23514 traduites (`DATABASE_ERROR_MESSAGES`) ; « 0 ligne touchée » → « Action refusée, ou élément supprimé entre-temps : recharge la page. » ; supprimer « Vie de l'asso » (0009) tombe dans ce cas : ne pas afficher le bouton.
  - `?v=9`, `CACHE_VERSION = 9`. `tests/data.py` : 31 contrôles de logique + 33 requêtes refusées par la base (42501) + aucune erreur JS ; `navigation.py` (31) et `utils.py` toujours verts.
- 2026-12-11 (lot 1, socle visuel) : fait `variables.css` (palette + sombre dérivé), `components.css`, `popups.css`, `layout.css`, `admin.css` ; `popups.js`, `plus.js`, `nav.js` (`VIEWS`, onglets construits depuis `TABS` et affichés seulement si `view-xxx` existe : pouce et events apparaîtront seuls quand leurs sections seront dans `index.html`), `describeRole` dans `account.js` ; vue Comptes en lignes + fiche en feuille (`admin.js`) ; `?v=7` et `CACHE_VERSION = 7` ; `tests/navigation.py` (31 vérifications vertes, sans compte). Non fait / à savoir :
  - maquette non relue (artefact non ouvert) : rendu fidèle aux docs `css/` et `js/`, pas comparé écran par écran (item « Comparaison » plus bas) ;
  - `showThanks(lignes, onMine?)`, `showBye(lignes, onStay)`, `showBravo(onUndo)` prennent des lignes de texte, pas d'objet ; `.toast` abandonné (aucun usage) ; compteur rouge et pastille de Coup d'pouce : classes CSS prêtes (`.tabbar-btn--pouce`, `.tabbar-btn__count`), le compteur sera posé par `pouce.js` / `home.js` ;
  - « Modèles de check-lists » n'est pas encore dans le menu de Plus (ajouter avec `templates.js`) ; la carte « Espace admin » compte les comptes en attente via `loadAccounts()` ;
  - retour de la barre du haut = `showView(parent)` (ajoute une entrée d'historique) ; l'accueil n'est qu'un message provisoire (étape 6) ;
  - le message d'erreur d'une action de la fiche s'affiche dans la vue (la fiche se ferme).
- 2026-12-11 (lot 0008) : en base, 8 modèles (`position` 0-7 dans l'ordre de la section « Modèles initiaux ») et 41 étapes, `position` des étapes = ordre par J-x (Boissons : l'arrêté J-21 passe avant « Choisir » J-14), `details` et `description` nuls, `created_by` nul (inséré sans `auth.uid()`). « Vie de l'asso » : `start_date` nul, statut `a_venir`, une ligne `cree` au journal avec `actor_id` / `actor_name` nuls (la page doit afficher un journal sans auteur). `tests/0007_checklists_rls.sql` reste compatible (il accepte une « Vie de l'asso » existante ; ses comptages sont filtrés sur les données [TEST]).
- 2026-12-10 : écrans de la maquette reportés dans les docs (`js/`, `css/`, `supabase/` CLAUDE.md, Architecture, cahier §5.5, §6, §14 « Découpage »). Choix de l'agent **validés par Félicien le 2026-12-11** (cahier §14) :
  1. Découpage par phase (cahier §14) : la cloche, les rappels et les onglets Présence / Créneaux / Dépenses n'apparaissent qu'à leur phase.
  2. Les listes (thèmes) sont créées par le bureau, comme dans la maquette ; un membre ajoute seulement des lignes (le cahier §3 disait « créer des listes »).
  3. Bibliothèque de lignes et Coup d'pouce sans table dédiée (calculés depuis les lignes existantes).
  4. Événement « date à fixer » (la maquette l'accepte, ex. kermesse) : sans date, pas de J-x. Proposition : date facultative, lignes reprises « sans date », échéances à poser ensuite à la main. Alternative : date obligatoire.
  5. La maquette contient deux créations d'événement (ancienne feuille courte et page complète) : seule la page complète est retenue (cahier §14).
- Maquette à 390 px, appli testée à 360 px : vérifier les rangées serrées (barre du bas à 5 onglets, onglets d'un événement).
- 2026-12-09 : **la maquette est la référence** (cahier §14) : écrans à reporter ici avant le code (voir `AI/Pending/Maquette.md`). Désigner un autre compte et cocher une ligne confiée à d'autres = actions « Admin » → `is_admin()`, pas `is_bureau()` ; un membre coche ses lignes ou une ligne libre. Le reste « à la place de » passe par le mode « Agir pour » (cahier §14), à concevoir à part.
- 2026-12-09 (session « Gestion des comptes ») : 0004 et 0005 déjà prises et appliquées (`0004_gestion_comptes`, `0005_droits_par_defaut`), `?v=6` aussi : checklists renumérotées en 0007 / 0008 (0006 = `0006_creation_par_admin`) et `?v=7`. Depuis 0005, aucune table ni fonction n'a de droit implicite : `grant` explicites obligatoires (`supabase/CLAUDE.md`). `is_bureau()` reste à créer ici.
- 2026-12-09 : choix faits par l'agent (validés avec le plan le 2026-12-11) : statuts réduits à fait / pas fait (pas de « bloqué », pas de priorité) ; « qui » = comptes + prénoms libres (`other_people`) pour les personnes sans compte ; un membre modifie le texte de toute ligne, ne coche que les siennes ou les libres (règle à jour : `supabase/CLAUDE.md`), ne désigne que lui-même ; « Mes lignes » sur l'accueil ; impression et champs de courses en phase 2.
- 2026-12-11 (lot 2) : `utils.js` ajoute aussi `todayString()` (date locale) et `formatCountdown(eventDate, today = todayString())` (« Jour J », « Dans 93 jours », « Dans 1 jour », « Il y a 2 jours »). `isOverdue(item)` lit `item.done` et `item.due_date`. `formatShortDate` : « mar. 8 déc. ». `tests/utils.py` évalue les fonctions dans la page sous 3 fuseaux (sans compte). Libellé « J-93 » du lot = `formatOffset(-93)`.
