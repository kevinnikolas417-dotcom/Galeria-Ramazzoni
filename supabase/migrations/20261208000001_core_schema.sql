-- RAMAZZONI — THE GALLERY — Fase 2 / migração 1: schema base.
-- NÃO VALIDADO: escrita sem Docker/Supabase CLI disponível. Executar `supabase test db` antes de confiar.
-- Valores monetários em centavos inteiros. Sem tabela de senhas (Supabase Auth gerencia credenciais).

-- ---------------------------------------------------------------------------
-- 0. Privilégios padrão: objetos novos NÃO são acessíveis a anon/authenticated.
--    Cada GRANT é explícito (migração 3). service_role mantém seu acesso (uso restrito do BFF).
-- ---------------------------------------------------------------------------
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
-- Políticas RLS chamam funções de private; o papel authenticated precisa enxergar o schema.
grant usage on schema private to authenticated;
alter default privileges for role postgres in schema private revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Tipos
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('editor', 'admin');
create type public.product_status as enum ('draft', 'published', 'archived');
create type public.revision_state as enum ('draft', 'in_review', 'approved', 'superseded');
create type public.availability_status as enum ('unknown', 'in_stock', 'low_stock', 'out_of_stock');

-- ---------------------------------------------------------------------------
-- 2. Funções utilitárias de trigger
-- ---------------------------------------------------------------------------
create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Perfis (vinculados ao UUID do Supabase Auth; nunca metadados editáveis pelo usuário)
-- ---------------------------------------------------------------------------
create table public.user_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       public.app_role not null,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create trigger user_roles_touch before update on public.user_roles
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Catálogo editorial
-- ---------------------------------------------------------------------------
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name       text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger categories_touch before update on public.categories
  for each row execute function private.touch_updated_at();

