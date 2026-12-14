# js/

Scripts classiques chargés par `index.html` (ordre : config, utils, ui, popups, data, data-checklists, auth, nav, account, admin, events, item-edit, checklist, todo, history, templates, newevent, pouce, home, plus, app) (avec `?v=N`). Fonctions globales, pas de modules ES.

| Fichier | Rôle |
|---|---|
| `config.js` | URL + clé publique Supabase |
| `utils.js` | Fonctions pures : `escapeHtml`, `addDays`, `dayOffset(date, eventDate)` (→ -3), `formatOffset(n)` (→ « J-3 », « J », « J+1 »), `formatShortDate` (« mar. 8 déc. »), `isOverdue(item)` (`done`, `due_date`), `todayString()` (date locale), `formatCountdown(eventDate)` (« Jour J », « Dans 93 jours »). Dates `AAAA-MM-JJ` découpées à la main, jamais `new Date('AAAA-MM-JJ')` ni `toISOString()` |
| `ui.js` | Helpers DOM partagés : `showMessage`, `makeReorderBtns`, `syncReorderBtns`, `setReorderDisabled`, `isAdmin()` / `isBureau()` (affichage seulement), `makeField(libellé, champ)` (`<label for>`), `makeConfirmedAction(libellé, question, confirmation, action)` (confirmation en place), `makeOffsetEditor(offset, libellé, onChange)` (−1 j / +1 j / Sans date), `makeTabs(conteneur, onglets, actif, onSelect)`, `makeCheckbox(libellé, état, onToggle)` (état true / false / 'mixed'), `makeAddForm(placeholder, libellé, onAdd(texte))` (champ + ➕), `makeEventCard(événement, étiquette?)` (carte de la liste et de l'accueil) |
| `data.js` | Accès à Supabase (avec `data-*.js`) : `initData()`, outils communs (voir « Accès aux données »), auth (`signIn`, `signUp`, `signOut`, `loadOwnProfile`, `requestPasswordReset`, `updatePassword`, `isPasswordRecoveryLink`), comptes (« Gestion des comptes ») |
| `data-checklists.js` | Événements, check-lists, tâches, modèles (voir « Accès aux données ») |
| `auth.js` | Connexion par e-mail, inscription (prénom, e-mail, mot de passe, code), déconnexion, `currentProfile`, mot de passe oublié / nouveau mot de passe |
| `nav.js` | `VIEWS`, `showView(name, param)`, barre du haut, barre du bas, retour et `popstate` (voir « Navigation ») |
| `popups.js` | `openSheet(titre, ...nœuds)` (renvoie le corps), `closeSheet`, `showThanks(lignes, onMine?)`, `showBye(lignes, onStay)`, `showBravo(onUndo)` ; helpers `makeElement`, `makeButton` |
| `home.js` | Accueil (voir « Accueil ») |
| `pouce.js` | Vue `pouce` : onglets « À prendre » / « Mes coups de pouce » ; `showView('pouce', 'mine')` ouvre le second (défaut : `take`) |
| `events.js` | Vue `events` (cartes) et vue `event` : en-tête, chiffres (`renderEventStats`), onglets, feuille « Modifier l'événement », `reloadEvent()` (à l'ouverture et au retour au premier plan) ; état `currentEvent`, `currentEventTab` ; `EVENT_TYPE_LABELS` |
| `newevent.js` | Vue `newevent` : page « Nouvel événement » (bureau / admin) |
| `checklist.js` | Onglet Check-lists : `renderChecklist`, carte d'un thème (`buildSectionCard`, `refreshSection(section)` remplace la carte et les chiffres), ajout de tâche, bibliothèque, renommer / supprimer / modèle, feuille « Ajouter une check-list » ; état `openItemId`, `collapsedSectionIds` |
| `item-edit.js` | Une tâche : ligne fermée (`buildItem`), droits d'affichage (`canCheckItem`…), cocher, prendre / rendre, éditeur en place (`saveItemFields` pose les champs avant l'attente ; `findCurrentItem(id)` retrouve la tâche après un rechargement), feuille « Qui s'en occupe… » ; messages dans `#event-error` |
| `todo.js` | Onglet « À faire » d'un événement : `renderTodo(panel, event)` (voir « À faire ») |
| `history.js` | Onglet Historique d'un événement : leçons, leçons de la dernière édition, journal |
| `templates.js` | Vue `templates` (« Modèles de check-lists ») : lecture pour tous ; bureau / admin : renommer, créer, supprimer un modèle, éditer ses étapes en place (texte, détails, J-x −1 j / +1 j / Sans date, tri par J-x), ajouter / supprimer une étape |
| `plus.js` | Vue `plus` : carte du compte (initiale, prénom, rôle), menu (Mon compte, Modèles de check-lists, Se déconnecter), carte « Espace admin » avec compteur des comptes en attente |
| `account.js` | Vue « Mon compte » : prénom (modifiable), rôle, trésorier, lien « Changer mon mot de passe » ; `ROLE_LABELS` et `describeRole(profile)` (« Administrateur · trésorier », utilisés par la barre du haut, Plus et `admin.js`) |
| `admin.js` | Vue « Comptes » (admin) : en attente, liste des comptes → fiche d'un compte (feuille), création, code d'invitation, journal |
| `app.js` | Point d'entrée : branche les formulaires, service worker, première vue |

