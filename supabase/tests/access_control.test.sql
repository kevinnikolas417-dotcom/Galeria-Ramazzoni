-- RAMAZZONI — THE GALLERY — testes pgTAP de controle de acesso (Fase 2).
-- NÃO EXECUTADO: escrito sem Docker. Rodar com `npx supabase test db` e corrigir falhas reais.
-- Usa apenas dados fictícios e é revertido (ROLLBACK) ao final.
-- Usuários de teste inseridos em auth.users com colunas mínimas; ajustar se a versão do Auth exigir mais.

begin;
select * from no_plan();

-- ---------------------------------------------------------------------------
-- Preparação (como dono do banco)
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@test.example.invalid'),
  ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'editor@test.example.invalid'),
  ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bloqueado@test.example.invalid'),
  ('a0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'semperfil@test.example.invalid');

insert into public.user_roles (user_id, role, active) values
  ('a0000000-0000-0000-0000-000000000001', 'admin', true),
  ('a0000000-0000-0000-0000-000000000002', 'editor', true),
  ('a0000000-0000-0000-0000-000000000003', 'editor', false);

insert into public.products (id, slug) values ('b0000000-0000-0000-0000-000000000001', 'tst-produto');
insert into public.product_revisions (id, product_id, name, description)
  values ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Nome original', 'Descrição de teste');
insert into public.product_variants (id, product_id, sku, color_id, color_name, size)
  values ('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'TST-0001', 'preto', 'Preto', 'M');
insert into public.product_images (id, product_id, color_id, role, object_key, public_path, alt, width, height, sort_order)
  values ('e0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'preto', 'exposicao',
          'products/tst/preto/1.webp', 'products/tst/preto/1.webp', 'Peça de teste, vista frontal', 768, 1024, 1);

-- Alterna a identidade: papel `authenticated` com JWT sintético (sub + aal).
create function pg_temp.act_as(p_uid uuid, p_aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  execute 'set local role authenticated';
end $$;

-- ---------------------------------------------------------------------------
-- 1. Visitante anônimo
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok($$select * from public.products$$, '42501', null, 'anon não lê products');
select throws_ok($$select * from public.product_revisions$$, '42501', null, 'anon não lê rascunhos/revisões');
select throws_ok($$select * from public.product_images$$, '42501', null, 'anon não lê mídias privadas');
select throws_ok($$select * from public.user_roles$$, '42501', null, 'anon não lê perfis');
select throws_ok($$select * from public.audit_logs$$, '42501', null, 'anon não lê auditoria');
select throws_ok($$select * from public.inventory$$, '42501', null, 'anon não lê estoque');
select lives_ok($$select * from public.public_catalog$$, 'anon lê a projeção pública do catálogo');
select throws_ok($$insert into public.public_catalog (product_id, slug, payload) values (gen_random_uuid(), 'x', '{}')$$,
                 '42501', null, 'anon não escreve na projeção pública');
select throws_ok($$select public.publish_revision('c0000000-0000-0000-0000-000000000001')$$,
                 '42501', null, 'anon não executa publish_revision');
select throws_ok($$select public.set_user_role('a0000000-0000-0000-0000-000000000004', 'admin', true)$$,
                 '42501', null, 'anon não executa set_user_role');

reset role;

-- ---------------------------------------------------------------------------
-- 2. Usuário autenticado sem perfil, bloqueado ou com MFA incompleto (aal1)
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-0000-0000-000000000004', 'aal2');
select is((select count(*) from public.products), 0::bigint, 'conta sem perfil não vê produtos');
select throws_ok($$insert into public.products (slug) values ('tst-sem-perfil')$$, '42501', null, 'conta sem perfil não cria produto');
reset role;

select pg_temp.act_as('a0000000-0000-0000-0000-000000000003', 'aal2');
select is((select count(*) from public.products), 0::bigint, 'usuário bloqueado não vê produtos');
select throws_ok($$insert into public.products (slug) values ('tst-bloqueado')$$, '42501', null, 'usuário bloqueado não cria produto');
reset role;

select pg_temp.act_as('a0000000-0000-0000-0000-000000000002', 'aal1');
select is((select count(*) from public.products), 0::bigint, 'editor em aal1 (sem MFA) não vê produtos');
select throws_ok($$insert into public.products (slug) values ('tst-aal1')$$, '42501', null, 'editor em aal1 não cria produto');
reset role;

select pg_temp.act_as('a0000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$select public.set_variant_price('d0000000-0000-0000-0000-000000000001', 1000, null)$$,
                 '42501', null, 'administrador em aal1 não altera preço');
reset role;

-- ---------------------------------------------------------------------------
-- 3. Editor com MFA (aal2): cria rascunhos, mas não toca em campos restritos
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-0000-0000-000000000002', 'aal2');
select is((select count(*) from public.products where slug = 'tst-produto'), 1::bigint, 'editor aal2 lê produtos');
select lives_ok($$insert into public.products (slug) values ('tst-novo-rascunho')$$, 'editor cria produto (rascunho)');
select is((select status::text from public.products where slug = 'tst-novo-rascunho'), 'draft', 'novo produto nasce em rascunho');
select lives_ok($$insert into public.product_revisions (product_id, name)
                   values ('b0000000-0000-0000-0000-000000000001', 'Nome alterado pelo editor')$$,
                'editor cria nova revisão em rascunho');

select throws_ok($$update public.product_variants set price_cents = 1 where id = 'd0000000-0000-0000-0000-000000000001'$$,
                 '42501', null, 'editor não altera preço por UPDATE direto');
select throws_ok($$update public.product_variants set availability = 'in_stock' where id = 'd0000000-0000-0000-0000-000000000001'$$,
                 '42501', null, 'editor não altera disponibilidade');
select throws_ok($$update public.products set status = 'published' where slug = 'tst-produto'$$,
                 '42501', null, 'editor não publica por payload forjado');
select throws_ok($$update public.product_images set approved = true where id = 'e0000000-0000-0000-0000-000000000001'$$,
                 '42501', null, 'editor não aprova mídia');
select throws_ok($$update public.user_roles set role = 'admin' where user_id = 'a0000000-0000-0000-0000-000000000002'$$,
                 '42501', null, 'editor não se promove (UPDATE direto)');
select throws_ok($$insert into public.user_roles (user_id, role) values ('a0000000-0000-0000-0000-000000000004', 'admin')$$,
                 '42501', null, 'editor não cria perfis');
select throws_ok($$insert into public.audit_logs (action, target_type) values ('x', 'y')$$,
                 '42501', null, 'editor não escreve auditoria');
select throws_ok($$insert into public.gallery_exhibitions (station, active) values (1, false)$$,
                 '42501', null, 'editor não altera estações');
select throws_ok($$select public.set_variant_price('d0000000-0000-0000-0000-000000000001', 1000, null)$$,
                 '42501', null, 'editor não executa set_variant_price');
select throws_ok($$select public.publish_revision('c0000000-0000-0000-0000-000000000001')$$,
                 '42501', null, 'editor não executa publish_revision');
select throws_ok($$select public.adjust_stock('d0000000-0000-0000-0000-000000000001', 5, 'ajuste de teste')$$,
                 '42501', null, 'editor não ajusta estoque');
select is((select count(*) from public.inventory), 0::bigint, 'editor não enxerga estoque');
select is((select count(*) from public.audit_logs), 0::bigint, 'editor não enxerga auditoria');
reset role;

-- ---------------------------------------------------------------------------
-- 4. Administrador com MFA: preço, aprovação, publicação, estação, arquivamento
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-0000-0000-000000000001', 'aal2');
select throws_ok($$select public.publish_revision('c0000000-0000-0000-0000-000000000001')$$,
                 '23514', 'publish_validation_failed', 'publicação é bloqueada sem preço/foto aprovada');
select lives_ok($$select public.set_variant_price('d0000000-0000-0000-0000-000000000001', 19900, null)$$, 'admin define preço');
select lives_ok($$select public.set_image_approval('e0000000-0000-0000-0000-000000000001', true)$$, 'admin aprova mídia');
select lives_ok($$select public.publish_revision('c0000000-0000-0000-0000-000000000001')$$, 'admin publica a revisão');
select lives_ok($$select public.set_exhibition(1::smallint, 'b0000000-0000-0000-0000-000000000001', 'preto', true)$$, 'admin configura a estação 1');
select is(public.adjust_stock('d0000000-0000-0000-0000-000000000001', 5, 'entrada de teste'), 5, 'admin ajusta estoque');
select throws_ok($$select public.adjust_stock('d0000000-0000-0000-0000-000000000001', -10, 'saída excessiva')$$,
                 '23514', 'insufficient_stock', 'estoque nunca fica negativo');
select throws_ok($$select public.set_user_role('a0000000-0000-0000-0000-000000000001', 'editor', true)$$,
                 '42501', 'cannot_change_own_role', 'admin não rebaixa a si mesmo');
reset role;

-- ---------------------------------------------------------------------------
-- 5. Projeção pública após publicar (visitante anônimo)
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select payload ->> 'name' from public.public_catalog where slug = 'tst-produto'),
          'Nome original', 'loja vê a revisão publicada');
select ok((select payload::text !~ 'object_key|objectKey|quantity|inventory' from public.public_catalog where slug = 'tst-produto'),
          'projeção pública não contém caminhos privados nem estoque');
select is((select count(*) from public.public_gallery where station = 1), 1::bigint, 'estação 1 aparece na galeria pública');
reset role;

-- A revisão criada pelo editor (item 3) NÃO altera a versão publicada.
-- (conferida acima: o nome publicado continua "Nome original")

-- ---------------------------------------------------------------------------
-- 6. Arquivamento remove a exposição pública
-- ---------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-0000-0000-000000000001', 'aal2');
select lives_ok($$select public.archive_product('b0000000-0000-0000-0000-000000000001')$$, 'admin arquiva o produto');
select ok((select count(*) from public.audit_logs) > 0, 'admin consulta a auditoria');
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*) from public.public_catalog where slug = 'tst-produto'), 0::bigint, 'produto arquivado sai do catálogo público');
select is((select count(*) from public.public_gallery where station = 1), 0::bigint, 'produto arquivado sai da galeria pública');
reset role;

select * from finish();
rollback;
