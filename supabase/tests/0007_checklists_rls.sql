-- Test des droits des check-lists (0007). Sur l'unique projet, avant la mise en production.
-- Tout est annulé à la fin (rollback). Données fictives. Succès : toutes les lignes « ok ».
begin;

insert into public.app_settings (key, value)
values ('invite_code_hash', extensions.crypt('code-de-test', extensions.gen_salt('bf')))
on conflict (key) do update set value = excluded.value;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
select id::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email,
       jsonb_build_object('firstname', firstname, 'invite_code', 'code-de-test')
from (values
  ('00000000-0000-0000-0000-0000000000a1', 'test-admin@example.invalid',    'TestAdmin'),
  ('00000000-0000-0000-0000-0000000000e1', 'test-bureau@example.invalid',   'TestBureau'),
  ('00000000-0000-0000-0000-0000000000b1', 'test-membre@example.invalid',   'TestMembre'),
  ('00000000-0000-0000-0000-0000000000b2', 'test-membre2@example.invalid',  'TestMembre2'),
  ('00000000-0000-0000-0000-0000000000c1', 'test-attente@example.invalid',  'TestAttente'),
  ('00000000-0000-0000-0000-0000000000f1', 'test-desactive@example.invalid','TestDesactive'),
  ('00000000-0000-0000-0000-0000000000d1', 'test-refuse@example.invalid',   'TestRefuse')
) as u(id, email, firstname);

update public.profiles set role = 'admin',  status = 'valide'    where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'bureau', status = 'valide'    where id = '00000000-0000-0000-0000-0000000000e1';
update public.profiles set status = 'valide'    where id in ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2');
update public.profiles set status = 'desactive' where id = '00000000-0000-0000-0000-0000000000f1';
update public.profiles set status = 'refuse'    where id = '00000000-0000-0000-0000-0000000000d1';

-- ── Jeu de données (sans auth.uid() : comme un import par l'éditeur SQL) ──
insert into public.events (id, title, type, start_date) values
  ('20000000-0000-0000-0000-000000000001', '[TEST] Loto', 'loto', '2027-03-12');
insert into public.sections (id, event_id, title) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Nourriture');
insert into public.items (id, section_id, text, offset_days, other_people, open_to_all, done) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'libre 1',      -13, '{}',        false, false),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'libre 2',      null, '{}',       false, false),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 'libre 3',      null, '{}',       false, false),
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000001', 'prise par M2', -1,  '{}',        false, false),
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000001', 'sans compte',  0,   '{Prénom}',  false, false),
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000001', 'ouverte',      -7,  '{}',        true,  false),
  ('40000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000001', 'faite par M2', -20, '{}',        false, true),
  ('40000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000001', 'libre 4',      null, '{}',       false, false);
insert into public.item_assignees (item_id, profile_id) values
  ('40000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000b2'),
  ('40000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-0000000000b2'),
  ('40000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-0000000000b2');
insert into public.templates (id, title) values ('50000000-0000-0000-0000-000000000001', '[TEST] Boissons');
insert into public.template_items (template_id, text, offset_days, position) values
  ('50000000-0000-0000-0000-000000000001', 'Commander', -8, 0),
  ('50000000-0000-0000-0000-000000000001', 'Rendre les non-ouverts', 3, 1),
  ('50000000-0000-0000-0000-000000000001', 'Gobelets', null, 2);

create temp table resultats (test text, ok boolean, detail text) on commit drop;
create temp table ids (name text primary key, id uuid) on commit drop;
grant all on resultats, ids to authenticated, anon;

create function pg_temp.as_user(p_id text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true) $$;

create function pg_temp.refused(p_test text, p_sql text) returns void language plpgsql as
$$
begin
  begin
    execute p_sql;
    insert into resultats values (p_test, false, 'accepté');
  exception when others then
    insert into resultats values (p_test, true, sqlerrm);
  end;
end
$$;

-- Refus pour une cause précise : violation d'unicité sur l'index ou la contrainte nommée (une autre erreur = échec).
create function pg_temp.refused_unique(p_test text, p_sql text, p_constraint text) returns void language plpgsql as
$$
declare
  v_constraint text;
