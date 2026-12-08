import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { GOOD_CODE, createClock, startApp, startMockUpstream } from './helpers.js';

const PASS = 'senha-de-teste-123';
const PID = '11111111-1111-4111-8111-111111111111';
const VID = '22222222-2222-4222-8222-222222222222';
const open = [];

async function setup() {
  const clock = createClock();
  const up = await startMockUpstream(clock);
  const app = await startApp({ upstream: up, clock });
  open.push(up, app);
  up.addUser('editor@teste.invalid', { role: 'editor', withFactor: true });
  up.addUser('admin@teste.invalid', { role: 'admin', withFactor: true });
  return { up, app };
}
afterEach(async () => { while (open.length) await open.pop().close(); });

async function session(app, email) {
  const l = await app.call('POST', '/api/auth/login', { body: { email, password: PASS } });
  const v = await app.call('POST', '/api/auth/mfa/verify', { body: { code: GOOD_CODE }, cookie: app.cookieOf(l), csrf: l.json.csrfToken });
  const cookie = app.cookieOf(v);
  const csrf = v.json.csrfToken;
  const call = (method, path, body) => app.call(method, path, { body, cookie, csrf });
  return { cookie, csrf, call };
}

test('anônimo e aal1 não acessam o catálogo administrativo', async () => {
  const { app, up } = await setup();
  assert.equal((await app.call('GET', '/api/admin/products')).status, 401);
  assert.equal((await app.call('POST', '/api/admin/products', { body: { slug: 'x' } })).status, 401, 'sem sessão nunca chega ao dado');
  assert.equal((await app.call('POST', '/api/admin/products', { body: { slug: 'x' }, origin: 'http://evil.example' })).status, 403);
  const l = await app.call('POST', '/api/auth/login', { body: { email: 'editor@teste.invalid', password: PASS } });
  const r = await app.call('GET', '/api/admin/products', { cookie: app.cookieOf(l) });
  assert.equal(r.status, 403);
  assert.equal(up.rest.length, 0, 'nenhuma chamada ao banco foi feita');
});

test('rotas de escrita exigem CSRF mesmo com sessão aal2', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  const r = await app.call('POST', '/api/admin/products', { body: { slug: 'camisa' }, cookie: s.cookie });
  assert.equal(r.status, 403);
  assert.equal(up.rest.length, 0);
});

test('editor: cria produto e primeira revisão com o token do próprio usuário', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  up.restReply = (e) => (e.path.startsWith('products')
    ? { status: 201, data: [{ id: PID, slug: 'camisa-linho', status: 'draft', version: 1 }] }
    : { status: 201, data: [{ id: 'r1', revision_no: 1, state: 'draft', name: 'Camisa' }] });
  const r = await s.call('POST', '/api/admin/products', { slug: 'camisa-linho', name: 'Camisa' });
  assert.equal(r.status, 201);
  assert.equal(r.json.product.slug, 'camisa-linho');
  assert.equal(r.json.revision.revisionNo, 1);
  const [a, b] = up.rest;
  assert.deepEqual(a.body, { slug: 'camisa-linho', category_id: null });
  assert.equal(b.body.product_id, PID);
  assert.ok(a.sub && a.sub === b.sub, 'token do usuário, não chave de serviço');
});

test('mass assignment: campos fora da lista branca são recusados sem tocar o banco', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  const cases = [
    ['POST', '/api/admin/products', { slug: 'a-b', status: 'published' }],
    ['POST', '/api/admin/products', { slug: 'a-b', publishedRevisionId: PID }],
    ['PATCH', `/api/admin/products/${PID}`, { version: 99 }],
    ['PATCH', `/api/admin/products/${PID}/revision`, { state: 'approved' }],
    ['POST', `/api/admin/products/${PID}/variants`, { sku: 'ABC-1', colorId: 'preto', colorName: 'Preto', size: 'M', priceCents: 100 }],
    ['POST', `/api/admin/products/${PID}/variants`, { sku: 'ABC-1', colorId: 'preto', colorName: 'Preto', size: 'M', availability: 'in_stock' }],
    ['PATCH', `/api/admin/variants/${VID}`, { priceCents: 1 }],
    ['PATCH', `/api/admin/variants/${VID}`, { sku: 'NOVO-1' }],
  ];
  for (const [m, p, b] of cases) {
    const r = await s.call(m, p, b);
    assert.equal(r.status, 422, `${m} ${p} ${JSON.stringify(b)}`);
    assert.equal(r.json.error, 'validation_failed');
  }
  assert.equal(up.rest.length, 0);
});

