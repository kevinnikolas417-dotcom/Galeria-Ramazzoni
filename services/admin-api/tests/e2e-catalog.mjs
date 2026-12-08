// Ponta a ponta da Fase 4 contra o Supabase LOCAL (Docker). Não roda no `npm test`.
// Mesmo uso do e2e-local.mjs (E2E_SECRET_KEY / E2E_PUBLISHABLE_KEY / DOCKER_BIN no ambiente).
// Além de exercitar o BFF, ataca o banco DIRETO com o token de um editor aal2 (sem BFF) para provar que
// preço, estoque, status e aprovação estão protegidos no banco, e não só na camada de rotas.

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createGoTrue, UpstreamError } from '../src/gotrue.js';
import { startApp } from './helpers.js';
import { totp } from './totp.js';

const URL_ = process.env.E2E_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SECRET = process.env.E2E_SECRET_KEY;
const PUBLISHABLE = process.env.E2E_PUBLISHABLE_KEY;
const DOCKER = process.env.DOCKER_BIN ?? 'docker';
const DB_CONTAINER = process.env.E2E_DB_CONTAINER ?? 'supabase_db_ramazzoni-the-gallery';
if (!SECRET || !PUBLISHABLE) throw new Error('Defina E2E_SECRET_KEY e E2E_PUBLISHABLE_KEY (chaves do stack local).');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(URL_)) throw new Error('Este teste só roda contra o Supabase LOCAL.');