## Accès aux données
- Seuls `data.js` et `data-*.js` appellent Supabase (`db`). Lecture : `runQuery(query)` (données, ou erreur traduite : `DATABASE_ERROR_MESSAGES`, messages de nos triggers / RPC gardés). Update / delete : `expectRows(query, n = 1)` ajoute `.select()` et lève une erreur si le nombre de lignes touchées diffère (une RLS qui refuse ne lève rien, elle ne touche aucune ligne). Écriture : `pickFields(objet, colonnes)` n'envoie que les colonnes accordées (une autre = « permission denied »), `''` → `null`.
- `saveX(objet)` : insère sans `id`, modifie sinon (seulement les champs présents) ; renvoie la ligne. `deleteX(id)`. `saveEvent` modifie seulement (création : `createEvent`) ; « Vie de l'asso » : la vue n'envoie que nom et lieu (0009 refuse le reste et la suppression).
- Lectures, formes rendues :
  - `loadEvents()` : par date (sans date à la fin), + `itemCount`, `doneCount`, `overdueCount`.
  - `loadEventChecklist(id)` : l'événement + `sections[].items[]` rangés par position ; chaque tâche + `assignees: [{id, firstname}]`, `done_by_name`.
  - `loadLastEdition(type, currentEvent?)` : même type, la plus récente (sans date à la fin), avec `sections[].items[]` (sans personnes), ou `null` ; avec `currentEvent` (Historique) : un autre événement, strictement antérieur s'il a une date.
  - `loadMyItems()` (mes tâches, faites comprises, tous événements : la vue filtre) et `loadOpenItems()` (Coup d'pouce, déjà filtré : non faites, événements non annulés (terminés compris), à personne ou ouvertes à tous sans moi) : tâches + `assignees`, `section_title`, `event: {id, title, type, start_date, status}`, par échéance (sans date à la fin).
  - `loadLineLibrary(titres)` → `{titre: [{text, details, offset_days}]}` : textes uniques, modèle de même titre d'abord ; la vue retire ceux déjà sur la carte.
  - `loadEventLog(id)` (plus récent d'abord ; `actor_name` nul = geste sans compte), `loadProfiles()` (`id`, `firstname` des comptes validés), `loadTemplates()` (+ `template_items` rangées).
- Gestes : `createEvent(event, sections)`, `applyTemplate(eventId, templateId)`, `saveSectionAsTemplate(sectionId, title)` (RPC, renvoient un id) ; `setItemDone(id, done)` (renvoie la ligne : `done_by`, `done_at`) ; `claimItem(id)` / `unclaimItem(id)` (mon compte, `loadOwnId()`) ; `setItemAssignees(id, profileIds, otherPeople)` (admin : remplace ; `other_people` écrit d'abord, la garde refuse un non-admin avant tout changement) ; `savePositions(table, ids)` (sections, items, templates, template_items ; position = rang).

## Référence visuelle
La maquette interactive validée (hors dépôt, lien dans `AI/Pending/Maquette.md` tant qu'il existe) fixe écrans, parcours et textes. Ce fichier en garde la structure ; les libellés exacts sont dans le code. Comptes et mot de passe : le code fait foi.

## Navigation
- **Barre du bas**, 5 onglets : Accueil · Coup d'pouce (pastille orange, compteur rouge des lignes à prendre) · Événements · Dépenses · Plus. Onglet courant : `aria-current="page"`. Un onglet dont la vue n'est pas livrée n'est pas affiché (Dépenses arrive en phase 2).
- **Barre du haut** : flèche retour (vues filles) · titre de la vue (page `event` : titre de l'événement) · badge du rôle (`ROLE_LABELS`, « Administrateur · trésorier » si les deux).
- `VIEWS` (dans `nav.js`) : par vue, `title`, `parent` (cible de la flèche retour), `tab` (onglet allumé), `init` (appelé à chaque affichage, par une flèche : les fonctions des vues sont cherchées à l'appel, l'ordre des scripts n'importe pas), `bare` (connexion, inscription, mot de passe : sans barres). Les onglets sont construits depuis `TABS` : seuls ceux dont `view-xxx` existe s'affichent.
- Historique : un état `{view, param}` par vue (`history.pushState` sans changer l'adresse, le fragment `type=recovery` reste intact) ; `popstate` réaffiche la vue, mais renvoie vers `home` une vue `bare` une fois connecté, vers `login` une vue privée une fois déconnecté.
- Vues racines : `home`, `pouce`, `events`, `plus`. Vues filles et retour : `event` → `events` ; `newevent` → `events` ; `templates`, `account`, `admin` → `plus`.
- Les deux barres visibles seulement avec `currentProfile` (compte validé entré par `enterWith`).
- Ajouter une vue : `<section id="view-xxx" class="view">` dans `index.html` + `js/xxx.js` (fonction `initXxx(param)`) + entrée dans `VIEWS` de `nav.js` (titre, parent, onglet actif). Même numéro `?v=` pour le nouveau script.
- Plus : Mon compte · Modèles de check-lists · Se déconnecter ; carte violette « Espace admin » (compteur des comptes en attente) pour les admins seulement.

## Accueil
Dans l'ordre : « Bonjour <prénom> » + date du jour · gros bouton orange « Coup d'pouce » (« 3 tâches attendent quelqu'un ») · **« À prendre en priorité »** : les 3 premières de `loadOpenItems()` (déjà les plus urgentes), ligne compacte (texte, événement · échéance, pastille « en retard ») + bouton « Je m'en occupe » direct (`takeItem` de `pouce.js` : popup Merci, puis accueil réaffiché) ; toucher le texte ouvre le détail (`openItemDetail`) ; lien « Tout voir dans Coup d'pouce › » ; bloc absent s'il n'y a rien · carte du prochain événement (compte à rebours, titre, date, barre d'avancement, « x en retard ») qui ouvre sa page · « Mes coups de pouce en cours » (mes lignes non faites des événements non annulés, en retard d'abord ; case à cocher ; toucher le texte ouvre l'événement) + lien « Tous mes coups de pouce, finalisés compris › » (→ `pouce`, onglet « Mes coups de pouce »).

## Coup d'pouce
- Coup d'pouce = **la page pour savoir où aider** : tout ce qui attend quelqu'un, tâches maintenant, créneaux incomplets en phase 3 (même onglet « À prendre », même geste « Je m'en occupe »).
- **À prendre** : lignes non faites des événements non annulés (terminés compris : une tâche non faite ne disparaît jamais ; « Vie de l'asso » comprise), sans personne (ni compte ni `other_people`), ou « ouvertes à tous » où je ne suis pas ; groupées par événement, les plus urgentes d'abord. Carte : pastille « Ouvert à tous · 2 participants », texte, liste, échéance, « Lire le détail › » (feuille : événement, pour quand, qui, « Comment faire » = détails) et bouton « Je m'en occupe » (« Je participe aussi » si ouverte à tous).
- Prendre une ligne (Coup d'pouce ou accueil) → `takeItem(item, idDuMessage, onTaken)` → `claimItem` → popup « Merci <prénom> ! » (résumé de la ligne, boutons « Mes coups de pouce » et « Super ! »).
- **Mes coups de pouce** : bandeau vert avec rond blanc du nombre finalisé ; onglets sur piste orange, actif brun (`.tabs--orange`) ; carte à prendre : corps (« Lire le détail ») + pied séparé avec le bouton orange ; « En cours » (non faites, événements non annulés ; boutons « C'est fait » et « Me retirer ») ; « Finalisés » (cartes vertes : fait le…).
- « Me retirer » → `unclaimItem` → popup « C'est noté, à une prochaine fois ! » avec « Finalement, je reste » (reprend la ligne) et « D'accord ».

## Événements
- Vue `events` : bouton pointillé « Nouvel événement » (bureau / admin) ; une carte par événement, à venir d'abord : titre, pastille compte à rebours (orange à 7 jours ou moins), date · lieu, barre d'avancement, « 5/12 faites », « 2 en retard ».
- Événement ouvert = statut ni « terminé » ni « annulé » ; le bureau le passe à « terminé » (feuille « Modifier l'événement »). Les cartes : ouverts d'abord (par date, sans date à la fin), puis terminés. « Vie de l'asso » (type `asso`, sans date) : événement permanent pour les tâches hors événement (chéquier, assurance, subventions).
- Vue `event` : date · lieu, compte à rebours ; bouton « Modifier » (bureau / admin) → feuille « Modifier l'événement » : titre, type, date, heure, lieu, statut (à venir, en cours, terminé, annulé), « Supprimer l'événement » (confirmation en place, `deleteEvent`) ; pour « Vie de l'asso » : nom et lieu seulement ; changer la date recalcule les échéances (base) ; en-tête sans carte (date · lieu, compte à rebours bleu, bouton pilule « ✎ Modifier l'événement »), grille de 3 cartes chiffres alignées à gauche (tâches à faire + « dont n en retard » ; places bénévoles libres et total des dépenses arrivent avec leur phase) ; onglets : À faire · Check-lists · Historique, puis Présence, Créneaux, Dépenses à leur livraison (ordre final : À faire, Check-lists, Présence, Créneaux, Dépenses, Historique) ; « À faire » ouvert par défaut à chaque ouverture d'un événement.
- Onglet Historique : « Leçons de cette édition » (zone de texte pour le bureau, texte pour les autres ; `events.lessons`) ; « Leçons de <dernière édition du même type> » ; « Journal » (`loadEventLog` : qui a coché, pris, s'est retiré, a été désigné « par X (admin) »).

## Nouvel événement (page complète)
1. « L'événement » : type, nom (défaut : libellé du type), date, heure, lieu.
2. « Leçons de la dernière fois » du même type, s'il y en a.
3. « Que reprendre ? » : onglets « Dernière édition » (`loadLastEdition(type)` ; coché en entier par défaut) / « Modèles » (rien de coché par défaut). Carte par thème : case à trois états (tout / partiel / rien), dépliable pour cocher ligne par ligne ; chaque ligne montre « J-13 · ven. 27 févr. » recalculé depuis la date saisie ; « Tout cocher » / « Tout décocher ».
- Bandeau collant en bas : « 17 tâches dans 6 check-lists » + « Créer l'événement ».
- Création : les thèmes de même titre (dernière édition + modèles) fusionnent côté page, puis **un seul appel** `createEvent(event, sections)` ; ouverture de la page du nouvel événement.
- Changer de type recharge la dernière édition et remet la sélection par défaut.

## À faire (onglet par défaut d'un événement)
- Toutes les lignes non faites de `currentEvent.sections`, à plat : en retard d'abord, puis par `due_date`, sans date à la fin ; à date égale, ordre des thèmes puis `position`. Aucune lecture de plus : même `currentEvent` que l'onglet Check-lists.
- Chaque ligne = `buildItem(item, section)` (mêmes gestes, mêmes droits, même éditeur en place) + nom de sa check-list en petit dans `.item__meta`.
- En bas : « Faites (n) » replié par défaut (`<details>`), mêmes lignes, ordre des thèmes ; état ouvert gardé le temps de la visite.
- Rien à faire : « Tout est fait 🎉 » (`.empty`). Pas d'ajout de tâche ici (il faut choisir une check-list : onglet Check-lists).
- Après un geste, `refreshSection(section)` réaffiche le panneau courant : la carte du thème dans Check-lists, tout le panneau dans À faire (une ligne cochée descend dans « Faites »).

## Checklists (événement → thèmes → lignes)
- Onglet Check-lists : une carte par thème (`sections`, ordre `position`) ; en-tête touchable qui replie / déplie : titre, pastille rouge « 2 en retard », compteur « 3/12 », flèche. État replié gardé en mémoire le temps de la visite.
- Ligne fermée, aérée : case à cocher (cible 44 px) · texte · puces des prénoms (comptes puis `other_people` ; « à désigner » sinon) et échéance « J-3 · mar. 8 déc. ». Classe `item--overdue` si `isOverdue`, `item--done` si faite. Prénom en bleu si c'est moi ; sans personne : pastille orange pointillée « à désigner » ; ouverte à tous : pastille bleue « ouvert à tous ». Sans personne, ou ouverte à tous sans moi : pastille « Je m'en occupe » à droite de la ligne.
- **Qui coche** : moi si la ligne m'est confiée ou n'est à personne ; un admin, toutes (c'est le geste « cocher pour quelqu'un ») ; sinon message « Seuls X ou un administrateur peuvent cocher cette tâche ». Case grisée quand je ne peux pas.
- Cocher = mise à jour optimiste puis `setItemDone` + `showBravo` (« Bravo ! », coche animée, confettis, bouton « Annuler » quelques secondes) ; en cas d'erreur, la case revient et `showMessage` explique.
- Toucher le texte ouvre la ligne en place (une seule ouverte à la fois) : Texte · Échéance (− / + d'un jour, libellé « J-3 · mar. 8 déc. », « Sans date ») · Détails (le « comment ») · « fait par X le… » si cochée · boutons : « Je m'en occupe aussi » (tâche ouverte à tous seulement) / « Je ne m'en occupe plus » (→ popup d'au revoir), « Qui s'en occupe… » (**admin**, style violet « Admin » : feuille avec les comptes à cocher + prénom d'une personne sans compte), « Ouvert à tous » (bureau / admin, bouton à bascule), ↑↓ (`makeReorderBtns`), Supprimer (auteur de la tâche ou bureau / admin seulement), Fermer. Enregistrement à la sortie du champ ; Échap referme sans enregistrer.
- Mise en page : la pastille « Je m'en occupe » passe à la ligne quand la place manque (`.item` en `flex-wrap`, `.item__main` base 100 px) ; la case n'est jamais `disabled` (`aria-disabled`) pour que le toucher explique pourquoi.
- Page `event` : rechargée en entier à l'ouverture et au retour au premier plan (`visibilitychange`, sauf pendant une saisie ou une feuille ouverte) ; seule la lecture la plus récente s'applique. Un geste qui finit sur un thème absent de `currentEvent` (rechargement arrivé pendant l'écriture) : `refreshSection` relit tout au lieu de réafficher l'ancien objet. Messages : `#event-info`, `#event-error`.
- Bas de carte : champ « Ajouter une tâche… » + bouton ➕ ; Entrée enregistre et garde le focus pour la suivante. Dessous, **bibliothèque de lignes** : « Déjà utilisées dans cette check-list : » + puces « + texte » (`loadLineLibrary` : textes des lignes des thèmes de même titre dans les autres événements et du modèle de même titre, absents de la carte), ajout en un toucher. Puis lien « Enregistrer cette check-list comme modèle » (bureau / admin).
- Libellés (cahier §5.2) : à l'écran, un thème (`sections`) s'appelle « check-list » et une ligne (`items`) « tâche » ; les docs et le code gardent thème / ligne. Sous les cartes (bureau / admin) : bouton pointillé « Ajouter une check-list » → feuille : modèles (titre, aperçu des premières étapes, « Ajouter » → `applyTemplate`) ou « check-list vide : nom… » + « Créer ».
- Échéance = `items.offset_days` (J-x) ; la date affichée est `items.due_date`, tenue par la base (`start_date + offset_days`, nulle si l'événement n'a pas de date : « J-13 · date quand le jour J sera fixé »). − / + / « Sans date » modifient `offset_days`.
- Bas d'une check-list (bureau / admin) : « Renommer » (champ en place + OK / Annuler) · « Supprimer cette check-list » (confirmation en place, `makeConfirmedAction` : « Supprimer « X » et ses N tâches ? C'est définitif. » + « Oui, supprimer » / « Annuler »). Même confirmation en place pour « Supprimer l'événement ». « Enregistrer cette check-list comme modèle » : champ en place (`buildTemplateForm`) pré-rempli du titre de la check-list ; si un modèle porte déjà ce titre (casse et espaces de bord ignorés, `loadTemplates`), refus avec message dans le formulaire : ni doublon, ni remplacement, ni fusion.

## Popups (`popups.js`)
- Feuille du bas : fond assombri, titre collant + croix, 88 % de hauteur au plus, `role="dialog"` ; une seule à la fois ; Échap et toucher le fond ferment.
- Merci : coche verte qui « pop », confettis, « Merci <prénom> ! », encadré vert (ligne ou créneau pris, date, détails).
- Au revoir : main qui salue, ton sans reproche, « Finalement, je reste » / « D'accord » ; sert pour une ligne comme pour un créneau.
- Bravo : bandeau vert au-dessus de la barre du bas, disparaît seul ; « Annuler » décoche.
- Animations coupées si `prefers-reduced-motion`.

## Mot de passe oublié
- Vues : `view-forgot` (saisie de l'e-mail) et `view-reset` (nouveau mot de passe). Lien « Mot de passe oublié ? » sur `view-login` ; bouton « Changer mon mot de passe » sur `view-account` ouvre aussi `view-reset`.
- `requestPasswordReset(email)` envoie le mail ; `redirectTo` = `location.origin + location.pathname` (relatif à `/app/`, jamais écrit en dur). Le message affiché est **toujours le même**, que l'e-mail existe ou non (pas de fuite sur les comptes).
- Le lien du mail rouvre l'appli avec une session de récupération (`type=recovery` dans le fragment de l'URL). `isPasswordRecoveryLink()` (lu par `initData` avant `createClient`, qui efface le fragment) → `app.js` ouvre `view-reset` **au lieu de** `restoreSession` : tant que le nouveau mot de passe n'est pas posé, `enterWith` n'est pas appelé. L'événement `PASSWORD_RECOVERY` n'est pas utilisé : supabase-js l'émet après `getSession`, trop tard.
- « Annuler » sur `view-reset` : retour à « Mon compte » si `currentProfile`, sinon déconnexion (ferme la session du lien).
- Message de `view-forgot` identique même en cas d'erreur (limite d'envoi comprise) : la limite « une minute par compte » révélerait sinon qu'un compte existe.
- `updatePassword(pw)` (8 caractères minimum) puis `signOut()` et retour à `view-login` avec un message : se reconnecter passe de nouveau par `enterWith` (statut contrôlé).

## Gestion des comptes
- `data.js` : `loadAccounts()` (RPC `admin_list_accounts`), `updateProfile(id, fields)` (statut / rôle), `setTreasurer(id)`, `setInviteCode(code)`, `loadAuditLog()`, `adminCreateAccount(firstname, email, password)`, `adminSetPassword(id, password)`, `adminDeleteAccount(id)` (les trois via l'Edge Function `admin-comptes`), `updateOwnFirstname(firstname)`, `clearMustChangePassword()`, `logRefusedLogin()`. Règles côté base : `supabase/CLAUDE.md`.
- Vue `admin`, style de la maquette : bandeau violet « Admin », « En attente de validation » (Valider / Refuser), « Tous les comptes » (ligne : initiale, prénom, rôle › ) → **fiche du compte en feuille** (rôle Membre / Bureau / Admin, « Désigner trésorier », mot de passe provisoire, désactiver / réactiver, supprimer si jamais validé ; rien sur soi-même), puis les autres sections. Mêmes fonctions de `data.js`.
- Vue `admin` : rechargée en entier (`renderAdmin()`) après chaque action ; chaque action destructive (refuser, désactiver, supprimer, rétrograder un admin, transmettre le droit de trésorier) passe par la confirmation en place (`makeConfirmedAction`), jamais par `confirm()`. Sections dans l'ordre : En attente → Comptes → Créer un compte → Code d'invitation → Journal (50 dernières lignes). Erreur de la base affichée telle quelle dans `#admin-error` (les messages des RPC sont en français).
- Mot de passe provisoire (créé ou réinitialisé par un admin) : `profile.must_change_password` → `enterWith` ouvre `view-reset` avec le message « choisis ton mot de passe », sans `currentProfile` (pas de barre, pas d'accueil). Après `updatePassword` : `clearMustChangePassword()`, déconnexion, reconnexion normale. « Annuler » = déconnexion.
- Connexion d'un compte non validé : `logRefusedLogin()` avant `signOut()` (journal admin).
- Vue `account` : `currentProfile` mis à jour après changement de prénom.

## Invariants
- Une vue ne parle jamais à Supabase directement : elle appelle `data.js` / `data-*.js`.
- `initData()` renvoie `false` tant que le projet n'est pas configuré : l'appli affiche alors un message au lieu de planter.
- Les droits réels sont dans les RLS ; `currentProfile.role` ne sert qu'à afficher ou masquer.
