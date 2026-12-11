-- 0009 — « Vie de l'asso » protégée par la base (audit du 2026-12-11).
-- Événement permanent, retrouvé par son type, que la page ne recrée jamais :
-- ni supprimé, ni changé de type, ni daté, ni clos. Titre, lieu, description restent modifiables.
-- Tests : tests/0007_checklists_rls.sql (section bureau / admin).

drop policy events_delete on public.events;
create policy events_delete on public.events for delete using (public.is_bureau() and type <> 'asso');

-- Toujours active, même sans auth.uid() : propriété des données, pas un droit.
create function public.events_guard_asso() returns trigger
language plpgsql set search_path = '' as
$$
begin
  if (new.type, new.start_date, new.start_time, new.end_date, new.status)
     is distinct from (old.type, old.start_date, old.start_time, old.end_date, old.status) then
    raise exception '« Vie de l''asso » garde son type, reste sans date et à venir.';
  end if;
  return new;
end
$$;

create trigger events_guard_asso before update on public.events
  for each row when (old.type = 'asso') execute function public.events_guard_asso();

revoke execute on function public.events_guard_asso() from public, anon, authenticated;
