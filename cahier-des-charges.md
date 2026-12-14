# Cahier des charges — Appli d'organisation de l'APE d'Eycheil

Version 0.3 — 2026-10-26 (v0.1 le 2026-10-23 ; v0.2 : dépôt créé, décisions de Félicien intégrées, voir §14 ; v0.3 : module trésorerie §5.13). Rédigé à partir des échanges avec Félicien (trésorier) et de l'analyse des groupes WhatsApp A et B. Contexte, besoins et décisions : [../synthese/besoins-et-outil-appli.md](../synthese/besoins-et-outil-appli.md).
Les points marqués **[À VALIDER]** ne sont pas tranchés ; les points marqués **[À VÉRIFIER]** sont des informations externes (tarifs, limites) à contrôler au moment du choix.

---

## 1. Objectif
Offrir au bureau et aux parents impliqués dans l'APE **un seul endroit** pour organiser les événements : qui fait quoi et quand, les listes de courses, les dépenses avec photo de facture, les présences et les créneaux de bénévolat. Remplacer ce qui se perd aujourd'hui dans les fils WhatsApp (tâches sans responsable, décisions oubliées, factures égarées, plannings recomposés à la main).

**Critères de réussite**
- Au loto (mars 2027, date **[À VÉRIFIER]**), toutes les tâches, courses, dépenses et créneaux de bénévoles passent par l'appli.
- 100 % des dépenses saisies ont une photo de justificatif ou un statut explicite « justificatif manquant ».
- Une personne qui ouvre l'appli sait en moins de 10 secondes ce qu'elle a à faire.
- Le trésorier peut exporter les dépenses vers `tresorerie/journal.csv` sans ressaisie.

## 2. Périmètre
**Dans le périmètre :** événements, tâches, listes (courses, matériel), dépenses et justificatifs, présence (RSVP), créneaux de bénévoles, sondages et décisions, contacts/fournisseurs, comptes avec validation manuelle, export.

**Hors périmètre (v1) :** paiement en ligne, comptabilité complète (le journal reste le livre de comptes ; le module trésorerie §5.13 le complète sans le remplacer), rapprochement bancaire automatique (aucune connexion à la banque), génération du bilan annuel et des CERFA (obtenus par export, §5.13), envoi automatique de messages WhatsApp, application dans les boutiques (Google Play / App Store), gestion des adhésions, stockage de mots de passe d'autres services (accès bancaires, comptes d'événements : jamais dans l'appli).

## 3. Utilisateurs et rôles
Public : le bureau et les parents d'élèves impliqués dans l'APE. Accès réservé aux personnes de l'école. Environ 10 à 30 comptes.

| Rôle | Qui | Droits |
|---|---|---|
| **Administrateur** | Félicien, et tout membre du bureau à qui un administrateur donne ce rôle | **Tous les droits** : espace admin (valider/refuser/désactiver/supprimer les comptes, mot de passe provisoire, rôles, trésorier, code d'invitation, journal), **toutes les actions marquées « Admin »** (agir à la place d'un membre), photos des justificatifs, exporter |
| **Trésorier** (droit supplémentaire, transmissible) | Félicien | **Seul à vérifier et pointer les dépenses**, à télécharger puis supprimer les justificatifs, à marquer un remboursement |
| **Bureau** | Présidente, secrétaire, vice-trésorière, vice-secrétaire | Créer/modifier événements, tâches, listes, créneaux, sondages, décisions ; voir toutes les dépenses (pas les photos) ; **ne vérifie ni ne pointe** les dépenses ; **aucun accès à l'espace admin ni aux actions « Admin »** (sauf s'il a aussi le rôle administrateur) |
| **Membre** | Parents impliqués | Voir les événements ; ajouter des lignes aux listes (les listes elles-mêmes sont créées par le bureau, maquette du 2026-12-09) ; se positionner (« je m'en occupe », « j'achète ») ; cocher présence et créneaux ; **ajouter des dépenses** avec photo ; voir ses propres dépenses |
| **En attente** | Compte demandé, pas encore validé | Aucun accès aux données |

Règle : un membre voit ses propres dépenses et leur statut ; le bureau et les administrateurs voient toutes les dépenses. **Une photo de justificatif n'est visible que de la personne qui l'a saisie, du trésorier et des administrateurs** (décidé le 2026-12-09).

## 4. Comptes et authentification
**Décidé (2026-10-25) :** identifiant = **adresse e-mail** (évite les doublons de prénom), mot de passe personnel, **aucun numéro de téléphone collecté**, validation manuelle par un administrateur, appareil resté connecté après la première connexion.

### 4.1 Demande d'accès (au choix)
- **Voie A — formulaire dans l'appli :** prénom (affiché), e-mail (identifiant de connexion), mot de passe souhaité, code d'invitation. Le compte est créé au statut **en attente**.
- **Voie B — message à Félicien :** l'administrateur crée le compte lui-même depuis l'écran d'administration (statut directement « validé »).
- Dans les deux cas c'est un administrateur qui valide. Aucune donnée n'est accessible avant validation.

### 4.2 Code d'invitation
- Un code court communiqué dans les groupes WhatsApp (jamais sur les affiches publiques).
- **Vérifié côté serveur**, jamais dans le code de la page (le dépôt est public). Stocké sous forme hachée : l'appli ne peut pas le réafficher. **Seuls les administrateurs** le changent (décidé le 2026-12-09).
- L'administrateur peut le changer à tout moment ; l'ancien code cesse de fonctionner.

