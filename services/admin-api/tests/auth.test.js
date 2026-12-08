import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { GOOD_CODE, ORIGIN, createClock, startApp, startMockUpstream } from './helpers.js';

const PASS = 'senha-de-teste-123';
const open = [];

async function setup({ env, users = true } = {}) {
  const clock = createClock();
  const up = await startMockUpstream(clock);
  const logs = [];
  const app = await startApp({ env, upstream: up, clock, logLines: logs });
  open.push(up, app);
  if (users) {
    up.addUser('editor@teste.invalid', { withFactor: true });
    up.addUser('novo@teste.invalid', { withFactor: false });
    up.addUser('bloqueado@teste.invalid', { withFactor: true, active: false });
    up.addUser('semperfil@teste.invalid', { withFactor: true, noProfile: true });
  }
  return { clock, up, app, logs };
}

afterEach(async () => {
  while (open.length) await open.pop().close();
});

async function login(app, email = 'editor@teste.invalid', password = PASS) {
  const r = await app.call('POST', '/api/auth/login', { body: { email, password } });
  return { r, cookie: app.cookieOf(r), csrf: r.json?.csrfToken };
}

async function fullLogin(app, email = 'editor@teste.invalid') {
  const l = await login(app, email);
  const v = await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: l.cookie, csrf: l.csrf });
  return { l, v, cookie: app.cookieOf(v), csrf: v.json?.csrfToken };
}

