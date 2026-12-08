-- RAMAZZONI — THE GALLERY — Fase 6 / migração 9: projeção pública com derivados e consistência da vitrine.
--
--  * build_catalog_payload passa a incluir `derivatives` (largura, altura, formato, caminho relativo ao
--    bucket media-public) em cada foto aprovada. Continua sem object_key, estoque, custo ou metadados privados.
--  * private.refresh_published_catalog: se o produto já está publicado, reconstrói a projeção a partir da
--    revisão vigente (e as estações da galeria). Chamada ao aprovar/despublicar foto, para que a loja nunca
--    aponte para arquivos que deixaram de existir.
--  * unpublish_image recusa deixar uma cor ATIVA de produto publicado sem nenhuma foto aprovada
--    (errcode 22023 'color_would_lose_photo'); para isso, arquive o produto ou publique outra foto antes.

create or replace function private.build_catalog_payload(p_product_id uuid, p_revision_id uuid)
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
                       'derivatives', i.derivatives,
                       'width', i.width,
                       'height', i.height,
                       'order', i.sort_order) order by i.sort_order) as items
                from public.product_images i
               where i.product_id = p_product_id and i.approved and i.public_path is not null
               group by i.color_id) ms), '{}'::jsonb)
  );
end;
$$;

create or replace function private.refresh_published_catalog(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prod    record;
  v_station smallint;
begin
  select * into v_prod from public.products where id = p_product_id;
  if not found or v_prod.status <> 'published' or v_prod.published_revision_id is null then
    return;
  end if;
  update public.public_catalog
     set payload = private.build_catalog_payload(v_prod.id, v_prod.published_revision_id)
   where product_id = v_prod.id;
  for v_station in select station from public.gallery_exhibitions where product_id = v_prod.id loop
    perform private.refresh_public_gallery(v_station);
  end loop;
end;
$$;

create or replace function public.publish_image(p_image_id uuid, p_public_path text, p_derivatives jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_pid  uuid;
begin
  perform private.require_admin();
  if p_public_path is null or p_public_path !~ '^products/[A-Za-z0-9_-]{1,80}/[A-Za-z0-9_-]{1,80}/[A-Za-z0-9_-]{1,40}$' then
    raise exception 'invalid_public_path' using errcode = '22023';
  end if;
  if p_derivatives is null or jsonb_typeof(p_derivatives) <> 'array'
     or jsonb_array_length(p_derivatives) not between 1 and 24 then
    raise exception 'invalid_derivatives' using errcode = '22023';
  end if;
  for v_item in select * from jsonb_array_elements(p_derivatives) loop
    if jsonb_typeof(v_item) <> 'object'
       or (v_item ->> 'format') not in ('webp', 'jpeg')
       or coalesce((v_item ->> 'w')::int, 0) not between 1 and 20000
       or coalesce((v_item ->> 'h')::int, 0) not between 1 and 20000
       or coalesce(v_item ->> 'path', '') !~ '^products/[A-Za-z0-9_-]{1,80}/[A-Za-z0-9_-]{1,80}/[A-Za-z0-9_-]{1,40}/[A-Za-z0-9_.-]{3,80}$'
       or (v_item ->> 'path') not like p_public_path || '/%' then
      raise exception 'invalid_derivatives' using errcode = '22023';
    end if;
  end loop;

  update public.product_images
     set approved = true, public_path = p_public_path, derivatives = p_derivatives
   where id = p_image_id
  returning product_id into v_pid;
  if not found then
    raise exception 'image_not_found' using errcode = 'P0002';
  end if;
  perform private.refresh_published_catalog(v_pid);
  perform private.write_audit('publish_image', 'product_images', p_image_id::text, 'success',
                              jsonb_build_object('derivatives', jsonb_array_length(p_derivatives)));
end;
$$;

create or replace function public.unpublish_image(p_image_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_img record;
  v_pub boolean;
begin
  perform private.require_admin();
  select * into v_img from public.product_images where id = p_image_id for update;
  if not found then
    raise exception 'image_not_found' using errcode = 'P0002';
  end if;
  select (status = 'published') into v_pub from public.products where id = v_img.product_id;
  if v_pub and v_img.approved
     and exists (select 1 from public.product_variants
                  where product_id = v_img.product_id and color_id = v_img.color_id and active)
     and not exists (select 1 from public.product_images o
                      where o.product_id = v_img.product_id and o.color_id = v_img.color_id
                        and o.approved and o.public_path is not null and o.id <> p_image_id) then
    raise exception 'color_would_lose_photo' using errcode = '22023';
  end if;
  update public.product_images
     set approved = false, public_path = null, derivatives = null
   where id = p_image_id;
  perform private.refresh_published_catalog(v_img.product_id);
  perform private.write_audit('unpublish_image', 'product_images', p_image_id::text, 'success', '{}'::jsonb);
end;
$$;

-- publish_revision usa a função acima indiretamente; nenhuma mudança de grant é necessária
-- (create or replace preserva os privilégios das RPCs publish_image/unpublish_image).
