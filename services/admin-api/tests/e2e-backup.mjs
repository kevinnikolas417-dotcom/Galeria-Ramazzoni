// Prova de backup/restauração (local): cria dados + arquivos, faz backup, apaga tudo, restaura e compara hashes.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const URL_ = 'http://127.0.0.1:54321';
const KEY = process.env.E2E_SECRET_KEY;
const DOCKER = process.env.DOCKER_BIN ?? 'docker';
const DB = 'supabase_db_ramazzoni-the-gallery';
if (!KEY) throw new Error('Defina E2E_SECRET_KEY');
const sql = (q) => execFileSync(DOCKER, ['exec', '-i', DB, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-c', q], { encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } }).trim();
const st = (path, init = {}) => fetch(`${URL_}/storage/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, ...(init.headers ?? {}) } });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const run = (...a) => spawnSync('node', ['scripts/backup.mjs', ...a], { encoding: 'utf8', env: process.env, cwd: ROOT });
let n = 0, fail = 0;
const check = (name, c) => { n += 1; if (!c) fail += 1; console.log(`${c ? 'OK  ' : 'FALHA'} ${name}`); };

const slug = `bkp-${Date.now().toString(36)}`;
const files = { 'media-private': `products/${slug}/a/original.jpg`, 'media-public': `products/${slug}/a/b/w768.webp` };
const content = { 'media-private': Buffer.from(`privado-${slug}`), 'media-public': Buffer.from(`publico-${slug}`) };
let dir;
try {
  sql(`insert into public.products (slug) values ('${slug}')`);
  for (const [b, p] of Object.entries(files)) {
    const r = await st(`object/${b}/${p}`, { method: 'POST', headers: { 'Content-Type': b === 'media-public' ? 'image/webp' : 'image/jpeg' }, body: content[b] });
    if (!r.ok) throw new Error(`upload ${b}: ${r.status}`);
  }
  const bk = run('backup');
  check('backup executa', bk.status === 0);
  dir = /backup: (.+?) \(/.exec(bk.stdout)?.[1];
  check('verify do backup íntegro', run('verify', dir).status === 0);
  const mf = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  check('manifesto lista os dois arquivos com hash', ['media-private', 'media-public'].every((b) => mf.files.some((f) => f.bucket === b && f.name === files[b] && f.sha256 === sha(content[b]))));
  check('dump contém o produto de teste', readFileSync(join(dir, 'db.sql'), 'utf8').includes(slug));

  // adulteração é detectada
  const p = join(dir, 'storage', 'media-private', ...files['media-private'].split('/'));
  const orig = readFileSync(p);
  writeFileSync(p, Buffer.from('adulterado'));
  check('verify detecta arquivo adulterado', run('verify', dir).status !== 0);
  check('restore recusa backup adulterado (e não toca nos dados)', run('restore', dir, '--confirm').status !== 0 && sql(`select count(*) from public.products where slug='${slug}'`) === '1');
  writeFileSync(p, orig);
  check('restore exige --confirm', run('restore', dir).status !== 0);

  // desastre simulado
  sql(`delete from public.products where slug = '${slug}'`);
  for (const [b, f] of Object.entries(files)) await st(`object/${b}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [f] }) });
  check('após o desastre, dados e arquivos sumiram', sql(`select count(*) from public.products where slug='${slug}'`) === '0' && (await st(`object/${'media-private'}/${files['media-private']}`)).status >= 400);

  const rs = run('restore', dir, '--confirm');
  check('restore executa', rs.status === 0);
  check('produto voltou', sql(`select count(*) from public.products where slug='${slug}'`) === '1');
  for (const b of Object.keys(files)) {
    const r = await st(`object/${b}/${files[b]}`);
    check(`arquivo de ${b} voltou idêntico`, r.ok && sha(Buffer.from(await r.arrayBuffer())) === sha(content[b]));
  }
  check('tabelas de apoio preservadas (estações do seed)', sql('select count(*) from public.gallery_exhibitions') === '5');
} catch (e) {
  fail += 1; console.log('FALHA exceção', String(e).slice(0, 300));
} finally {
  try { sql(`delete from public.products where slug = '${slug}'`); } catch { /* */ }
  for (const [b, f] of Object.entries(files)) await st(`object/${b}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [f] }) }).catch(() => {});
}
console.log(`\n${n - fail}/${n} verificações passaram`);
process.exit(fail ? 1 : 0);