create table public.collections (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name       text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger collections_touch before update on public.collections
  for each row execute function private.touch_updated_at();

create table public.products (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  status                public.product_status not null default 'draft',
  category_id           uuid references public.categories (id) on delete set null,
  published_revision_id uuid,
  version               integer not null default 1 check (version >= 1),
  created_by            uuid default auth.uid() references auth.users (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  -- Produto publicado precisa apontar para uma revisão aprovada.
  constraint products_published_has_revision check (status <> 'published' or published_revision_id is not null)
);
create index products_status_idx on public.products (status);
create trigger products_touch before update on public.products
  for each row execute function private.touch_updated_at();

create table public.product_revisions (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references public.products (id) on delete cascade,
  revision_no       integer not null check (revision_no >= 1),
  state             public.revision_state not null default 'draft',
  name              text check (name is null or char_length(name) between 1 and 160),
  short_description text check (short_description is null or char_length(short_description) <= 300),
  description       text check (description is null or char_length(description) <= 5000),
  composition       text check (composition is null or char_length(composition) <= 500),
  origin            text check (origin is null or char_length(origin) <= 200),
  care              text[] not null default '{}' check (cardinality(care) <= 20),
  collection_id     uuid references public.collections (id) on delete set null,
  created_by        uuid default auth.uid() references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (product_id, revision_no)
);
create index product_revisions_product_idx on public.product_revisions (product_id, state);
alter table public.products
  add constraint products_published_revision_fk
  foreign key (published_revision_id) references public.product_revisions (id) on delete restrict;
create trigger product_revisions_touch before update on public.product_revisions
  for each row execute function private.touch_updated_at();

-- Numeração sequencial da revisão (unique(product_id, revision_no) protege concorrência).
create function private.assign_revision_no()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select coalesce(max(r.revision_no), 0) + 1
    into new.revision_no
    from public.product_revisions r
   where r.product_id = new.product_id;
  return new;
end;
$$;
create trigger product_revisions_no before insert on public.product_revisions
  for each row execute function private.assign_revision_no();

create table public.collection_products (
  collection_id uuid not null references public.collections (id) on delete cascade,
  product_id    uuid not null references public.products (id) on delete cascade,
  sort_order    integer not null default 0,
  primary key (collection_id, product_id)
);

create table public.size_guides (
  product_id uuid primary key references public.products (id) on delete cascade,
  unit       text not null default 'cm' check (unit = 'cm'),
  columns    jsonb not null default '[]'::jsonb check (jsonb_typeof(columns) = 'array'),
  rows       jsonb not null default '[]'::jsonb check (jsonb_typeof(rows) = 'array'),
  updated_at timestamptz not null default now()
);
create trigger size_guides_touch before update on public.size_guides
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Variantes, mídias e estoque
-- ---------------------------------------------------------------------------
create table public.product_variants (
  id                   uuid primary key default gen_random_uuid(),
  product_id           uuid not null references public.products (id) on delete cascade,
  sku                  text not null unique check (sku ~ '^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$'),
  color_id             text not null check (color_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  color_name           text not null check (char_length(color_name) between 1 and 60),
  swatch               text check (swatch is null or swatch ~ '^#[0-9A-Fa-f]{6}$'),
  size                 text not null check (char_length(size) between 1 and 20),
  -- Preço e disponibilidade só mudam por RPC de administrador (sem GRANT de coluna ao editor).
  price_cents          integer check (price_cents is null or price_cents >= 0),
  compare_at_price_cents integer check (compare_at_price_cents is null or compare_at_price_cents >= 0),
  availability         public.availability_status not null default 'unknown',
  active               boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (product_id, color_id, size),
  constraint variants_compare_at_gt_price
    check (compare_at_price_cents is null or (price_cents is not null and compare_at_price_cents > price_cents))
);
create index product_variants_product_idx on public.product_variants (product_id);
create trigger product_variants_touch before update on public.product_variants
  for each row execute function private.touch_updated_at();

create table public.product_images (
  id                  uuid primary key default gen_random_uuid(),
  product_id          uuid not null references public.products (id) on delete cascade,
  color_id            text not null check (color_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  role                text not null check (role ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(role) <= 40),
  -- object_key: caminho no bucket PRIVADO. Nunca entra na projeção pública.
  object_key          text not null unique check (object_key !~ '\.\.' and object_key ~ '^[A-Za-z0-9/_.-]{3,300}$'),
  -- public_path: caminho do derivado aprovado no bucket público (preenchido pelo pipeline da Fase 5).
  public_path         text check (public_path is null or (public_path !~ '\.\.' and public_path ~ '^[A-Za-z0-9/_.-]{3,300}$')),
  alt                 text not null check (char_length(alt) between 1 and 300),
  width               integer not null check (width between 1 and 20000),
  height              integer not null check (height between 1 and 20000),
  sort_order          integer not null default 0,
  is_exhibition_cover boolean not null default false,
  approved            boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index product_images_product_color_idx on public.product_images (product_id, color_id, sort_order);
create trigger product_images_touch before update on public.product_images
  for each row execute function private.touch_updated_at();

-- Alterar texto alternativo ou papel invalida a aprovação (evita publicar conteúdo não revisado).
create function private.reset_image_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.alt is distinct from old.alt or new.role is distinct from old.role then
    new.approved := false;
  end if;
  return new;
end;
$$;
create trigger product_images_reset_approval before update on public.product_images
  for each row execute function private.reset_image_approval();

create table public.product_videos (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  color_id   text check (color_id is null or color_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  object_key text not null unique check (object_key !~ '\.\.' and object_key ~ '^[A-Za-z0-9/_.-]{3,300}$'),
  poster_image_id uuid references public.product_images (id) on delete set null,
  approved   boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.inventory (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  quantity   integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now()
);
create trigger inventory_touch before update on public.inventory
  for each row execute function private.touch_updated_at();

create table public.inventory_movements (
  id             bigint generated always as identity primary key,
  variant_id     uuid not null references public.product_variants (id) on delete cascade,
  delta          integer not null check (delta <> 0),
  quantity_after integer not null check (quantity_after >= 0),
  reason         text not null check (char_length(reason) between 3 and 300),
  actor          uuid,
  created_at     timestamptz not null default now()
);

-- Cada variante nasce com linha de estoque zerada (criada pelo banco; o editor não escreve estoque).
create function private.create_inventory_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.inventory (variant_id, quantity) values (new.id, 0)
  on conflict (variant_id) do nothing;
  return new;
end;
$$;
create trigger product_variants_inventory after insert on public.product_variants
  for each row execute function private.create_inventory_row();

-- ---------------------------------------------------------------------------
-- 6. Galeria 3D, condições comerciais e configurações
-- ---------------------------------------------------------------------------
create table public.gallery_exhibitions (
  station    smallint primary key check (station between 1 and 5),
  product_id uuid references public.products (id) on delete set null,
  color_id   text check (color_id is null or color_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  active     boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint exhibitions_active_needs_target check (not active or (product_id is not null and color_id is not null))
);
create trigger gallery_exhibitions_touch before update on public.gallery_exhibitions
  for each row execute function private.touch_updated_at();

-- Somente condições comerciais verificadas. NUNCA chaves de pagamento.
create table public.payment_settings (
  id                   smallint primary key default 1 check (id = 1),
  pix_discount_percent numeric(5, 2) check (pix_discount_percent is null or pix_discount_percent between 0 and 100),
  max_installments     smallint check (max_installments is null or max_installments between 1 and 24),
  verified             boolean not null default false,
  updated_at           timestamptz not null default now(),
  updated_by           uuid
);
create trigger payment_settings_touch before update on public.payment_settings
  for each row execute function private.touch_updated_at();

create table public.site_settings (
  key        text primary key check (key ~ '^[a-z0-9_.-]{1,80}$'),
  value      jsonb not null,
  is_public  boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create trigger site_settings_touch before update on public.site_settings
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Auditoria (escrita somente pelo banco; ator derivado de auth.uid())
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id             bigint generated always as identity primary key,
  at             timestamptz not null default now(),
  actor          uuid,
  action         text not null check (char_length(action) <= 80),
  target_type    text not null check (char_length(target_type) <= 80),
  target_id      text check (target_id is null or char_length(target_id) <= 120),
  result         text not null default 'success' check (result in ('success', 'denied', 'failure')),
  correlation_id uuid not null default gen_random_uuid(),
  changes        jsonb not null default '{}'::jsonb
);
create index audit_logs_at_idx on public.audit_logs (at desc);
create index audit_logs_actor_idx on public.audit_logs (actor, at desc);

-- ---------------------------------------------------------------------------
-- 8. Projeções públicas (tabelas dedicadas, escritas apenas pelas RPCs de publicação)
-- ---------------------------------------------------------------------------
create table public.public_catalog (
  product_id   uuid primary key references public.products (id) on delete cascade,
  slug         text not null unique,
  payload      jsonb not null check (jsonb_typeof(payload) = 'object'),
  published_at timestamptz not null default now()
);

create table public.public_gallery (
  station    smallint primary key check (station between 1 and 5),
  payload    jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);

-- Nota: `admin_sessions` (sessões do BFF) fica para a Fase 3, se o BFF realmente precisar persisti-las.
