-- 0007 — événements, check-lists (thèmes), tâches (lignes), modèles (cahier §5.1, 5.2, 5.2 bis).
-- Carte et règles : supabase/CLAUDE.md (Invariants, « Checklists »). Tests : tests/0007_checklists_rls.sql.

-- ── Rôle bureau ──────────────────────────────────────────────────────────────
create function public.is_bureau() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and status = 'valide' and role in ('bureau', 'admin')) $$;

revoke execute on function public.is_bureau() from public, anon;
grant  execute on function public.is_bureau() to authenticated;

-- ── Tables ───────────────────────────────────────────────────────────────────
-- created_by : posé par défaut, jamais dans les colonnes accordées (la page ne peut pas le falsifier).
create table public.events (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references public.profiles on delete set null,
  title       text not null check (length(trim(title)) between 1 and 120),
  type        text not null check (type in ('loto', 'noel', 'kermesse', 'vtc', 'vente', 'reunion', 'asso', 'autre')),
  start_date  date,
  start_time  time,
  end_date    date,
  place       text,
  description text,
  status      text not null default 'a_venir' check (status in ('a_venir', 'en_cours', 'termine', 'annule')),
  lessons     text
);

create table public.templates (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references public.profiles on delete set null,
  title       text not null check (length(trim(title)) between 1 and 120),
  description text,
  position    integer not null default 0
);

create table public.template_items (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references public.profiles on delete set null,
  template_id uuid not null references public.templates on delete cascade,
  text        text not null check (length(trim(text)) between 1 and 300),
  details     text,
  offset_days integer,
  position    integer not null default 0
);

create table public.sections (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references public.profiles on delete set null,
  event_id    uuid not null references public.events on delete cascade,
  title       text not null check (length(trim(title)) between 1 and 120),
  position    integer not null default 0,
  template_id uuid references public.templates on delete set null
);

-- offset_days (J-x) est la référence ; due_date en découle (trigger), nulle sans date d'événement.
create table public.items (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid default auth.uid() references public.profiles on delete set null,
  section_id   uuid not null references public.sections on delete cascade,
  text         text not null check (length(trim(text)) between 1 and 300),
  details      text,
  offset_days  integer,
  due_date     date,
  other_people text[] not null default '{}',
  open_to_all  boolean not null default false,
  done         boolean not null default false,
  done_by      uuid references public.profiles on delete set null,
  done_at      timestamptz,
  position     integer not null default 0
);

create table public.item_assignees (
  item_id    uuid not null references public.items on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, profile_id)
);

-- Journal : survit à la suppression de la tâche (texte et prénoms copiés), disparaît avec l'événement.
create table public.item_log (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  event_id     uuid not null references public.events on delete cascade,
  item_id      uuid references public.items on delete set null,
  item_text    text,
  actor_id     uuid references public.profiles on delete set null,
  actor_name   text,
  profile_id   uuid references public.profiles on delete set null,
  profile_name text,
  action       text not null check (action in ('cree', 'coche', 'decoche', 'pris', 'rendu', 'designe', 'retire'))
);

alter table public.events         enable row level security;
alter table public.templates      enable row level security;
alter table public.template_items enable row level security;
alter table public.sections       enable row level security;
alter table public.items          enable row level security;
alter table public.item_assignees enable row level security;
alter table public.item_log       enable row level security;

-- ── Index ────────────────────────────────────────────────────────────────────
create unique index events_one_asso on public.events (type) where type = 'asso';
create index events_type_start on public.events (type, start_date);
create index sections_event on public.sections (event_id);
create index items_section on public.items (section_id);
create index item_assignees_profile on public.item_assignees (profile_id);
create index item_log_event on public.item_log (event_id, created_at);
create index template_items_template on public.template_items (template_id);

-- ── updated_at ───────────────────────────────────────────────────────────────
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as
$$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger events_touch         before update on public.events         for each row execute function public.touch_updated_at();
create trigger templates_touch      before update on public.templates      for each row execute function public.touch_updated_at();
create trigger template_items_touch before update on public.template_items for each row execute function public.touch_updated_at();
create trigger sections_touch       before update on public.sections       for each row execute function public.touch_updated_at();
create trigger items_touch          before update on public.items          for each row execute function public.touch_updated_at();


