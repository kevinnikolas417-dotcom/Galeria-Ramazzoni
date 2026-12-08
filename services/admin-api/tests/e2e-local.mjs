// Teste ponta a ponta do BFF contra o Supabase LOCAL (Docker) — NÃO roda no `npm test`.
// Cria usuários descartáveis (e-mails @e2e.invalid, senhas aleatórias que nunca são impressas),
// exercita login + TOTP real + revogação e remove tudo ao final.
//
// Uso (PowerShell, a partir de services/admin-api, com `npx supabase start` ativo):
//   $env:E2E_SECRET_KEY = '<sb_secret_ local>'; $env:E2E_PUBLISHABLE_KEY = '<sb_publishable_ local>'
//   $env:DOCKER_BIN = 'docker'; node tests/e2e-local.mjs
// As chaves são do stack LOCAL e vêm do ambiente; nada é gravado em arquivo.

import { createHmac, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { startApp } from './helpers.js';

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

function base32(s) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of s.replace(/=+$/, '').toUpperCase()) bits += A.indexOf(ch).toString(2).padStart(5, '0');
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}
function totp(secret, t = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(t / 30_000)));
  const h = createHmac('sha1', base32(secret)).update(counter).digest();
  const o = h[19] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, '0');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function admin(path, method = 'GET', body) {
  const r = await fetch(`${URL_}${path}`, {
    method,
    headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}
const sql = (q) => execFileSync(DOCKER, ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });

const tag = randomBytes(4).toString('hex');
const pwd = () => `Pw-${randomBytes(12).toString('base64url')}`;
const users = {};
async function mkUser(label, role, active = true) {
  const email = `${label}-${tag}@e2e.invalid`;
  const password = pwd();
  const r = await admin('/auth/v1/admin/users', 'POST', { email, password, email_confirm: true });
  if (r.status >= 300) throw new Error(`falha ao criar usuário de teste (${r.status})`);
  users[label] = { id: r.json.id, email, password };
  if (role) sql(`insert into public.user_roles (user_id, role, active) values ('${r.json.id}', '${role}', ${active})`);
}

let app;
try {
  await mkUser('editor', 'editor');
  await mkUser('semperfil', null);
  await mkUser('bloqueado', 'editor', false);

  app = await startApp({
    upstream: { url: URL_ },
    clock: { now: Date.now },
    env: { SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE, ADMIN_RL_LOGIN_ACCOUNT: '50', ADMIN_RL_MFA_SESSION: '50', ADMIN_RL_MFA_USER: '50' },
  });
  const login = async (u, p = users[u]?.password) => {
    const r = await app.call('POST', '/api/auth/login', { body: { email: users[u].email, password: p } });
    return { r, cookie: app.cookieOf(r), csrf: r.json?.csrfToken };
  };

  // 1. Anônimo e credenciais inválidas
  check('anônimo é barrado (401)', (await app.call('GET', '/api/admin/me')).status === 401);
  const wrong = await login('editor', 'senha-errada-xyz');
  check('senha errada → 401 genérico', wrong.r.status === 401 && wrong.r.json.error === 'invalid_credentials');
  const ghost = await app.call('POST', '/api/auth/login', { body: { email: `nao-existe-${tag}@e2e.invalid`, password: 'qualquer-coisa-1' } });
  check('conta inexistente → mesma resposta', ghost.status === 401 && JSON.stringify(ghost.json) === JSON.stringify(wrong.r.json));
  const noProfile = await login('semperfil');
  check('conta Auth sem perfil → negada (resposta genérica)', noProfile.r.status === 401 && noProfile.r.json.error === 'invalid_credentials');
  const blocked = await login('bloqueado');
  check('usuário bloqueado → negado (resposta genérica)', blocked.r.status === 401 && blocked.r.json.error === 'invalid_credentials');

  // 2. Primeiro acesso: enrolar TOTP real
  const l1 = await login('editor');
  check('login do editor pede enrolamento de MFA', l1.r.status === 200 && l1.r.json.stage === 'mfa_enroll', JSON.stringify(l1.r.json));
  const aal1 = await app.call('GET', '/api/admin/me', { cookie: l1.cookie });
  check('aal1 não acessa rota administrativa (403)', aal1.status === 403 && aal1.json.error === 'mfa_required');
  const enr = await app.call('POST', '/api/auth/mfa/enroll', { body: {}, cookie: l1.cookie, csrf: l1.csrf });
  check('enrolamento devolve QR e segredo', enr.status === 200 && !!enr.json.qrCode && !!enr.json.secret, JSON.stringify(enr.json).slice(0, 200));
  const secret = enr.json.secret;

  const bad = await app.call('POST', '/api/auth/mfa/verify', { body: { code: '000000' }, cookie: l1.cookie, csrf: l1.csrf });
  check('código TOTP errado → 401', bad.status === 401 && bad.json.error === 'invalid_code', JSON.stringify(bad.json));
  const ok1 = await app.call('POST', '/api/auth/mfa/verify', { body: { code: totp(secret) }, cookie: l1.cookie, csrf: l1.csrf });
  check('código TOTP real → aal2', ok1.status === 200 && ok1.json.aal === 'aal2', JSON.stringify(ok1.json));
  const c1 = app.cookieOf(ok1);
  check('identificador de sessão rotacionado após MFA', c1 && c1 !== l1.cookie);
  check('cookie antigo invalidado', (await app.call('GET', '/api/admin/me', { cookie: l1.cookie })).status === 401);
  const me = await app.call('GET', '/api/admin/me', { cookie: c1 });
  check('aal2 + perfil ativo acessa a rota (200, role=editor)', me.status === 200 && me.json.role === 'editor', JSON.stringify(me.json));
  check('nenhum token trafega no corpo das respostas', !/eyJ|access_token|refresh_token/.test(JSON.stringify([ok1.json, me.json, enr.json.uri])));

  // 3. Logout e novo login com fator já cadastrado
  const out = await app.call('POST', '/api/auth/logout', { cookie: c1, csrf: ok1.json.csrfToken });
  check('logout (204) e sessão invalidada', out.status === 204 && (await app.call('GET', '/api/admin/me', { cookie: c1 })).status === 401);
  const l2 = await login('editor');
  check('segundo login pede desafio TOTP (fator verificado reconhecido)', l2.r.json.stage === 'mfa_challenge', JSON.stringify(l2.r.json));
  let v2 = await app.call('POST', '/api/auth/mfa/verify', { body: { code: totp(secret) }, cookie: l2.cookie, csrf: l2.csrf });
  if (v2.status !== 200) { // mesmo código da janela anterior pode ser recusado: espera a próxima janela
    await sleep(31_000);
    v2 = await app.call('POST', '/api/auth/mfa/verify', { body: { code: totp(secret) }, cookie: l2.cookie, csrf: l2.csrf });
  }
  check('desafio TOTP no segundo login → aal2', v2.status === 200 && v2.json.aal === 'aal2', JSON.stringify(v2.json));
  const c2 = app.cookieOf(v2);

  // 4. Revogação imediata (perfil desativado no banco) com sessão e JWT ainda válidos
  check('antes do bloqueio: acesso 200', (await app.call('GET', '/api/admin/me', { cookie: c2 })).status === 200);
  sql(`update public.user_roles set active = false where user_id = '${users.editor.id}'`);
  const after = await app.call('GET', '/api/admin/me', { cookie: c2 });
  check('perfil desativado → 403 imediato', after.status === 403, String(after.status));
  check('sessão destruída após o bloqueio', (await app.call('GET', '/api/admin/me', { cookie: c2 })).status === 401);
  const relog = await login('editor');
  check('usuário bloqueado não consegue novo login', relog.r.status === 401);
} catch (e) {
  check('execução sem exceção', false, String(e?.message ?? e));
} finally {
  await app?.close();
  for (const u of Object.values(users)) await admin(`/auth/v1/admin/users/${u.id}`, 'DELETE').catch(() => {});
  console.log('usuários de teste removidos');
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} verificações passaram`);
process.exit(failed.length ? 1 : 0);
