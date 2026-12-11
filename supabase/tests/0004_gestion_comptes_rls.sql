-- Test de la gestion des comptes (0004). Sur l'unique projet, avant la mise en production.
-- Tout est annulé à la fin (rollback) : aucun compte, code ni ligne de journal ne reste. Données fictives.
-- Succès : la requête se termine sans erreur et renvoie les lignes « ok … ».
begin;

insert into public.app_settings (key, value)
values ('invite_code_hash', extensions.crypt('code-de-test', extensions.gen_salt('bf')))
on conflict (key) do update set value = excluded.value;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-admin@example.invalid',   '{"firstname":"TestAdmin","invite_code":"code-de-test"}'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-membre@example.invalid',  '{"firstname":"TestMembre","invite_code":"code-de-test"}'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-attente@example.invalid', '{"firstname":"TestAttente","invite_code":"code-de-test"}');
-- Compte créé par un admin (Edge Function, 0006) : ticket posé avec la clé secrète, sans code.
insert into public.admin_account_tickets (email) values ('test-cree@example.invalid');
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'Test-Cree@example.invalid', '{"firstname":"TestCree"}');

update public.profiles set role = 'admin',  status = 'valide' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'membre', status = 'valide' where id = '00000000-0000-0000-0000-0000000000b1';
-- Seul admin validé de la transaction : TestAdmin (les vrais admins sont rétrogradés, annulé au rollback).
update public.profiles set role = 'membre' where role = 'admin' and id <> '00000000-0000-0000-0000-0000000000a1';

create temp table resultats (test text, ok boolean, detail text) on commit drop;
grant all on resultats to authenticated, anon;

insert into resultats select 'créé par admin : validé, mot de passe à changer', status = 'valide' and must_change_password, status::text
from public.profiles where id = '00000000-0000-0000-0000-0000000000d1';
insert into resultats select 'ticket consommé', count(*) = 0, count(*)::text from public.admin_account_tickets;
-- Ticket périmé (plus de 5 minutes) : le code redevient obligatoire.
insert into public.admin_account_tickets (email, created_at) values ('perime@example.invalid', now() - interval '6 minutes');
do $$ begin
  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'perime@example.invalid', '{"firstname":"X"}');
    insert into resultats values ('ticket périmé refusé', false, 'compte créé');
  exception when others then
    insert into resultats values ('ticket périmé refusé', true, sqlerrm);
  end;
end $$;

-- Sans code ni ticket : toujours refusé.
do $$ begin
  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sans-code@example.invalid', '{"firstname":"X"}');
    insert into resultats values ('sans code ni ticket refusé', false, 'compte créé');
  exception when others then
    insert into resultats values ('sans code ni ticket refusé', true, sqlerrm);
  end;
end $$;

set local role authenticated;

-- ── En attente ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select public.log_refused_login();
do $$ begin
  begin
    perform public.update_own_firstname('Pirate');
    insert into resultats values ('attente : prénom non modifiable', false, 'accepté');
  exception when others then
    insert into resultats values ('attente : prénom non modifiable', true, sqlerrm);
  end;
end $$;

-- ── Membre ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
do $$
declare
  v_call text;
begin
  foreach v_call in array array[
    'select public.admin_list_accounts()',
    'select public.set_treasurer(''00000000-0000-0000-0000-0000000000b1'')',
    'select public.set_invite_code(''pirate-code'')'
  ] loop
    begin
      execute v_call;
      insert into resultats values ('membre refusé : ' || v_call, false, 'accepté');
    exception when others then
      insert into resultats values ('membre refusé : ' || v_call, true, sqlerrm);
    end;
  end loop;
  begin
    perform public.write_audit('faux', null, '{}');
    insert into resultats values ('write_audit non appelable', false, 'accepté');
  exception when insufficient_privilege then
    insert into resultats values ('write_audit non appelable', true, 'permission denied');
  end;
  begin
    insert into public.audit_log (action) values ('faux');
    insert into resultats values ('audit_log : insert direct refusé', false, 'accepté');
  exception when insufficient_privilege then
    insert into resultats values ('audit_log : insert direct refusé', true, 'permission denied');
  end;
