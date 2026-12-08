-- RAMAZZONI — THE GALLERY — Fase 2 / migração 3: RLS e grants (negar por padrão).
-- NÃO VALIDADO (sem Docker). Execute `supabase test db` antes de confiar nestas políticas.
--
-- Princípios:
--  * RLS habilitada em toda tabela do schema public (o dono `postgres` a contorna: as RPCs SECURITY DEFINER
--    da migração 4 dependem disso e validam a autorização explicitamente).
--  * anon: SOMENTE leitura de public_catalog, public_gallery e site_settings públicas.
--  * authenticated só age com perfil ativo + MFA (aal2): ver private.is_staff()/is_admin().
--  * RLS controla LINHAS; campos sensíveis (preço, disponibilidade, aprovação, status, publicação)
--    são protegidos por GRANT de COLUNA e só mudam por RPCs de administrador (migração 4).

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

alter table public.user_roles          enable row level security;
alter table public.categories          enable row level security;
alter table public.collections         enable row level security;
alter table public.products            enable row level security;
alter table public.product_revisions   enable row level security;
alter table public.collection_products enable row level security;
alter table public.size_guides         enable row level security;
alter table public.product_variants    enable row level security;
alter table public.product_images      enable row level security;
alter table public.product_videos      enable row level security;
alter table public.inventory           enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.gallery_exhibitions enable row level security;
alter table public.payment_settings    enable row level security;
alter table public.site_settings       enable row level security;
alter table public.audit_logs          enable row level security;
alter table public.public_catalog      enable row level security;
alter table public.public_gallery      enable row level security;

-- ---------------------------------------------------------------------------
-- Projeções públicas: leitura por qualquer visitante; nenhuma escrita direta.
-- ---------------------------------------------------------------------------
grant select on public.public_catalog, public.public_gallery to anon, authenticated;
create policy public_catalog_read on public.public_catalog for select to anon, authenticated using (true);
create policy public_gallery_read on public.public_gallery for select to anon, authenticated using (true);

-- Configurações: públicas legíveis por todos; escrita/leitura total só administrador.
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
create policy site_settings_read_public on public.site_settings
  for select to anon, authenticated using (is_public);
create policy site_settings_admin_all on public.site_settings
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

grant select, insert, update on public.payment_settings to authenticated;
create policy payment_settings_admin_all on public.payment_settings
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Perfis: cada usuário lê apenas a própria linha; administrador lê todas.
-- NENHUMA escrita direta (mudança de perfil somente via public.set_user_role).
-- ---------------------------------------------------------------------------
grant select on public.user_roles to authenticated;
create policy user_roles_read on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- Auditoria e estoque interno: somente administrador lê; ninguém escreve direto.
grant select on public.audit_logs to authenticated;
create policy audit_logs_admin_read on public.audit_logs
  for select to authenticated using ((select private.is_admin()));

grant select on public.inventory, public.inventory_movements to authenticated;
create policy inventory_admin_read on public.inventory
  for select to authenticated using ((select private.is_admin()));
create policy inventory_movements_admin_read on public.inventory_movements
  for select to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Dados editoriais (editor e administrador com MFA)
-- ---------------------------------------------------------------------------
grant select on public.categories, public.collections, public.collection_products to authenticated;
grant insert, update on public.categories, public.collections to authenticated;
grant insert, update, delete on public.collection_products to authenticated;
create policy categories_staff_read on public.categories for select to authenticated using ((select private.is_staff()));
create policy categories_staff_insert on public.categories for insert to authenticated with check ((select private.is_staff()));
create policy categories_staff_update on public.categories for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy collections_staff_read on public.collections for select to authenticated using ((select private.is_staff()));
create policy collections_staff_insert on public.collections for insert to authenticated with check ((select private.is_staff()));
create policy collections_staff_update on public.collections for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy collection_products_staff_all on public.collection_products for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- Produtos: o editor cria e edita RASCUNHOS. status/published_revision_id/version só por RPC.
grant select on public.products to authenticated;
grant insert (slug, category_id) on public.products to authenticated;
grant update (slug, category_id) on public.products to authenticated;
create policy products_staff_read on public.products for select to authenticated using ((select private.is_staff()));
create policy products_staff_insert on public.products for insert to authenticated with check ((select private.is_staff()));
create policy products_staff_update_draft on public.products for update to authenticated
  using ((select private.is_staff()) and status = 'draft')
  with check ((select private.is_staff()) and status = 'draft');

-- Revisões: editor edita apenas revisões em rascunho; state só muda por RPC.
grant select on public.product_revisions to authenticated;
grant insert (product_id, name, short_description, description, composition, origin, care, collection_id)
  on public.product_revisions to authenticated;
grant update (name, short_description, description, composition, origin, care, collection_id)
  on public.product_revisions to authenticated;
create policy product_revisions_staff_read on public.product_revisions for select to authenticated
  using ((select private.is_staff()));
create policy product_revisions_staff_insert on public.product_revisions for insert to authenticated
  with check ((select private.is_staff()));
create policy product_revisions_staff_update_draft on public.product_revisions for update to authenticated
  using ((select private.is_staff()) and state = 'draft')
  with check ((select private.is_staff()) and state = 'draft');

grant select, insert, update on public.size_guides to authenticated;
create policy size_guides_staff_all on public.size_guides for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- Variantes: sku/cor/tamanho são identificadores estáveis (imutáveis após criar).
-- price_cents, compare_at_price_cents e availability: SEM grant de coluna ao editor.
grant select on public.product_variants to authenticated;
grant insert (product_id, sku, color_id, color_name, swatch, size, active) on public.product_variants to authenticated;
grant update (color_name, swatch, active) on public.product_variants to authenticated;
create policy product_variants_staff_read on public.product_variants for select to authenticated
  using ((select private.is_staff()));
create policy product_variants_staff_insert on public.product_variants for insert to authenticated
  with check ((select private.is_staff()));
create policy product_variants_staff_update on public.product_variants for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- Mídias: editor envia metadados e ordena; `approved` e `public_path` só por RPC/pipeline privilegiado.
grant select on public.product_images to authenticated;
grant insert (product_id, color_id, role, object_key, alt, width, height, sort_order, is_exhibition_cover)
  on public.product_images to authenticated;
grant update (alt, role, sort_order, is_exhibition_cover) on public.product_images to authenticated;
create policy product_images_staff_read on public.product_images for select to authenticated
  using ((select private.is_staff()));
create policy product_images_staff_insert on public.product_images for insert to authenticated
  with check ((select private.is_staff()));
create policy product_images_staff_update on public.product_images for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

grant select on public.product_videos to authenticated;
create policy product_videos_staff_read on public.product_videos for select to authenticated
  using ((select private.is_staff()));

-- Estações da galeria: leitura para a equipe; escrita só por public.set_exhibition (administrador).
grant select on public.gallery_exhibitions to authenticated;
create policy gallery_exhibitions_staff_read on public.gallery_exhibitions for select to authenticated
  using ((select private.is_staff()));

-- service_role (uso restrito do BFF/pipeline) mantém acesso por padrão e contorna RLS: por isso
-- qualquer rota que o utilize DEVE validar autorização explicitamente antes (ADMIN_SECURITY §8.1).
