// Ponta a ponta da Fase 7 (estações, usuários, auditoria) contra o Supabase LOCAL. Manual; mesmas variáveis do e2e-media.mjs.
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

let app;
try {
  await mkUser('editor', 'editor');
  await mkUser('admin', 'admin');
  await mkUser('victim', 'editor');
  app = await startApp({
    upstream: { url: URL_ }, clock: { now: Date.now },
    env: { SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE, ADMIN_RL_LOGIN_ACCOUNT: '50', ADMIN_RL_MFA_SESSION: '50', ADMIN_RL_MFA_USER: '50' },
  });
  const ed = await bffSession(app, 'editor');
  const ad = await bffSession(app, 'admin');
  const vic = await bffSession(app, 'victim');

  // ---- estações ----
  const st = await ed.call('GET', '/api/admin/stations');
  check('editor lê as 5 estações', st.status === 200 && st.json.stations.length === 5 && st.json.stations.every((s) => s.active === false));
  check('editor não configura estação (403)', (await ed.call('PUT', '/api/admin/stations/2', { productId: null, colorId: null, active: false })).status === 403);
  const slug = `e2e-${tag}`;
  const pid = (await ed.call('POST', '/api/admin/products', { slug, name: 'Peça de estação' })).json?.product?.id;
  check('estação exige cor existente no produto', (await ad.call('PUT', '/api/admin/stations/2', { productId: pid, colorId: 'preto', active: true })).status === 422);
  await ed.call('POST', `/api/admin/products/${pid}/variants`, { sku: `E2E-${tag}-P`.toUpperCase(), colorId: 'preto', colorName: 'Preto', size: 'M' });
  const set = await ad.call('PUT', '/api/admin/stations/2', { productId: pid, colorId: 'preto', active: true });
  check('administrador atribui produto à estação 2', set.status === 200, JSON.stringify(set.json));
  check('produto NÃO publicado não aparece na loja (visible=false)', set.json.visible === false
    && (await (await anon('public_gallery?select=station')).json()).length === 0);
  const st2 = (await ed.call('GET', '/api/admin/stations')).json.stations.find((s) => s.station === 2);
  check('estação 2 mostra slug do produto e ativa', st2.productSlug === slug && st2.active === true && st2.visible === false);
  check('troca de estação mantém as demais intactas', (await ed.call('GET', '/api/admin/stations')).json.stations.filter((s) => s.station !== 2).every((s) => !s.active && !s.productId));
  check('administrador libera a estação 2', (await ad.call('PUT', '/api/admin/stations/2', { productId: null, colorId: null, active: false })).status === 200);

  // ---- usuários ----
  const lu = await ad.call('GET', '/api/admin/users');
  check('administrador lista a equipe com e-mail', lu.status === 200 && lu.json.users.some((u) => u.email === users.editor.email && u.role === 'editor'));
  check('editor não lista usuários (403)', (await ed.call('GET', '/api/admin/users')).status === 403);
  check('administrador não rebaixa a si mesmo (409)', (await ad.call('PUT', `/api/admin/users/${users.admin.id}/role`, { role: 'editor', active: true })).status === 409);
  check('editor não altera perfis (403)', (await ed.call('PUT', `/api/admin/users/${users.victim.id}/role`, { role: 'admin', active: true })).status === 403);
  check('vítima funciona antes do bloqueio', (await vic.call('GET', '/api/admin/stations')).status === 200);
  check('administrador bloqueia a vítima', (await ad.call('PUT', `/api/admin/users/${users.victim.id}/role`, { role: 'editor', active: false })).status === 200);
  const blocked = await vic.call('GET', '/api/admin/stations');
  check('sessão já aberta do usuário bloqueado deixa de funcionar na próxima requisição', blocked.status === 401 || blocked.status === 403, `${blocked.status}`);

  // ---- auditoria ----
  const au = await ad.call('GET', '/api/admin/audit?limit=100');
  const acts = (au.json.entries ?? []).map((e) => e.action);
  check('auditoria registra set_exhibition e set_user_role', au.status === 200 && acts.includes('set_exhibition') && acts.includes('set_user_role'), acts.join());
  check('auditoria: mais recente primeiro e sem campo changes', au.json.entries[0].id > au.json.entries.at(-1).id && !JSON.stringify(au.json).includes('changes'));
  const pg = await ad.call('GET', '/api/admin/audit?limit=1');
  const pg2 = await ad.call('GET', `/api/admin/audit?limit=1&before=${pg.json.nextBefore}`);
  check('auditoria pagina por cursor', pg.json.entries.length === 1 && pg2.json.entries[0].id < pg.json.entries[0].id);
  check('auditoria filtra por ação', (await ad.call('GET', '/api/admin/audit?action=set_user_role')).json.entries.every((e) => e.action === 'set_user_role'));
  check('editor não lê auditoria (403)', (await ed.call('GET', '/api/admin/audit')).status === 403);

  // ---- ataques diretos ao banco com token de editor aal2 ----
  const gt = createGoTrue({ supabaseUrl: URL_, publishableKey: PUBLISHABLE, timeoutMs: 8000 });
  await mkUser('direct', 'editor');
  const a1 = await gt.signInWithPassword(users.direct.email, users.direct.password);
  const enr = await gt.enrollTotp(a1.accessToken, `e2e-${tag}`);
  const run = async () => gt.verify(a1.accessToken, enr.factorId, await gt.challenge(a1.accessToken, enr.factorId), totp(enr.secret));
  let tk; try { tk = (await run()).accessToken; } catch { await sleep(2000); tk = (await run()).accessToken; }
  const rest = (m, p, b) => fetch(`${URL_}/rest/v1/${p}`, { method: m, headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: b ? JSON.stringify(b) : undefined });
  const al = await (await rest('GET', 'audit_logs?select=id&limit=1')).json();
  check('editor direto: auditoria vazia', Array.isArray(al) && al.length === 0);
  const up1 = await rest('PATCH', 'gallery_exhibitions?station=eq.4', { active: true, product_id: pid, color_id: 'preto' });
  check('editor direto: não altera estação', up1.status >= 400 || (await up1.json()).length === 0);
  const up2 = await rest('PATCH', `user_roles?user_id=eq.${users.direct.id}`, { role: 'admin' });
  check('editor direto: não se promove a admin', up2.status >= 400 || (await up2.json()).length === 0);
  check('editor direto: não chama list_staff', (await rest('POST', 'rpc/list_staff', {})).status === 403);
  check('editor direto: não chama set_user_role', (await rest('POST', 'rpc/set_user_role', { p_user_id: users.victim.id, p_role: 'admin', p_active: true })).status === 403);
  check('editor direto: não insere em audit_logs', (await rest('POST', 'audit_logs', { action: 'x', target_type: 'y' })).status >= 400);
  check('perfil do editor continua "editor"', sql(`select role from public.user_roles where user_id = '${users.direct.id}'`).trim() === 'editor');
} catch (e) {
  check('execução sem exceção', false, String(e?.stack ?? e).slice(0, 500));
} finally {
  await app?.close();
  try { sql(`update public.gallery_exhibitions set product_id = null, color_id = null, active = false where station in (2, 4); delete from public.public_gallery; delete from public.products where slug like 'e2e-${tag}%'`); } catch { /* best effort */ }
  for (const u of Object.values(users)) await authAdmin(`/auth/v1/admin/users/${u.id}`, 'DELETE').catch(() => {});
  console.log('dados de teste removidos');
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} verificações passaram`);
process.exit(failed.length ? 1 : 0);
