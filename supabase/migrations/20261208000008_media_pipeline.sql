-- RAMAZZONI — THE GALLERY — Fase 5 / migração 8: pipeline de mídia.
--
--  * product_images.derivatives: manifesto dos derivados públicos (largura, altura, formato, caminho).
--    Sem GRANT de coluna: só as RPCs de administrador abaixo escrevem aqui (e em approved/public_path).
--  * public.publish_image / public.unpublish_image: aprovação atômica (approved + public_path + derivatives).
--  * Storage: o bucket público recebe derivados SOMENTE do administrador com MFA (o BFF usa o token do
--    próprio usuário; nenhuma chave de serviço é necessária). Sem UPDATE: cada publicação usa pasta nova.

alter table public.product_images
  add column derivatives jsonb
  check (derivatives is null or (jsonb_typeof(derivatives) = 'array' and jsonb_array_length(derivatives) between 1 and 24));

create function public.publish_image(p_image_id uuid, p_public_path text, p_derivatives jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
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
   where id = p_image_id;
  if not found then
    raise exception 'image_not_found' using errcode = 'P0002';
  end if;
  perform private.write_audit('publish_image', 'product_images', p_image_id::text, 'success',
                              jsonb_build_object('derivatives', jsonb_array_length(p_derivatives)));
end;
$$;

create function public.unpublish_image(p_image_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.product_images
     set approved = false, public_path = null, derivatives = null
   where id = p_image_id;
  if not found then
    raise exception 'image_not_found' using errcode = 'P0002';
  end if;
  perform private.write_audit('unpublish_image', 'product_images', p_image_id::text, 'success', '{}'::jsonb);
end;
$$;

revoke execute on function public.publish_image(uuid, text, jsonb) from public, anon;
revoke execute on function public.unpublish_image(uuid) from public, anon;
grant execute on function public.publish_image(uuid, text, jsonb) to authenticated;
grant execute on function public.unpublish_image(uuid) to authenticated;

-- Storage: administrador (aal2) grava e remove derivados no bucket público, apenas sob products/.
create policy media_public_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media-public'
    and (select private.is_admin())
    and (storage.foldername(name))[1] = 'products'
  );
create policy media_public_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'media-public' and (select private.is_admin()));