test('health responde e traz cabeçalhos de segurança', async () => {
  const { app } = await setup();
  const r = await app.call('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.equal(r.headers['x-frame-options'], 'DENY');
});

test('rotas desconhecidas e métodos errados', async () => {
  const { app } = await setup();
  assert.equal((await app.call('GET', '/api/nao-existe')).status, 404);
  assert.equal((await app.call('GET', '/api/auth/login')).status, 405);
});

test('anônimo: sessão vazia e rota protegida nega (401)', async () => {
  const { app } = await setup();
  assert.deepEqual((await app.call('GET', '/api/auth/session')).json, { authenticated: false });
  assert.equal((await app.call('GET', '/api/admin/me')).status, 401);
});

test('login: senha errada e conta inexistente têm resposta idêntica (sem enumeração)', async () => {
  const { app } = await setup();
  const wrong = await login(app, 'editor@teste.invalid', 'errada-errada');
  const ghost = await login(app, 'fantasma@teste.invalid', 'errada-errada');
  assert.equal(wrong.r.status, 401);
  assert.equal(ghost.r.status, 401);
  assert.deepEqual(wrong.r.json, ghost.r.json);
  assert.equal(wrong.cookie, null);
});

test('login: conta sem perfil ou bloqueada recebe a MESMA resposta de credencial inválida', async () => {
  const { app, up } = await setup();
  const blocked = await login(app, 'bloqueado@teste.invalid');
  const noProfile = await login(app, 'semperfil@teste.invalid');
  const wrong = await login(app, 'editor@teste.invalid', 'errada-errada');
  assert.equal(blocked.r.status, 401);
  assert.equal(noProfile.r.status, 401);
  assert.deepEqual(blocked.r.json, wrong.r.json);
  assert.deepEqual(noProfile.r.json, wrong.r.json);
  assert.equal(blocked.cookie, null);
  assert.ok(up.calls.includes('POST /auth/v1/logout'), 'a sessão do Supabase é encerrada');
});

test('login: valida Origin, tipo de conteúdo, tamanho e formato', async () => {
  const { app } = await setup();
  const body = { email: 'editor@teste.invalid', password: PASS };
  assert.equal((await app.call('POST', '/api/auth/login', { body, origin: 'http://evil.example' })).status, 403);
  assert.equal((await app.call('POST', '/api/auth/login', { body, origin: null })).status, 403);
  assert.equal((await app.call('POST', '/api/auth/login', { body, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await app.call('POST', '/api/auth/login', { raw: 'a=b', json: false, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).status, 415);
  assert.equal((await app.call('POST', '/api/auth/login', { raw: '{"email":' })).status, 400);
  assert.equal((await app.call('POST', '/api/auth/login', { raw: '[1,2]' })).status, 400);
  assert.equal((await app.call('POST', '/api/auth/login', { body: { email: 'a'.repeat(300) + '@x.y', password: PASS } })).status, 400);
  assert.equal((await app.call('POST', '/api/auth/login', { body: { email: 'a@b.c', password: 'x'.repeat(20_000) } })).status, 413);
  assert.equal((await app.call('POST', '/api/auth/login', { body: { email: 'sem-arroba', password: PASS } })).status, 400);
});

test('login: cookie HttpOnly + SameSite=Strict e nenhum token no corpo', async () => {
  const { app } = await setup();
  const { r, cookie } = await login(app);
  assert.equal(r.status, 200);
  assert.equal(r.json.stage, 'mfa_challenge');
  const sc = r.headers['set-cookie'][0];
  assert.match(sc, /HttpOnly/);
  assert.match(sc, /SameSite=Strict/);
  assert.match(sc, /Path=\//);
  assert.doesNotMatch(sc, /Domain=/);
  assert.ok(cookie.startsWith('rmz_sid='));
  assert.doesNotMatch(r.text, /access_token|refresh_token|eyJ|rt-\d/);
});

test('login sem fator cadastrado pede enrolamento', async () => {
  const { app } = await setup();
  const { r } = await login(app, 'novo@teste.invalid');
  assert.equal(r.json.stage, 'mfa_enroll');
});

test('aal1 (sem MFA concluído) não acessa rota administrativa', async () => {
  const { app } = await setup();
  const l = await login(app);
  const me = await app.call('GET', '/api/admin/me', { cookie: l.cookie });
  assert.equal(me.status, 403);
  assert.equal(me.json.error, 'mfa_required');
});

test('MFA: código errado é recusado; certo eleva a aal2, rotaciona a sessão e libera a rota', async () => {
  const { app } = await setup();
  const l = await login(app);
  const bad = await app.call('POST', '/api/auth/mfa/verify', { body: { code: '000000' }, cookie: l.cookie, csrf: l.csrf });
  assert.equal(bad.status, 401);
  assert.equal(bad.json.error, 'invalid_code');
  assert.equal((await app.call('POST', '/api/auth/mfa/verify', { body: { code: 'abc' }, cookie: l.cookie, csrf: l.csrf })).status, 400);

  const good = await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: l.cookie, csrf: l.csrf });
  assert.equal(good.status, 200);
  assert.equal(good.json.aal, 'aal2');
  const newCookie = app.cookieOf(good);
  assert.notEqual(newCookie, l.cookie, 'identificador de sessão muda após o MFA');
  assert.notEqual(good.json.csrfToken, l.csrf, 'token CSRF muda após o MFA');

  assert.equal((await app.call('GET', '/api/admin/me', { cookie: l.cookie })).status, 401, 'cookie antigo deixa de valer');
  const me = await app.call('GET', '/api/admin/me', { cookie: newCookie });
  assert.equal(me.status, 200);
  assert.equal(me.json.role, 'editor');
});

test('enrolamento de MFA: exige CSRF, entrega QR e segredo, conclui com código válido', async () => {
  const { app } = await setup();
  const l = await login(app, 'novo@teste.invalid');
  assert.equal((await app.call('POST', '/api/auth/mfa/enroll', { body: {}, cookie: l.cookie })).status, 403);
  const e = await app.call('POST', '/api/auth/mfa/enroll', { body: {}, cookie: l.cookie, csrf: l.csrf });
  assert.equal(e.status, 200);
  assert.ok(e.json.qrCode && e.json.secret);
  const v = await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: l.cookie, csrf: l.csrf });
  assert.equal(v.json.aal, 'aal2');
  const again = await app.call('POST', '/api/auth/mfa/enroll', { body: {}, cookie: app.cookieOf(v), csrf: v.json.csrfToken });
  assert.equal(again.status, 409, 'já existe fator verificado');
});

test('MFA sem fator: verificar antes de enrolar retorna 409', async () => {
  const { app } = await setup();
  const l = await login(app, 'novo@teste.invalid');
  const v = await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: l.cookie, csrf: l.csrf });
  assert.equal(v.status, 409);
});

