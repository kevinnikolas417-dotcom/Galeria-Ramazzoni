-- RAMAZZONI — THE GALLERY — Fase 2 / migração 4: RPCs administrativas e de publicação.
-- NÃO VALIDADO (sem Docker). Cada RPC: SECURITY DEFINER, search_path vazio, autorização explícita
-- no início (private.require_admin/staff), parâmetros limitados, auditoria no servidor.
-- Não existe proxy genérico de SQL. Ator de auditoria sempre vem de auth.uid().

-- ---------------------------------------------------------------------------
-- Helpers internos (sem grant)
-- ---------------------------------------------------------------------------

-- Valida se uma revisão pode ser publicada. Retorna lista de problemas (vazia = ok).
create function private.publish_problems(p_product_id uuid, p_revision_id uuid)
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
    return array['revisao_inexistente'];
  end if;
  if v_rev.name is null or char_length(btrim(v_rev.name)) = 0 then
    v_errors := v_errors || 'nome_obrigatorio';
  end if;
  if not exists (select 1 from public.product_variants where product_id = p_product_id and active) then
    v_errors := v_errors || 'sem_variante_ativa';
  end if;
  if exists (select 1 from public.product_variants
              where product_id = p_product_id and active and price_cents is null) then
    v_errors := v_errors || 'variante_ativa_sem_preco';
  end if;
  -- Cada cor ativa precisa de ao menos uma foto aprovada, já derivada para o bucket público.
  for v_color in
    select distinct color_id from public.product_variants where product_id = p_product_id and active
  loop
    if not exists (select 1 from public.product_images i
                    where i.product_id = p_product_id and i.color_id = v_color
                      and i.approved and i.public_path is not null) then
      v_errors := v_errors || ('cor_sem_foto_aprovada:' || v_color);
    end if;
  end loop;
  return v_errors;
end;
$$;

