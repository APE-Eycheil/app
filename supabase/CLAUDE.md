# supabase/

Base, droits (RLS) et réglages. **Écrire les RLS avant les écrans** qui lisent la table.

| Élément | Rôle |
|---|---|
| `migrations/NNNN_nom.sql` | SQL numéroté, appliqué dans l'ordre ; RLS activée dès la création de chaque table |
| `0001_profiles` | `profiles`, `is_validated()`, `is_admin()` |
| `0002_inscription` | `app_settings` (hash du code), triggers `auth.users` : contrôle du code, effacement du code des métadonnées, création du profil |
| `0003_bucket_justificatifs` | Bucket `justificatifs` privé, sans politique (les politiques viennent avec les dépenses) |
| `0004_gestion_comptes` | `must_change_password`, un seul trésorier, `audit_log`, gardes et journal sur `profiles`, RPC de gestion des comptes, comptes créés par un admin |
| `0005_droits_par_defaut` | Retire les droits implicites d'`anon` / `authenticated` (tables, séquences, fonctions) ; remet le strict nécessaire |
| `0006_creation_par_admin` | Ticket de création de compte par un admin (`admin_account_tickets`, `has_admin_ticket`) ; remplace le test `app_metadata` de 0004 dans les triggers d'inscription |
| `0007_checklists` | `is_bureau()`, tables `events`, `sections`, `items`, `item_assignees`, `item_log` (rempli par trigger), `templates`, `template_items` ; fonctions `apply_template`, `save_section_as_template`, `create_event` ; GRANT + RLS |
| `0008_modeles_initiaux` | Modèles génériques tirés de la fête de Noël 2026 (aucune donnée personnelle) ; événement permanent « Vie de l'asso » |
| `0009_vie_asso_protegee` | « Vie de l'asso » : suppression refusée (`events_delete`), trigger `events_guard_asso` (type, dates, heure, statut figés) |
| `0010_modeles_titre_unique` | Index unique `templates_title_unique` sur `lower(btrim(title))` ; `save_section_as_template` lève « Un modèle porte déjà ce titre. » (code 23505) |
| `functions/admin-comptes/` | Edge Function : ce qui exige la clé `service_role` (créer un compte, mot de passe provisoire, supprimer) |
| `tests/0001_profiles_rls.sql` | Droits de `profiles` / `app_settings` / anon, via les vrais triggers d'inscription, code temporaire, `rollback` final. Résultat attendu : toutes les lignes `ok` |
| `tests/0004_gestion_comptes_rls.sql` | RPC admin refusées aux non-admins, dernier admin protégé, trésorier unique, journal lisible des seuls admins, compte créé par un admin (ticket, casse, ticket périmé) ; `rollback` final, toutes les lignes `ok` |
| `tests/0007_checklists_rls.sql` | Droits des checklists par rôle (membre, bureau, admin, en attente, désactivé, refusé, anon), échéances, journal, cascades, « Vie de l'asso » protégée (0009, aussi sans `auth.uid()`), titre de modèle unique (0010) ; `rollback` final, toutes les lignes `ok` (109) |
| `tests/0008_modeles_initiaux.sql` | Modèles de 0008 (`created_by` nul) : 8 dans l'ordre, 41 étapes rangées par J-x — vrai tant qu'ils n'ont pas été modifiés dans l'appli ; « Vie de l'asso » unique, sans date, à venir (toujours vrai) ; `rollback` final, toutes les lignes `ok` (7) |

## Essayer une migration sans rien laisser
Avant `apply_migration` : un seul `execute_sql` = `begin;` + migration + test (sans ses `begin` / `rollback` ni son `select` final) + `do $$ begin raise exception E'%', (select string_agg(...) from resultats); end $$;`. L'erreur finale annule tout et son message contient les résultats (un `select` suivi de `rollback` ne renvoie rien par MCP).

## Gestion des comptes (cahier §4, §5.12)
- **Changements de `profiles`** (statut, rôle) : `update` direct depuis la page, autorisé par `profiles_admin_update`. Le reste passe par des RPC `security definer` qui **vérifient elles-mêmes** `is_admin()` (elles contournent les RLS) :
  - `admin_list_accounts()` : profils + e-mail + dernière connexion (l'e-mail n'est lisible que là, admins seulement) ;
  - `set_treasurer(id)` : transfert atomique (index unique : un seul `is_treasurer`), compte validé requis ;
  - `set_invite_code(code)` : 6 caractères minimum, haché ; le journal ne contient jamais le code.