-- ── Garde des tâches (invoker) ───────────────────────────────────────────────
-- Une politique ne distingue pas les colonnes : qui coche, ouvre à tous ou écrit other_people se décide ici.
-- Sans auth.uid() (migration, import par l'éditeur SQL) : rien n'est contrôlé, done_by / done_at fournis gardés.
create function public.items_guard() returns trigger
language plpgsql set search_path = '' as
$$
declare
  v_uid uuid := (select auth.uid());
  v_insert boolean := tg_op = 'INSERT';
  v_old_open boolean := case when v_insert then false else old.open_to_all end;
  v_old_people text[] := case when v_insert then '{}'::text[] else old.other_people end;
begin
  if v_uid is not null then
    if new.open_to_all is distinct from v_old_open and not public.is_bureau() then
      raise exception 'Seul le bureau ouvre une tâche à tous.';
    end if;
    if new.other_people is distinct from v_old_people and not public.is_admin() then
      raise exception 'Seul un administrateur désigne quelqu''un d''autre.';
    end if;
    -- Cocher : la tâche m'est confiée, ou n'est à personne (ni compte ni prénom), sinon admin.
    if not v_insert and new.done is distinct from old.done and not public.is_admin()
       and not exists (select 1 from public.item_assignees where item_id = old.id and profile_id = v_uid)
       and (cardinality(old.other_people) > 0 or exists (select 1 from public.item_assignees where item_id = old.id)) then
      raise exception 'Seules les personnes désignées ou un administrateur peuvent cocher cette tâche.';
    end if;
  end if;

  if not new.done then
    new.done_by := null;
    new.done_at := null;
  elsif v_uid is not null and (v_insert or not old.done) then
    new.done_by := v_uid;
    new.done_at := now();
  elsif new.done_at is null then
    new.done_at := now();
  end if;
  return new;
end
$$;

create trigger items_guard before insert or update on public.items
  for each row execute function public.items_guard();

-- ── Échéances : due_date = date de l'événement + offset_days ─────────────────
create function public.items_due_date() returns trigger
language plpgsql set search_path = '' as
$$
begin
  new.due_date := (select e.start_date + new.offset_days
                   from public.sections s join public.events e on e.id = s.event_id
                   where s.id = new.section_id);
  return new;
end
$$;

create trigger items_due_date before insert or update of offset_days, section_id on public.items
  for each row execute function public.items_due_date();

-- Definer : due_date n'est pas accordée à la page ; seul ce recalcul l'écrit.
create function public.events_shift_due_dates() returns trigger
language plpgsql security definer set search_path = '' as
$$
begin
  update public.items i set due_date = new.start_date + i.offset_days
  from public.sections s
  where s.id = i.section_id and s.event_id = new.id;
  return null;
end
$$;

create trigger events_shift_due_dates after update of start_date on public.events
  for each row when (new.start_date is distinct from old.start_date)
  execute function public.events_shift_due_dates();

-- ── Journal (definer : la page n'écrit jamais item_log) ──────────────────────
-- Rien n'est écrit si la tâche ou le compte n'existe plus (suppression en cascade).
create function public.write_item_log(p_item uuid, p_profile uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as
$$
declare
  v_uid uuid := (select auth.uid());
begin
  if p_profile is not null and not exists (select 1 from public.profiles where id = p_profile) then
    return;
  end if;
  insert into public.item_log (event_id, item_id, item_text, actor_id, actor_name, profile_id, profile_name, action)
  select s.event_id, i.id, i.text,
         v_uid, (select firstname from public.profiles where id = v_uid),
         p_profile, (select firstname from public.profiles where id = p_profile),
         p_action
  from public.items i join public.sections s on s.id = i.section_id
  where i.id = p_item;
end
$$;

create function public.items_log_done() returns trigger
language plpgsql security definer set search_path = '' as
$$
begin
  perform public.write_item_log(new.id, null, case when new.done then 'coche' else 'decoche' end);
  return null;
end
$$;

create function public.item_assignees_log() returns trigger
language plpgsql security definer set search_path = '' as
$$
declare
  v_uid uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    perform public.write_item_log(new.item_id, new.profile_id, case when new.profile_id = v_uid then 'pris' else 'designe' end);
  else
    perform public.write_item_log(old.item_id, old.profile_id, case when old.profile_id = v_uid then 'rendu' else 'retire' end);
  end if;
  return null;
end
$$;

create function public.events_log_created() returns trigger
language plpgsql security definer set search_path = '' as
$$
begin
  insert into public.item_log (event_id, item_text, actor_id, actor_name, action)
  values (new.id, new.title, (select auth.uid()),
          (select firstname from public.profiles where id = (select auth.uid())), 'cree');
  return null;
end
$$;

create trigger items_log_done after update of done on public.items
  for each row when (new.done is distinct from old.done)
  execute function public.items_log_done();
create trigger item_assignees_log after insert or delete on public.item_assignees
  for each row execute function public.item_assignees_log();
create trigger events_log_created after insert on public.events
  for each row execute function public.events_log_created();

revoke execute on function public.touch_updated_at()          from public, anon, authenticated;
revoke execute on function public.items_guard()               from public, anon, authenticated;
revoke execute on function public.items_due_date()            from public, anon, authenticated;
revoke execute on function public.events_shift_due_dates()    from public, anon, authenticated;
revoke execute on function public.write_item_log(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.items_log_done()            from public, anon, authenticated;
revoke execute on function public.item_assignees_log()        from public, anon, authenticated;
revoke execute on function public.events_log_created()        from public, anon, authenticated;

-- ── Droits d'API : authenticated seulement, colonnes utiles seulement ─────────
-- created_by, done_by, done_at, due_date jamais accordés : posés par défaut ou par trigger.
grant select on public.events, public.sections, public.items, public.item_assignees,
                public.item_log, public.templates, public.template_items to authenticated;

grant insert (title, type, start_date, start_time, end_date, place, description, status, lessons),
      update (title, type, start_date, start_time, end_date, place, description, status, lessons),
      delete on public.events to authenticated;
grant insert (event_id, title, position, template_id), update (title, position), delete
  on public.sections to authenticated;
grant insert (section_id, text, details, offset_days, position, open_to_all, other_people),
      update (text, details, offset_days, position, done, open_to_all, other_people), delete
  on public.items to authenticated;
grant insert (item_id, profile_id), delete on public.item_assignees to authenticated;
grant insert (title, description, position), update (title, description, position), delete
  on public.templates to authenticated;
grant insert (template_id, text, details, offset_days, position), update (text, details, offset_days, position), delete
  on public.template_items to authenticated;

-- ── Politiques ───────────────────────────────────────────────────────────────
create policy events_select on public.events for select using (public.is_validated());
create policy events_insert on public.events for insert with check (public.is_bureau());
create policy events_update on public.events for update using (public.is_bureau()) with check (public.is_bureau());
create policy events_delete on public.events for delete using (public.is_bureau());

create policy sections_select on public.sections for select using (public.is_validated());
create policy sections_insert on public.sections for insert with check (public.is_bureau());
create policy sections_update on public.sections for update using (public.is_bureau()) with check (public.is_bureau());
create policy sections_delete on public.sections for delete using (public.is_bureau());

create policy templates_select on public.templates for select using (public.is_validated());
create policy templates_insert on public.templates for insert with check (public.is_bureau());
create policy templates_update on public.templates for update using (public.is_bureau()) with check (public.is_bureau());
create policy templates_delete on public.templates for delete using (public.is_bureau());

create policy template_items_select on public.template_items for select using (public.is_validated());
create policy template_items_insert on public.template_items for insert with check (public.is_bureau());
create policy template_items_update on public.template_items for update using (public.is_bureau()) with check (public.is_bureau());
create policy template_items_delete on public.template_items for delete using (public.is_bureau());

-- Tâches : tout compte validé ajoute et modifie (garde ci-dessus) ; supprime la sienne, le bureau toutes.
create policy items_select on public.items for select using (public.is_validated());
create policy items_insert on public.items for insert with check (public.is_validated());
create policy items_update on public.items for update using (public.is_validated()) with check (public.is_validated());
create policy items_delete on public.items for delete
  using (public.is_bureau() or (public.is_validated() and created_by = (select auth.uid())));

-- Se désigner : tâche libre (ni compte ni prénom) ou ouverte à tous ; un autre compte : admin.
create policy item_assignees_select on public.item_assignees for select using (public.is_validated());
create policy item_assignees_insert on public.item_assignees for insert with check (
  public.is_admin()
  or (public.is_validated() and profile_id = (select auth.uid())
      and exists (select 1 from public.items i
                  where i.id = item_assignees.item_id
                    and (i.open_to_all
                         or (cardinality(i.other_people) = 0
                             and not exists (select 1 from public.item_assignees a where a.item_id = i.id))))));
create policy item_assignees_delete on public.item_assignees for delete
  using (public.is_admin() or (public.is_validated() and profile_id = (select auth.uid())));

create policy item_log_select on public.item_log for select using (public.is_validated());

-- ── Fonctions (invoker : les politiques s'appliquent ; une transaction chacune) ──
create function public.apply_template(p_event uuid, p_template uuid) returns uuid
language plpgsql set search_path = '' as
$$
declare
  v_section uuid;
begin
  if not public.is_bureau() then
    raise exception 'Réservé au bureau.';
  end if;
  insert into public.sections (event_id, title, position, template_id)
  select p_event, t.title,
         coalesce((select max(position) + 1 from public.sections where event_id = p_event), 0), t.id
  from public.templates t where t.id = p_template
  returning id into v_section;
  if v_section is null then
    raise exception 'Modèle introuvable.';
  end if;
  insert into public.items (section_id, text, details, offset_days, position)
  select v_section, ti.text, ti.details, ti.offset_days, ti.position
  from public.template_items ti where ti.template_id = p_template;
  return v_section;
end
$$;

-- Les tâches deviennent des étapes génériques : ni personnes ni cases, J-x gardé.
create function public.save_section_as_template(p_section uuid, p_title text) returns uuid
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
  insert into public.templates (title, position)
  values (trim(p_title), coalesce((select max(position) + 1 from public.templates), 0))
  returning id into v_template;
  insert into public.template_items (template_id, text, details, offset_days, position)
  select v_template, i.text, i.details, i.offset_days, i.position
  from public.items i where i.section_id = p_section;
  return v_template;
end
$$;

-- p_event = {title, type, start_date, start_time, end_date, place, description}
-- p_sections = [{title, template_id, items: [{text, details, offset_days}]}]
create function public.create_event(p_event jsonb, p_sections jsonb) returns uuid
language plpgsql set search_path = '' as
$$
declare
  v_event uuid;
  v_section uuid;
  v_sec jsonb;
  v_sec_pos bigint;
begin
  if not public.is_bureau() then
    raise exception 'Réservé au bureau.';
  end if;
  insert into public.events (title, type, start_date, start_time, end_date, place, description)
  values (p_event ->> 'title', p_event ->> 'type', (p_event ->> 'start_date')::date, (p_event ->> 'start_time')::time,
          (p_event ->> 'end_date')::date, nullif(p_event ->> 'place', ''), nullif(p_event ->> 'description', ''))
  returning id into v_event;
  for v_sec, v_sec_pos in select value, ordinality from jsonb_array_elements(coalesce(p_sections, '[]')) with ordinality loop
    insert into public.sections (event_id, title, position, template_id)
    values (v_event, v_sec ->> 'title', v_sec_pos - 1, (v_sec ->> 'template_id')::uuid)
    returning id into v_section;
    insert into public.items (section_id, text, details, offset_days, position)
    select v_section, it ->> 'text', nullif(it ->> 'details', ''), (it ->> 'offset_days')::integer, pos - 1
    from jsonb_array_elements(coalesce(v_sec -> 'items', '[]')) with ordinality as x(it, pos);
  end loop;
  return v_event;
end
$$;

revoke execute on function public.apply_template(uuid, uuid)            from public, anon;
revoke execute on function public.save_section_as_template(uuid, text)  from public, anon;
revoke execute on function public.create_event(jsonb, jsonb)            from public, anon;
grant  execute on function public.apply_template(uuid, uuid)            to authenticated;
grant  execute on function public.save_section_as_template(uuid, text)  to authenticated;
grant  execute on function public.create_event(jsonb, jsonb)            to authenticated;