-- Constrói a projeção pública com campos EXPLICITAMENTE permitidos.
-- Nunca inclui: object_key, estoque/quantidade, custos, perfis, logs ou metadados privados.
create function private.build_catalog_payload(p_product_id uuid, p_revision_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
  v_rev  record;
begin
  select slug into v_slug from public.products where id = p_product_id;
  select r.*, c.name as collection_name
    into v_rev
    from public.product_revisions r
    left join public.collections c on c.id = r.collection_id
   where r.id = p_revision_id and r.product_id = p_product_id;

  return jsonb_build_object(
    'id', p_product_id,
    'slug', v_slug,
    'name', v_rev.name,
    'collection', v_rev.collection_name,
    'shortDescription', v_rev.short_description,
    'description', v_rev.description,
    'composition', v_rev.composition,
    'origin', v_rev.origin,
    'care', to_jsonb(v_rev.care),
    'sizeGuide', (select jsonb_build_object('unit', g.unit, 'columns', g.columns, 'rows', g.rows)
                    from public.size_guides g where g.product_id = p_product_id),
    'currency', 'BRL',
    'variants', coalesce((
      select jsonb_agg(jsonb_build_object(
               'sku', v.sku,
               'colorId', v.color_id,
               'colorName', v.color_name,
               'swatch', v.swatch,
               'size', v.size,
               'priceCents', v.price_cents,
               'compareAtPriceCents', v.compare_at_price_cents,
               'availability', v.availability,
               'mediaSetId', v_slug || '-' || v.color_id)
             order by v.color_id, v.size)
        from public.product_variants v
       where v.product_id = p_product_id and v.active), '[]'::jsonb),
    'mediaSets', coalesce((
      select jsonb_object_agg(ms.set_id, ms.items)
        from (select v_slug || '-' || i.color_id as set_id,
                     jsonb_agg(jsonb_build_object(
                       'id', i.id,
                       'role', i.role,
                       'alt', i.alt,
                       'path', i.public_path,
                       'width', i.width,
                       'height', i.height,
                       'order', i.sort_order) order by i.sort_order) as items
                from public.product_images i
               where i.product_id = p_product_id and i.approved and i.public_path is not null
               group by i.color_id) ms), '{}'::jsonb)
  );
end;
$$;

-- Recalcula a projeção de UMA estação: só aparece se ativa, com produto publicado e cor existente.
create function private.refresh_public_gallery(p_station smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e       record;
  c       record;
  v_set   jsonb;
  v_cover jsonb;
begin
  select * into e from public.gallery_exhibitions where station = p_station;
  if not found or not e.active then
    delete from public.public_gallery where station = p_station;
    return;
  end if;

  select * into c from public.public_catalog where product_id = e.product_id;
  if not found
     or not exists (select 1 from jsonb_array_elements(c.payload -> 'variants') v where v ->> 'colorId' = e.color_id) then
    delete from public.public_gallery where station = p_station;
    return;
  end if;

  v_set := c.payload -> 'mediaSets' -> (c.slug || '-' || e.color_id);
  v_cover := coalesce(
    (select m from jsonb_array_elements(coalesce(v_set, '[]'::jsonb)) m
      where m ->> 'role' = 'exposicao'
      order by (m ->> 'order')::integer limit 1),
    v_set -> 0);

  if v_cover is null then
    delete from public.public_gallery where station = p_station;
    return;
  end if;

  insert into public.public_gallery (station, payload, updated_at)
  values (p_station,
          jsonb_build_object('station', p_station, 'productId', e.product_id, 'slug', c.slug,
                             'colorId', e.color_id, 'cover', v_cover),
          now())
  on conflict (station) do update set payload = excluded.payload, updated_at = excluded.updated_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fluxo de revisão (equipe)
-- ---------------------------------------------------------------------------
create function public.submit_revision_for_review(p_revision_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rev record;
begin
  perform private.require_staff();
  select * into v_rev from public.product_revisions where id = p_revision_id for update;
  if not found then
    raise exception 'revision_not_found' using errcode = 'P0002';
  end if;
  if v_rev.state <> 'draft' then
    raise exception 'invalid_state: %', v_rev.state using errcode = '22023';
  end if;
  update public.product_revisions set state = 'in_review' where id = p_revision_id;
  perform private.write_audit('submit_revision', 'product_revisions', p_revision_id::text);
end;
$$;

create function public.return_revision_to_draft(p_revision_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rev record;
begin
  perform private.require_admin();
  select * into v_rev from public.product_revisions where id = p_revision_id for update;
  if not found then
    raise exception 'revision_not_found' using errcode = 'P0002';
  end if;
  if v_rev.state <> 'in_review' then
    raise exception 'invalid_state: %', v_rev.state using errcode = '22023';
  end if;
  update public.product_revisions set state = 'draft' where id = p_revision_id;
  perform private.write_audit('return_revision_to_draft', 'product_revisions', p_revision_id::text);
end;
$$;

-- ---------------------------------------------------------------------------
-- Publicação e arquivamento (administrador). Atômicos: tudo ou nada na mesma transação.
-- Repetir a publicação da revisão vigente é idempotente e re-sincroniza a projeção
-- (é assim que mudanças de preço/mídia/estoque chegam à loja).
-- ---------------------------------------------------------------------------
create function public.publish_revision(p_revision_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rev      record;
  v_prod     record;
  v_problems text[];
  v_payload  jsonb;
  v_station  smallint;
begin
  perform private.require_admin();

  select * into v_rev from public.product_revisions where id = p_revision_id for update;
  if not found then
    raise exception 'revision_not_found' using errcode = 'P0002';
  end if;
  select * into v_prod from public.products where id = v_rev.product_id for update;

  if v_prod.status = 'archived' then
    raise exception 'product_archived' using errcode = '22023';
  end if;
  if v_rev.state = 'superseded' then
    raise exception 'revision_superseded' using errcode = '22023';
  end if;

  v_problems := private.publish_problems(v_prod.id, v_rev.id);
  if cardinality(v_problems) > 0 then
    raise exception 'publish_validation_failed' using errcode = '23514', detail = array_to_string(v_problems, ',');
  end if;

  update public.product_revisions set state = 'superseded'
   where product_id = v_prod.id and state = 'approved' and id <> v_rev.id;
  update public.product_revisions set state = 'approved' where id = v_rev.id;
  update public.products
     set status = 'published', published_revision_id = v_rev.id, version = version + 1
   where id = v_prod.id;

  v_payload := private.build_catalog_payload(v_prod.id, v_rev.id);
  insert into public.public_catalog (product_id, slug, payload, published_at)
  values (v_prod.id, v_prod.slug, v_payload, now())
  on conflict (product_id) do update
    set slug = excluded.slug, payload = excluded.payload, published_at = excluded.published_at;

  for v_station in select station from public.gallery_exhibitions where product_id = v_prod.id loop
    perform private.refresh_public_gallery(v_station);
  end loop;

  perform private.write_audit('publish_revision', 'products', v_prod.id::text, 'success',
                              jsonb_build_object('revision_id', v_rev.id));
end;
$$;

create function public.archive_product(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_station smallint;
begin
  perform private.require_admin();
  perform 1 from public.products where id = p_product_id for update;
  if not found then
    raise exception 'product_not_found' using errcode = 'P0002';
  end if;

  update public.products set status = 'archived' where id = p_product_id;
  delete from public.public_catalog where product_id = p_product_id;
  update public.gallery_exhibitions set active = false where product_id = p_product_id;
  for v_station in select station from public.gallery_exhibitions where product_id = p_product_id loop
    perform private.refresh_public_gallery(v_station);
  end loop;

  perform private.write_audit('archive_product', 'products', p_product_id::text);
end;
$$;

-- ---------------------------------------------------------------------------
-- Preço, disponibilidade, estoque e aprovação de mídia (somente administrador)
-- ---------------------------------------------------------------------------
create function public.set_variant_price(p_variant_id uuid, p_price_cents integer, p_compare_at_cents integer default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_price_cents is null or p_price_cents < 0 or p_price_cents > 100000000 then
    raise exception 'invalid_price' using errcode = '22023';
  end if;
  if p_compare_at_cents is not null and (p_compare_at_cents <= p_price_cents or p_compare_at_cents > 100000000) then
    raise exception 'invalid_compare_at_price' using errcode = '22023';
  end if;
  update public.product_variants
     set price_cents = p_price_cents, compare_at_price_cents = p_compare_at_cents
   where id = p_variant_id;
  if not found then
    raise exception 'variant_not_found' using errcode = 'P0002';
  end if;
  perform private.write_audit('set_variant_price', 'product_variants', p_variant_id::text, 'success',
                              jsonb_build_object('price_cents', p_price_cents, 'compare_at_cents', p_compare_at_cents));
end;
$$;

create function public.set_variant_availability(p_variant_id uuid, p_availability public.availability_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.product_variants set availability = p_availability where id = p_variant_id;
  if not found then
    raise exception 'variant_not_found' using errcode = 'P0002';
  end if;
  perform private.write_audit('set_variant_availability', 'product_variants', p_variant_id::text, 'success',
                              jsonb_build_object('availability', p_availability));
end;
$$;

create function public.adjust_stock(p_variant_id uuid, p_delta integer, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qty integer;
begin
  perform private.require_admin();
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then
    raise exception 'invalid_delta' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 300 then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;

  select quantity into v_qty from public.inventory where variant_id = p_variant_id for update;
  if not found then
    raise exception 'variant_not_found' using errcode = 'P0002';
  end if;
  if v_qty + p_delta < 0 then
    raise exception 'insufficient_stock' using errcode = '23514';
  end if;

  update public.inventory set quantity = v_qty + p_delta where variant_id = p_variant_id;
  insert into public.inventory_movements (variant_id, delta, quantity_after, reason, actor)
  values (p_variant_id, p_delta, v_qty + p_delta, btrim(p_reason), (select auth.uid()));
  perform private.write_audit('adjust_stock', 'inventory', p_variant_id::text, 'success',
                              jsonb_build_object('delta', p_delta));
  return v_qty + p_delta;
end;
$$;

create function public.set_image_approval(p_image_id uuid, p_approved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_approved is null then
    raise exception 'invalid_argument' using errcode = '22023';
  end if;
  update public.product_images set approved = p_approved where id = p_image_id;
  if not found then
    raise exception 'image_not_found' using errcode = 'P0002';
  end if;
  perform private.write_audit('set_image_approval', 'product_images', p_image_id::text, 'success',
                              jsonb_build_object('approved', p_approved));
end;
$$;

-- ---------------------------------------------------------------------------
-- Estações da galeria 3D e usuários (somente administrador)
-- ---------------------------------------------------------------------------
create function public.set_exhibition(p_station smallint, p_product_id uuid, p_color_id text, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_station is null or p_station not between 1 and 5 then
    raise exception 'invalid_station' using errcode = '22023';
  end if;
  if p_active and (p_product_id is null or p_color_id is null) then
    raise exception 'active_exhibition_needs_product_and_color' using errcode = '22023';
  end if;
  if p_product_id is not null and not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'product_not_found' using errcode = 'P0002';
  end if;

  insert into public.gallery_exhibitions (station, product_id, color_id, active, updated_by)
  values (p_station, p_product_id, p_color_id, coalesce(p_active, false), (select auth.uid()))
  on conflict (station) do update
    set product_id = excluded.product_id, color_id = excluded.color_id,
        active = excluded.active, updated_by = excluded.updated_by;

  perform private.refresh_public_gallery(p_station);
  perform private.write_audit('set_exhibition', 'gallery_exhibitions', p_station::text, 'success',
                              jsonb_build_object('active', coalesce(p_active, false)));
end;
$$;

create function public.set_user_role(p_user_id uuid, p_role public.app_role, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_user_id is null or p_role is null or p_active is null then
    raise exception 'invalid_argument' using errcode = '22023';
  end if;
  -- Evita auto-rebaixamento/bloqueio (e, portanto, zero administradores).
  if p_user_id = (select auth.uid()) then
    raise exception 'cannot_change_own_role' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  insert into public.user_roles (user_id, role, active, updated_by)
  values (p_user_id, p_role, p_active, (select auth.uid()))
  on conflict (user_id) do update
    set role = excluded.role, active = excluded.active, updated_by = excluded.updated_by;

  perform private.write_audit('set_user_role', 'user_roles', p_user_id::text, 'success',
                              jsonb_build_object('role', p_role, 'active', p_active));
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants de execução: somente authenticated (a verificação real está dentro de cada função).
-- anon e PUBLIC não executam RPCs administrativas.
-- ---------------------------------------------------------------------------
grant execute on function public.submit_revision_for_review(uuid) to authenticated;
grant execute on function public.return_revision_to_draft(uuid) to authenticated;
grant execute on function public.publish_revision(uuid) to authenticated;
grant execute on function public.archive_product(uuid) to authenticated;
grant execute on function public.set_variant_price(uuid, integer, integer) to authenticated;
grant execute on function public.set_variant_availability(uuid, public.availability_status) to authenticated;
grant execute on function public.adjust_stock(uuid, integer, text) to authenticated;
grant execute on function public.set_image_approval(uuid, boolean) to authenticated;
grant execute on function public.set_exhibition(smallint, uuid, text, boolean) to authenticated;
grant execute on function public.set_user_role(uuid, public.app_role, boolean) to authenticated;
