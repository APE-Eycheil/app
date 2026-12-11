# Checklists — pending

Goal: tout ce qu'il faut faire pour un événement (tâches comme achats), listé par thème, facile à lire, cocher, modifier et compléter ; des modèles génériques pour ne pas tout réinventer ; la fête de Noël 2026 organisée par Lucille sert de vitrine et de test.
Docs written: `cahier-des-charges.md` §5.2, 5.2 bis, 5.4, §6, §10, §12, §14 ; `AI/Architecture.md` (Événements et checklists) ; `js/CLAUDE.md` ; `css/CLAUDE.md` ; `supabase/CLAUDE.md` ; `tests/CLAUDE.md`. Depuis le 2026-12-10, ce Pending couvre toute la phase 1 de la maquette hors présence (navigation, accueil, Coup d'pouce, événements, checklist, modèles, Plus, popups).

## Base / Supabase
- [ ] `supabase/migrations/0007_checklists.sql` : `is_bureau()` (security definer, role in bureau/admin + valide) ; tables `events` (title, type, start_date, start_time, end_date, place, description, status, lessons), `sections` (event_id, title, position, template_id), `items` (section_id, text, details, due_date, other_people, open_to_all, done, done_by, done_at, position), `item_assignees` (item_id, profile_id, PK composite), `item_log` (item_id, actor_id, profile_id, action, created_at), `templates` (title, description, position), `template_items` (template_id, text, details, offset_days, position). Colonnes communes `id`, `created_at`, `updated_at`, `created_by` (défaut `auth.uid()`). `on delete cascade` events → sections → items. `events.type` ∈ loto, noel, kermesse, vtc, reunion, autre.
- [ ] Même migration : trigger `items` → `item_log` (`coche` / `decoche`) et `item_assignees` → `item_log` (`pris` / `rendu` par soi-même, `designe` / `retire` par un admin) ; trigger `done_by`/`done_at` remplis côté base ; trigger de garde sur `items` : changer `done` exige ligne à moi, ligne à personne ou `is_admin()` ; changer `open_to_all` exige `is_bureau()` ; changer `other_people` exige `is_admin()`.
- [ ] Même migration : `apply_template(event_id, template_id) returns uuid` (crée la section, copie les lignes, `due_date = start_date + offset_days`) ; `save_section_as_template(section_id, title) returns uuid` (`offset_days = due_date - start_date`, sans personnes ni cases) ; `create_event(p_event jsonb, p_sections jsonb) returns uuid` (forme dans `supabase/CLAUDE.md`). Security invoker.
- [ ] GRANT au rôle `authenticated` seulement, opérations utiles ; RLS selon `supabase/CLAUDE.md` (Invariants).
- [ ] `supabase/tests/0007_checklists_rls.sql` : membre lit, ajoute une ligne, se désigne, se retire, coche sa ligne et une ligne libre ; ne coche pas la ligne d'un autre, ne désigne pas un autre, ne supprime pas la ligne d'un autre, n'écrit ni `events` ni `sections` ni modèles ni `item_log` ni `open_to_all` ; bureau (non admin) crée événement / thème / modèle, ouvre une ligne à tous, ne désigne pas un autre compte et ne coche pas la ligne d'un autre ; admin désigne un autre compte et coche sa ligne (`item_log` : `actor_id` ≠ `profile_id`) ; ligne ouverte à tous : deux membres s'y désignent ; `create_event` refusé à un membre ; en attente et anon ne lisent rien. Toutes les lignes `ok`, `rollback`.
- [ ] Appliquer 0007 puis le test sur le projet (MCP `apply_migration` / `execute_sql`).
- [ ] `supabase/migrations/0008_modeles_initiaux.sql` : modèles ci-dessous (après relecture de Félicien).

## Corrections issues de l'audit du 2026-12-11 (à reporter dans 0007, le code et les tests)
- [ ] Triggers de journal : ne rien écrire si la ligne ou le profil n'existe plus (suppressions en cascade d'une ligne, d'un événement, d'un compte), sinon violation de clé. Fonctions de journal `security definer`, `search_path = ''`, `revoke execute` ; gardes en invoker.
- [ ] Droits par colonne (modèle 0004) : `grant update (text, details, due_date, position, done, open_to_all, other_people) on items`, rien sur `created_by`, `section_id`, `done_by`, `done_at` ; même traitement pour `sections`, `events`, `templates`, `template_items`.
- [ ] Trigger BEFORE INSERT sur `items` (et `created_by` forcé sur toutes les tables) : `created_by := auth.uid()`, `done := false`, `done_by / done_at := null`, mêmes contrôles `is_bureau()` / `is_admin()` que pour UPDATE.
- [ ] Gardes et triggers : laisser passer quand `auth.uid() is null` (migrations, import vitrine par MCP) ; `done_at` gardé s'il est fourni dans ce cas ; `created_by` nullable. Règle à écrire dans `supabase/CLAUDE.md`.
- [ ] `on delete` explicites, clés vers `profiles(id)` : `created_by`, `done_by`, `item_log.actor_id / profile_id` → `set null` ; `item_assignees.profile_id` → `cascade` ; `sections.template_id` → `set null`.
- [ ] `item_log` : + `event_id` (rempli par trigger, indexé), `item_text` et prénoms copiés, `item_id` nullable en `set null` (le journal survit à la suppression) ; `profile_id` nul pour coché / décoché ; action `cree` (événement créé).
- [ ] Index : `sections(event_id)`, `items(section_id)`, `item_assignees(profile_id)`, `item_log(event_id, created_at)`, `template_items(template_id)`, `events(type, start_date)`. Trigger générique `updated_at`.
- [ ] Vue SQL éventuelle (compteurs) : `with (security_invoker = true)` + GRANT.
- [ ] `data.js` : `.select()` après chaque update / delete, erreur si 0 ligne (une RLS qui refuse ne lève pas d'erreur). Fichiers séparés `data-checklists.js` et `item-edit.js` (taille) ; invariant « seuls les fichiers `data*` parlent à Supabase ».
- [ ] `nav.js` chargé après les vues (ou appels paresseux) ; pas deux `const` globales de même nom entre fichiers. Bouton retour du téléphone : `history.pushState` / `popstate` (sans casser `type=recovery` du fragment).
- [ ] `utils.js` : dates `AAAA-MM-JJ` découpées à la main (jamais `new Date('AAAA-MM-JJ')` ni `toISOString()`), test. Libellés : « Jour J », compte à rebours « Dans 93 jours » (maquette).
- [ ] Étape 1 : adapter et relancer aussi `tests/inscription.py` (boutons `#btn-logout`, `#nav-account`, `#nav-admin` déplacés dans Plus) et revérifier `recuperation_mdp.py`.
- [ ] `sw.js` : seulement `CACHE_VERSION` (la coquille ne met en cache ni CSS ni JS) ; `?v=` incrémenté à chaque poussée intermédiaire.
- [ ] Page : bouton « Supprimer » d'une tâche visible pour son auteur et le bureau seulement ; `confirm()` avant de supprimer une check-list ; états vides partout ; checklist rechargée à l'ouverture et au retour au premier plan (`visibilitychange`) ; 360 px : grille de la barre du bas selon le nombre d'onglets, titre coupé, badge court, pastille « Je m'en occupe » sous le texte.
- [ ] `loadLastEdition(type)` : dernier `start_date` (nuls à la fin), avec thèmes, autre que l'événement courant ; Historique : strictement antérieur.
- [ ] Bibliothèque : titre du thème gardé par défaut quand on l'enregistre comme modèle (fusion par titre).
- [ ] `0007_checklists_rls.sql`, en plus : nombre de lignes touchées vérifié (pas seulement l'absence d'erreur) ; suppression d'une tâche prise, d'un événement avec tâches prises, d'un compte désigné ; `created_by` / `section_id` non modifiables ; INSERT avec `done` / `open_to_all` / `other_people` refusé au membre ; comptes désactivé et refusé ne lisent rien ; membre : ni `events.lessons`, ni `template_items`, ni `apply_template` / `save_section_as_template` ; `item_log` : ni update ni delete ; décocher la tâche d'un autre refusé ; bureau non admin n'écrit pas `other_people` ; événement sans date : `due_date` nul.
- Réponses de Félicien (2026-12-11) reportées dans le cahier §14, `supabase/`, `js/` CLAUDE.md et Architecture : désignation sur tâche libre / ouverte seulement ; `items.offset_days` + `due_date` par trigger ; événement « Vie de l'asso » (créé par 0008) ; feuille « Modifier l'événement » + menu de check-list.
- [ ] 0007 : `items.offset_days`, trigger `due_date` (items et `events.start_date`), `events.type` `text` + `check` (dont `asso`, `vente`), index unique partiel sur `asso`, politique INSERT `item_assignees` (libre / ouverte / admin), `deleteEvent` (bureau ; cascade). Tests : membre refusé sur une tâche prise non ouverte ; date d'événement changée → échéances décalées ; date nulle → `due_date` nul.
- [ ] 0008 : créer l'événement « Vie de l'asso » (type `asso`, sans date).
- [ ] `tests/checklist.py` : modifier la date d'un événement « [TEST] » (échéances décalées), renommer / supprimer une check-list.

## Modèles initiaux (brouillon à relire par Félicien ; J-x)
- **Décision et partenaire** : J-45 Recevoir la proposition, donner son avis au groupe · J-44 Sondage de disponibilités · J-40 Répondre au partenaire (date limite) · J-30 Réunion : menu, prix, meneurs · J-28 Relayer l'info aux familles (mot dans les cahiers, IME…)
- **Nourriture faite maison** : J-30 Décider le menu (sucré, salé) · J-14 Estimer les quantités (parts par plat × fréquentation) · J-13 Fixer une recette commune par plat (date limite des recettes) · J-13 Sondage « qui cuisine combien » · J-9 Répartir : chaque cuisinier fait 2 fois la même recette · J-9 Compléter avec le groupe de parents volontaires · J-9 Date limite de la liste de courses · J-8 Passer la commande groupée · J-3 Envoyer la recette à chaque cuisinier · J-1 Remettre à chaque cuisinier son sac d'ingrédients · J-1 Acheter les produits frais · J Récupérer les plats · J+1 Noter ventes et restes
- **Boissons** : J-14 Choisir boissons et fournisseur · J-14 Arrêté de débit de boissons à la mairie (si alcool) · J-8 Commander (négocier la reprise des non-ouverts) · J-6 Fixer les prix de vente · J-3 Gobelets, pailles, frigo · J+3 Rendre les non-ouverts, récupérer l'avoir
- **Matériel** : J-14 Lister le matériel et qui l'apporte · J-7 Vérifier l'électricité du lieu (rallonges, multiprises) · J-6 Nappes et décoration de table · J-3 Retrouver la boîte à dons · J-1 Déposer le matériel sur place
- **Caisse** : J-6 Affiches de prix · J-3 Préparer le ou les fonds de caisse · J Compter la caisse en fin d'événement · J+3 Déposer à la banque, remettre factures et tickets au trésorier
- **Bénévoles** : J-7 Sondage « mise en place / tenue du stand » · J-3 Répartir les postes (un par stand) · J-1 Désigner la personne responsable sur place (clés)
- **Communication** : J-30 Affiche et flyers · J-21 Mot aux familles dans les cahiers · J-21 Diffusion (groupes, commerçants, réseaux)
- **Rangement et bilan** : J Ranger au local · J+7 Bilan : chiffres, ce qui a marché, à prévoir la prochaine fois

## Code
- [ ] Lire `AI/CodingStyle.md`.
Ordre conseillé (chaque étape laisse une appli utilisable) :
- [ ] 1. Socle visuel : `css/variables.css` (palette de `css/CLAUDE.md`, versions sombres à dériver), `css/components.css`, `css/layout.css` (barre du haut, barre du bas), `css/popups.css`, `js/popups.js`, `js/nav.js` (`VIEWS`, retour, onglet actif), `js/plus.js` + `view-plus` ; « Mon compte » et « Comptes » déplacés dans Plus, vue « Comptes » au style de la maquette (fiche en feuille ; mêmes fonctions de `data.js`) ; `tests/comptes.py` adapté et vert.
- [ ] 2. `js/utils.js` : `addDays`, `dayOffset`, `formatOffset`, `formatShortDate`, `isOverdue`, compte à rebours (« dans 2 jours », « J-93 »).
- [ ] 3. `js/data.js` : fonctions listées dans `js/CLAUDE.md`.
- [ ] 4. `js/events.js`, `js/checklist.js`, `js/history.js`, `js/templates.js` ; vues `view-events`, `view-event`, `view-templates` ; `css/events.css`, `css/checklist.css`.
- [ ] 5. `js/newevent.js` + `view-newevent`.
- [ ] 6. `js/pouce.js` + `view-pouce`, `css/pouce.css` ; `js/home.js` + `css/home.css`.
- [ ] `index.html` : nouveaux scripts et feuilles, `?v=7` partout ; `sw.js` : `CACHE_VERSION` + nouveaux fichiers dans la liste mise en cache.
- Hors de ce Pending (phases suivantes, cahier §14 « Découpage ») : cloche et rappels, onglets Présence / Créneaux / Dépenses, créneaux dans Coup d'pouce, résumé WhatsApp, « Agir pour ».

## Import vitrine (données réelles : jamais dans le dépôt)
- [ ] Après le 11/12 et le bilan : script SQL dans le scratchpad à partir de `../synthese/retours-evenements/2026-12-11_fete-de-noel.md` : événement « Fête de Noël 2026 » (2026-12-11, terminé), un thème par modèle appliqué, lignes concrètes (15 cakes, 54 œufs, nappe…), personnes en `other_people` (prénoms seulement ; comptes liés plus tard), tout coché, leçons de l'événement.
- [ ] Exécuter par MCP `execute_sql` après accord de Félicien ; vérifier dans l'appli.

## Vérifier
- [ ] `supabase/tests/0007_checklists_rls.sql` tout `ok`.
- [ ] `tests/checklist.py` vert (compte bureau de test ; données « [TEST] » supprimées).
- [ ] Test en ligne (Chromium, 360 px) : page de l'événement Noël lisible, ligne en retard visible, ajout / coche / édition.
- [ ] `tests/checklist.py` couvre aussi : création d'un événement « [TEST] » en reprenant un modèle (dates recalculées), prise d'une ligne depuis Coup d'pouce (popup Merci), retrait (popup, « Finalement, je reste »), coche + « Annuler », ligne d'un autre non cochable par un membre.
- [ ] Comparaison écran par écran avec la maquette à 390 px (captures Playwright).

## Notes de session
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
