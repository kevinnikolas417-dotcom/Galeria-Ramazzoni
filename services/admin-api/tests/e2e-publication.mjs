// Ponta a ponta da Fase 6 (publicação, arquivamento, projeções públicas e integração do catálogo) contra o
// Supabase LOCAL. Não roda no `npm test`. Mesmo uso do e2e-media.mjs (E2E_SECRET_KEY / E2E_PUBLISHABLE_KEY / DOCKER_BIN).
// A leitura "da loja" usa o MESMO módulo do storefront (CatalogService) com a chave publicável (anônimo).

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { createGoTrue } from '../src/gotrue.js';
import { loadRemoteCatalog } from '../../../apps/storefront/src/data/CatalogService.js';
import { PRODUCTS } from '../../../apps/storefront/src/data/products.js';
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
const store = () => loadRemoteCatalog({ supabaseUrl: URL_, publishableKey: PUBLISHABLE, baseProducts: [...PRODUCTS] });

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
const cleanup = { private: new Set(), public: new Set() };
try {
  await mkUser('editor', 'editor');
  await mkUser('admin', 'admin');
  await mkUser('admin2', 'admin');
  app = await startApp({
    upstream: { url: URL_ }, clock: { now: Date.now },
    env: { SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE, ADMIN_RL_LOGIN_ACCOUNT: '50', ADMIN_RL_MFA_SESSION: '50', ADMIN_RL_MFA_USER: '50', ADMIN_RL_PUBLISH_USER: '200', ADMIN_RL_UPLOAD_USER: '200' },
  });
  const ed = await bffSession(app, 'editor');
  const ad = await bffSession(app, 'admin');
  const slug = `e2e-${tag}`;

  // ---- preparar produto completo -----------------------------------------------------------------
  const created = await ed.call('POST', '/api/admin/products', { slug, name: 'Camisa Publicada E2E' });
  const pid = created.json?.product?.id;
  check('editor cria o rascunho', created.status === 201 && !!pid);
  const detail = await ed.call('GET', `/api/admin/products/${pid}`);
  const rev1 = detail.json?.revision?.id;
  check('rascunho tem revisão 1 em "draft"', detail.json?.revision?.state === 'draft' && !!rev1);
  const vr = await ed.call('POST', `/api/admin/products/${pid}/variants`, { sku: `E2E-${tag}-P`.toUpperCase(), colorId: 'preto', colorName: 'Preto', swatch: '#111111', size: 'M' });
  const vid = vr.json?.variant?.id;
  check('editor cria a variante', vr.status === 201 && !!vid);
  const photo = await sharp({ create: { width: 1500, height: 2000, channels: 3, background: '#2a2a2e' } }).jpeg({ quality: 88 }).toBuffer();
  const up = await ed.upload(pid, 'colorId=preto&role=exposicao&alt=Camisa%20preta%2C%20frente', photo);
  const imgId = up.json?.image?.id;
  check('editor envia a foto', up.status === 201 && !!imgId, up.text?.slice(0, 160));
  cleanup.private.add(sql(`select regexp_replace(object_key, '/[^/]+$', '') from public.product_images where id = '${imgId}'`).trim());

  // ---- rascunho não vaza ------------------------------------------------------------------------
  let s = await store();
  check('rascunho: loja não recebe nada', Object.keys(s).length === 0);
  const pcAnon = await (await anon('public_catalog?select=slug')).json();
  check('rascunho: public_catalog não lista o produto', Array.isArray(pcAnon) && !pcAnon.some((r) => r.slug === slug));
  for (const t of ['products', 'product_revisions', 'product_variants', 'product_images', 'inventory', 'audit_log', 'user_roles']) {
    const r = await anon(`${t}?select=*&limit=1`);
    const body = await r.json().catch(() => null);
    check(`anônimo não lê a tabela ${t}`, r.status >= 400 || (Array.isArray(body) && body.length === 0), `${r.status}`);
  }

  // ---- fluxo e papéis -----------------------------------------------------------------------------
  check('editor não publica (403)', (await ed.call('POST', `/api/admin/revisions/${rev1}/publish`, {})).status === 403);
  const noPrice = await ad.call('POST', `/api/admin/revisions/${rev1}/publish`, {});
  check('publicar com pendências → 422 com a lista de problemas', noPrice.status === 422 && noPrice.json.error === 'publish_validation_failed'
    && noPrice.json.fields?.includes('variante_ativa_sem_preco') && noPrice.json.fields?.some((f) => f.startsWith('cor_sem_foto_aprovada')), JSON.stringify(noPrice.json));
  check('administrador define o preço', (await ad.call('PUT', `/api/admin/variants/${vid}/price`, { priceCents: 21900 })).status === 200);
  check('administrador aprova a foto', (await ad.call('POST', `/api/admin/images/${imgId}/approve`, {})).status === 200);
  const rec = JSON.parse(sql(`select json_build_object('path', public_path) from public.product_images where id = '${imgId}'`));
  cleanup.public.add(rec.path);
  check('editor envia a revisão para análise', (await ed.call('POST', `/api/admin/revisions/${rev1}/submit`, {})).status === 200);
  check('editor não consegue mais editar a revisão em análise', (await ed.call('PATCH', `/api/admin/products/${pid}/revision`, { name: 'Alterado em análise' })).status === 409);
  check('administrador devolve a revisão ao rascunho', (await ad.call('POST', `/api/admin/revisions/${rev1}/return`, {})).status === 200);
  const pub = await ad.call('POST', `/api/admin/revisions/${rev1}/publish`, {});
  check('administrador publica', pub.status === 200, JSON.stringify(pub.json));
  check('produto ficou "published"', sql(`select status from public.products where id = '${pid}'`).trim() === 'published');

  // ---- loja vê sem rebuild ------------------------------------------------------------------------
  check('publicado, mas sem estação: a loja ainda mostra o catálogo demonstrativo', Object.keys(await store()).length === 0);
  const gt = createGoTrue({ supabaseUrl: URL_, publishableKey: PUBLISHABLE, timeoutMs: 8000 });
  const adm = users.admin2;
  const aal1 = await gt.signInWithPassword(adm.email, adm.password);
  const enr = await gt.enrollTotp(aal1.accessToken, `e2e2-${tag}`);
  const run = async () => gt.verify(aal1.accessToken, enr.factorId, await gt.challenge(aal1.accessToken, enr.factorId), totp(enr.secret));
  let adminToken = null;
  try { adminToken = (await run()).accessToken; } catch { await sleep(2000); adminToken = (await run()).accessToken; }
  check('token aal2 de administrador obtido para configurar a estação', !!adminToken);
  await gt.rpc(adminToken, 'set_exhibition', { p_station: 2, p_product_id: pid, p_color_id: 'preto', p_active: true });
  s = await store();
  const p = s[2];
  check('loja lê o produto publicado na estação 2 SEM rebuild', !!p && p.slug === slug && p.name === 'Camisa Publicada E2E' && p.priceCents === 21900, JSON.stringify(Object.keys(s)));
  check('estação mantém posição e lado do catálogo estático', p?.stationIndex === 2 && p?.gallerySide === PRODUCTS[1].gallerySide);
  const media = p?.mediaSets?.[`${slug}-preto`]?.[0];
  const img = media ? await fetch(media.threeStandardSrc) : null;
  const imgBuf = img ? Buffer.from(await img.arrayBuffer()) : null;
  const meta = imgBuf ? await sharp(imgBuf).metadata() : {};
  check('imagem da loja carrega do bucket público (WebP 3:4, 768 px)', img?.status === 200 && meta.format === 'webp' && meta.width === 768 && meta.height === 1024, `${img?.status} ${meta.format}`);
  check('fallback JPEG e srcset existem e respondem', (await fetch(media.fallbackSrc)).status === 200 && /480w/.test(media.srcsetWebp));
  const proj = JSON.stringify(await (await anon('public_catalog?select=payload')).json());
  check('projeção não vaza object_key, original, estoque ou custo', !/object_key|original\.|quantity|cost|stock_|reason/i.test(proj), proj.slice(0, 120));
  const gal = JSON.stringify(await (await anon('public_gallery?select=payload')).json());
  check('galeria pública traz a capa da estação', gal.includes(slug));

  // ---- edição não publicada não aparece até republicar -------------------------------------------
  const nr = await ed.call('POST', `/api/admin/products/${pid}/revisions`, {});
  const rev2 = nr.json?.revision?.id;
  check('editor abre revisão 2 em rascunho', nr.status === 201 && !!rev2);
  check('editor altera o nome na revisão 2', (await ed.call('PATCH', `/api/admin/products/${pid}/revision`, { name: 'Camisa Nome Novo' })).status === 200);
  check('a loja continua com a versão publicada (rascunho não vaza)', (await store())[2]?.name === 'Camisa Publicada E2E');
  check('administrador publica a revisão 2', (await ad.call('POST', `/api/admin/revisions/${rev2}/publish`, {})).status === 200);
  check('a loja passa a mostrar o novo nome sem rebuild', (await store())[2]?.name === 'Camisa Nome Novo');
  check('revisão 1 não pode ser republicada (superseded)', (await ad.call('POST', `/api/admin/revisions/${rev1}/publish`, {})).status === 409);

  // ---- consistência de mídia com produto publicado ------------------------------------------------
  const un = await ad.call('POST', `/api/admin/images/${imgId}/unapprove`, {});
  check('não despublica a última foto de cor ativa publicada (409)', un.status === 409 && un.json.error === 'color_would_lose_photo', JSON.stringify(un.json));
  check('arquivos da foto seguem acessíveis', media && (await fetch(media.threeStandardSrc)).status === 200);
  const up2 = await ed.upload(pid, 'colorId=preto&role=costas&alt=Camisa%20preta%2C%20costas', photo);
  const img2 = up2.json?.image?.id;
  cleanup.private.add(sql(`select regexp_replace(object_key, '/[^/]+$', '') from public.product_images where id = '${img2}'`).trim());
  check('administrador aprova a 2ª foto com o produto publicado', (await ad.call('POST', `/api/admin/images/${img2}/approve`, {})).status === 200);
  cleanup.public.add(JSON.parse(sql(`select json_build_object('p', public_path) from public.product_images where id = '${img2}'`)).p);
  check('a loja ganha a 2ª foto automaticamente', ((await store())[2]?.mediaSets?.[`${slug}-preto`] ?? []).length === 2);
  check('agora a 1ª foto pode ser despublicada', (await ad.call('POST', `/api/admin/images/${imgId}/unapprove`, {})).status === 200);
  const after = (await store())[2];
  check('a loja deixa de apontar para os arquivos removidos', after?.mediaSets?.[`${slug}-preto`]?.length === 1 && (await fetch(media.threeStandardSrc)).status >= 400);

  // ---- arquivar ---------------------------------------------------------------------------------
  check('editor não arquiva (403)', (await ed.call('POST', `/api/admin/products/${pid}/archive`, {})).status === 403);
  check('administrador arquiva', (await ad.call('POST', `/api/admin/products/${pid}/archive`, {})).status === 200);
  check('arquivado some da loja e da galeria', Object.keys(await store()).length === 0
    && !(await (await anon('public_catalog?select=slug')).json()).some((r) => r.slug === slug)
    && !JSON.stringify(await (await anon('public_gallery?select=payload')).json()).includes(slug));
  check('arquivado não pode ser republicado (409)', (await ad.call('POST', `/api/admin/revisions/${rev2}/publish`, {})).status === 409);

  // ---- anônimo não executa RPCs administrativas ------------------------------------------------
  for (const [fn, args] of [['publish_revision', { p_revision_id: rev2 }], ['archive_product', { p_product_id: pid }], ['set_exhibition', { p_station: 3, p_product_id: pid, p_color_id: 'preto', p_active: true }]]) {
    const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${PUBLISHABLE}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    check(`anônimo não executa ${fn}`, r.status === 401 || r.status === 403 || r.status === 404, `${r.status}`);
  }
} catch (e) {
  check('execução sem exceção', false, String(e?.stack ?? e).slice(0, 500));
} finally {
  await app?.close();
  for (const bucket of ['private', 'public']) {
    for (const prefix of cleanup[bucket]) {
      try {
        const ls = await rawStorage(SECRET, 'POST', `object/list/media-${bucket}`, { body: JSON.stringify({ prefix }), type: 'application/json' });
        const files = (await ls.json()).map((o) => `${prefix}/${o.name}`);
        if (files.length) await rawStorage(SECRET, 'DELETE', `object/media-${bucket}`, { body: JSON.stringify({ prefixes: files }), type: 'application/json' });
      } catch { /* best effort */ }
    }
  }
  try { sql(`update public.gallery_exhibitions set product_id = null, color_id = null, active = false where station in (2, 3); delete from public.public_gallery where station in (2, 3); delete from public.products where slug like 'e2e-${tag}%'`); } catch { /* best effort */ }
  for (const u of Object.values(users)) await authAdmin(`/auth/v1/admin/users/${u.id}`, 'DELETE').catch(() => {});
  console.log('dados de teste removidos');
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} verificações passaram`);
process.exit(failed.length ? 1 : 0);
