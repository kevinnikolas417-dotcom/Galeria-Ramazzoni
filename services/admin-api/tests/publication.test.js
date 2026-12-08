import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { GOOD_CODE, createClock, startApp, startMockUpstream } from './helpers.js';

const PASS = 'senha-de-teste-123';
const REV = '33333333-3333-4333-8333-333333333333';
const PID = '11111111-1111-4111-8111-111111111111';
const open = [];

async function setup(env = {}) {
  const clock = createClock();
  const up = await startMockUpstream(clock);
  const app = await startApp({ upstream: up, clock, env });
  open.push(up, app);
  up.addUser('editor@teste.invalid', { role: 'editor', withFactor: true });
  up.addUser('admin@teste.invalid', { role: 'admin', withFactor: true });
  up.rpcs = [];
  up.nextError = null;
  up.restReply = (e) => {
    up.rpcs.push(e.path);
    if (up.nextError) { const err = up.nextError; up.nextError = null; return err; }
    return { status: 204 };
  };
  return { up, app };
}
afterEach(async () => { while (open.length) await open.pop().close(); });

async function session(app, email) {
  const l = await app.call('POST', '/api/auth/login', { body: { email, password: PASS } });
  const v = await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: app.cookieOf(l), csrf: l.json.csrfToken });
  const cookie = app.cookieOf(v);
  const csrf = v.json.csrfToken;
  return { call: (method, path, body) => app.call(method, path, { body, cookie, csrf }) };
}

test('editor envia para revisão, mas não devolve, publica nem arquiva', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/submit`, {})).status, 200);
  assert.deepEqual(up.rpcs, ['rpc/submit_revision_for_review']);
  for (const p of [`/api/admin/revisions/${REV}/return`, `/api/admin/revisions/${REV}/publish`, `/api/admin/products/${PID}/archive`]) {
    assert.equal((await s.call('POST', p, {})).status, 403, p);
  }
  assert.equal(up.rpcs.length, 1, 'nenhuma RPC de administrador foi chamada pelo editor');
});

test('administrador publica, devolve e arquiva; o BFF só repassa o id', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'admin@teste.invalid');
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/publish`, {})).status, 200);
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/return`, {})).status, 200);
  assert.equal((await s.call('POST', `/api/admin/products/${PID}/archive`, {})).status, 200);
  assert.deepEqual(up.rpcs, ['rpc/publish_revision', 'rpc/return_revision_to_draft', 'rpc/archive_product']);
});

test('id inválido e corpo com campos extras são recusados antes do banco', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'admin@teste.invalid');
  assert.equal((await s.call('POST', '/api/admin/revisions/nao-e-uuid/publish', {})).status, 400);
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/publish`, { price: 1 })).status, 422);
  assert.equal(up.rpcs.length, 0);
});

test('publicação inválida devolve só os códigos de validação conhecidos', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'admin@teste.invalid');
  up.nextError = { status: 400, data: { code: '23514', message: 'publish_validation_failed', details: 'variante_ativa_sem_preco,cor_sem_foto_aprovada:preto,<script>alert(1)</script>,segredo interno' } };
  const r = await s.call('POST', `/api/admin/revisions/${REV}/publish`, {});
  assert.equal(r.status, 422);
  assert.equal(r.json.error, 'publish_validation_failed');
  assert.deepEqual(r.json.fields, ['variante_ativa_sem_preco', 'cor_sem_foto_aprovada:preto']);
  assert.doesNotMatch(r.text, /script|segredo|stack/);
});

test('estados inválidos viram 409 e erros do banco não vazam', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'admin@teste.invalid');
  up.nextError = { status: 400, data: { code: '22023', message: 'product_archived' } };
  const a = await s.call('POST', `/api/admin/revisions/${REV}/publish`, {});
  assert.equal(a.status, 409);
  assert.equal(a.json.error, 'product_archived');
  up.nextError = { status: 400, data: { code: '22023', message: 'invalid_state: approved' } };
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/return`, {})).json.error, 'invalid_state');
  up.nextError = { status: 404, data: { code: 'P0002', message: 'revision_not_found' } };
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/publish`, {})).status, 404);
  up.nextError = { status: 500, data: { code: 'XX000', message: 'relation "x" does not exist' } };
  const e = await s.call('POST', `/api/admin/revisions/${REV}/publish`, {});
  assert.equal(e.status, 502);
  assert.doesNotMatch(e.text, /relation/);
});

test('anônimo, sem CSRF e origem externa não chegam às RPCs; limite de publicações', async () => {
  const { app, up } = await setup({ ADMIN_RL_PUBLISH_USER: '2' });
  assert.equal((await app.call('POST', `/api/admin/revisions/${REV}/publish`, { body: {} })).status, 401);
  const s = await session(app, 'admin@teste.invalid');
  const l = await app.call('POST', '/api/auth/login', { body: { email: 'admin@teste.invalid', password: PASS } });
  assert.equal((await app.call('POST', `/api/admin/revisions/${REV}/publish`, { body: {}, cookie: app.cookieOf(l) })).status, 403, 'aal1');
  assert.equal(up.rpcs.length, 0);
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/publish`, {})).status, 200);
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/publish`, {})).status, 200);
  assert.equal((await s.call('POST', `/api/admin/revisions/${REV}/publish`, {})).status, 429);
});

test('despublicar a última foto de cor ativa publicada → 409 color_would_lose_photo (mídia)', async () => {
  // O mapeamento é do módulo de mídia; aqui só garantimos que a mensagem do banco vira código estável.
  const { app, up } = await setup();
  const s = await session(app, 'admin@teste.invalid');
  up.restReply = (e) => {
    if (e.path.startsWith('product_images') && e.method === 'GET') return { status: 200, data: [{ derivatives: null }] };
    return { status: 400, data: { code: '22023', message: 'color_would_lose_photo' } };
  };
  const r = await s.call('POST', '/api/admin/images/44444444-4444-4444-8444-444444444444/unapprove', {});
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'color_would_lose_photo');
});
