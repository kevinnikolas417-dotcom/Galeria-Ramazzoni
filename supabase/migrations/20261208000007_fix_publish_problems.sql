-- Correção (achada ao executar os testes): `text[] || 'literal'` faz o Postgres interpretar o literal
-- como array e falha (22P02). Usa array_append. Migração incremental pois a 0004 já foi aplicada.

create or replace function private.publish_problems(p_product_id uuid, p_revision_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_errors text[] := '{}';
  v_rev    record;
  v_color  text;
begin
  select * into v_rev from public.product_revisions where id = p_revision_id and product_id = p_product_id;
  if not found then
    return array['revisao_inexistente']::text[];
  end if;
  if v_rev.name is null or char_length(btrim(v_rev.name)) = 0 then
    v_errors := array_append(v_errors, 'nome_obrigatorio');
  end if;
  if not exists (select 1 from public.product_variants where product_id = p_product_id and active) then
    v_errors := array_append(v_errors, 'sem_variante_ativa');
  end if;
  if exists (select 1 from public.product_variants
              where product_id = p_product_id and active and price_cents is null) then
    v_errors := array_append(v_errors, 'variante_ativa_sem_preco');
  end if;
  -- Cada cor ativa precisa de ao menos uma foto aprovada, já derivada para o bucket público.
  for v_color in
    select distinct color_id from public.product_variants where product_id = p_product_id and active
  loop
    if not exists (select 1 from public.product_images i
                    where i.product_id = p_product_id and i.color_id = v_color
                      and i.approved and i.public_path is not null) then
      v_errors := array_append(v_errors, 'cor_sem_foto_aprovada:' || v_color);
    end if;
  end loop;
  return v_errors;
end;
$$;