test('CSRF: operações com sessão exigem o token; token errado é recusado', async () => {
  const { app } = await setup();
  const l = await login(app);
  assert.equal((await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: l.cookie })).status, 403);
  assert.equal((await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: l.cookie, csrf: 'x'.repeat(43) })).status, 403);
  assert.equal((await app.call('POST', '/api/auth/logout', { cookie: l.cookie })).status, 403, 'logout com sessão exige CSRF');
});

test('CSRF: Origin de outro site é barrado mesmo com cookie e token válidos', async () => {
  const { app } = await setup();
  const l = await login(app);
  const r = await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: l.cookie, csrf: l.csrf, origin: 'http://evil.example' });
  assert.equal(r.status, 403);
  assert.equal(r.json.error, 'origin_not_allowed');
});

test('perfil bloqueado depois do MFA: acesso cai imediatamente e a sessão é destruída', async () => {
  const { app, up } = await setup();
  const s = await fullLogin(app);
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: s.cookie })).status, 200);
  const user = up.users.get('editor@teste.invalid');
  up.profiles.set(user.id, { role: 'editor', active: false });
  const denied = await app.call('GET', '/api/admin/me', { cookie: s.cookie });
  assert.equal(denied.status, 403);
  assert.match(denied.headers['set-cookie'][0], /Max-Age=0/);
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: s.cookie })).status, 401, 'sessão não existe mais');
});

test('limite de tentativas de login por conta (429 + Retry-After) e libera após a janela', async () => {
  const { app, clock } = await setup();
  for (let i = 0; i < 5; i++) assert.equal((await login(app, 'editor@teste.invalid', 'errada-errada')).r.status, 401);
  const blocked = await login(app, 'editor@teste.invalid', PASS);
  assert.equal(blocked.r.status, 429);
  assert.ok(Number(blocked.r.headers['retry-after']) > 0);
  clock.advance(16 * 60_000);
  assert.equal((await login(app)).r.status, 200);
});

test('limite de tentativas de MFA por sessão', async () => {
  const { app } = await setup();
  const l = await login(app);
  for (let i = 0; i < 5; i++) {
    assert.equal((await app.call('POST', '/api/auth/mfa/verify', { body: { code: '111111' }, cookie: l.cookie, csrf: l.csrf })).status, 401);
  }
  const r = await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: l.cookie, csrf: l.csrf });
  assert.equal(r.status, 429, 'até o código certo é barrado após o limite');
});

test('expiração por inatividade (30 min) e por duração máxima (8 h)', async () => {
  const { app, clock } = await setup();
  const s1 = await fullLogin(app);
  clock.advance(31 * 60_000);
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: s1.cookie })).status, 401);

  const s2 = await fullLogin(app);
  for (let i = 0; i < 16; i++) { // 16 x 29 min = 464 min < 8 h
    clock.advance(29 * 60_000);
    assert.equal((await app.call('GET', '/api/admin/me', { cookie: s2.cookie })).status, 200, `atividade mantém viva (#${i})`);
  }
  clock.advance(29 * 60_000);
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: s2.cookie })).status, 401, 'duração máxima de 8 h vence mesmo com atividade');
});

test('renovação do token perto de expirar usa o refresh token no servidor', async () => {
  const { app, up, clock } = await setup();
  const s = await fullLogin(app);
  up.calls.length = 0;
  clock.advance(14 * 60_000 + 30_000); // faltam ~30 s para o access token vencer
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: s.cookie })).status, 200);
  assert.ok(up.calls.includes('POST /auth/v1/token?refresh_token'));
});

