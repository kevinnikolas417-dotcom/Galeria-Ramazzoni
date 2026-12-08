-- Correção (achada ao executar os testes): o PostgreSQL limita repetição em regex a 255,
-- então '{3,300}' era inválido e qualquer INSERT em product_images/product_videos falhava.
-- Migração incremental (em vez de editar a 0001) porque a 0001 já foi aplicada localmente.

alter table public.product_images drop constraint product_images_object_key_check;
alter table public.product_images add constraint product_images_object_key_check
  check (object_key !~ '\.\.' and object_key ~ '^[A-Za-z0-9/_.-]{3,255}$');

alter table public.product_images drop constraint product_images_public_path_check;
alter table public.product_images add constraint product_images_public_path_check
  check (public_path is null or (public_path !~ '\.\.' and public_path ~ '^[A-Za-z0-9/_.-]{3,255}$'));

alter table public.product_videos drop constraint product_videos_object_key_check;
alter table public.product_videos add constraint product_videos_object_key_check
  check (object_key !~ '\.\.' and object_key ~ '^[A-Za-z0-9/_.-]{3,255}$');
