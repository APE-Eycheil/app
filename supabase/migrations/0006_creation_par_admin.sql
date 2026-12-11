-- 0006 — compte créé par un admin : ticket posé par l'Edge Function avant createUser.
-- GoTrue écrit app_metadata APRÈS l'insertion dans auth.users : le trigger ne peut pas s'y fier (0004).
-- Le ticket (e-mail, 5 minutes) ne s'écrit qu'avec la clé secrète ; la page n'y a aucun droit.

create table public.admin_account_tickets (
  email      text primary key,
  created_at timestamptz not null default now()
);

alter table public.admin_account_tickets enable row level security;
revoke all on public.admin_account_tickets from anon, authenticated;
grant select, insert, delete on public.admin_account_tickets to service_role;

-- Vrai si un ticket récent existe pour cet e-mail (insensible à la casse).
create function public.has_admin_ticket(p_email text) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admin_account_tickets
                  where email = lower(p_email) and created_at > now() - interval '5 minutes') $$;

revoke execute on function public.has_admin_ticket(text) from public, anon, authenticated;

create or replace function public.check_invite_code() returns trigger
language plpgsql security definer set search_path = '' as
$$
declare
  v_hash text;
  v_code text := new.raw_user_meta_data ->> 'invite_code';
begin
  if not public.has_admin_ticket(new.email) then
    select value into v_hash from public.app_settings where key = 'invite_code_hash';
    if v_hash is null or v_code is null or extensions.crypt(v_code, v_hash) <> v_hash then
      raise exception 'Code d''invitation invalide';
    end if;
  end if;
  return new;
end
$$;

-- Le ticket est consommé ici : un seul compte par ticket.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as
$$
declare
  v_firstname text := left(trim(coalesce(new.raw_user_meta_data ->> 'firstname', '')), 40);
begin
  if v_firstname = '' then
    raise exception 'Prénom manquant';
  end if;
  if public.has_admin_ticket(new.email) then
    delete from public.admin_account_tickets where email = lower(new.email);
    insert into public.profiles (id, firstname, status, must_change_password) values (new.id, v_firstname, 'valide', true);
  else
    insert into public.profiles (id, firstname) values (new.id, v_firstname);
  end if;
  return new;
end
$$;
