-- RAMAZZONI — THE GALLERY — testes pgTAP da Fase 6: projeção pública com derivados e consistência da vitrine.
-- Dados fictícios; revertido ao final.

begin;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email) values
  ('a6000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pb-admin@test.example.invalid');
insert into public.user_roles (user_id, role, active) values ('a6000000-0000-0000-0000-000000000001', 'admin', true);
insert into public.products (id, slug) values ('b6000000-0000-0000-0000-000000000001', 'pb-produto');
insert into public.product_revisions (id, product_id, name) values ('c6000000-0000-0000-0000-000000000001', 'b6000000-0000-0000-0000-000000000001', 'Produto de Teste');
insert into public.product_variants (id, product_id, sku, color_id, color_name, size, price_cents)
  values ('d6000000-0000-0000-0000-000000000001', 'b6000000-0000-0000-0000-000000000001', 'PB-1', 'preto', 'Preto', 'M', 19900);
insert into public.product_images (id, product_id, color_id, role, object_key, alt, width, height) values
  ('e6000000-0000-0000-0000-000000000001', 'b6000000-0000-0000-0000-000000000001', 'preto', 'exposicao', 'products/b6/e1/original.jpg', 'Foto 1', 1500, 2000),
  ('e6000000-0000-0000-0000-000000000002', 'b6000000-0000-0000-0000-000000000001', 'preto', 'costas', 'products/b6/e2/original.jpg', 'Foto 2', 1500, 2000);

create function pg_temp.act_as(p_uid uuid, p_aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  execute 'set local role authenticated';
end $$;

select pg_temp.act_as('a6000000-0000-0000-0000-000000000001', 'aal2');
select lives_ok($$select public.publish_image('e6000000-0000-0000-0000-000000000001', 'products/b6/e1/aaa111',
  '[{"w":768,"h":1024,"format":"webp","path":"products/b6/e1/aaa111/w768.webp"}]'::jsonb)$$, 'aprova foto 1');
select lives_ok($$select public.publish_revision('c6000000-0000-0000-0000-000000000001')$$, 'publica a revisão');
select is((select payload -> 'mediaSets' -> 'pb-produto-preto' -> 0 -> 'derivatives' -> 0 ->> 'path' from public.public_catalog where slug = 'pb-produto'),
  'products/b6/e1/aaa111/w768.webp', 'projeção pública inclui os derivados da foto aprovada');
select is((select payload::text like '%object_key%' or payload::text like '%original.jpg%' from public.public_catalog where slug = 'pb-produto'),
  false, 'projeção não vaza object_key nem original');
select is((select jsonb_array_length(payload -> 'mediaSets' -> 'pb-produto-preto') from public.public_catalog where slug = 'pb-produto'), 1, 'só a foto aprovada está na projeção');

-- Aprovar outra foto com o produto publicado atualiza a vitrine sem republicar a revisão.
select lives_ok($$select public.publish_image('e6000000-0000-0000-0000-000000000002', 'products/b6/e2/bbb222',
  '[{"w":768,"h":1024,"format":"webp","path":"products/b6/e2/bbb222/w768.webp"}]'::jsonb)$$, 'aprova foto 2 com produto publicado');
select is((select jsonb_array_length(payload -> 'mediaSets' -> 'pb-produto-preto') from public.public_catalog where slug = 'pb-produto'), 2, 'vitrine ganhou a foto 2 automaticamente');

-- Republicar a foto 1 (nova pasta) troca o caminho na vitrine.
select lives_ok($$select public.publish_image('e6000000-0000-0000-0000-000000000001', 'products/b6/e1/ccc333',
  '[{"w":768,"h":1024,"format":"webp","path":"products/b6/e1/ccc333/w768.webp"}]'::jsonb)$$, 'republica foto 1 em nova pasta');
select is((select payload -> 'mediaSets' -> 'pb-produto-preto' -> 0 -> 'derivatives' -> 0 ->> 'path' from public.public_catalog where slug = 'pb-produto'),
  'products/b6/e1/ccc333/w768.webp', 'vitrine aponta para a pasta nova');

-- Despublicar foto: permitido enquanto sobrar outra aprovada da mesma cor; some da vitrine.
select lives_ok($$select public.unpublish_image('e6000000-0000-0000-0000-000000000002')$$, 'despublica foto 2 (sobra a 1)');
select is((select jsonb_array_length(payload -> 'mediaSets' -> 'pb-produto-preto') from public.public_catalog where slug = 'pb-produto'), 1, 'foto 2 saiu da vitrine');
-- Última foto da cor ativa não pode ser despublicada com o produto publicado.
select throws_ok($$select public.unpublish_image('e6000000-0000-0000-0000-000000000001')$$, '22023', 'color_would_lose_photo', 'não despublica a última foto de cor ativa publicada');
select is((select approved from public.product_images where id = 'e6000000-0000-0000-0000-000000000001'), true, 'foto 1 continua aprovada');

-- Arquivar remove da vitrine; depois disso a última foto pode ser despublicada.
select lives_ok($$select public.archive_product('b6000000-0000-0000-0000-000000000001')$$, 'arquiva o produto');
select is((select count(*)::int from public.public_catalog where slug = 'pb-produto'), 0, 'produto arquivado sai da vitrine');
select lives_ok($$select public.unpublish_image('e6000000-0000-0000-0000-000000000001')$$, 'com produto arquivado, despublica a última foto');
select throws_ok($$select public.publish_revision('c6000000-0000-0000-0000-000000000001')$$, '22023', 'product_archived', 'produto arquivado não é republicado');
select is((select count(*)::int from public.public_catalog where slug = 'pb-produto'), 0, 'vitrine continua sem o produto arquivado');

select * from finish();
rollback;
