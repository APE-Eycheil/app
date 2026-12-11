-- 0005 — droits d'API au plus juste. Les privilèges par défaut du schéma public donnaient
-- tout (y compris TRUNCATE) à anon et authenticated sur chaque nouvelle table : seules les RLS
-- protégeaient. Voir TroobleshootingLogs.md. Désormais chaque migration écrit ses GRANT.

-- Tables créées ensuite par postgres (les migrations) : aucun droit implicite pour la page.
alter default privileges for role postgres in schema public revoke all on tables    from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated, public;

-- Tables existantes : on repart de zéro, puis le strict nécessaire.
revoke all on public.profiles, public.audit_log, public.app_settings from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (role, status) on public.profiles to authenticated;
grant select on public.audit_log to authenticated;
revoke all on sequence public.audit_log_id_seq from anon, authenticated;

-- Seule fonction de trigger encore exécutable par la page (0002).
revoke execute on function public.strip_invite_code() from public, anon, authenticated;