end $$;
do $$ begin
  begin
    insert into public.admin_account_tickets (email) values ('pirate@example.invalid');
    insert into resultats values ('membre : pas de ticket', false, 'accepté');
  exception when insufficient_privilege then
    insert into resultats values ('membre : pas de ticket', true, 'permission denied');
  end;
end $$;
insert into resultats select 'membre : journal illisible', count(*) = 0, count(*)::text from public.audit_log;
select public.update_own_firstname('  TestMembre2  ');
insert into resultats select 'membre : change son prénom', firstname = 'TestMembre2', firstname
from public.profiles where id = '00000000-0000-0000-0000-0000000000b1';

-- ── Compte créé : efface son propre drapeau ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select public.clear_must_change_password();
insert into resultats select 'drapeau mot de passe effacé par le compte', not must_change_password, must_change_password::text
from public.profiles where id = '00000000-0000-0000-0000-0000000000d1';

-- ── Admin ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
insert into resultats select 'admin : liste avec e-mail', count(*) filter (where email = 'test-membre@example.invalid') = 1, count(*)::text
from public.admin_list_accounts();
select public.set_treasurer('00000000-0000-0000-0000-0000000000b1');
insert into resultats select 'admin : un seul trésorier après transfert',
  count(*) = 1 and bool_and(id = '00000000-0000-0000-0000-0000000000b1'), count(*)::text
from public.profiles where is_treasurer;
do $$ begin
  begin
    perform public.set_treasurer('00000000-0000-0000-0000-0000000000c1');
    insert into resultats values ('admin : trésorier en attente refusé', false, 'accepté');
  exception when others then
    insert into resultats values ('admin : trésorier en attente refusé', true, sqlerrm);
  end;
  begin
    perform public.set_invite_code('court');
    insert into resultats values ('admin : code trop court refusé', false, 'accepté');
  exception when others then
    insert into resultats values ('admin : code trop court refusé', true, sqlerrm);
  end;
  begin
    update public.profiles set role = 'membre' where id = '00000000-0000-0000-0000-0000000000a1';
    insert into resultats values ('dernier admin : rétrogradation refusée', false, 'accepté');
  exception when others then
    insert into resultats values ('dernier admin : rétrogradation refusée', true, sqlerrm);
  end;
  begin
    update public.profiles set status = 'desactive' where id = '00000000-0000-0000-0000-0000000000a1';
    insert into resultats values ('dernier admin : désactivation refusée', false, 'accepté');
  exception when others then
    insert into resultats values ('dernier admin : désactivation refusée', true, sqlerrm);
  end;
end $$;
select public.set_invite_code('nouveau-code-test');
with u as (update public.profiles set status = 'refuse' where id = '00000000-0000-0000-0000-0000000000c1' returning 1)
insert into resultats select 'admin : refuse un compte', count(*) = 1, count(*)::text from u;
insert into resultats select 'journal : actions tracées',
  count(*) filter (where action = 'connexion_refusee') = 1
  and count(*) filter (where action = 'tresorier') >= 2
  and count(*) filter (where action = 'code_invitation') = 1
  and count(*) filter (where action = 'statut' and details ->> 'apres' = 'refuse') = 1
  and count(*) filter (where action = 'prenom') = 1,
  count(*)::text
from public.audit_log where created_at = now();
insert into resultats select 'journal : jamais le code', count(*) = 0, count(*)::text
from public.audit_log where details::text like '%nouveau-code-test%';

reset role;
insert into resultats select 'nouveau code actif',
  extensions.crypt('nouveau-code-test', value) = value, '' from public.app_settings where key = 'invite_code_hash';

select case when ok then 'ok' else 'ÉCHEC' end as statut, test, detail from resultats order by ok, test;

rollback;
