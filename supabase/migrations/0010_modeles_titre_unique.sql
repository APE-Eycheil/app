-- 0010 — Titre de modèle unique (casse et espaces de bord ignorés).
-- La page refuse déjà un doublon ; la base couvre deux enregistrements simultanés et un renommage.
-- Avant application : aucun doublon en base (contrôlé le 2026-12-11).
-- Tests : tests/0007_checklists_rls.sql (section bureau).

create unique index templates_title_unique on public.templates (lower(btrim(title)));

-- Même fonction qu'en 0007, avec un message clair en cas de doublon (code 23505 gardé).
create or replace function public.save_section_as_template(p_section uuid, p_title text) returns uuid
language plpgsql set search_path = '' as
$$
declare
  v_template uuid;
begin
  if not public.is_bureau() then
    raise exception 'Réservé au bureau.';
  end if;
  if not exists (select 1 from public.sections where id = p_section) then
    raise exception 'Check-list introuvable.';
  end if;
  begin
    insert into public.templates (title, position)
    values (trim(p_title), coalesce((select max(position) + 1 from public.templates), 0))
    returning id into v_template;
  exception when unique_violation then
    raise exception 'Un modèle porte déjà ce titre.' using errcode = 'unique_violation';
  end;
  insert into public.template_items (template_id, text, details, offset_days, position)
  select v_template, i.text, i.details, i.offset_days, i.position
  from public.items i where i.section_id = p_section;
  return v_template;
end
$$;
