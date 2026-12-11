-- 0004 — gestion des comptes (cahier §4, §5.12) : journal, gardes, RPC d'administration,
-- comptes créés par un admin (Edge Function admin-comptes). Carte : supabase/CLAUDE.md.

-- ── Profils : mot de passe provisoire, trésorier unique, colonnes modifiables ──
alter table public.profiles add column must_change_password boolean not null default false;

create unique index profiles_one_treasurer on public.profiles (is_treasurer) where is_treasurer;

-- Depuis la page, un admin ne change directement que le rôle et le statut ; le reste passe par les RPC.
revoke update on public.profiles from authenticated;
grant update (role, status) on public.profiles to authenticated;

-- ── Journal ──────────────────────────────────────────────────────────────────
create table public.audit_log (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id   uuid references public.profiles on delete set null,
  action     text not null,
  target_id  uuid,
  details    jsonb not null default '{}'
);

alter table public.audit_log enable row level security;
grant select on public.audit_log to authenticated;
-- L'Edge Function écrit ses actions avec la clé service_role.
grant insert on public.audit_log to service_role;

create policy audit_log_admin_select on public.audit_log for select
  using (public.is_admin());

create function public.write_audit(p_action text, p_target uuid, p_details jsonb) returns void
language sql security definer set search_path = '' as
$$ insert into public.audit_log (actor_id, action, target_id, details)
   values ((select auth.uid()), p_action, p_target, p_details) $$;

revoke execute on function public.write_audit(text, uuid, jsonb) from public, anon, authenticated;

-- ── Triggers sur profiles : updated_at, journal, dernier admin ───────────────
create function public.profiles_touch() returns trigger
language plpgsql set search_path = '' as
$$
begin
  new.updated_at := now();
  return new;
end
$$;

create function public.profiles_audit() returns trigger
language plpgsql security definer set search_path = '' as
$$
begin
  if new.status is distinct from old.status then
    perform public.write_audit('statut', new.id, jsonb_build_object('prenom', new.firstname, 'avant', old.status, 'apres', new.status));
  end if;
  if new.role is distinct from old.role then
    perform public.write_audit('role', new.id, jsonb_build_object('prenom', new.firstname, 'avant', old.role, 'apres', new.role));
  end if;
  if new.is_treasurer is distinct from old.is_treasurer then
    perform public.write_audit('tresorier', new.id, jsonb_build_object('prenom', new.firstname, 'apres', new.is_treasurer));
  end if;
  if new.firstname is distinct from old.firstname then
    perform public.write_audit('prenom', new.id, jsonb_build_object('avant', old.firstname, 'apres', new.firstname));
  end if;
  return null;
end
$$;

-- Sans admin validé, plus personne ne peut valider de compte : la base le refuse.
create function public.profiles_keep_admin() returns trigger
language plpgsql security definer set search_path = '' as
$$
begin
  if not exists (select 1 from public.profiles where role = 'admin' and status = 'valide') then
    raise exception 'Il doit rester au moins un administrateur validé.';
  end if;
  return null;
end
$$;

revoke execute on function public.profiles_touch()      from public, anon, authenticated;
revoke execute on function public.profiles_audit()      from public, anon, authenticated;
revoke execute on function public.profiles_keep_admin() from public, anon, authenticated;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.profiles_touch();
create trigger profiles_audit after update on public.profiles
  for each row execute function public.profiles_audit();
create trigger profiles_keep_admin after update or delete on public.profiles
  for each statement execute function public.profiles_keep_admin();