- RPC « soi-même », pour tout compte connecté : `update_own_firstname(prénom)` (validé), `clear_must_change_password()`, `log_refused_login()` (compte non validé : trace la tentative).
- **Dernier admin** : trigger après `update`/`delete` sur `profiles` → erreur s'il ne reste aucun admin validé.
- **Journal `audit_log`** : `actor_id` (null = système), `action`, `target_id`, `details` (prénom copié : la ligne survit à la suppression du compte). Écrit seulement par triggers, RPC et l'Edge Function ; lu par les admins. Actions : `statut`, `role`, `tresorier`, `prenom`, `code_invitation`, `connexion_refusee`, `compte_cree`, `mot_de_passe_provisoire`, `compte_supprime`.
- **Compte créé par un admin** (`0006`) : l'Edge Function pose un ticket (`admin_account_tickets`, e-mail en minuscules, valable 5 minutes, clé secrète seulement) puis appelle `createUser` → pas de contrôle du code, profil `valide`, `must_change_password = true` ; le trigger consomme le ticket, la fonction l'efface aussi en cas d'échec. `app_metadata` n'est pas utilisable : GoTrue l'écrit après l'insertion (`TroobleshootingLogs.md`).
- **Edge Function `admin-comptes`** : `verify_jwt` désactivé (la vérification intégrée ne connaît que les anciennes clés) ; la fonction contrôle elle-même le jeton (`getUser`) et `is_admin()` avec le jeton de l'appelant avant toute action, puis agit avec la clé secrète (`SUPABASE_SECRET_KEYS.default`, sinon `SUPABASE_SERVICE_ROLE_KEY` : variables fournies par Supabase, jamais dans le dépôt). Corps JSON `{ action: 'creer' | 'mot_de_passe' | 'supprimer', … }`. Mot de passe ≥ 8 caractères vérifié ici (l'API admin ne l'impose pas). Refuse de supprimer son propre compte. CORS : `*` (la protection est le jeton). Déploiement : MCP `deploy_edge_function` avec le contenu de `index.ts`.
- Advisors Supabase attendus : « Signed-In Users Can Execute SECURITY DEFINER Function » sur les RPC ci-dessus et `is_admin` / `is_validated` (voulu : chacune vérifie le rôle elle-même) ; « RLS Enabled No Policy » sur `app_settings` et `admin_account_tickets` (voulu : aucun accès depuis la page).
- Suppression : `auth.users` → `profiles` en cascade. Toute table future qui référence `profiles` choisit `on delete set null` ou désactiver plutôt que supprimer (une dépense ne disparaît jamais).

