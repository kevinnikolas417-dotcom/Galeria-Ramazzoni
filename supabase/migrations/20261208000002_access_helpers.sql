-- RAMAZZONI — THE GALLERY — Fase 2 / migração 2: funções de acesso e auditoria.
-- NÃO VALIDADO (sem Docker). Funções em schema "private" (não exposto pela Data API).
-- SECURITY DEFINER com search_path vazio e referências qualificadas; escopo mínimo.

-- Perfil ativo (editor ou administrador) E sessão com MFA concluído (aal2).
create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
           (select true
              from public.user_roles ur
             where ur.user_id = (select auth.uid())
               and ur.active
               and ur.role in ('editor', 'admin')),
           false)
         and coalesce(((select auth.jwt()) ->> 'aal') = 'aal2', false);
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
           (select true
              from public.user_roles ur
             where ur.user_id = (select auth.uid())
               and ur.active
               and ur.role = 'admin'),
           false)
         and coalesce(((select auth.jwt()) ->> 'aal') = 'aal2', false);
$$;

create function private.require_staff()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

create function private.require_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

-- Escrita de auditoria: ator vem do JWT (auth.uid()), nunca do cliente. Sem segredos nos metadados.
create function private.write_audit(
  p_action      text,
  p_target_type text,
  p_target_id   text,
  p_result      text default 'success',
  p_changes     jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor, action, target_type, target_id, result, changes)
  values ((select auth.uid()), p_action, p_target_type, p_target_id, p_result, coalesce(p_changes, '{}'::jsonb));
end;
$$;

-- Auditoria automática das tabelas editáveis pelo editor: registra apenas NOMES das colunas alteradas.
create function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row     jsonb;
  v_changed jsonb := '[]'::jsonb;
begin
  v_row := to_jsonb(coalesce(new, old));
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_agg(n.key), '[]'::jsonb)
      into v_changed
      from jsonb_each(to_jsonb(new)) n
     where (to_jsonb(old) -> n.key) is distinct from n.value
       and n.key <> 'updated_at';
  end if;
  perform private.write_audit(
    lower(tg_op) || '_' || tg_table_name,
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'product_id', v_row ->> 'user_id'),
    'success',
    jsonb_build_object('columns', v_changed)
  );
  return coalesce(new, old);
end;
$$;

create trigger products_audit after insert or update or delete on public.products
  for each row execute function private.audit_row();
create trigger product_revisions_audit after insert or update or delete on public.product_revisions
  for each row execute function private.audit_row();
create trigger product_variants_audit after insert or update or delete on public.product_variants
  for each row execute function private.audit_row();
create trigger product_images_audit after insert or update or delete on public.product_images
  for each row execute function private.audit_row();
create trigger size_guides_audit after insert or update or delete on public.size_guides
  for each row execute function private.audit_row();
create trigger user_roles_audit after insert or update or delete on public.user_roles
  for each row execute function private.audit_row();

-- Funções de private são chamadas por políticas RLS e RPCs sob o papel authenticated.
grant execute on function private.is_staff() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.require_staff() to authenticated;
grant execute on function private.require_admin() to authenticated;
-- write_audit, audit_row e demais funções de trigger NÃO recebem grant: só rodam como definer/owner.
