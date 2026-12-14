# Architecture

Résumé de conception. Besoins complets et décisions : `cahier-des-charges.md`.

## Couches
```
index.html (vues) → js/<vue>.js → js/data.js, js/data-*.js → Supabase (Auth · Postgres+RLS · Storage privé)
```
La page est publique ; **toute la protection est dans les RLS**. Une vue ne contient jamais de règle de sécurité, seulement de l'affichage.

## Rôles (cahier §3)
`profiles.role` ∈ membre / bureau / admin ; `profiles.status` ∈ en_attente / valide / refuse / desactive ; `profiles.is_treasurer` (droit transmissible, indépendant du rôle) = seul à vérifier / pointer les dépenses et à récupérer les justificatifs. `admin` = tous les droits : espace admin (comptes, code d'invitation, journal) et toutes les actions marquées « Admin » (agir à la place d'un membre) ; un membre du bureau peut l'être, `bureau` seul n'y donne pas accès. Photos de justificatifs : la personne qui a saisi, le trésorier et les admins. « Agir pour » : un admin utilise l'appli comme un autre compte (bandeau rouge, journal « fait par X à sa place ») — côté technique à concevoir avant de le coder (cahier §14). Compte en attente : aucun accès.

## Auth (cahier §4)
E-mail + mot de passe (aucun mail envoyé : confirmation désactivée). Le prénom affiché vient des métadonnées d'inscription (`firstname`) et vit dans `profiles`. Inscription = `signUp` avec `invite_code` en métadonnée ; des triggers sur `auth.users` (`0002_inscription`) vérifient le code (haché dans `app_settings`), l'effacent des métadonnées et créent le profil `en_attente`. Pas de captcha : code + validation manuelle + limitation des tentatives. Mot de passe oublié : lien envoyé par mail (`resetPasswordForEmail`), l'adresse saisie à l'inscription n'est pas vérifiée (confirmation désactivée) : une adresse fausse ne recevra jamais le lien ; l'admin pose alors un mot de passe provisoire depuis la vue « Comptes », changé obligatoirement à la connexion suivante. Détail : `js/CLAUDE.md`.

## Gestion des comptes (cahier §5.12)
Tout depuis la vue « Comptes » (admin). Ce qui touche `auth.users` (créer, mot de passe, supprimer) passe par l'Edge Function `admin-comptes` (clé `service_role` côté Supabase seulement) ; le reste par `update` sous RLS ou RPC `security definer` qui vérifient `is_admin()`. Journal `audit_log`, au moins un admin validé garanti par la base, un seul trésorier. Détail : `supabase/CLAUDE.md`.

## Événements et checklists (cahier §5.1, 5.2, 5.2 bis)
```
events ─< sections (thèmes) ─< items ─< item_assignees, item_log
templates ─< template_items          (sections.template_id = modèle d'origine)
```
- **Tâche = ligne de liste = `items`.** Pas de table de tâches ni de listes à part ; les champs de courses (magasin, quantité, prix, `expense_id`) s'ajoutent à `items` en phase 2.
- Échéance relative (`offset_days`, J-x) sur `items` comme sur `template_items` ; `items.due_date` en découle (trigger), suit la date de l'événement et reste nulle tant qu'elle n'est pas fixée. J = `events.start_date`.
- Tâches hors événement : événement permanent « Vie de l'asso » (type `asso`, sans date), créé par 0008 et protégé par la base (0009 : ni supprimé, ni daté, ni clos, type fixe).
- Événement ouvert = statut ni terminé ni annulé : la carte « Prochain événement » de l'accueil et l'ordre de la liste. Coup d'pouce, lui, prend tout événement **non annulé** (terminés compris : une tâche non faite ne disparaît jamais).
- Appliquer un modèle / enregistrer un thème comme modèle : fonctions SQL `apply_template`, `save_section_as_template` (security invoker : les RLS s'appliquent, une seule transaction).
- « Qui » : comptes dans `item_assignees` + `items.other_people` (prénoms sans compte : parents occasionnels, mamans qui cuisinent).
- Droits : tout compte validé lit tout, ajoute des lignes, modifie le texte, se désigne et se retire lui-même, coche une ligne à lui ou à personne ; créer/modifier un événement, un thème, un modèle, ouvrir une ligne à tous : bureau / admin ; désigner quelqu'un d'autre ou cocher une ligne confiée à d'autres (actions « Admin ») : admin seulement ; supprimer une ligne : son auteur, ou bureau / admin. Détail : `supabase/CLAUDE.md` (Invariants).
- **Coup d'pouce** = pas de table : les lignes non faites des événements non annulés, sans personne, ou ouvertes à tous (`items.open_to_all`) ; plus tard aussi les créneaux incomplets (phase 3) : c'est la page « où aider ». **Bibliothèque de lignes** = pas de table non plus : textes déjà utilisés dans les thèmes de même titre.
- Créer un événement en reprenant la dernière édition du même type (`events.type`) et / ou des modèles : la page compose la sélection, `create_event` écrit tout en une transaction.
- Journal d'un événement = `item_log` de ses lignes (`actor_id` ≠ `profile_id` quand un admin agit pour quelqu'un).
- Données réelles (fête de Noël vitrine) : insérées dans la base, jamais dans le dépôt ; seuls les modèles génériques sont des fichiers.

## Dépenses (cahier §5.5)
Statuts : `annoncé` → `justificatif reçu` → `vérifié` → `pointé banque` (+ `refusé`), indicateur `remboursé` à part. Photos : bucket privé, redimensionnées côté appareil, supprimées de l'appli quand le trésorier clique « Justificatif récupéré » (la dépense garde « archivé par le trésorier »). Une dépense ne se supprime pas : elle s'annule ou se refuse. Export CSV au format de `tresorerie/journal.csv` du dossier APE.

## Données
Tables et champs : cahier §6. Chaque table : `id`, `created_at`, `updated_at`, `created_by`, RLS activée dès la création.

## Hors périmètre v1
Paiement en ligne, compta complète, envoi WhatsApp automatique, boutiques d'applis, hors ligne (phase 4). Notifications, cloche et rappels par ligne : dessinés dans la maquette (cahier §14), livrés en phase 4 ; rien de leur interface n'apparaît avant.