const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? 'OK  ' : 'FALHA'} ${name}${cond ? '' : `  ${extra}`}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function adminApi(path, method = 'GET', body) {
  const r = await fetch(`${URL_}${path}`, {
    method,
    headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}
const sql = (q) => execFileSync(DOCKER, ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-c', q], { encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });

const tag = randomBytes(4).toString('hex');
const users = {};
async function mkUser(label, role) {
  const email = `${label}-${tag}@e2e.invalid`;
  const password = `Pw-${randomBytes(12).toString('base64url')}`;
  const r = await adminApi('/auth/v1/admin/users', 'POST', { email, password, email_confirm: true });
  if (r.status >= 300) throw new Error(`falha ao criar usuário de teste (${r.status})`);
  users[label] = { id: r.json.id, email, password };
  sql(`insert into public.user_roles (user_id, role) values ('${r.json.id}', '${role}')`);
}

// Entra pelo BFF, ativa o TOTP e devolve um cliente HTTP autenticado (aal2).
async function bffSession(app, label) {
  const u = users[label];
  const l = await app.call('POST', '/api/auth/login', { body: { email: u.email, password: u.password } });
  let cookie = app.cookieOf(l);
  let csrf = l.json.csrfToken;
  const enr = await app.call('POST', '/api/auth/mfa/enroll', { body: {}, cookie, csrf });
  let v = await app.call('POST', '/api/auth/mfa/verify', { body: { code: totp(enr.json.secret) }, cookie, csrf });
  if (v.status !== 200) { await sleep(2000); v = await app.call('POST', '/api/auth/mfa/verify', { body: { code: totp(enr.json.secret) }, cookie, csrf }); }
  if (v.status !== 200) throw new Error(`MFA de ${label} falhou`);
  cookie = app.cookieOf(v);
  csrf = v.json.csrfToken;
  return (method, path, body) => app.call(method, path, { body, cookie, csrf });
}

// Token aal2 obtido direto do Supabase (sem BFF), para atacar o banco.
async function directTokens(gt, label) {
  const u = users[label];
  const aal1 = await gt.signInWithPassword(u.email, u.password);
  const enr = await gt.enrollTotp(aal1.accessToken, `e2e-${tag}`);
  const run = async () => gt.verify(aal1.accessToken, enr.factorId, await gt.challenge(aal1.accessToken, enr.factorId), totp(enr.secret));
  let aal2;
  try { aal2 = await run(); } catch { await sleep(2000); aal2 = await run(); }
  return { aal1: aal1.accessToken, aal2: aal2.accessToken };
}

async function denied(promise) {
  try {
    const r = await promise;
    return { denied: Array.isArray(r) ? r.length === 0 : false, result: r };
  } catch (e) {
    return { denied: e instanceof UpstreamError && e.status >= 400 && e.status < 500, status: e.status, code: e.code };
  }
}

let app;
try {
  await mkUser('editor', 'editor');
  await mkUser('admin', 'admin');
  await mkUser('direct', 'editor');
  app = await startApp({
    upstream: { url: URL_ }, clock: { now: Date.now },
    env: { SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE, ADMIN_RL_LOGIN_ACCOUNT: '50', ADMIN_RL_MFA_SESSION: '50', ADMIN_RL_MFA_USER: '50' },
  });
  const ed = await bffSession(app, 'editor');
  const ad = await bffSession(app, 'admin');
  const slug = `e2e-${tag}`;

  // ---- editor via BFF ------------------------------------------------------------------------
  const created = await ed('POST', '/api/admin/products', { slug, name: 'Camisa de Teste' });
  check('editor cria produto + revisão em rascunho', created.status === 201 && created.json.product.status === 'draft' && created.json.revision.state === 'draft', JSON.stringify(created.json));
  const pid = created.json?.product?.id;
  check('slug duplicado → 409', (await ed('POST', '/api/admin/products', { slug })).status === 409);
  const rev = await ed('PATCH', `/api/admin/products/${pid}/revision`, { shortDescription: 'Linho leve', care: ['Lavar à mão', 'Não usar alvejante'], composition: '100% linho' });
  check('editor edita a revisão em rascunho', rev.status === 200 && rev.json.revision.care.length === 2, JSON.stringify(rev.json));
  const v1 = await ed('POST', `/api/admin/products/${pid}/variants`, { sku: `E2E-${tag}-M`.toUpperCase(), colorId: 'preto', colorName: 'Preto', swatch: '#191817', size: 'M' });
  check('editor cria variante: nasce sem preço e "unknown"', v1.status === 201 && v1.json.variant.priceCents === null && v1.json.variant.availability === 'unknown', JSON.stringify(v1.json));
  const vid = v1.json?.variant?.id;
  check('SKU duplicado → 409', (await ed('POST', `/api/admin/products/${pid}/variants`, { sku: `E2E-${tag}-M`.toUpperCase(), colorId: 'branco', colorName: 'Branco', size: 'G' })).status === 409);
  check('editor edita nome/ativo da variante', (await ed('PATCH', `/api/admin/variants/${vid}`, { colorName: 'Preto Profundo', active: false })).json?.variant?.active === false);
  const sg = await ed('PUT', `/api/admin/products/${pid}/size-guide`, { columns: [{ key: 'size', label: 'Tamanho' }, { key: 'chestCm', label: 'Peito (cm)' }], rows: [{ size: 'M', chestCm: '100' }] });
  check('editor grava tabela de medidas (upsert)', sg.status === 200 && sg.json.sizeGuide.rows.length === 1, JSON.stringify(sg.json));
  const sg2 = await ed('PUT', `/api/admin/products/${pid}/size-guide`, { columns: [{ key: 'size', label: 'Tamanho' }], rows: [{ size: 'P' }, { size: 'M' }] });
  check('regravar medidas substitui (sem duplicar)', sg2.status === 200 && sg2.json.sizeGuide.rows.length === 2);
  const det = await ed('GET', `/api/admin/products/${pid}`);
  check('detalhe do editor: sem estoque', det.status === 200 && det.json.variants.length === 1 && !('stockQuantity' in det.json.variants[0]), JSON.stringify(det.json).slice(0, 200));

  // ---- editor não mexe em preço/estoque (camada BFF) -------------------------------------------
  check('editor: preço → 403', (await ed('PUT', `/api/admin/variants/${vid}/price`, { priceCents: 100 })).status === 403);
  check('editor: estoque → 403', (await ed('POST', `/api/admin/variants/${vid}/stock`, { delta: 5, reason: 'tentativa' })).status === 403);

  // ---- administrador ---------------------------------------------------------------------------
  check('admin define preço (com preço "de")', (await ad('PUT', `/api/admin/variants/${vid}/price`, { priceCents: 19900, compareAtPriceCents: 24900 })).status === 200);
  check('admin define disponibilidade', (await ad('PUT', `/api/admin/variants/${vid}/availability`, { availability: 'in_stock' })).status === 200);
  const s1 = await ad('POST', `/api/admin/variants/${vid}/stock`, { delta: 10, reason: 'Entrada inicial' });
  check('admin ajusta estoque (+10)', s1.status === 200 && s1.json.quantity === 10, JSON.stringify(s1.json));
  const s2 = await ad('POST', `/api/admin/variants/${vid}/stock`, { delta: -50, reason: 'Baixa indevida' });
  check('estoque negativo → 409 insufficient_stock', s2.status === 409 && s2.json.error === 'insufficient_stock', JSON.stringify(s2.json));
  const adDet = await ad('GET', `/api/admin/products/${pid}`);
  const av = adDet.json?.variants?.[0];
  check('detalhe do admin: preço, disponibilidade e estoque', av?.priceCents === 19900 && av?.compareAtPriceCents === 24900 && av?.availability === 'in_stock' && av?.stockQuantity === 10, JSON.stringify(av));
  const list = await ed('GET', '/api/admin/products');
  check('listagem inclui o produto com nome da revisão', list.status === 200 && list.json.products.some((p) => p.id === pid && p.name === 'Camisa de Teste'), JSON.stringify([list.status, list.json]).slice(0, 300));
  check('preço de comparação ≤ preço → 422', (await ad('PUT', `/api/admin/variants/${vid}/price`, { priceCents: 1000, compareAtPriceCents: 900 })).status === 422);

  // ---- ataque direto ao banco com token de EDITOR aal2 (sem BFF) -------------------------------
  const gt = createGoTrue({ supabaseUrl: URL_, publishableKey: PUBLISHABLE, timeoutMs: 8000 });
  const tk = await directTokens(gt, 'direct');
  const rev1 = sql(`select id from public.product_revisions where product_id = '${pid}' limit 1`).trim();
  const rows = (token, method, path, body) => gt.rest(token, method, path, body, { rows: true });

  check('DB: editor lê o catálogo (RLS permite)', (await rows(tk.aal2, 'GET', `products?id=eq.${pid}&select=id`)).length === 1);
  check('DB: editor não grava price_cents (GRANT de coluna)', (await denied(rows(tk.aal2, 'PATCH', `product_variants?id=eq.${vid}`, { price_cents: 1 }))).denied);
  check('DB: editor não grava availability', (await denied(rows(tk.aal2, 'PATCH', `product_variants?id=eq.${vid}`, { availability: 'out_of_stock' }))).denied);
  check('DB: editor não cria variante já com preço', (await denied(rows(tk.aal2, 'POST', 'product_variants', { product_id: pid, sku: `HACK-${tag}`.toUpperCase(), color_id: 'x', color_name: 'X', size: 'P', price_cents: 1 }))).denied);
  check('DB: editor não publica (status)', (await denied(rows(tk.aal2, 'PATCH', `products?id=eq.${pid}`, { status: 'published' }))).denied);
  check('DB: editor não aprova revisão (state)', (await denied(rows(tk.aal2, 'PATCH', `product_revisions?id=eq.${rev1}`, { state: 'approved' }))).denied);
  check('DB: editor não grava estoque direto', (await denied(rows(tk.aal2, 'PATCH', `inventory?variant_id=eq.${vid}`, { quantity: 999 }))).denied);
  check('DB: editor não lê estoque', (await rows(tk.aal2, 'GET', `inventory?variant_id=eq.${vid}&select=quantity`)).length === 0);
  check('DB: editor não chama set_variant_price', (await denied(gt.rpc(tk.aal2, 'set_variant_price', { p_variant_id: vid, p_price_cents: 1, p_compare_at_cents: null }))).denied);
  check('DB: editor não chama adjust_stock', (await denied(gt.rpc(tk.aal2, 'adjust_stock', { p_variant_id: vid, p_delta: 5, p_reason: 'ataque direto' }))).denied);
  check('DB: editor não chama publish_revision', (await denied(gt.rpc(tk.aal2, 'publish_revision', { p_revision_id: rev1 }))).denied);
  const priceNow = sql(`select price_cents || '/' || availability from public.product_variants where id = '${vid}'`).trim();
  const qtyNow = sql(`select quantity from public.inventory where variant_id = '${vid}'`).trim();
  check('DB: nada mudou após os ataques (preço 19900, in_stock, estoque 10)', priceNow === '19900/in_stock' && qtyNow === '10', `${priceNow} ${qtyNow}`);

  // ---- sem MFA (aal1) e anônimo -----------------------------------------------------------------
  check('DB: aal1 não lê produtos', (await rows(tk.aal1, 'GET', `products?id=eq.${pid}&select=id`)).length === 0);
  check('DB: aal1 não cria produto', (await denied(rows(tk.aal1, 'POST', 'products', { slug: `aal1-${tag}` }))).denied);
  check('DB: anônimo não lê produtos', (await denied(gt.rest(null, 'GET', 'products?select=id', undefined, { rows: true }))).denied);
  check('DB: anônimo não lê variantes (preço)', (await denied(gt.rest(null, 'GET', 'product_variants?select=id,price_cents', undefined, { rows: true }))).denied);
  check('DB: anônimo não chama RPC administrativa', (await denied(gt.rpc(null, 'set_variant_price', { p_variant_id: vid, p_price_cents: 1, p_compare_at_cents: null }))).denied);
  check('DB: anônimo lê só a projeção pública (vazia: nada publicado)', (await gt.rest(null, 'GET', 'public_catalog?select=*', undefined, { rows: true })).length === 0);

  // ---- editor bloqueado perde o catálogo na hora -----------------------------------------------
  sql(`update public.user_roles set active = false where user_id = '${users.editor.id}'`);
  check('editor desativado: catálogo → 403 imediato', (await ed('GET', '/api/admin/products')).status === 403);
} catch (e) {
  check('execução sem exceção', false, String(e?.message ?? e));
} finally {
  await app?.close();
  try { sql(`delete from public.products where slug like 'e2e-${tag}%' or slug like 'aal1-${tag}%'`); } catch { /* best effort */ }
  for (const u of Object.values(users)) await adminApi(`/auth/v1/admin/users/${u.id}`, 'DELETE').catch(() => {});
  console.log('dados de teste removidos');
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} verificações passaram`);
process.exit(failed.length ? 1 : 0);