## Réglages du projet (sécurité)
- Data API : **activée**. « Automatically expose new tables » : **désactivé**. « Enable automatic RLS » : **activé**.
- Ce réglage ne suffit pas : les privilèges par défaut du schéma `public` donnaient tout à `anon` / `authenticated`. `0005_droits_par_defaut` les a retirés (tables, séquences, fonctions). Contrôle : `information_schema.role_table_grants` et `has_function_privilege`.
- Conséquence : toute migration qui crée une table ou une fonction écrit ses `GRANT` explicites, au rôle `authenticated` uniquement et seulement les opérations utiles (jamais `anon`, jamais `all`), puis ses politiques RLS. Table sans politique = inaccessible.
- Confirmation par mail désactivée (Authentication → Sign In / Providers → section **User Signups** en haut de la page → « Confirm email » off → Save changes ; pas dans le panneau Email ; voir `TroobleshootingLogs.md`) (identifiant = e-mail saisi, aucun mail envoyé) ; limitation des tentatives de connexion activée ; mots de passe 8 caractères minimum (Sign In / Providers → panneau Email → Minimum password length = 8 → Save).
- Bucket `justificatifs` privé.
- Vérifier les réglages Auth sans le tableau de bord : `GET <SUPABASE_URL>/auth/v1/settings` avec l'en-tête `apikey: <clé anon>` → attendu `external.email: true` (fournisseur Email actif), `mailer_autoconfirm: true` (« Confirm email » désactivé), `disable_signup: false`.
- Récupération de mot de passe : Authentication → URL Configuration : Site URL = `https://ape-eycheil.github.io/app/` ; Redirect URLs = `https://ape-eycheil.github.io/app/` et `http://localhost:8080/`. Mail « Reset Password » : modèle anglais de Supabase (modifiable seulement avec un SMTP personnalisé ou l'offre Pro) ; l'appli prévient dans `view-forgot`. L'envoi par défaut de Supabase est limité à quelques mails par heure (et finit souvent en spam) : suffisant pour l'APE, sinon SMTP personnalisé.

## Un seul projet
- Un seul projet Supabase (le réel). Le fichier de `migrations/` est la source ; chaque migration et chaque réglage s'y appliquent.
- Tant que l'appli n'est pas en production, les tests (droits par rôle, parcours) tournent sur ce projet : comptes fictifs `test-xxxx@ape.invalid`, données « [TEST] » jetables, supprimés après. Scripts SQL de droits : `rollback` final.
- Dès la mise en production : plus de test sur ces données. Un projet de test se recrée alors sur un autre compte Supabase (le plan gratuit limite le nombre de projets) ; remettre un serveur `supabase-test` dans `.mcp.json`.
- Accès MCP : un serveur `supabase` dans `.mcp.json`.

## Changer le code d'invitation
Normalement depuis l'appli : Comptes → « Code d'invitation » (admin). Secours, tableau de bord → SQL Editor :
```sql
insert into public.app_settings (key, value)
values ('invite_code_hash', extensions.crypt('NOUVEAU-CODE', extensions.gen_salt('bf')))
on conflict (key) do update set value = excluded.value;
```
- Effet immédiat ; l'ancien code ne marche plus, les comptes existants ne sont pas touchés.
- Le code apparaît en clair dans l'historique de l'éditeur SQL : code jetable. Jamais écrit dans le dépôt ni les docs.
- Réel : communiquer le nouveau code aux membres.

## Invariants
- Le dépôt est public : seule la clé `anon` est utilisée côté page ; `service_role` n'entre jamais dans le dépôt.
- Statut `valide` requis pour toute lecture ; `is_validated()` / `is_admin()` (security definer) servent aux politiques.
- Seuls les admins modifient rôle, statut, `is_treasurer`. Seul le trésorier (`is_treasurer`) vérifie / pointe les dépenses.
- Le code d'invitation est vérifié par une fonction SQL, stocké haché dans `app_settings`, jamais dans la page.
- Checklists : tout compte validé lit, ajoute une ligne, modifie texte / détails / échéance et se retire lui-même ; **se désigner** : seulement sur une ligne libre (ni compte ni `other_people`) ou `open_to_all` (politique INSERT sur `item_assignees`), sinon `is_admin()` ; **cocher / décocher** : la ligne m'est confiée ou n'est à personne (ni compte ni `other_people`), sinon `is_admin()` — garanti par trigger sur `items` (une politique ne distingue pas les colonnes) ; écrire `events`, `sections`, un modèle, `items.open_to_all` : `is_bureau()` (bureau ou admin) ; désigner ou retirer un autre compte, écrire `other_people` (actions « Admin ») : `is_admin()` ; supprimer une ligne : `created_by` ou `is_bureau()`.
- `item_log` : écrit seulement par trigger (`write_item_log`, definer), jamais par la page ; `actor_id` (qui a fait le geste) et `profile_id` (pour qui) diffèrent quand un admin agit pour quelqu'un. Actions : `cree` (événement), `coche`, `decoche`, `pris`, `rendu`, `designe`, `retire`. Prénoms et texte copiés (`actor_name`, `profile_name`, `item_text`) : la ligne survit à la tâche (`item_id` → nul) ; elle part avec l'événement. Rien n'est écrit quand la tâche ou le compte disparaît (cascade). Lu par tout compte validé.
- Colonnes posées par la base, jamais accordées à la page (droits par colonne) : `created_by` (défaut `auth.uid()`), `due_date`, `done_by` / `done_at` (trigger `items_guard`). Une colonne non accordée = « permission denied », sans trigger de plus.
- Sans `auth.uid()` (migration, import par l'éditeur SQL / MCP) : gardes et contrôles de rôle ne s'appliquent pas ; `done_by` / `done_at` fournis sont gardés, `created_by` reste nul.
- `create_event(p_event jsonb, p_sections jsonb) returns uuid` (security invoker, une transaction) : crée l'événement, ses thèmes et leurs lignes ; `p_sections` = `[{title, template_id, items:[{text, details, offset_days}]}]`, `due_date = start_date + offset_days`.
- Échéances : `items.offset_days` est la référence (nul = sans date) ; `items.due_date` est recalculée par trigger (insert / update de `offset_days`, update de `events.start_date`) ; `start_date` nul → `due_date` nul. La page n'écrit jamais `due_date`.
- `events.type` : `text` + `check` (loto, noel, kermesse, vtc, vente, reunion, asso, autre) ; `asso` = « Vie de l'asso », sans date, un seul (index unique partiel) ; la page ne le crée ni ne le supprime ; titre, lieu, description modifiables par le bureau, le reste figé par `events_guard_asso` (actif même sans `auth.uid()`).
- `events.status` : `a_venir` (défaut), `en_cours`, `termine`, `annule` ; « ouvert » = ni `termine` ni `annule`.
- `templates.title` : unique, casse et espaces de bord ignorés (création, enregistrement d'une check-list, renommage) ; doublon = erreur 23505.
- `items.other_people` : `text[]` de prénoms (jamais de nom de famille).
- `items.open_to_all` : plusieurs comptes peuvent se désigner ; la ligne reste proposée à ceux qui n'y sont pas.
- Les données réelles (événement vitrine de Noël) s'insèrent par l'éditeur SQL / MCP, jamais par un fichier de `migrations/`.
- Un membre ne lit que ses propres dépenses ; bureau et admins voient toutes les dépenses ; photos (bucket privé) : lecture par le saisissant (`created_by`), le trésorier (`is_treasurer`) et les admins ; personne d'autre.
- Réglages du tableau de bord (confirmation mail désactivée, limitation des tentatives, bucket privé) : à la main, listés dans le Pending de la phase.