begin
  begin
    execute p_sql;
    insert into resultats values (p_test, false, 'accepté');
  exception
    when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      insert into resultats values (p_test, v_constraint is not distinct from p_constraint, coalesce(v_constraint, '?') || ' : ' || sqlerrm);
    when others then
      insert into resultats values (p_test, false, sqlstate || ' : ' || sqlerrm);
  end;
end
$$;

-- Une RLS qui refuse un update / delete ne lève pas d'erreur : on compte les lignes touchées.
create function pg_temp.rows(p_test text, p_sql text, p_expected int) returns void language plpgsql as
$$
declare
  v_count int;
begin
  begin
    execute p_sql;
    get diagnostics v_count = row_count;
    insert into resultats values (p_test, v_count = p_expected, v_count || ' ligne(s)');
  exception when others then
    insert into resultats values (p_test, false, sqlerrm);
  end;
end
$$;

create function pg_temp.truth(p_test text, p_sql text) returns void language plpgsql as
$$
declare
  v_ok boolean;
begin
  begin
    execute p_sql into v_ok;
    insert into resultats values (p_test, coalesce(v_ok, false), coalesce(v_ok::text, 'null'));
  exception when others then
    insert into resultats values (p_test, false, sqlerrm);
  end;
end
$$;

select pg_temp.truth('import : échéance calculée (J-13 du 12 mars)',
  $q$ select due_date = '2027-02-27' from public.items where id = '40000000-0000-0000-0000-000000000001' $q$);
select pg_temp.truth('import : sans J-x, sans date',
  $q$ select due_date is null from public.items where id = '40000000-0000-0000-0000-000000000002' $q$);
select pg_temp.truth('import : done_at posé',
  $q$ select done_at is not null from public.items where id = '40000000-0000-0000-0000-000000000007' $q$);

set local role authenticated;

-- ── Membre ───────────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.truth('membre : lit événements, check-lists, tâches, modèles, journal',
  $q$ select (select count(*) from public.events where title = '[TEST] Loto') = 1
         and (select count(*) from public.items where section_id = '30000000-0000-0000-0000-000000000001') = 8
         and (select count(*) from public.template_items where template_id = '50000000-0000-0000-0000-000000000001') = 3
         and (select count(*) from public.item_assignees) >= 3
         and (select count(*) from public.item_log where event_id = '20000000-0000-0000-0000-000000000001') >= 3 $q$);
select pg_temp.rows('membre : ajoute une tâche',
  $q$ with x as (insert into public.items (section_id, text, offset_days) values ('30000000-0000-0000-0000-000000000001', 'ma tâche', -2) returning id)
      insert into ids select 'mine', id from x $q$, 1);
select pg_temp.truth('membre : created_by et échéance posés par la base',
  $q$ select created_by = '00000000-0000-0000-0000-0000000000b1' and due_date = '2027-03-10'
      from public.items where id = (select id from ids where name = 'mine') $q$);
select pg_temp.refused('membre : insert avec done refusé',
  $q$ insert into public.items (section_id, text, done) values ('30000000-0000-0000-0000-000000000001', 'x', true) $q$);
select pg_temp.refused('membre : insert ouverte à tous refusé',
  $q$ insert into public.items (section_id, text, open_to_all) values ('30000000-0000-0000-0000-000000000001', 'x', true) $q$);
select pg_temp.refused('membre : insert avec other_people refusé',
  $q$ insert into public.items (section_id, text, other_people) values ('30000000-0000-0000-0000-000000000001', 'x', '{Pirate}') $q$);
select pg_temp.refused('membre : insert avec created_by refusé',
  $q$ insert into public.items (section_id, text, created_by) values ('30000000-0000-0000-0000-000000000001', 'x', '00000000-0000-0000-0000-0000000000e1') $q$);
select pg_temp.refused('membre : insert avec due_date refusé',
  $q$ insert into public.items (section_id, text, due_date) values ('30000000-0000-0000-0000-000000000001', 'x', '2027-01-01') $q$);