-- ── RPC administrateur (security definer : elles vérifient is_admin() elles-mêmes) ──
create function public.admin_list_accounts()
returns table (id uuid, firstname text, email text, role public.app_role, status public.app_status,
               is_treasurer boolean, must_change_password boolean, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as
$$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs.';
  end if;
  return query
    select p.id, p.firstname, u.email::text, p.role, p.status, p.is_treasurer, p.must_change_password, p.created_at, u.last_sign_in_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.firstname;
end
$$;

-- Transfert atomique : l'ancien trésorier perd le droit dans la même transaction.
create function public.set_treasurer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as
$$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs.';
  end if;
  if not exists (select 1 from public.profiles where id = p_id and status = 'valide') then
    raise exception 'Le trésorier doit être un compte validé.';
  end if;
  update public.profiles set is_treasurer = false where is_treasurer and id <> p_id;
  update public.profiles set is_treasurer = true where id = p_id and not is_treasurer;
end
$$;

-- Le code n'entre jamais dans le journal.
create function public.set_invite_code(p_code text) returns void
language plpgsql security definer set search_path = '' as
$$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs.';
  end if;
  if length(trim(coalesce(p_code, ''))) < 6 then
    raise exception 'Code trop court (6 caractères minimum).';
  end if;
  insert into public.app_settings (key, value)
  values ('invite_code_hash', extensions.crypt(trim(p_code), extensions.gen_salt('bf')))
  on conflict (key) do update set value = excluded.value;
  perform public.write_audit('code_invitation', null, '{}');
end
$$;

-- ── RPC « soi-même » ─────────────────────────────────────────────────────────
create function public.update_own_firstname(p_firstname text) returns void
language plpgsql security definer set search_path = '' as
$$
declare
  v_firstname text := left(trim(coalesce(p_firstname, '')), 40);
begin
  if not public.is_validated() then
    raise exception 'Compte non validé.';
  end if;
  if v_firstname = '' then
    raise exception 'Prénom manquant.';
  end if;
  update public.profiles set firstname = v_firstname where id = (select auth.uid());
end
$$;

create function public.clear_must_change_password() returns void
language sql security definer set search_path = '' as
$$ update public.profiles set must_change_password = false
   where id = (select auth.uid()) and must_change_password $$;

-- Appelée par la page quand un compte non validé tente d'entrer (journal des admins).
create function public.log_refused_login() returns void
language plpgsql security definer set search_path = '' as
$$
declare
  v_profile public.profiles;
begin
  select * into v_profile from public.profiles where id = (select auth.uid()) and status <> 'valide';
  if found then
    perform public.write_audit('connexion_refusee', v_profile.id,
      jsonb_build_object('prenom', v_profile.firstname, 'statut', v_profile.status));
  end if;
end
$$;

revoke execute on function public.admin_list_accounts()        from public, anon;
revoke execute on function public.set_treasurer(uuid)          from public, anon;
revoke execute on function public.set_invite_code(text)        from public, anon;
revoke execute on function public.update_own_firstname(text)   from public, anon;
revoke execute on function public.clear_must_change_password() from public, anon;
revoke execute on function public.log_refused_login()          from public, anon;
grant execute on function public.admin_list_accounts()        to authenticated;
grant execute on function public.set_treasurer(uuid)          to authenticated;
grant execute on function public.set_invite_code(text)        to authenticated;
grant execute on function public.update_own_firstname(text)   to authenticated;
grant execute on function public.clear_must_change_password() to authenticated;
grant execute on function public.log_refused_login()          to authenticated;

-- ── Comptes créés par un admin (Edge Function) ───────────────────────────────
-- app_metadata ne se pose qu'avec la clé service_role : signUp ne peut pas s'en servir.
create or replace function public.check_invite_code() returns trigger
language plpgsql security definer set search_path = '' as
$$
declare
  v_hash text;
  v_code text := new.raw_user_meta_data ->> 'invite_code';
begin
  if coalesce(new.raw_app_meta_data ->> 'created_by_admin', '') <> 'true' then
    select value into v_hash from public.app_settings where key = 'invite_code_hash';
    if v_hash is null or v_code is null or extensions.crypt(v_code, v_hash) <> v_hash then
      raise exception 'Code d''invitation invalide';
    end if;
  end if;
  return new;
end
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as
$$
declare
  v_firstname text := left(trim(coalesce(new.raw_user_meta_data ->> 'firstname', '')), 40);
  v_by_admin boolean := coalesce(new.raw_app_meta_data ->> 'created_by_admin', '') = 'true';
begin
  if v_firstname = '' then
    raise exception 'Prénom manquant';
  end if;
  if v_by_admin then
    insert into public.profiles (id, firstname, status, must_change_password) values (new.id, v_firstname, 'valide', true);
  else
    insert into public.profiles (id, firstname) values (new.id, v_firstname);
  end if;
  return new;
end
$$;