### 4.3 Mot de passe
- 8 caractères minimum, pas de mot de passe vide. Les mots de passe ne sont **jamais stockés en clair ni dans notre code** : le service d'authentification les **hache** (empreinte irréversible, plus sûr qu'un chiffrement que l'on pourrait déchiffrer).
- Récupération par lien envoyé par mail (livrée le 2026-12-09) ; à défaut, **l'administrateur réinitialise à la main** (vue « Comptes », mot de passe provisoire à changer à la connexion).
- **Protection anti-robot (décidé) : pas de captcha séparé**, elle repose sur le système d'identification : code d'invitation obligatoire, **validation manuelle** de chaque compte (un faux compte n'accède à rien), limitation des tentatives de connexion et d'inscription fournie par le service.

### 4.4 Réalisation technique (décidé)
L'utilisateur se connecte avec son **e-mail** et son mot de passe ; le prénom est saisi à l'inscription et stocké dans le profil. **Aucun mail envoyé** (confirmation désactivée, réinitialisation à la main : une faute de frappe dans l'adresse est donc sans gravité). L'inscription passe par un contrôle du code d'invitation côté base (`0002_inscription`). Le statut « validé » est tenu dans une table de profils et **contrôlé par les règles de sécurité de la base**, pas par la page. Vérifié sur le projet de test (2026-10-25).

## 5. Exigences fonctionnelles
Priorités : **P1** = indispensable au premier test, **P2** = important, **P3** = confort. Les phases sont décrites au §10.

### 5.1 Événements (P1)
- Créer/modifier/archiver un événement : titre, type (vide ta chambre, loto, kermesse, vente, réunion, autre), dates de début et fin, lieu, description, statut (à venir, en cours, terminé, annulé).
- Page événement = tableau de bord : tâches ouvertes, listes de courses, créneaux manquants, dépenses de l'événement (total), présence.
- Section **« Leçons pour la prochaine fois »** ajoutable après l'événement (texte libre, par événement).
- *Critère d'acceptation :* depuis la page d'un événement, je vois en un écran le nombre de tâches non faites, le nombre de créneaux sans bénévole et le total des dépenses.

### 5.2 Tâches = lignes de checklist (P1) — décidé le 2026-12-09
**Un seul objet** pour les tâches et les lignes de liste : la **ligne de checklist**. Une tâche (« demander les œufs ») et un article (« 54 œufs ») sont la même chose : un texte, éventuellement une personne et une date limite.
- **Vocabulaire (décidé le 2026-12-09, revu le 2026-12-11)** : à l'écran, un thème s'appelle une **check-list** (« Ajouter une check-list », « Modèles de check-lists », « Enregistrer cette check-list comme modèle ») et une ligne une **tâche** (« Ajouter une tâche » : plus clair que « ajouter une ligne ») ; « thème » reste le mot des docs et du code (`sections`).
- Un événement contient des **thèmes** (Nourriture, Boissons, Matériel, Communication, Caisse, Bénévoles, Rangement… liste ouverte), chacun affiché comme une carte ; chaque thème contient des lignes ordonnées.
- Ligne : **texte**, **détails** (le « comment », facultatif), **qui** (un ou plusieurs comptes, et/ou des prénoms de personnes sans compte, ou « à désigner »), **échéance** (facultative, affichée en **J-x** et en date), **fait / pas fait** (qui l'a coché, quand).
- **Lecture et modification faciles (exigence de Félicien)** : une ligne se lit d'un coup d'œil (case, texte, prénoms, J-x) ; une ligne **en retard** est mise en évidence ; toucher le texte ouvre la ligne en place pour la modifier ; un champ « Ajouter une ligne » en bas de chaque thème (Entrée = ligne suivante) ; réordonner ; supprimer.
- Bouton **« Je m'en occupe »** sur toute ligne « à désigner ».
- Vues : la **page de l'événement**, onglet **« À faire »** ouvert en premier (toutes les tâches non faites de toutes ses check-lists, en retard d'abord, puis par échéance ; les faites repliées en bas) puis onglet **« Check-lists »** (tous les thèmes) ; **Mes coups de pouce en cours** à l'accueil (ce qui m'est confié, en retard d'abord).
- Historique : qui a coché / décoché / pris une ligne, et quand (`item_log`).
- Statuts réduits à **fait / pas fait** (au lieu de à faire / en cours / fait / bloqué) et pas de priorité : « en cours » se lit par la personne désignée, un blocage s'écrit dans les détails.
- Import initial des tâches actuelles de `taches/suivi.md` : hors événement → « Vie de l'asso ».
- *Critère :* sur la page d'un événement, j'ajoute une ligne, je la coche et je m'en occupe sans ouvrir d'autre écran ; une ligne en retard se voit sans chercher.

### 5.2 bis Modèles par thème (P1) — décidé le 2026-12-09
Ne pas tout réinventer à chaque événement : un **modèle** = un thème générique (« Nourriture faite maison », « Boissons »…) et ses lignes, écrites comme des **étapes**, pas comme des produits (« Fixer une recette commune par plat », pas « pâte à tartiner »).
- Ligne de modèle : texte, détails, **échéance relative** (J-13, J-1, J, J+1… ou sans date).
- **Ajouter un thème** à un événement : partir d'un modèle (ses lignes sont copiées, échéances calculées depuis la date de l'événement) ou d'un thème vide. Plusieurs modèles par événement ; on retouche librement les lignes copiées.
- **Enregistrer un thème comme modèle** depuis un événement passé : les lignes deviennent génériques (personnes et cases retirées, échéance transformée en J-x). **Le titre est demandé** (pré-rempli avec celui du thème) ; si un modèle porte déjà ce titre (casse ignorée), l'appli refuse et propose d'en changer : pas de doublon, pas de remplacement, pas de fusion (décidé le 2026-12-11).
- Modèles créés et modifiés par le bureau (et les administrateurs) ; lus par tous. Écran **Plus › Modèles de check-lists** (décidé le 2026-12-09) : renommer un modèle ; toucher une étape pour changer son texte, ses détails et son échéance (−1 j / +1 j / Sans date) ; les étapes se rangent par J-x (sans date à la fin) ; ajouter / supprimer une étape ; créer un modèle vide ; supprimer un modèle. Modifier un modèle ne change pas les événements déjà créés avec lui.
- Modèles initiaux tirés de la fête de Noël 2026 (`synthese/retours-evenements/2026-12-11_fete-de-noel.md` du dossier APE) : Nourriture faite maison, Boissons, Matériel, Caisse, Bénévoles, Rangement (+ Communication, Décision avec le partenaire).
- *Critère :* pour le loto, j'ajoute « Nourriture faite maison » et « Boissons » en deux clics ; toutes les lignes ont leur date calculée depuis le 12 mars.

### 5.3 Présence / RSVP (P1)
- Pour un événement, une réunion ou une activité : réponse **oui / non / peut-être** en un clic, modifiable.
- Récapitulatif visible : nombre de oui, liste des prénoms, liste des « pas encore répondu » (bureau).
- *Critère :* la présidente voit qui n'a pas répondu pour la réunion du jeudi sans relire un fil.

### 5.4 Listes de courses et de matériel (P2)
- **Ce sont des thèmes de checklist (§5.2)** : pas d'objet « liste » séparé. La phase 2 ajoute aux lignes des champs facultatifs de courses : quantité, unité, **magasin**, prix estimé, dépense liée ; « qui » = qui achète / apporte.
- Regroupement par magasin (Carrefour, Action, Netto…) pour partir faire les courses.
- Cocher « acheté » propose de **créer la dépense** correspondante (montant, photo de la facture) et rattache les lignes à cette dépense.
- Réutiliser une liste d'un événement précédent : par les modèles (§5.2 bis).
- Version **imprimable** d'un thème ou de toute la page d'un événement (utile jour J sans réseau).
- *Critère :* je coche 5 articles achetés chez Action, je saisis un seul montant avec la photo ; les 5 lignes sont liées à une seule dépense.

### 5.5 Dépenses et justificatifs (P2, valeur centrale pour le trésorier)
- **Tout utilisateur validé** peut ajouter une dépense. Champs : date d'achat, montant TTC, fournisseur/magasin, description, événement lié (ou **« Autre »** avec un texte court, si la dépense n'est liée à aucun événement), **qui a payé** (membre ou « chèque/compte de l'asso »), **photo(s) du justificatif**. Remboursement d'un membre : **toujours par chèque** (décidé le 2026-12-09).
- Photo prise depuis l'appareil ; redimensionnée côté appareil avant l'envoi (économie de stockage) ; plusieurs photos possibles.
- **Les justificatifs transitent par l'appli, ils n'y sont pas archivés (décidé).** Le trésorier **télécharge** les photos (une par une ou en lot) vers son propre dossier, puis clique sur **« Justificatif récupéré »** : la photo est **supprimée de l'appli**, la dépense reste avec l'indication « justificatif archivé par le trésorier ». Un rappel liste les justificatifs en attente de récupération.
- **Statuts** (alignés sur `tresorerie/journal.csv`) :
  1. `annoncé` : saisi sans justificatif ;
  2. `justificatif reçu` : photo jointe, ou photo déjà récupérée et supprimée (« archivé par le trésorier ») ;
  3. `vérifié` : contrôlé par le trésorier ;
  4. `pointé banque` : retrouvé sur un relevé ;
  5. `refusé` : avec motif.
  À part, un indicateur **remboursé : oui/non** (date, moyen).
- **Règle métier (CLAUDE.md) :** une dépense ne peut passer à `pointé banque` que si un justificatif est joint **et** une référence de relevé est saisie. Un justificatif « archivé par le trésorier » compte comme joint. **Seul le trésorier vérifie et pointe, et il vérifie chaque dépense (décidé).**
- Vues : Mes dépenses ; À vérifier (trésorier) ; À rembourser (regroupées par personne, avec total dû) ; Par événement (total, par catégorie).
- **Écrans (maquette, 2026-12-09)** : onglet Dépenses de la barre du bas, gros bouton « Ajouter une dépense » (photo du ticket en premier). Onglets selon le rôle : membre = « Mes dépenses » seul ; bureau = Mes dépenses / Toutes / À rembourser ; trésorier = À vérifier / Toutes / À rembourser. Carte d'une dépense : magasin, montant, achat, événement, date, payeur, statut, « Justificatif joint / manquant / Archivé par le trésorier ». Toucher ouvre le détail, où le trésorier trouve ses actions (télécharger puis « Justificatif récupéré », vérifier, pointer avec la référence du relevé, marquer remboursé, refuser). Bandeau « x justificatifs à récupérer » pour le trésorier. Les dépenses d'un événement se voient aussi dans son onglet Dépenses.
- Notification interne au trésorier à chaque nouvelle dépense.
- **Export CSV** au format de `tresorerie/journal.csv` (colonnes à reprendre du fichier existant) ; **téléchargement des photos en lot** (archive) pour la récupération par le trésorier.
- Une dépense ne se supprime pas : elle s'annule ou se refuse (traçabilité).
- *Critère :* après l'événement, le trésorier obtient en un clic la liste des sommes à rembourser, par personne, avec les justificatifs.

### 5.6 Créneaux de bénévoles (P2)
- **Le bureau et les administrateurs** créent les **créneaux** depuis l'onglet Créneaux de l'événement (bouton « Ajouter un créneau ») : poste (buvette, installation…), heure de début et de fin, nombre de personnes nécessaires (− / +), notes. Le créneau apparaît aussitôt dans le planning.
- Chacun s'inscrit/se désinscrit en un clic ; compteur « 1/2 inscrits », mise en évidence des créneaux manquants.
- Vue planning par jour ; vue « mes créneaux ».
- Accessible aussi aux parents occasionnels dotés d'un compte validé (seulement créneaux, présence et leurs dépenses).
- *Critère :* la grille « 2 matin / 4 midi / 2 après-midi » du vide ta chambre se saisit en moins de 5 minutes et se remplit sans intervention du bureau.

### 5.7 Sondages et décisions (P3)
- **Sondage** : question, options, une ou plusieurs réponses, date limite, résultat visible (nominatif ou anonyme au choix de l'auteur).
- **Décision** : texte, date, événement lié, auteur, éventuellement lien vers le sondage. Page « Décisions » consultable et filtrable (réponse à « on avait dit quoi ? »).
- Comptes rendus de réunion : texte + liste des décisions + tâches issues de la réunion.

### 5.8 Contacts et fournisseurs (P3)
- Fiches : organisme (boulangerie, imprimerie, brasserie, mairie…), rôle, notes, **tarifs/devis comparés** (texte), événements liés.
- **Aucun numéro de téléphone, mot de passe ni donnée bancaire** dans l'appli ; l'accès à ces fiches est limité au bureau. Pas de données sur des particuliers hors organisations.

### 5.9 Matériel et stock (P3)
- Inventaire : objet, quantité, **où il est / qui l'a**, état, prêté à, date de retour.
- Reprise du contenu de `synthese/materiel-et-stock.md` (restes de boissons, gaufriers, percolateur, machine à hot dog…).

### 5.10 Calendrier (P3)
- Vue calendrier mensuel/agenda regroupant événements, réunions, échéances de tâches, créneaux. Échéances administratives (subventions avant le 31 mars, etc.).

### 5.11 Diffusion vers WhatsApp (P2)
WhatsApp n'a pas d'envoi automatique gratuit. À la place : **bouton « Copier le résumé »** qui génère un texte prêt à coller dans le groupe (tâches de la semaine, créneaux manquants, rappel de présence). **Pas de notifications push pour l'instant (décidé)** ; possible plus tard (sur iPhone, uniquement si l'appli est ajoutée à l'écran d'accueil).

### 5.12 Administration (P1)
- Liste des comptes en attente : **valider / refuser**.
- Liste des comptes : changer le rôle, désactiver, réinitialiser le mot de passe.
- Changer le code d'invitation.
- Journal d'activité (connexions refusées, validations, vérifications de dépenses, exports).

### 5.13 Trésorerie : « tout au même endroit » pour le trésorier (P2, phases 2 et 3)
Objectif : le trésorier gère factures, caisses d'événement, remboursements et budgets dans l'appli, sans que l'appli devienne un logiciel de comptabilité. Le détail des dépenses et justificatifs reste au §5.5.
- **Accès :** module réservé au trésorier (écriture) ; le bureau et les administrateurs le voient en **lecture seule** ; les membres ne voient que leurs propres dépenses (§5.5). Règles de sécurité (RLS) écrites et testées **avant** les écrans.
- **Caisse d'événement :** par événement, fonds de caisse de départ, ventes et recettes saisies le jour J (mobile, saisie rapide), comptage de fin, **écart** calculé, dépôt en banque. Alimente `tresorerie/journal.csv` à l'export. Utilisable avant le loto (mars 2027).
- **Remboursements à faire :** vue par personne (qui a avancé quoi, total dû, statut), reprise de `tresorerie/a-regulariser.md`. Un remboursement ne se marque payé que sur confirmation du trésorier.
- **Budget prévisionnel vs réel par événement :** lignes prévues, réalisé issu des dépenses et de la caisse, total et écart. Reprise de `tresorerie/budget-vide-ta-chambre-2026.md`.
- **Exports pour le bilan :** CSV (format de `journal.csv`) et lot de justificatifs ; le bilan annuel et les CERFA se font hors de l'appli (Excel/PDF) à partir de ces données.
- **Jamais dans l'appli :** IBAN, codes bancaires, identifiants, chéquier. Pas de connexion à la banque : la **référence de relevé** est saisie à la main.
- **Continuité :** export complet (CSV + justificatifs) permettant la passation à un successeur et le départ vers un autre service si l'offre gratuite change (§7.3).
- **Mobile d'abord** pour la saisie et la photo des justificatifs ; les tableaux de synthèse (budget, bilan) sont pensés pour l'ordinateur.
- *Critère :* après le loto, le trésorier obtient en moins de 10 minutes la caisse (écart compris), les remboursements à faire et l'export CSV, sans ressaisie.

## 6. Modèle de données (proposition)
Toutes les tables ont `id`, `created_at`, `updated_at`, `created_by`.

| Table | Champs principaux |
|---|---|
| `profiles` | prénom, nom affiché, rôle (admin, bureau, membre), statut (en_attente, validé, refusé, désactivé) |
| `events` | titre, type (loto, fête de Noël, kermesse, vide ta chambre, vente, réunion, vie de l'asso, autre : sert à retrouver la dernière édition), début (date, heure), fin, lieu, description, statut, leçons |
| `sections` | event_id, titre (thème), position, template_id (modèle d'origine) |
| `items` | section_id, texte, détails, décalage en jours (J-x, référence), échéance (calculée), autres_personnes (prénoms sans compte), **ouverte_à_tous**, fait, fait_par, fait_le, position ; phase 2 : quantité, unité, magasin, prix_estimé, expense_id |
| `item_assignees` | item_id, profile_id |
| `item_log` | item_id, auteur du geste, profile_id (pour qui), action (coché, décoché, pris, rendu, désigné, retiré), date |
| `item_reminders` (phase 4) | item_id, profile_id, niveau (0 aucun, 1 la veille, 2 J-7 + la veille, 3 chaque jour) : un rappel par personne et par ligne |
| `templates` | titre (thème), description, position |
| `template_items` | template_id, texte, détails, décalage en jours (J-x, nul = sans date), position |
| `rsvp` | event_id, profile_id **ou prénom d'une personne sans compte**, réponse (oui, non, peut-être), saisi_par (quand un administrateur répond pour quelqu'un) |
| `expenses` | event_id (ou nul + **texte court « Autre »**), date_achat, montant, fournisseur, description, payeur_id (ou « asso »), statut, remboursé (toujours par chèque), date_remboursement, référence_relevé, note_trésorier, vérifié_par/le |
| `expense_files` | expense_id, chemin du fichier (stockage privé), taille |
| `cash_sessions` | event_id, fonds_départ, comptage_final, écart, déposé_banque (oui/non, date), clôturé_par/le |
| `cash_entries` | cash_session_id, type (vente, recette, dépense espèces), libellé, montant, heure |
| `budget_lines` | event_id, libellé, catégorie, type (recette, dépense), montant_prévu |
| `shifts` | event_id, titre, début, fin, nombre_requis, notes |
| `shift_signups` | shift_id, profile_id **ou prénom d'une personne sans compte**, inscrit_par (quand un administrateur inscrit quelqu'un) |
| `notifications` (phase 4) | profile_id (destinataire), type (rappel, coup d'pouce, retrait, dépense, demande d'accès), texte, cible (ligne ou écran), lue |
| `notification_prefs` (phase 4) | profile_id, type, activé (un interrupteur par type ; types proposés selon le rôle, §14) |
| `polls`, `poll_options`, `poll_votes` | sondages |
| `decisions` | event_id, texte, date, auteur, poll_id |
| `contacts` | organisme, rôle, notes, tarifs |
| `inventory` | objet, quantité, localisation/détenteur, état, prêté_à, retour |
| `app_settings` | code d'invitation (haché), paramètres |
| `audit_log` | profile_id, action, objet, date |

## 7. Architecture et technologies
| Brique | Choix proposé | Remarque |
|---|---|---|
| Interface | **HTML / CSS / JavaScript** modules, **sans étape de compilation** | Facile à entretenir, rien à installer pour modifier |
| Hébergement de la page | **GitHub Pages**, dépôt `https://github.com/APE-Eycheil/app` (organisation GitHub de l'APE, **créée**) | Adresse prévue : `https://ape-eycheil.github.io/app/` **[À VÉRIFIER après activation de Pages]**. Dépôt public (nécessaire pour Pages gratuit **[À VÉRIFIER]**) : code seulement, **jamais de données ni de secrets** |
| Données, authentification, stockage des photos | **Supabase** (offre gratuite) | **[À VÉRIFIER]** limites actuelles : stockage, bande passante, mise en pause en cas d'inactivité |
| « App » | **PWA** : manifeste, icônes, service worker | Installable depuis le navigateur ; **aucune boutique** |
| Distribution | Lien + **QR code** + notice Android/iPhone | Adresse issue du nom de l'organisation et du dépôt : **ne jamais renommer l'organisation ni le dépôt** (le QR code casserait). Pas de nom de domaine propre. L'appli étant dans le sous-dossier `/app/`, tous les chemins (manifeste, service worker, icônes) doivent être **relatifs** |
| Bibliothèque de base | client Supabase chargé depuis un CDN en version figée, ou copié dans le dépôt | |

### 7.1 Sécurité
- Le dépôt étant public, la clé « publique » du service est visible : c'est normal. **Toute la protection repose sur les règles de sécurité de la base (Row Level Security)**, écrites et testées pour chaque table :
  - non connecté ou en attente : aucun accès ;
  - membre : lecture des événements, tâches, listes, créneaux ; écriture sur ce qu'il crée ; dépenses : lecture/écriture seulement des siennes ;
  - bureau : lecture de toutes les dépenses, écriture des événements/créneaux ;
  - administrateur : tout, y compris vérification et pointage.
- Aucune clé secrète (service role) dans le dépôt ni dans la page.
- Stockage des photos : **bucket privé**, accès par liens temporaires : **la personne qui a saisi la dépense, le trésorier et les administrateurs** ; personne d'autre.
- Protection contre l'injection de contenu (échappement de tout texte saisi), HTTPS uniquement, en-têtes raisonnables.
- Limitation du nombre de connexions et d'inscriptions ; anti-robot par code d'invitation + validation manuelle (§4.3).
- **Aucune donnée sensible dans l'appli** : pas de mot de passe d'autres services, pas de donnée bancaire, pas de téléphone, pas de santé. L'appli est un outil d'organisation, pas un coffre.

### 7.2 Vie privée (RGPD)
- Données collectées : prénom, adresse e-mail (identifiant de connexion, visible des administrateurs seulement, jamais utilisée pour écrire), rôle, contenu saisi, photos de factures. **Pas de téléphone, pas de données de santé, pas de nom d'enfant.**
- Les justificatifs peuvent contenir des données de tiers : consigne de cadrer la facture ; la photo n'est visible que de la personne qui l'a saisie, du trésorier et des administrateurs (le bureau voit la dépense, pas la photo ; décidé le 2026-12-09) ; elle est **supprimée de l'appli dès que le trésorier l'a récupérée** (décidé). La conservation légale des justificatifs relève du trésorier, hors de l'appli (durée **[À VÉRIFIER]** avec les obligations de l'association).
- Information aux membres à l'inscription (courte mention : finalité, qui voit quoi, comment être supprimé) ; suppression/anonymisation d'un compte à la demande.
- Les identifiants GitHub/Supabase ne sont écrits nulle part dans ce dossier.

### 7.3 Sauvegarde et export
- Export CSV/JSON complet (administrateur) au minimum après chaque événement.
- Les photos de justificatifs sont récupérées par le trésorier dans son dossier puis supprimées de l'appli ; **c'est lui qui assure leur conservation**. Faire une copie de sauvegarde de ce dossier.
- Le journal `tresorerie/journal.csv` reste la référence comptable ; l'appli le **complète**, elle ne le remplace pas.

## 8. Exigences non fonctionnelles
- **Mobile d'abord** : utilisable dès 360 px de large, à une main ; boutons larges ; prise de photo directe.
- Tout en **français**.
- Rapidité : écran principal utile en moins de 3 secondes en 4G.
- **Hors ligne : reporté (décidé)**, à étudier après les phases 1 à 3 (phase 4). Il faudrait alors : consultation des dernières listes, checklists et planning ; saisie hors ligne mise en attente puis synchronisée. D'ici là, la **version imprimable** des listes (phase 2) couvre le jour J.
- Accessibilité : contrastes suffisants, tailles de texte lisibles, utilisable au clavier, thème clair/sombre automatique.
- Navigateurs : Chrome/Edge/Firefox récents, Safari iPhone et Android récents.
- Maintenabilité : pas de compilation, code commenté, dossiers simples, mise à jour par simple envoi au dépôt.
- Coût : **0 €** au départ (pas de nom de domaine, pas de SMS) ; tout coût éventuel (dépassement de l'offre gratuite) décidé par le bureau.

## 9. Mise en place (hors code)
1. ~~Créer l'organisation GitHub~~ **Fait** : `APE-Eycheil`, dépôt `app`. Ne jamais renommer.
2. Créer le projet de base de données (tous les comptes au nom de Félicien, seul propriétaire/administrateur).
3. ~~Activer GitHub Pages~~ **Fait** : `https://ape-eycheil.github.io/app/` fonctionnelle.
4. ~~Générer le QR code~~ **Fait** (2026-10-25), l'adresse ne change plus.
5. Préparer la **notice d'installation** Android et iPhone (captures) et un texte de présentation à l'école.
6. Définir le **code d'invitation** initial.
7. Informations d'accès : conservées par Félicien, **hors du dossier du projet**.

## 10. Phases et planning (proposition)
Calendrier à ajuster ; objectif : appli stable avant le loto (mars 2027). Un premier usage réel avant (chocolats de Noël, réunion maîtresses du 2026-11-05) n'est pas obligatoire.

| Phase | Contenu | Livrable utilisable |
|---|---|---|
| **0. Mise en place** | §9 : organisation, base, hébergement, squelette PWA, règles de sécurité de base | Page vide installable, connexion |
| **1. Socle (MVP)** | Comptes + validation, administration, événements, **checklists par thème et modèles (§5.2, 5.2 bis)**, présence ; **fête de Noël 2026 importée comme vitrine** | Remplace `taches/suivi.md` pour le bureau |
| **2. Argent et courses** | Listes, dépenses + photos, vérification/pointage, export CSV, résumé WhatsApp, impression | Usage par tous pour les achats |
| **3. Bénévoles et caisse** | Créneaux, sondages, décisions, comptes rendus ; **caisse d'événement, remboursements par personne, budget prévisionnel vs réel (§5.13)** | Planning des bénévoles et caisse du loto |
| **4. Compléments** | Contacts, matériel, calendrier, hors ligne, notifications | Confort |

Repères : fin 2026 = phase 1 testée par le bureau ; janvier-février 2027 = phases 2 et 3 ; février = ouverture aux parents impliqués ; mars = loto, premier test en grandeur nature.

## 11. Tests et recette
- **Droits** : pour chaque rôle, vérifier à la main et automatiquement que les accès refusés le sont (un membre ne lit pas les dépenses d'un autre ; un compte en attente ne lit rien).
- **Parcours clés** : inscription → validation → première connexion → « je m'en occupe » ; achat → photo → vérification → remboursement → export ; créneau → inscription/désinscription.
- **Appareils** : au moins un Android et un iPhone, en 4G faible.
- **Recette finale** : une répétition complète sur un faux événement avec 3 à 5 personnes du bureau avant l'ouverture générale.

## 12. Données initiales à importer
- Tâches de `taches/suivi.md` (avec responsables par prénom).
- **Fête de Noël 2026** (vitrine et test, décidé le 2026-12-09) : l'événement réel avec ses thèmes, ses lignes, qui a fait quoi, tout coché, d'après `synthese/retours-evenements/2026-12-11_fete-de-noel.md`. Données réelles : importées directement dans la base, **jamais écrites dans le dépôt**. Les modèles génériques qui en sont tirés, eux, sont dans le dépôt (aucune donnée personnelle).
- Dépenses annoncées de `tresorerie/journal.csv` (statuts conservés ; aucune ligne marquée « pointée » sans justificatif).
- Matériel de `synthese/materiel-et-stock.md`.
- Événements de `synthese/evenements-et-calendrier.md`.
- **Pas d'import** de numéros, identifiants, IBAN ni mots de passe (règle absolue du projet).

## 13. Risques
| Risque | Parade |
|---|---|
| Dépendance à une personne (Félicien) | Export régulier, doc de passation |
| Faille de sécurité (dépôt public) | Règles de base testées, pas de secret dans le code, revue avant chaque ouverture |
| Faible adoption par les parents | Tout en un clic, QR code, première utilisation à la réunion, WhatsApp comme relais |
| Limites de l'offre gratuite dépassées (photos) | Photos compressées et supprimées après récupération par le trésorier, donc stockage quasi vide |
| Justificatif perdu après suppression de l'appli | Le trésorier confirme la bonne réception avant de cliquer sur « Justificatif récupéré » ; sauvegarde de son dossier |
| Service gratuit modifié ou mis en pause | Exports réguliers, possibilité de changer de service (code organisé en couches) |
| iPhone : installation moins évidente | Notice illustrée, appli utilisable sans installation |
| Données personnelles sensibles dans les justificatifs | Consigne de cadrage, accès limité, suppression à la demande |

## 14. Décisions à trancher avant de coder
**Décidé le 2026-10-23 (Félicien)**
- Organisation et dépôt : `https://github.com/APE-Eycheil/app` (créé).
- Pas de nom de domaine propre : l'adresse découle de GitHub.
- Anti-robot par le système d'identification (code d'invitation, validation manuelle, mots de passe hachés), pas de captcha ; aucune donnée sensible dans l'appli.
- Hors ligne : à étudier ensuite (phase 4).
- Pas de notifications pour l'instant.
- Le trésorier seul vérifie et pointe les dépenses.
- Justificatifs : transmis au trésorier, supprimés de l'appli une fois récupérés.
- Date du loto 2027 : vendredi 12 mars 2027, 20h30 (connue le 2026-11-12).
- Tous les comptes (GitHub, base de données) sont au nom de Félicien, seul propriétaire/administrateur.

**Décidé le 2026-10-26 (Félicien)**
- Module trésorerie dans l'appli (§5.13) : caisse d'événement, remboursements, budget par événement, exports. Par étapes, sans devenir un logiciel de comptabilité ; bilan annuel et CERFA hors appli, par export.

**Décidé le 2026-12-09 (Félicien)**
- Tâches et lignes de liste = un seul objet, la ligne de checklist, rangée dans des thèmes (§5.2).
- Modèles génériques par thème, avec échéances relatives (§5.2 bis) ; découpage en thèmes ouvert, à faire évoluer.
- La fête de Noël 2026 est importée comme événement vitrine, et les modèles en sont tirés (§12).
- Retours sur la maquette interactive (design à valider avant de coder les écrans) :
  - **« Coup d'pouce »** : un onglet à part entière qui regroupe les lignes « à désigner » et les créneaux incomplets des événements à venir. Il est accessible depuis la barre de navigation et depuis un gros bouton coloré en haut de l'accueil.
  - **Un administrateur peut cocher une ligne pour quelqu'un d'autre**, quand la personne l'a faite sans mettre l'appli à jour. L'historique garde qui a coché, et pour qui. Un membre ne coche que ses propres lignes ou une ligne libre.
  - Checklist : des lignes plus aérées, et chaque thème se replie ou se déplie (flèche).
  - Dépenses : un choix **« Autre (pas lié à un événement) »**, avec un petit texte libre pour préciser.
  - **Remboursement uniquement par chèque** : pas de virement ni d'autre mode.
  - Accueil : après une réponse « oui » à la présence, les **créneaux** de l'événement remplacent le sondage.
  - Coup d'pouce, deux onglets :
    - **« À prendre »** : toucher une carte ouvre son détail (le « comment faire », la date, qui s'en occupe) avant de choisir. Une fois la ligne prise, un **popup de remerciement animé** résume ce qu'on a pris.
    - **« Mes coups de pouce »** : ce qui est à venir (lignes et créneaux) et ce qui est finalisé, en vert. Depuis cet onglet, on peut **« Me retirer »**.
  - Un retrait (d'une ligne ou d'un créneau) **envoie une notification au bureau**, visible sous la cloche de l'appli. La ligne repart alors dans Coup d'pouce.
  - Une ligne peut être **« ouverte à tous »** (ex. trouver des lots) : plusieurs personnes y participent et elle reste proposée dans Coup d'pouce. Le bureau active cette option sur la ligne.
  - **Rappels par ligne** (seulement pour les lignes qui me sont confiées et qui ont une date) :
    - Une cloche à côté de la ligne change d'état à chaque toucher : aucun → la veille → J-7 + la veille → chaque jour → aucun.
    - L'icône change à chaque état, et un petit texte dessous dit ce que fera le prochain toucher.
    - Dans le détail de la ligne, les 4 choix sont aussi proposés directement.
    - La cloche apparaît aussi dans le popup de remerciement, juste après avoir pris une ligne, avec un lien « Activer les notifications » si elles sont coupées.
    - Si l'échéance est à moins d'une semaine, le 2e niveau devient **« demain + la veille »** au lieu de « J-7 + la veille ». Si demain tombe la veille, il n'y a qu'un seul rappel.
  - **Notifications, prévues dans le design** (la technique viendra plus tard ; cela revient sur le « pas de notifications pour l'instant » du §5.11) :
    - **Une cloche pour tout le monde**, en haut de l'appli. Elle affiche le nombre de notifications non lues et ouvre la liste des notifications. Toucher une notification mène à la ligne ou à l'écran concerné.
    - Les types visibles dépendent du rôle :
      - pour tous : rappels, coups de pouce (hebdomadaire) ;
      - bureau : retraits ;
      - trésorier : nouvelles dépenses ;
      - administrateurs : demandes d'accès.
    - **Rien sur l'accueil** pour activer les notifications. On les active dans le popup de remerciement (lien sous la cloche) ou dans Plus › Notifications.
  - **Onglet « Historique »** dans chaque événement :
    - les leçons de cette édition (écrites par le bureau, lues par tous) ;
    - les leçons de la dernière édition du même type ;
    - le journal de l'événement (qui a coché, pris, s'est retiré, ou a été inscrit par le bureau).
  - **Création d'un événement = une page complète** (bureau) :
    1. Type, nom, date, heure et lieu.
    2. « Leçons de la dernière fois » de ce type.
    3. **« Que reprendre ? »**, avec deux onglets : **Dernière édition** (thèmes et lignes du dernier événement du même type) et **Modèles**.
    - Chaque thème se coche en entier (avec un état « partiel ») ou se déplie pour cocher **ligne par ligne**. Boutons « Tout cocher » et « Tout décocher ».
    - Chaque ligne montre son J-x et la date recalculée.
    - Un bandeau en bas résume la sélection (« 17 tâches dans 6 check-lists »), avec le bouton « Créer l'événement ».
    - Par défaut, toute la dernière édition est cochée et aucun modèle. Les thèmes de même nom fusionnent.
  - **Après création, chaque ligne se met à jour seule** : texte, détails, qui, et **échéance** (−1 j / +1 j / Sans date, affichée en J-x et en date), en plus de la bibliothèque de lignes pour en ajouter.
  - **Un administrateur agit à la place d'un membre**. Toutes ces actions portent un badge violet **« Admin »**, sont réservées au rôle administrateur (le rôle Bureau seul n'y donne pas accès) et sont notées au journal « par X (admin) » :
    - Présence : liste « Réponses de chacun » modifiable (pas encore répondu en premier), avec ajout d'une personne sans compte.
    - Créneaux : bouton « Inscrire quelqu'un… ».
    - Lignes : bouton « Qui s'en occupe… » ; la case d'une ligne confiée à d'autres se coche directement par un administrateur.
    - Le reste : mode « Agir pour… » (voir les décisions après la maquette).
  - **Espace admin à part** (Plus › Comptes), réservé aux **administrateurs** : contenu de la vue « Comptes » déjà codée (§5.12, `js/CLAUDE.md`), mise au style de la maquette (liste des comptes → fiche d'un compte).
  - **Plus › Mon compte** : prénom, rôle, « Changer mon mot de passe » (comme codé).
  - **Créneaux en planning** (vue par défaut, avec une vue « Liste ») :
    - les couleurs : orange vif en pointillés si le créneau est vide (pour pousser à s'inscrire), crème s'il manque du monde, vert s'il est complet, couleur principale de l'appli si « Vous y êtes » ;
    - toucher un créneau inscrit, avec le popup de remerciement ; le retoucher retire, avec un popup « à une prochaine fois » (main qui salue, sans culpabiliser) et un bouton « Finalement, je reste ». Ce popup sert aussi quand on se retire d'une ligne ;
    - un lien « Voir le planning » depuis l'accueil.
  - **Cocher une ligne** fait apparaître un petit message de félicitation animé (coche qui « pop », confettis, « Bravo ! ») avec un bouton **« Annuler »** pendant quelques secondes.
  - À l'accueil, la liste de mes lignes s'appelle **« Mes coups de pouce en cours »**, avec une ligne d'explication et un lien vers tous mes coups de pouce, finalisés compris.
    - Écran **Plus › Notifications** :
      - un interrupteur par type ;
      - des **heures calmes** (rien entre 21h et 8h) et des notifications regroupées quand plusieurs arrivent en même temps ;
      - une notification d'essai ;
      - la consigne pour iPhone (ajouter l'appli à l'écran d'accueil).
    - La notification sur le téléphone est une bannière en haut de l'écran ; la toucher ouvre la ligne concernée.
  - **Bibliothèque de lignes** : chaque ligne ajoutée à un événement est mémorisée par thème. Sous « Ajouter une ligne », l'appli propose les lignes déjà utilisées et les reprend en un toucher. Un thème peut aussi être enregistré comme modèle (voir §5.2 bis).

**Décidé le 2026-12-09, après la maquette (Félicien)**
- **La maquette est la référence de l'appli** : tout ce qu'elle montre (écrans, parcours, textes, couleurs) devient la façon de faire. **Exceptions** : récupération du mot de passe et gestion des comptes, où **le code déjà écrit fait foi** ; la maquette a été alignée dessus.
- **Rôle administrateur = tous les droits.** Tout ce qui porte le badge « Admin » (espace admin, actions à la place d'un membre) lui est réservé. Un membre du bureau peut recevoir ce rôle ; le rôle Bureau seul ne donne aucun accès admin.
- Code d'invitation : administrateurs seulement, gardé haché (jamais réaffiché).
- Photos des justificatifs : la personne qui a saisi la dépense (sa propre photo), le trésorier et les administrateurs ; pas les autres.
- **« Ajouter un créneau »** pour le bureau et les administrateurs (§5.6).
- À l'écran, **« thème » devient « liste »** (§5.2) : « Ajouter un thème » était incompréhensible. Revu le 2026-12-11 : « check-list » et « tâche » (voir ci-dessous).
- Code d'invitation : on garde le fonctionnement codé (haché, jamais réaffiché) ; à revoir seulement si le besoin se présente.
- **« Agir pour… »** (administrateurs) : depuis la fiche d'un compte, l'administrateur voit l'appli **comme cette personne** et agit à sa place (ex. saisir une dépense qu'elle a payée, la retirer d'un coup d'pouce). Un **bandeau rouge** reste en haut de l'écran : « Vous agissez à la place de X — tout ce que vous voyez est sa version » ; le toucher ramène à son propre compte. Chaque action est notée « fait par Y (admin) à sa place ». Pas d'« Agir pour » sur un autre administrateur.
- Pour ne pas surcharger, seuls quelques gestes « Admin » restent directement dans les écrans : « Qui s'en occupe… » sur une ligne (ajouter / retirer des personnes), « Inscrire quelqu'un… » sur un créneau, « Réponses de chacun » dans Présence, et cocher la ligne de quelqu'un d'autre par sa case (plus de bouton « Cocher pour… »). Tout le reste passe par « Agir pour… ».

**Découpage de la maquette par phase (proposé le 2026-12-10, validé par Félicien le 2026-12-11)**
- Phase 1 : barre du bas, accueil, Coup d'pouce (lignes), événements, page « Nouvel événement », checklist (repli, ouverte à tous, bibliothèque de lignes, « Qui s'en occupe… »), historique, modèles, Plus, popups Merci / Au revoir / Bravo, comptes au style de la maquette ; puis présence (onglet, sondage de l'accueil, « Réponses de chacun »).
- Phase 2 : onglet Dépenses, résumé WhatsApp. Phase 3 : créneaux (planning, Coup d'pouce, « Inscrire quelqu'un… »). Phase 4 : cloche, notifications, rappels par ligne, Plus › Notifications.
- « Agir pour… » : après la phase 1, conception technique à part.

**Décidé le 2026-12-11 (Félicien)**
- Plan de la phase 1 validé (`AI/Pending/Checklists.md`) : découpage ci-dessus ; check-lists créées par le bureau, un membre ajoute des tâches ; Coup d'pouce et bibliothèque de tâches calculés, sans table ; date d'événement facultative (tâches reprises « sans date », échéances posées ensuite) ; création d'événement par la page complète seulement.
- À l'écran : « tâche » au lieu de « ligne », « check-list » au lieu de « liste » (§5.2).
- Kermesse 2027 : samedi 5 juin, parc de l'IME (réunion du 2026-11-12).
- Après l'audit du plan : un membre ne se met que sur une tâche libre ou « ouverte à tous » ; les échéances suivent la date de l'événement (chaque tâche garde son J-x, recalculé si la date change ou est fixée plus tard) ; tâches hors événement dans un événement permanent **« Vie de l'asso »** ; le bureau **modifie un événement** (titre, type, date, heure, lieu, statut, suppression) et **renomme / supprime une check-list**, avec confirmation.
- Choix de l'agent (même jour) : type « vente » ajouté (chocolats, fleurs…). ~~Un événement sort de Coup d'pouce quand il est « terminé »~~ : remplacé le 2026-12-14.

**Décidé le 2026-12-14 (Félicien, après ses tests à la main)**
- **Coup d'pouce = la page pour savoir où aider** : toutes les tâches non faites à prendre (sans personne, ou ouvertes à tous sans moi), **événements terminés compris** (une tâche oubliée ne disparaît jamais ; seuls les événements annulés sortent), et plus tard les créneaux incomplets (phase 3).
- Page d'un événement : onglet **« À faire »** en premier et ouvert par défaut (tâches non faites de toutes les check-lists, en retard d'abord ; « Faites (n) » replié en bas), puis « Check-lists », « Historique ».
- Accueil : sous le bouton Coup d'pouce, les **3 tâches à prendre les plus urgentes**, chacune avec « Je m'en occupe » en direct (sans ouvrir Coup d'pouce) ; « Mes coups de pouce en cours » reste à l'accueil.

**Reste à trancher**
1. ~~Photos de justificatifs~~ : la personne qui a saisi, le trésorier et les administrateurs (2026-12-09).
2. ~~Date du loto 2027~~ : 12 mars 2027.
3. Vérifications techniques : limites de l'offre gratuite de la base, (GitHub Pages et connexion sans mail : vérifiés).

## 15. Consignes pour le développement
- Respecter strictement les règles du `CLAUDE.md` : français, aucune donnée sensible recopiée, pas de « pointé » sans justificatif.
- Toujours livrer par petites étapes testables (une phase = une version utilisable).
- Écrire les règles de sécurité **avant** les écrans qui utilisent les données.
- Ne jamais mettre de secret, de donnée réelle ni de photo dans le dépôt Git.
- Garder le code simple (pas de compilation, pas de dépendances inutiles) pour qu'une autre personne puisse reprendre.