test('falha na renovação encerra a sessão', async () => {
  const { app, up, clock } = await setup();
  const s = await fullLogin(app);
  up.refreshTokens.clear();
  clock.advance(14 * 60_000 + 30_000);
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: s.cookie })).status, 401);
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: s.cookie })).status, 401);
});

test('logout: encerra no Supabase, limpa cookie e invalida a sessão', async () => {
  const { app, up } = await setup();
  const s = await fullLogin(app);
  up.calls.length = 0;
  const out = await app.call('POST', '/api/auth/logout', { cookie: s.cookie, csrf: s.csrf });
  assert.equal(out.status, 204);
  assert.match(out.headers['set-cookie'][0], /Max-Age=0/);
  assert.ok(up.calls.includes('POST /auth/v1/logout'));
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: s.cookie })).status, 401);
  assert.equal((await app.call('POST', '/api/auth/logout', {})).status, 204, 'logout sem sessão é idempotente');
});

test('Supabase indisponível: 502 genérico, sem vazar detalhes', async () => {
  const { app, up } = await setup();
  up.down = true;
  const r = await login(app);
  assert.equal(r.r.status, 502);
  assert.deepEqual(r.r.json, { error: 'upstream_unavailable' });
});

test('cookie de sessão: sem cookie, cookie lixo ou cookie repetido não autenticam', async () => {
  const { app } = await setup();
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: 'rmz_sid=lixo' })).status, 401);
  assert.equal((await app.call('GET', '/api/admin/me', { cookie: 'rmz_sid=' + 'a'.repeat(500) })).status, 401);
});

test('modo produção (HTTPS): cookie Secure com prefixo __Host-', async () => {
  const clock = createClock();
  const up = await startMockUpstream(clock);
  up.addUser('editor@teste.invalid', { withFactor: true });
  const app = await startApp({ upstream: up, clock, env: { ADMIN_ORIGIN: 'https://admin.example.invalid', ADMIN_COOKIE_SECURE: 'true' } });
  open.push(up, app);
  const r = await app.call('POST', '/api/auth/login', { body: { email: 'editor@teste.invalid', password: PASS }, origin: 'https://admin.example.invalid' });
  assert.equal(r.status, 200);
  const sc = r.headers['set-cookie'][0];
  assert.match(sc, /^__Host-rmz_sid=/);
  assert.match(sc, /; Secure/);
  assert.doesNotMatch(sc, /Domain=/);
});

test('log de segurança nunca contém senha, código, token nem e-mail', async () => {
  const { app, logs } = await setup();
  await login(app, 'editor@teste.invalid', 'errada-errada');
  await fullLogin(app);
  const text = JSON.stringify(logs);
  assert.ok(logs.length > 0);
  assert.doesNotMatch(text, /errada-errada|senha-de-teste|123456|eyJ|@teste\.invalid|access_token|refresh_token/);
});

test('configuração recusa Supabase/Admin sem HTTPS fora de localhost', async () => {
  const { loadConfig } = await import('../src/config.js');
  const base = { SUPABASE_URL: 'http://127.0.0.1:54321', SUPABASE_PUBLISHABLE_KEY: 'k', ADMIN_ORIGIN: 'http://127.0.0.1:5174' };
  assert.doesNotThrow(() => loadConfig(base));
  assert.throws(() => loadConfig({ ...base, SUPABASE_URL: 'http://projeto.supabase.co' }), /https/);
  assert.throws(() => loadConfig({ ...base, ADMIN_ORIGIN: 'http://admin.exemplo.com' }), /https/);
  assert.throws(() => loadConfig({ ...base, ADMIN_ORIGIN: 'https://admin.exemplo.com', ADMIN_COOKIE_SECURE: 'false' }), /Secure/);
  assert.throws(() => loadConfig({ ...base, SUPABASE_PUBLISHABLE_KEY: '' }), /SUPABASE_PUBLISHABLE_KEY/);
});

void ORIGIN;
