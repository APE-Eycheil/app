# supabase/

Base, droits (RLS) et réglages. **Écrire les RLS avant les écrans** qui lisent la table.

| Élément | Rôle |
|---|---|
| `migrations/NNNN_nom.sql` | SQL numéroté, appliqué dans l'ordre ; RLS activée dès la création de chaque table |
| `0001_profiles` | `profiles`, `is_validated()`, `is_admin()` |
| `0002_inscription` | `app_settings` (hash du code), triggers `auth.users` : contrôle du code, effacement du code des métadonnées, création du profil |
| `0003_bucket_justificatifs` | Bucket `justificatifs` privé, sans politique (les politiques viennent avec les dépenses) |
| `tests/0001_profiles_rls.sql` | Droits de `profiles` / `app_settings` / anon, via les vrais triggers d'inscription, code temporaire, `rollback` final. Résultat attendu : toutes les lignes `ok` |

## Réglages du projet (sécurité)
- Data API : **activée**. « Automatically expose new tables » : **désactivé**. « Enable automatic RLS » : **activé**.
- Conséquence : toute migration qui crée une table écrit ses `GRANT` explicites, au rôle `authenticated` uniquement et seulement les opérations utiles (jamais `anon`, jamais `all`), puis ses politiques RLS. Table sans politique = inaccessible.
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
Tableau de bord → SQL Editor :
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
- Un membre ne lit que ses propres dépenses ; bureau et admins voient toutes les dépenses ; photos : bucket privé, accès selon les mêmes droits.
- Réglages du tableau de bord (confirmation mail désactivée, limitation des tentatives, bucket privé) : à la main, listés dans le Pending de la phase.