test('validações de formato: slug, SKU, cor, swatch, ids, textos e limites', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  const bad = [
    ['POST', '/api/admin/products', { slug: 'Slug Inválido' }],
    ['POST', '/api/admin/products', { slug: 'a'.repeat(81) }],
    ['POST', '/api/admin/products', {}],
    ['POST', '/api/admin/products', { slug: 'ok', categoryId: 'não-uuid' }],
    ['PATCH', `/api/admin/products/${PID}/revision`, { name: '' }],
    ['PATCH', `/api/admin/products/${PID}/revision`, { description: 'x'.repeat(5001) }],
    ['PATCH', `/api/admin/products/${PID}/revision`, { name: 'a\u0000b' }],
    ['PATCH', `/api/admin/products/${PID}/revision`, { name: 'duas\nlinhas' }],
    ['PATCH', `/api/admin/products/${PID}/revision`, { care: new Array(21).fill('x') }],
    ['PATCH', `/api/admin/products/${PID}/revision`, { care: [123] }],
    ['PATCH', `/api/admin/products/${PID}/revision`, {}],
    ['POST', `/api/admin/products/${PID}/variants`, { sku: '-x', colorId: 'preto', colorName: 'Preto', size: 'M' }],
    ['POST', `/api/admin/products/${PID}/variants`, { sku: 'OK-1', colorId: 'Preto Forte', colorName: 'Preto', size: 'M' }],
    ['POST', `/api/admin/products/${PID}/variants`, { sku: 'OK-1', colorId: 'preto', colorName: 'Preto', size: 'M', swatch: 'red' }],
    ['POST', `/api/admin/products/${PID}/variants`, { sku: 'OK-1', colorId: 'preto', colorName: 'Preto', size: 'M', active: 'sim' }],
  ];
  for (const [m, p, b] of bad) assert.equal((await s.call(m, p, b)).status, 422, `${m} ${p} ${JSON.stringify(b).slice(0, 60)}`);
  assert.equal((await s.call('PATCH', '/api/admin/products/nao-e-uuid/revision', { name: 'x' })).status, 400);
  assert.equal((await s.call('GET', `/api/admin/products/${encodeURIComponent("1' or '1'='1")}`)).status, 400, 'tentativa de injeção em filtro é barrada');
  assert.equal(up.rest.length, 0);
});

test('editor não altera preço, disponibilidade nem estoque: 403 sem chegar ao banco', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  assert.equal((await s.call('PUT', `/api/admin/variants/${VID}/price`, { priceCents: 1000 })).status, 403);
  assert.equal((await s.call('PUT', `/api/admin/variants/${VID}/availability`, { availability: 'in_stock' })).status, 403);
  assert.equal((await s.call('POST', `/api/admin/variants/${VID}/stock`, { delta: 5, reason: 'entrada' })).status, 403);
  assert.equal(up.rest.length, 0);
  assert.equal((await app.call('GET', '/api/auth/session', { cookie: s.cookie })).json.authenticated, true, 'sessão do editor segue ativa');
});

test('administrador: preço, disponibilidade e estoque via RPC com argumentos mapeados', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'admin@teste.invalid');
  up.restReply = (e) => (e.path.includes('adjust_stock') ? { status: 200, data: 7 } : { status: 204, data: undefined });

  assert.equal((await s.call('PUT', `/api/admin/variants/${VID}/price`, { priceCents: 19900, compareAtPriceCents: 24900 })).status, 200);
  assert.deepEqual(up.rest.at(-1).body, { p_variant_id: VID, p_price_cents: 19900, p_compare_at_cents: 24900 });
  assert.equal(up.rest.at(-1).path, 'rpc/set_variant_price');

  assert.equal((await s.call('PUT', `/api/admin/variants/${VID}/availability`, { availability: 'low_stock' })).status, 200);
  assert.deepEqual(up.rest.at(-1).body, { p_variant_id: VID, p_availability: 'low_stock' });

  const st = await s.call('POST', `/api/admin/variants/${VID}/stock`, { delta: 7, reason: 'Entrada de lote' });
  assert.equal(st.status, 200);
  assert.equal(st.json.quantity, 7);
});