select pg_temp.rows('membre : se désigne sur une tâche libre',
  $q$ insert into public.item_assignees (item_id, profile_id) values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1') $q$, 1);
select pg_temp.rows('membre : se retire',
  $q$ delete from public.item_assignees where item_id = '40000000-0000-0000-0000-000000000001' and profile_id = '00000000-0000-0000-0000-0000000000b1' $q$, 1);
select pg_temp.rows('membre : se redésigne',
  $q$ insert into public.item_assignees (item_id, profile_id) values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1') $q$, 1);
select pg_temp.rows('membre : coche sa tâche',
  $q$ update public.items set done = true where id = '40000000-0000-0000-0000-000000000001' $q$, 1);
select pg_temp.truth('membre : done_by / done_at posés par la base',
  $q$ select done_by = '00000000-0000-0000-0000-0000000000b1' and done_at is not null from public.items where id = '40000000-0000-0000-0000-000000000001' $q$);
select pg_temp.rows('membre : coche une tâche libre',
  $q$ update public.items set done = true where id = '40000000-0000-0000-0000-000000000002' $q$, 1);
select pg_temp.rows('membre : décoche une tâche libre',
  $q$ update public.items set done = false where id = '40000000-0000-0000-0000-000000000002' $q$, 1);
select pg_temp.refused('membre : ne coche pas la tâche d''un autre',
  $q$ update public.items set done = true where id = '40000000-0000-0000-0000-000000000004' $q$);
select pg_temp.refused('membre : ne coche pas une tâche confiée à un prénom',
  $q$ update public.items set done = true where id = '40000000-0000-0000-0000-000000000005' $q$);
select pg_temp.refused('membre : ne décoche pas la tâche d''un autre',
  $q$ update public.items set done = false where id = '40000000-0000-0000-0000-000000000007' $q$);
select pg_temp.refused('membre : ne désigne pas un autre compte',
  $q$ insert into public.item_assignees (item_id, profile_id) values ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000b2') $q$);
select pg_temp.refused('membre : ne se met pas sur une tâche prise non ouverte',
  $q$ insert into public.item_assignees (item_id, profile_id) values ('40000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000b1') $q$);
select pg_temp.refused('membre : ne se met pas sur une tâche confiée à un prénom',
  $q$ insert into public.item_assignees (item_id, profile_id) values ('40000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-0000000000b1') $q$);
select pg_temp.rows('membre : participe à une tâche ouverte à tous',
  $q$ insert into public.item_assignees (item_id, profile_id) values ('40000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-0000000000b1') $q$, 1);
select pg_temp.truth('ouverte à tous : deux participants',
  $q$ select count(*) = 2 from public.item_assignees where item_id = '40000000-0000-0000-0000-000000000006' $q$);
select pg_temp.rows('membre : ne retire pas un autre compte',
  $q$ delete from public.item_assignees where item_id = '40000000-0000-0000-0000-000000000004' $q$, 0);
select pg_temp.rows('membre : modifie le texte d''une tâche d''un autre',
  $q$ update public.items set text = 'prise par M2 (corrigé)' where id = '40000000-0000-0000-0000-000000000004' $q$, 1);
select pg_temp.rows('membre : change le J-x',
  $q$ update public.items set offset_days = -3 where id = '40000000-0000-0000-0000-000000000002' $q$, 1);
select pg_temp.truth('membre : échéance recalculée',
  $q$ select due_date = '2027-03-09' from public.items where id = '40000000-0000-0000-0000-000000000002' $q$);
select pg_temp.refused('membre : n''ouvre pas une tâche à tous',
  $q$ update public.items set open_to_all = true where id = '40000000-0000-0000-0000-000000000003' $q$);
select pg_temp.refused('membre : n''écrit pas other_people',
  $q$ update public.items set other_people = '{Pirate}' where id = '40000000-0000-0000-0000-000000000003' $q$);
select pg_temp.refused('membre : created_by non modifiable',
  $q$ update public.items set created_by = '00000000-0000-0000-0000-0000000000b1' where id = '40000000-0000-0000-0000-000000000003' $q$);
select pg_temp.refused('membre : section_id non modifiable',
  $q$ update public.items set section_id = '30000000-0000-0000-0000-000000000001' where id = '40000000-0000-0000-0000-000000000003' $q$);
select pg_temp.refused('membre : due_date non modifiable',
  $q$ update public.items set due_date = '2027-01-01' where id = '40000000-0000-0000-0000-000000000003' $q$);
select pg_temp.refused('membre : done_by non modifiable',
  $q$ update public.items set done_by = null where id = '40000000-0000-0000-0000-000000000007' $q$);
select pg_temp.rows('membre : ne supprime pas la tâche d''un autre',
  $q$ delete from public.items where id = '40000000-0000-0000-0000-000000000003' $q$, 0);
select pg_temp.rows('membre : supprime sa tâche',
  $q$ delete from public.items where id = (select id from ids where name = 'mine') $q$, 1);
select pg_temp.refused('membre : ne crée pas d''événement',
  $q$ insert into public.events (title, type) values ('x', 'autre') $q$);
select pg_temp.rows('membre : ne modifie pas un événement',
  $q$ update public.events set title = 'x' where id = '20000000-0000-0000-0000-000000000001' $q$, 0);
select pg_temp.rows('membre : n''écrit pas les leçons',
  $q$ update public.events set lessons = 'x' where id = '20000000-0000-0000-0000-000000000001' $q$, 0);
select pg_temp.rows('membre : ne supprime pas un événement',
  $q$ delete from public.events where id = '20000000-0000-0000-0000-000000000001' $q$, 0);
select pg_temp.refused('membre : ne crée pas de check-list',
  $q$ insert into public.sections (event_id, title) values ('20000000-0000-0000-0000-000000000001', 'x') $q$);
select pg_temp.rows('membre : ne renomme pas une check-list',
  $q$ update public.sections set title = 'x' where id = '30000000-0000-0000-0000-000000000001' $q$, 0);
select pg_temp.refused('membre : ne crée pas de modèle',
  $q$ insert into public.templates (title) values ('x') $q$);
select pg_temp.refused('membre : n''ajoute pas d''étape de modèle',
  $q$ insert into public.template_items (template_id, text) values ('50000000-0000-0000-0000-000000000001', 'x') $q$);
select pg_temp.rows('membre : ne modifie pas une étape de modèle',
  $q$ update public.template_items set text = 'x' where template_id = '50000000-0000-0000-0000-000000000001' $q$, 0);
select pg_temp.refused('membre : n''écrit pas le journal',
  $q$ insert into public.item_log (event_id, action) values ('20000000-0000-0000-0000-000000000001', 'coche') $q$);
select pg_temp.refused('membre : ne modifie pas le journal',
  $q$ update public.item_log set action = 'coche' $q$);
select pg_temp.refused('membre : ne vide pas le journal',
  $q$ delete from public.item_log $q$);
select pg_temp.refused('membre : apply_template refusé',
  $q$ select public.apply_template('20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001') $q$);
select pg_temp.refused('membre : save_section_as_template refusé',
  $q$ select public.save_section_as_template('30000000-0000-0000-0000-000000000001', 'x') $q$);
select pg_temp.refused('membre : create_event refusé',
  $q$ select public.create_event('{"title":"x","type":"autre"}', '[]') $q$);
select pg_temp.truth('journal : pris, rendu, coché, décoché par le membre',
  $q$ select count(*) filter (where action = 'pris') = 3 and count(*) filter (where action = 'rendu') = 1
         and count(*) filter (where action = 'coche') = 2 and count(*) filter (where action = 'decoche') = 1
         and bool_and(actor_name = 'TestMembre')
      from public.item_log where actor_id = '00000000-0000-0000-0000-0000000000b1' $q$);

-- ── Bureau (non admin) ───────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.rows('bureau : crée un événement (create_event)',
  $q$ insert into ids select 'ev', public.create_event(
        '{"title":"[TEST] Kermesse","type":"kermesse","start_date":"2027-06-05","place":"Parc"}',
        '[{"title":"Boissons","template_id":"50000000-0000-0000-0000-000000000001","items":[{"text":"Commander","offset_days":-8},{"text":"Gobelets"}]},
          {"title":"Vide","items":[]}]') $q$, 1);
select pg_temp.truth('create_event : check-lists, tâches et échéances',
  $q$ select count(distinct s.id) = 2 and count(i.id) = 2
         and count(*) filter (where i.text = 'Commander' and i.due_date = '2027-05-28') = 1
         and count(*) filter (where i.text = 'Gobelets' and i.due_date is null) = 1
      from public.sections s left join public.items i on i.section_id = s.id
      where s.event_id = (select id from ids where name = 'ev') $q$);
select pg_temp.truth('journal : événement créé',
  $q$ select count(*) = 1 from public.item_log where event_id = (select id from ids where name = 'ev') and action = 'cree' $q$);
select pg_temp.rows('bureau : événement sans date',
  $q$ insert into ids select 'nodate', public.create_event('{"title":"[TEST] Sans date","type":"autre"}',
        '[{"title":"T","items":[{"text":"J-13","offset_days":-13}]}]') $q$, 1);
select pg_temp.truth('événement sans date : due_date nulle',
  $q$ select i.due_date is null and i.offset_days = -13 from public.items i join public.sections s on s.id = i.section_id
      where s.event_id = (select id from ids where name = 'nodate') $q$);
select pg_temp.rows('bureau : fixe la date plus tard',
  $q$ update public.events set start_date = '2027-01-20' where id = (select id from ids where name = 'nodate') $q$, 1);
select pg_temp.truth('date fixée : échéances calculées',
  $q$ select i.due_date = '2027-01-07' from public.items i join public.sections s on s.id = i.section_id
      where s.event_id = (select id from ids where name = 'nodate') $q$);
select pg_temp.rows('bureau : décale la date du loto',
  $q$ update public.events set start_date = '2027-03-19' where id = '20000000-0000-0000-0000-000000000001' $q$, 1);
select pg_temp.truth('date changée : échéances décalées',
  $q$ select due_date = '2027-03-06' from public.items where id = '40000000-0000-0000-0000-000000000001' $q$);
select pg_temp.rows('bureau : écrit les leçons',
  $q$ update public.events set lessons = 'Prévoir plus de gobelets' where id = '20000000-0000-0000-0000-000000000001' $q$, 1);
select pg_temp.rows('bureau : applique un modèle',
  $q$ insert into ids select 'applied', public.apply_template('20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001') $q$, 1);
select pg_temp.truth('apply_template : étapes copiées, dates calculées',
  $q$ select count(*) = 3 and count(*) filter (where text = 'Commander' and due_date = '2027-03-11') = 1
      from public.items where section_id = (select id from ids where name = 'applied') $q$);
select pg_temp.rows('bureau : enregistre une check-list comme modèle',
  $q$ insert into ids select 'tpl', public.save_section_as_template('30000000-0000-0000-0000-000000000001', '[TEST] Nourriture') $q$, 1);
select pg_temp.truth('save_section_as_template : étapes sans personnes ni cases, J-x gardé',
  $q$ select count(*) = 8 and count(*) filter (where text = 'libre 1' and offset_days = -13) = 1
      from public.template_items where template_id = (select id from ids where name = 'tpl') $q$);
select pg_temp.refused('bureau : modèle au titre déjà pris refusé (casse, espaces)',
  $q$ select public.save_section_as_template('30000000-0000-0000-0000-000000000001', '  [test] NOURRITURE ') $q$);
select pg_temp.truth('titre déjà pris : message clair (0010)',
  $q$ select detail = 'Un modèle porte déjà ce titre.' from resultats where test = 'bureau : modèle au titre déjà pris refusé (casse, espaces)' $q$);
select pg_temp.refused_unique('bureau : n''insère pas un modèle au titre déjà pris',
  $q$ insert into public.templates (title) values ('[test] boissons') $q$, 'templates_title_unique');
select pg_temp.refused_unique('bureau : ne renomme pas un modèle en un titre déjà pris',
  $q$ update public.templates set title = '[TEST] Nourriture ' where id = '50000000-0000-0000-0000-000000000001' $q$, 'templates_title_unique');
select pg_temp.rows('bureau : ouvre une tâche à tous',
  $q$ update public.items set open_to_all = true where id = '40000000-0000-0000-0000-000000000003' $q$, 1);
select pg_temp.refused('bureau : ne désigne pas un autre compte',
  $q$ insert into public.item_assignees (item_id, profile_id) values ('40000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-0000000000b1') $q$);
select pg_temp.refused('bureau : ne coche pas la tâche d''un autre',
  $q$ update public.items set done = true where id = '40000000-0000-0000-0000-000000000004' $q$);
select pg_temp.refused('bureau : n''écrit pas other_people',
  $q$ update public.items set other_people = '{Prénom}' where id = '40000000-0000-0000-0000-000000000008' $q$);
select pg_temp.rows('bureau : renomme une check-list',
  $q$ update public.sections set title = 'Nourriture faite maison' where id = '30000000-0000-0000-0000-000000000001' $q$, 1);
select pg_temp.rows('bureau : modifie un modèle',
  $q$ update public.template_items set offset_days = -9 where template_id = '50000000-0000-0000-0000-000000000001' and text = 'Commander' $q$, 1);
select pg_temp.rows('bureau : supprime une tâche prise',
  $q$ delete from public.items where id = '40000000-0000-0000-0000-000000000006' $q$, 1);
select pg_temp.truth('tâche supprimée : son journal reste (texte copié, item_id nul)',
  $q$ select count(*) >= 2 and bool_and(item_id is null) from public.item_log where item_text = 'ouverte' $q$);
select pg_temp.truth('« Vie de l''asso » : un premier accepté (ou déjà là)',
  $q$ select exists (select 1 from public.events where type = 'asso')
          or public.create_event('{"title":"Vie de l''asso","type":"asso"}', '[]') is not null $q$);
select pg_temp.refused('bureau : un seul événement « Vie de l''asso »',
  $q$ select public.create_event('{"title":"Vie 2","type":"asso"}', '[]') $q$);
select pg_temp.refused('bureau : ne transforme pas un événement en « Vie de l''asso »',
  $q$ update public.events set type = 'asso' where id = '20000000-0000-0000-0000-000000000001' $q$);
select pg_temp.rows('bureau : ne supprime pas « Vie de l''asso »',
  $q$ delete from public.events where type = 'asso' $q$, 0);
select pg_temp.refused('bureau : « Vie de l''asso » garde son type',
  $q$ update public.events set type = 'autre' where type = 'asso' $q$);
select pg_temp.refused('bureau : « Vie de l''asso » reste sans date',
  $q$ update public.events set start_date = '2027-01-01' where type = 'asso' $q$);
select pg_temp.refused('bureau : « Vie de l''asso » reste sans heure',
  $q$ update public.events set start_time = '18:00' where type = 'asso' $q$);
select pg_temp.refused('bureau : « Vie de l''asso » reste sans date de fin',
  $q$ update public.events set end_date = '2027-01-02' where type = 'asso' $q$);
select pg_temp.refused('bureau : « Vie de l''asso » ne se clôt pas',
  $q$ update public.events set status = 'termine' where type = 'asso' $q$);
select pg_temp.rows('bureau : modifie la description de « Vie de l''asso »',
  $q$ update public.events set description = 'Tâches hors événement' where type = 'asso' $q$, 1);

-- ── Admin ────────────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.rows('admin : désigne un autre compte',
  $q$ insert into public.item_assignees (item_id, profile_id) values ('40000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-0000000000b2') $q$, 1);
select pg_temp.truth('journal : désigné par l''admin (actor ≠ profile)',
  $q$ select count(*) = 1 from public.item_log where item_id = '40000000-0000-0000-0000-000000000008' and action = 'designe'
         and actor_id = '00000000-0000-0000-0000-0000000000a1' and profile_id = '00000000-0000-0000-0000-0000000000b2'
         and actor_name = 'TestAdmin' and profile_name = 'TestMembre2' $q$);
select pg_temp.rows('admin : coche la tâche d''un autre',
  $q$ update public.items set done = true where id = '40000000-0000-0000-0000-000000000008' $q$, 1);
select pg_temp.truth('admin : done_by = l''admin',
  $q$ select done_by = '00000000-0000-0000-0000-0000000000a1' from public.items where id = '40000000-0000-0000-0000-000000000008' $q$);
select pg_temp.rows('admin : écrit other_people',
  $q$ update public.items set other_people = '{Prénom}' where id = '40000000-0000-0000-0000-000000000002' $q$, 1);
select pg_temp.rows('admin : retire un autre compte',
  $q$ delete from public.item_assignees where item_id = '40000000-0000-0000-0000-000000000004' $q$, 1);
select pg_temp.truth('journal : retiré par l''admin',
  $q$ select count(*) = 1 from public.item_log where item_id = '40000000-0000-0000-0000-000000000004' and action = 'retire'
         and actor_id = '00000000-0000-0000-0000-0000000000a1' $q$);
select pg_temp.rows('admin : ne supprime pas « Vie de l''asso »',
  $q$ delete from public.events where type = 'asso' $q$, 0);

-- ── Comptes non validés : rien ───────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select pg_temp.truth('en attente : ne lit rien',
  $q$ select (select count(*) from public.events) + (select count(*) from public.items) + (select count(*) from public.templates)
           + (select count(*) from public.item_log) + (select count(*) from public.item_assignees) = 0 $q$);
select pg_temp.refused('en attente : n''ajoute pas de tâche',
  $q$ insert into public.items (section_id, text) values ('30000000-0000-0000-0000-000000000001', 'x') $q$);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.truth('désactivé : ne lit rien',
  $q$ select (select count(*) from public.events) + (select count(*) from public.items) = 0 $q$);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.truth('refusé : ne lit rien',
  $q$ select (select count(*) from public.events) + (select count(*) from public.items) = 0 $q$);

reset role;
set local role anon;
select pg_temp.refused('anon : ne lit pas les événements', $q$ select count(*) from public.events $q$);
select pg_temp.refused('anon : create_event refusé', $q$ select public.create_event('{"title":"x","type":"autre"}', '[]') $q$);

-- ── Suppressions en cascade ──────────────────────────────────────────────────
reset role;
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.rows('bureau : supprime un événement avec tâches prises',
  $q$ delete from public.events where id = '20000000-0000-0000-0000-000000000001' $q$, 1);
select pg_temp.truth('événement supprimé : check-lists, tâches, journal partis',
  $q$ select (select count(*) from public.sections where event_id = '20000000-0000-0000-0000-000000000001')
           + (select count(*) from public.item_log where event_id = '20000000-0000-0000-0000-000000000001') = 0 $q$);

reset role;
-- Sans auth.uid() (import par l'éditeur SQL / MCP) : la garde de « Vie de l'asso » tient quand même.
select set_config('request.jwt.claims', '', true);
select pg_temp.truth('sans auth.uid() : contexte vérifié', $q$ select auth.uid() is null $q$);
select pg_temp.refused('sans auth.uid() : « Vie de l''asso » reste sans date',
  $q$ update public.events set start_date = '2027-01-01' where type = 'asso' $q$);
insert into public.item_assignees (item_id, profile_id)
select i.id, '00000000-0000-0000-0000-0000000000b2' from public.items i
join public.sections s on s.id = i.section_id where s.event_id = (select id from ids where name = 'ev') limit 1;
select pg_temp.rows('suppression d''un compte désigné',
  $q$ delete from auth.users where id = '00000000-0000-0000-0000-0000000000b2' $q$, 1);

select case when ok then 'ok' else 'ÉCHEC' end as statut, test, detail from resultats order by ok, test;

rollback;
