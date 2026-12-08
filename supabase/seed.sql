-- RAMAZZONI — THE GALLERY — seed de DESENVOLVIMENTO.
-- DADOS FICTÍCIOS. Nenhum usuário, senha, e-mail real, preço ou estoque oficial.
-- Contas administrativas NÃO são criadas aqui: o primeiro administrador é criado por procedimento
-- seguro e documentado (supabase/README.md), nunca por seed/migração/Git.
-- Não usar em homologação/produção.

insert into public.categories (slug, name)
values ('moletons', 'Moletons (demonstrativo)')
on conflict (slug) do nothing;

insert into public.products (slug, category_id)
select 'produto-demonstrativo', c.id from public.categories c where c.slug = 'moletons'
on conflict (slug) do nothing;

insert into public.product_revisions (product_id, name, short_description)
select p.id, 'Produto demonstrativo (fictício)', 'Rascunho de demonstração; substituir por dados oficiais.'
  from public.products p
 where p.slug = 'produto-demonstrativo'
   and not exists (select 1 from public.product_revisions r where r.product_id = p.id);

-- Variante sem preço (null) e disponibilidade "unknown": nada inventado.
insert into public.product_variants (product_id, sku, color_id, color_name, swatch, size)
select p.id, 'DEMO-0001', 'preto', 'Preto', '#191817', 'M'
  from public.products p
 where p.slug = 'produto-demonstrativo'
on conflict (sku) do nothing;

-- Estações 1 a 5 inativas (sem produto publicado).
insert into public.gallery_exhibitions (station, active)
select s, false from generate_series(1, 5) s
on conflict (station) do nothing;

insert into public.payment_settings (id, verified) values (1, false)
on conflict (id) do nothing;
