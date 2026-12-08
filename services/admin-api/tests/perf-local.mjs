// Medição local de desempenho do BFF e do processamento de imagem (Supabase local). Manual; mesmas variáveis do e2e-media.mjs.
import sharp from 'sharp';
// Supabase LOCAL. Não roda no `npm test`. Mesmo uso do e2e-media.mjs (E2E_SECRET_KEY / E2E_PUBLISHABLE_KEY / DOCKER_BIN).

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createGoTrue } from '../src/gotrue.js';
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
const sql = (q) => execFileSync(DOCKER, ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-c', q], { encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
async function authAdmin(path, method = 'GET', body) {
  const r = await fetch(`${URL_}${path}`, { method, headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}
const anon = (path) => fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${PUBLISHABLE}` } });

const tag = randomBytes(4).toString('hex');
const users = {};
async function mkUser(label, role) {
  const email = `${label}-${tag}@e2e.invalid`;
  const password = `Pw-${randomBytes(12).toString('base64url')}`;
  const r = await authAdmin('/auth/v1/admin/users', 'POST', { email, password, email_confirm: true });
  if (r.status >= 300) throw new Error(`falha ao criar usuário de teste (${r.status})`);
  users[label] = { id: r.json.id, email, password };
  sql(`insert into public.user_roles (user_id, role) values ('${r.json.id}', '${role}')`);
}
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
  return {
    call: (method, path, body) => app.call(method, path, { body, cookie, csrf }),
    upload: (pid, query, buf) => app.call('POST', `/api/admin/products/${pid}/images?${query}`, { raw: buf, json: false, headers: { 'Content-Type': 'image/jpeg' }, cookie, csrf }),
  };
}
const rawStorage = (token, method, path, { body, type } = {}) => fetch(`${URL_}/storage/v1/${path}`, {
  method, body, headers: { apikey: token === SECRET ? SECRET : PUBLISHABLE, Authorization: `Bearer ${token ?? PUBLISHABLE}`, ...(type ? { 'Content-Type': type } : {}) },
});

const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const timeit = async (fn, n) => { const t = []; for (let i = 0; i < n; i++) { const s = performance.now(); await fn(); t.push(performance.now() - s); } return t; };
let app;
try {
  await mkUser('admin', 'admin');
  app = await startApp({ upstream: { url: URL_ }, clock: { now: Date.now }, env: { SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE, ADMIN_RL_LOGIN_ACCOUNT: '50', ADMIN_RL_MFA_SESSION: '50', ADMIN_RL_MFA_USER: '50', ADMIN_RL_UPLOAD_USER: '500', ADMIN_RL_PUBLISH_USER: '500' } });
  const ad = await bffSession(app, 'admin');
  const slug = `e2e-${tag}`;
  const pid = (await ad.call('POST', '/api/admin/products', { slug, name: 'Perf' })).json.product.id;
  await ad.call('POST', `/api/admin/products/${pid}/variants`, { sku: `PF-${tag}`.toUpperCase(), colorId: 'preto', colorName: 'Preto', size: 'M' });
  const lat = {};
  lat['GET /products (lista)'] = await timeit(() => ad.call('GET', '/api/admin/products'), 40);
  lat['GET /products/:id'] = await timeit(() => ad.call('GET', `/api/admin/products/${pid}`), 40);
  lat['GET /stations'] = await timeit(() => ad.call('GET', '/api/admin/stations'), 40);
  lat['GET /audit?limit=30'] = await timeit(() => ad.call('GET', '/api/admin/audit?limit=30'), 40);
  for (const [k, v] of Object.entries(lat)) console.log(`${k.padEnd(24)} p50 ${pct(v, .5).toFixed(0)} ms · p95 ${pct(v, .95).toFixed(0)} ms`);
  // processamento de imagem: 24 MP-ish realista (4000x6000 JPEG de ~5 MB de ruído suave)
  const big = await sharp({ create: { width: 4000, height: 6000, channels: 3, background: '#556' } }).composite([{ input: await sharp({ create: { width: 2000, height: 2000, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 40 } } }).png().toBuffer(), left: 1000, top: 2000 }]).jpeg({ quality: 88 }).toBuffer();
  let s = performance.now();
  const up = await ad.upload(pid, 'colorId=preto&role=exposicao&alt=Foto%20grande', big);
  console.log(`upload ${(big.length / 1e6).toFixed(1)} MB 4000x6000: ${(performance.now() - s).toFixed(0)} ms (status ${up.status})`);
  const img = up.json?.image?.id;
  s = performance.now();
  const ap = await ad.call('POST', `/api/admin/images/${img}/approve`, {});
  console.log(`approve (5 derivados WebP + JPEG): ${(performance.now() - s).toFixed(0)} ms (status ${ap.status})`);
  const t0 = process.memoryUsage().rss;
  console.log(`RSS do processo de teste: ${(t0 / 1e6).toFixed(0)} MB`);
  const paths = JSON.parse(sql(`select coalesce(json_agg(d->>'path'),'[]') from public.product_images i, jsonb_array_elements(i.derivatives) d where i.id='${img}'`));
  var cleanup = paths;
  const prefix = sql(`select public_path from public.product_images where id='${img}'`).trim();
  const priv = sql(`select regexp_replace(object_key,'/[^/]+$','') from public.product_images where id='${img}'`).trim();
  for (const [b, pf] of [['public', prefix], ['private', priv]]) {
    const ls = await rawStorage(SECRET, 'POST', `object/list/media-${b}`, { body: JSON.stringify({ prefix: pf }), type: 'application/json' });
    const files = (await ls.json()).map((o) => `${pf}/${o.name}`);
    if (files.length) await rawStorage(SECRET, 'DELETE', `object/media-${b}`, { body: JSON.stringify({ prefixes: files }), type: 'application/json' });
  }
} catch (e) { console.log('FALHA', String(e?.stack ?? e).slice(0, 400)); process.exitCode = 1; }
finally {
  await app?.close();
  try { sql(`delete from public.products where slug like 'e2e-${tag}%'`); } catch { /* */ }
  for (const u of Object.values(users)) await authAdmin(`/auth/v1/admin/users/${u.id}`, 'DELETE').catch(() => {});
}
