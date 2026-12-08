-- RAMAZZONI — THE GALLERY — testes pgTAP da Fase 5: pipeline de mídia (publish_image/unpublish_image e Storage).
-- Dados fictícios; revertido ao final.

begin;
select * from no_plan();

insert into auth.users (id, instance_id, aud, role, email) values
  ('a5000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'md-admin@test.example.invalid'),
  ('a5000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'md-editor@test.example.invalid');
insert into public.user_roles (user_id, role, active) values
  ('a5000000-0000-0000-0000-000000000001', 'admin', true),
  ('a5000000-0000-0000-0000-000000000002', 'editor', true);
insert into public.products (id, slug) values ('b5000000-0000-0000-0000-000000000001', 'md-produto');
insert into public.product_images (id, product_id, color_id, role, object_key, alt, width, height)
  values ('e5000000-0000-0000-0000-000000000001', 'b5000000-0000-0000-0000-000000000001', 'preto', 'exposicao',
          'products/b5000000/e5000000/original.jpg', 'Peça de teste', 2400, 3200);

create function pg_temp.act_as(p_uid uuid, p_aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  execute 'set local role authenticated';
end $$;

create function pg_temp.good_derivs() returns jsonb language sql as $$
  select '[{"w":768,"h":1024,"format":"webp","path":"products/p1/i1/abc123/w768.webp"},
           {"w":768,"h":1024,"format":"jpeg","path":"products/p1/i1/abc123/w768.jpg"}]'::jsonb $$;

-- A. Editor e anônimo não publicam nem despublicam
select pg_temp.act_as('a5000000-0000-0000-0000-000000000002', 'aal2');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/abc123', pg_temp.good_derivs())$$, '42501', null, 'editor não publica imagem');
select throws_ok($$select public.unpublish_image('e5000000-0000-0000-0000-000000000001')$$, '42501', null, 'editor não despublica imagem');
select throws_ok($$update public.product_images set derivatives = '[]'::jsonb where id = 'e5000000-0000-0000-0000-000000000001'$$, '42501', null, 'editor não grava derivatives (sem GRANT de coluna)');
select throws_ok($$update public.product_images set approved = true where id = 'e5000000-0000-0000-0000-000000000001'$$, '42501', null, 'editor não grava approved');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('media-public', 'products/x/y/z.webp')$$, '42501', null, 'editor não grava no bucket público');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('media-private', 'products/md/ed.webp')$$, 'editor grava no bucket privado (sob products/)');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('media-private', 'outro/ed.webp')$$, '42501', null, 'editor não grava fora de products/ no bucket privado');
reset role;

select pg_temp.act_as('a5000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/abc123', pg_temp.good_derivs())$$, '42501', null, 'administrador sem MFA (aal1) não publica');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('media-public', 'products/x/y/z.webp')$$, '42501', null, 'administrador aal1 não grava no bucket público');
reset role;

set local role anon;
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/abc123', '[]'::jsonb)$$, '42501', null, 'anônimo não executa publish_image');
reset role;

-- B. Administrador aal2: validações e efeito
select pg_temp.act_as('a5000000-0000-0000-0000-000000000001', 'aal2');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', '../etc/passwd', pg_temp.good_derivs())$$, '22023', null, 'caminho com traversal é recusado');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1', pg_temp.good_derivs())$$, '22023', null, 'caminho sem pasta de publicação é recusado');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/abc123', '[]'::jsonb)$$, '22023', null, 'lista vazia de derivados é recusada');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/abc123', '[{"w":1,"h":1,"format":"png","path":"products/p1/i1/abc123/a.png"}]'::jsonb)$$, '22023', null, 'formato fora de webp/jpeg é recusado');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/abc123', '[{"w":1,"h":1,"format":"webp","path":"products/p1/i1/OUTRA/a.webp"}]'::jsonb)$$, '22023', null, 'derivado fora da pasta publicada é recusado');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/abc123', '[{"w":0,"h":1,"format":"webp","path":"products/p1/i1/abc123/a.webp"}]'::jsonb)$$, '22023', null, 'largura inválida é recusada');
select throws_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000009', 'products/p1/i1/abc123', pg_temp.good_derivs())$$, 'P0002', null, 'imagem inexistente');
select is((select approved from public.product_images where id = 'e5000000-0000-0000-0000-000000000001'), false, 'nada foi aprovado pelas tentativas inválidas');

select lives_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/abc123', pg_temp.good_derivs())$$, 'administrador aal2 publica imagem');
select is((select approved and public_path = 'products/p1/i1/abc123' and jsonb_array_length(derivatives) = 2 from public.product_images where id = 'e5000000-0000-0000-0000-000000000001'),
          true, 'approved, public_path e derivatives gravados juntos');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('media-public', 'products/p1/i1/abc123/w768.webp')$$, 'administrador aal2 grava derivado no bucket público');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('media-public', 'fora/w768.webp')$$, '42501', null, 'bucket público só aceita o prefixo products/');

-- Alterar alt invalida a aprovação (trigger da Fase 2); a publicação anterior continua com caminho, mas sem aprovação.
reset role;
select pg_temp.act_as('a5000000-0000-0000-0000-000000000002', 'aal2');
update public.product_images set alt = 'Novo texto alternativo' where id = 'e5000000-0000-0000-0000-000000000001';
reset role;
select is((select approved from public.product_images where id = 'e5000000-0000-0000-0000-000000000001'), false, 'editar o alt tira a aprovação');

select pg_temp.act_as('a5000000-0000-0000-0000-000000000001', 'aal2');
select lives_ok($$select public.publish_image('e5000000-0000-0000-0000-000000000001', 'products/p1/i1/def456', '[{"w":768,"h":1024,"format":"webp","path":"products/p1/i1/def456/w768.webp"}]'::jsonb)$$, 'republica com nova pasta');
select lives_ok($$select public.unpublish_image('e5000000-0000-0000-0000-000000000001')$$, 'administrador despublica');
select is((select approved = false and public_path is null and derivatives is null from public.product_images where id = 'e5000000-0000-0000-0000-000000000001'),
          true, 'despublicar limpa approved, public_path e derivatives');
reset role;

select * from finish();
rollback;