test('administrador: preço inválido e estoque inválido são barrados antes do banco', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'admin@teste.invalid');
  const n = up.rest.length;
  const bad = [
    ['PUT', `/api/admin/variants/${VID}/price`, { priceCents: -1 }],
    ['PUT', `/api/admin/variants/${VID}/price`, { priceCents: 10.5 }],
    ['PUT', `/api/admin/variants/${VID}/price`, { priceCents: '100' }],
    ['PUT', `/api/admin/variants/${VID}/price`, { priceCents: null }],
    ['PUT', `/api/admin/variants/${VID}/price`, { priceCents: 100_000_001 }],
    ['PUT', `/api/admin/variants/${VID}/price`, { priceCents: 1000, compareAtPriceCents: 1000 }],
    ['PUT', `/api/admin/variants/${VID}/availability`, { availability: 'infinito' }],
    ['POST', `/api/admin/variants/${VID}/stock`, { delta: 0, reason: 'sem efeito' }],
    ['POST', `/api/admin/variants/${VID}/stock`, { delta: 1, reason: 'ab' }],
    ['POST', `/api/admin/variants/${VID}/stock`, { delta: 100_001, reason: 'muito grande' }],
    ['POST', `/api/admin/variants/${VID}/stock`, { delta: 1.5, reason: 'quebrado' }],
  ];
  for (const [m, p, b] of bad) assert.equal((await s.call(m, p, b)).status, 422, `${p} ${JSON.stringify(b)}`);
  assert.equal(up.rest.length, n);
});

test('erros do banco viram respostas seguras (sem vazar mensagem interna)', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'admin@teste.invalid');
  const variantBody = { sku: 'CAM-1', colorId: 'preto', colorName: 'Preto', size: 'M' };
  const reply = (status, code) => { up.restReply = () => ({ status, data: { code, message: 'segredo interno da tabela x', details: 'detalhe' } }); };

  reply(409, '23505');
  let r = await s.call('POST', `/api/admin/products/${PID}/variants`, variantBody);
  assert.equal(r.status, 409);
  assert.deepEqual(r.json, { error: 'conflict' });

  reply(403, '42501');
  r = await s.call('POST', `/api/admin/products/${PID}/variants`, variantBody);
  assert.equal(r.status, 403);

  reply(409, '23503');
  r = await s.call('POST', `/api/admin/products/${PID}/variants`, variantBody);
  assert.equal(r.status, 422);
  assert.equal(r.json.error, 'invalid_reference');

  reply(400, '23514');
  r = await s.call('POST', `/api/admin/variants/${VID}/stock`, { delta: -50, reason: 'baixa' });
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'insufficient_stock');

  reply(500, 'XX000');
  r = await s.call('POST', `/api/admin/products/${PID}/variants`, variantBody);
  assert.equal(r.status, 502);
  assert.doesNotMatch(r.text, /segredo|detalhe|tabela/);
});

test('atualização sem linha afetada (RLS: produto publicado/sem rascunho) vira 409/404', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  up.restReply = () => ({ status: 200, data: [] });
  assert.equal((await s.call('PATCH', `/api/admin/products/${PID}`, { slug: 'novo-slug' })).json.error, 'not_editable');
  assert.equal((await s.call('PATCH', `/api/admin/products/${PID}/revision`, { name: 'Novo' })).json.error, 'no_draft_revision');
  assert.equal((await s.call('PATCH', `/api/admin/variants/${VID}`, { active: false })).status, 404);
  assert.match(up.rest[0].path, /status=eq\.draft/, 'filtro explícito de rascunho');
});

test('editar revisão: mapeia camelCase para colunas e aceita null para limpar', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  up.restReply = () => ({ status: 200, data: [{ id: 'r1', revision_no: 2, state: 'draft', name: 'Camisa', care: ['Lavar à mão'] }] });
  const r = await s.call('PATCH', `/api/admin/products/${PID}/revision`, {
    name: 'Camisa', shortDescription: 'Linho leve', origin: null, care: ['Lavar à mão'], collectionId: null,
  });
  assert.equal(r.status, 200);
  assert.deepEqual(up.rest[0].body, { name: 'Camisa', short_description: 'Linho leve', origin: null, care: ['Lavar à mão'], collection_id: null });
  assert.match(up.rest[0].path, new RegExp(`product_id=eq\\.${PID}&state=eq\\.draft`));
});

test('nova revisão: copia a última; recusa quando já existe rascunho', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  up.restReply = (e) => (e.method === 'GET'
    ? { status: 200, data: [{ id: 'r1', revision_no: 1, state: 'draft' }] }
    : { status: 201, data: [{ id: 'r2', revision_no: 2, state: 'draft' }] });
  assert.equal((await s.call('POST', `/api/admin/products/${PID}/revisions`, {})).json.error, 'draft_exists');
  up.restReply = (e) => (e.method === 'GET'
    ? { status: 200, data: [{ id: 'r1', revision_no: 1, state: 'approved', name: 'Camisa', care: ['a'], composition: '100% linho' }] }
    : { status: 201, data: [{ id: 'r2', revision_no: 2, state: 'draft', name: 'Camisa' }] });
  const r = await s.call('POST', `/api/admin/products/${PID}/revisions`, {});
  assert.equal(r.status, 201);
  const post = up.rest.at(-1);
  assert.equal(post.body.name, 'Camisa');
  assert.equal(post.body.composition, '100% linho');
  assert.equal('state' in post.body, false, 'estado não é enviado: nasce rascunho pelo default do banco');
});

