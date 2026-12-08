-- Fase 7: list_staff, set_exhibition e leitura de auditoria. Dados fictícios; revertido ao final.
begin;
select * from no_plan();
insert into auth.users (id, instance_id, aud, role, email) values
  ('a7000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'st-admin@test.example.invalid'),
  ('a7000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'st-editor@test.example.invalid');
insert into public.user_roles (user_id, role, active) values
  ('a7000000-0000-0000-0000-000000000001', 'admin', true), ('a7000000-0000-0000-0000-000000000002', 'editor', true);
create function pg_temp.act_as(p_uid uuid, p_aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  execute 'set local role authenticated';
end $$;

select pg_temp.act_as('a7000000-0000-0000-0000-000000000002', 'aal2');
select throws_ok($$select * from public.list_staff()$$, '42501', null, 'editor não lista a equipe');
select throws_ok($$select public.set_exhibition(1::smallint, null, null, false)$$, '42501', null, 'editor não configura estação');
select is((select count(*)::int from public.audit_logs), 0, 'editor não lê auditoria');
reset role;
select pg_temp.act_as('a7000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$select * from public.list_staff()$$, '42501', null, 'administrador sem MFA não lista a equipe');
reset role;
set local role anon;
select throws_ok($$select * from public.list_staff()$$, '42501', null, 'anônimo não lista a equipe');
reset role;
select pg_temp.act_as('a7000000-0000-0000-0000-000000000001', 'aal2');
select is((select count(*)::int from public.list_staff() where email like 'st-%'), 2, 'administrador aal2 lista a equipe com e-mail');
select lives_ok($$select public.set_exhibition(2::smallint, null, null, false)$$, 'administrador desativa estação');
select throws_ok($$select public.set_exhibition(2::smallint, null, null, true)$$, '22023', null, 'ativar exige produto e cor');
select throws_ok($$select public.set_exhibition(7::smallint, null, null, false)$$, '22023', null, 'estação fora de 1..5 é recusada');
select ok((select count(*) from public.audit_logs where action = 'set_exhibition') >= 1, 'troca de estação gera auditoria');
select throws_ok($$select public.set_user_role('a7000000-0000-0000-0000-000000000001', 'editor', true)$$, '42501', null, 'administrador não rebaixa a si mesmo');
select lives_ok($$select public.set_user_role('a7000000-0000-0000-0000-000000000002', 'editor', false)$$, 'administrador bloqueia outro usuário');
select ok((select count(*) from public.audit_logs where action = 'set_user_role') >= 1, 'mudança de perfil gera auditoria');
select * from finish();
rollback;
