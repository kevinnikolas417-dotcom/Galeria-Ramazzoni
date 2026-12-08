-- RAMAZZONI — THE GALLERY — Fase 2 / migração 5: buckets e políticas de Storage.
-- NÃO VALIDADO (sem Docker). Depende do schema `storage` do Supabase.
--
--  * media-private: originais, mídia em revisão e arquivos não publicados. Nenhum acesso anônimo.
--  * media-public : SOMENTE derivados comerciais aprovados (WebP/AVIF/JPEG). Escrita apenas pelo
--                   pipeline privilegiado da Fase 5 (service_role no servidor, após validar autorização).
--  Upload real será mediado pelo BFF (validação de assinatura/decodificação, reencode, remoção de EXIF).
--  Estas restrições de bucket são uma segunda camada, não substituem a validação no servidor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media-private', 'media-private', false, 52428800,  -- 50 MiB
   array['image/jpeg', 'image/png', 'image/webp', 'image/tiff']),
  ('media-public', 'media-public', true, 5242880,      -- 5 MiB
   array['image/jpeg', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Equipe (com MFA) lê e envia para o bucket privado, somente sob o prefixo products/.
-- Sem UPDATE/DELETE: arquivos não são sobrescritos nem apagados por clientes.
create policy media_private_staff_read on storage.objects
  for select to authenticated
  using (bucket_id = 'media-private' and (select private.is_staff()));

create policy media_private_staff_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media-private'
    and (select private.is_staff())
    and (storage.foldername(name))[1] = 'products'
  );

-- Leitura pública apenas do bucket de derivados aprovados.
create policy media_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'media-public');
