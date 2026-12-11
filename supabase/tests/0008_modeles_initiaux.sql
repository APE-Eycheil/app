-- Test des modèles initiaux et de « Vie de l'asso » (0008), après application (ou dans la même transaction).
-- Modèles : seuls ceux de 0008 (created_by nul) ; vrai tant qu'ils n'ont pas été modifiés dans l'appli.
-- Tout est annulé à la fin (rollback). Succès : toutes les lignes « ok ».
begin;

create temp table resultats (test text, ok boolean, detail text) on commit drop;

insert into resultats
select 'modèles : 8 titres dans l''ordre',
       string_agg(title, ' | ' order by position) = 'Décision et partenaire | Nourriture faite maison | Boissons | Matériel | Caisse | Bénévoles | Communication | Rangement et bilan',
       string_agg(title || '=' || position, ', ' order by position)
from public.templates where created_by is null;

insert into resultats
select 'étapes : 41 au total, toutes avec un J-x', count(*) = 41 and count(offset_days) = 41, count(*) || ' / ' || count(offset_days)
from public.template_items ti join public.templates t on t.id = ti.template_id
where t.created_by is null and ti.created_by is null;

insert into resultats
select 'étapes : positions 0..n-1 sans trou par modèle', bool_and(ok), count(*) || ' modèle(s)'
from (select min(ti.position) = 0 and max(ti.position) = count(*) - 1 and count(distinct ti.position) = count(*) as ok
      from public.template_items ti join public.templates t on t.id = ti.template_id
      where t.created_by is null group by ti.template_id) p;

insert into resultats
select 'étapes : rangées par J-x', coalesce(bool_and(offset_days >= previous), true), count(*) || ' paire(s)'
from (select ti.offset_days, lag(ti.offset_days) over (partition by ti.template_id order by ti.position) as previous
      from public.template_items ti join public.templates t on t.id = ti.template_id
      where t.created_by is null) s
where previous is not null;

-- Titre modifiable dans l'appli : seuls type, date et statut sont gardés (0009).
insert into resultats
select 'Vie de l''asso : une seule, sans date, à venir',
       count(*) = 1 and bool_and(start_date is null and status = 'a_venir'),
       count(*) || ' ligne(s)'
from public.events where type = 'asso';

insert into resultats
select 'Vie de l''asso : création au journal', count(*) = 1, count(*) || ' ligne(s)'
from public.item_log l join public.events e on e.id = l.event_id
where e.type = 'asso' and l.action = 'cree';

do $$
begin
  insert into public.events (title, type) values ('[TEST] seconde vie de l''asso', 'asso');
  insert into resultats values ('Vie de l''asso : seconde refusée', false, 'acceptée');
exception when unique_violation then
  insert into resultats values ('Vie de l''asso : seconde refusée', true, sqlerrm);
end $$;

select case when ok then 'ok' else 'ÉCHEC' end as statut, test, detail from resultats order by ok, test;

rollback;