test('tabela de medidas: valida estrutura e grava por upsert', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  const ok = { columns: [{ key: 'size', label: 'Tamanho' }, { key: 'chestCm', label: 'Peito (cm)' }], rows: [{ size: 'P', chestCm: '96' }, { size: 'M', chestCm: '100' }] };
  up.restReply = () => ({ status: 200, data: [{ unit: 'cm', ...ok }] });
  const r = await s.call('PUT', `/api/admin/products/${PID}/size-guide`, ok);
  assert.equal(r.status, 200);
  assert.match(up.rest[0].path, /on_conflict=product_id/);
  assert.match(up.rest[0].prefer, /merge-duplicates/);
  const n = up.rest.length;
  const bad = [
    { columns: [], rows: [] },
    { columns: [{ key: 'size', label: 'T' }, { key: 'size', label: 'T2' }], rows: [] },
    { columns: [{ key: 'size', label: 'T' }], rows: [{ size: 'P', extra: 'x' }] },
    { columns: [{ key: 'size', label: 'T' }], rows: [{ size: '' }] },
    { columns: [{ key: 'size', label: 'T' }], rows: new Array(21).fill({ size: 'P' }) },
    { columns: [{ key: '1x', label: 'T' }], rows: [] },
    { columns: [{ key: 'size', label: 'T', evil: 1 }], rows: [] },
    { columns: 'x', rows: [] },
  ];
  for (const b of bad) assert.equal((await s.call('PUT', `/api/admin/products/${PID}/size-guide`, b)).status, 422, JSON.stringify(b).slice(0, 70));
  assert.equal(up.rest.length, n);
});

test('detalhe: estoque aparece só para administrador', async () => {
  const { app, up } = await setup();
  const variants = [{ id: VID, product_id: PID, sku: 'CAM-1', color_id: 'preto', color_name: 'Preto', size: 'M', price_cents: 19900, availability: 'in_stock', active: true }];
  up.restReply = (e) => {
    if (e.path.startsWith('products?')) return { status: 200, data: [{ id: PID, slug: 'camisa', status: 'draft', version: 1 }] };
    if (e.path.startsWith('product_variants')) return { status: 200, data: variants };
    if (e.path.startsWith('inventory')) return { status: 200, data: [{ variant_id: VID, quantity: 12 }] };
    return { status: 200, data: [] };
  };
  const ed = await session(app, 'editor@teste.invalid');
  const r1 = await ed.call('GET', `/api/admin/products/${PID}`);
  assert.equal(r1.status, 200);
  assert.equal(r1.json.variants[0].priceCents, 19900);
  assert.equal('stockQuantity' in r1.json.variants[0], false);
  assert.equal(up.rest.some((e) => e.path.startsWith('inventory')), false, 'editor nem consulta o estoque');

  const ad = await session(app, 'admin@teste.invalid');
  const r2 = await ad.call('GET', `/api/admin/products/${PID}`);
  assert.equal(r2.json.variants[0].stockQuantity, 12);
  assert.equal((await ad.call('GET', `/api/admin/products/${'3'.repeat(8)}-3333-4333-8333-333333333333`)).status, 200);
});

test('produto inexistente retorna 404; rotas e métodos desconhecidos seguem 404/405', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  up.restReply = () => ({ status: 200, data: [] });
  assert.equal((await s.call('GET', `/api/admin/products/${PID}`)).status, 404);
  assert.equal((await s.call('DELETE', `/api/admin/products/${PID}`)).status, 405, 'não há exclusão de produto');
  assert.equal((await s.call('GET', '/api/admin/variants')).status, 404);
});

test('lista de produtos: nome vem da revisão mais recente', async () => {
  const { app, up } = await setup();
  const s = await session(app, 'editor@teste.invalid');
  up.restReply = () => ({ status: 200, data: [{ id: PID, slug: 'camisa', status: 'draft', version: 1,
    product_revisions: [{ revision_no: 1, name: 'Antigo', state: 'approved' }, { revision_no: 2, name: 'Novo', state: 'draft' }] }] });
  const r = await s.call('GET', '/api/admin/products');
  assert.equal(r.json.products[0].name, 'Novo');
  assert.equal(r.json.products[0].revisionState, 'draft');
});
