-- Test des droits sur `profiles` (0001 + 0002). Sur l'unique projet, avant la mise en production.
-- Tout est annulé à la fin (rollback) : aucun compte ni code ne reste. Données fictives.
-- Succès : la requête se termine sans erreur et renvoie les lignes « ok … ».
begin;

-- Code d'invitation temporaire (annulé avec le reste).
insert into public.app_settings (key, value)
values ('invite_code_hash', extensions.crypt('code-de-test', extensions.gen_salt('bf')))
on conflict (key) do update set value = excluded.value;

-- Quatre comptes via les vrais triggers d'inscription : tous « en_attente » au départ.
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-admin@example.invalid',   '{"firstname":"TestAdmin","invite_code":"code-de-test"}'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-membre@example.invalid',  '{"firstname":"TestMembre","invite_code":"code-de-test"}'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-attente@example.invalid', '{"firstname":"TestAttente","invite_code":"code-de-test"}');

-- Promotion en postgres (équivaut à la promotion SQL du premier admin).
update public.profiles set role = 'admin',  status = 'valide' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'membre', status = 'valide' where id = '00000000-0000-0000-0000-0000000000b1';

create temp table resultats (test text, ok boolean, detail text) on commit drop;
grant all on resultats to authenticated, anon;

-- Le code d'invitation ne reste pas dans les métadonnées.
insert into resultats select 'code effacé des métadonnées', count(*) = 0, count(*)::text
from auth.users where raw_user_meta_data ? 'invite_code' and email like '%@example.invalid';

-- Inscription sans bon code : refusée.
do $$ begin
  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mauvais@example.invalid', '{"firstname":"X","invite_code":"faux"}');
    insert into resultats values ('mauvais code refusé', false, 'compte créé');
  exception when others then
    insert into resultats values ('mauvais code refusé', true, sqlerrm);
  end;
end $$;

-- En attente : ne lit que son propre profil, ne modifie rien.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
insert into resultats select 'attente : ne voit que son profil', count(*) = 1, count(*)::text from public.profiles;
with u as (update public.profiles set role = 'admin', status = 'valide' where id = '00000000-0000-0000-0000-0000000000c1' returning 1)
insert into resultats select 'attente : ne peut pas se promouvoir', count(*) = 0, count(*)::text from u;
insert into resultats select 'attente : is_validated() faux', not public.is_validated(), public.is_validated()::text;

-- Membre validé : lit tous les profils, ne modifie rien.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
insert into resultats select 'membre : lit tous les profils', count(*) >= 3, count(*)::text from public.profiles;
with u as (update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000b1' returning 1)
insert into resultats select 'membre : ne peut pas se promouvoir', count(*) = 0, count(*)::text from u;
-- is_treasurer n'est plus modifiable directement (0004 : RPC set_treasurer).
do $$ begin
  begin
    update public.profiles set is_treasurer = true where id = '00000000-0000-0000-0000-0000000000b1';
    insert into resultats values ('membre : ne peut pas se faire trésorier', false, 'update accepté');
  exception when insufficient_privilege then
    insert into resultats values ('membre : ne peut pas se faire trésorier', true, 'permission denied');
  end;
end $$;

-- Admin : peut valider un compte en attente.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
with u as (update public.profiles set status = 'valide' where id = '00000000-0000-0000-0000-0000000000c1' returning 1)
insert into resultats select 'admin : valide un compte', count(*) = 1, count(*)::text from u;

-- Anonyme : aucun accès.
reset role;
set local role anon;
do $$ begin
  begin
    perform 1 from public.profiles;
    insert into resultats values ('anon : lecture refusée', false, 'lecture possible');
  exception when insufficient_privilege then
    insert into resultats values ('anon : lecture refusée', true, 'permission denied');
  end;
end $$;

-- app_settings illisible pour un compte connecté.
reset role;
set local role authenticated;
do $$ begin
  begin
    perform 1 from public.app_settings;
    insert into resultats values ('app_settings illisible', false, 'lecture possible');
  exception when insufficient_privilege then
    insert into resultats values ('app_settings illisible', true, 'permission denied');
  end;
end $$;

reset role;
select case when ok then 'ok' else 'ÉCHEC' end as statut, test, detail from resultats order by ok, test;

rollback;
