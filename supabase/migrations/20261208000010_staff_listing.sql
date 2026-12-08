-- RAMAZZONI — THE GALLERY — Fase 7 / migração 10: listagem da equipe (administrador).
-- O e-mail vive em auth.users, que a Data API não expõe. Esta RPC devolve só o necessário
-- (id, e-mail, perfil, ativo, último login) e apenas para administrador com MFA (aal2).
create function public.list_staff()
returns table (user_id uuid, email text, role public.app_role, active boolean, last_sign_in_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return query
    select r.user_id, u.email::text, r.role, r.active, u.last_sign_in_at
      from public.user_roles r join auth.users u on u.id = r.user_id
     order by u.email;
end;
$$;
revoke execute on function public.list_staff() from public, anon;
grant execute on function public.list_staff() to authenticated;
