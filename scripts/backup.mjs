// Backup e restauração do ambiente LOCAL/homologação (dados do schema public + arquivos dos buckets).
// Uso:  node scripts/backup.mjs backup            → grava backups/<data>/ (db.sql, storage/, manifest.json)
//       node scripts/backup.mjs verify <pasta>     → confere os hashes dos arquivos e do dump
//       node scripts/backup.mjs restore <pasta> --confirm   → SUBSTITUI os dados de public e os arquivos dos buckets
// Variáveis: E2E_SECRET_KEY (chave secreta do stack), DOCKER_BIN, E2E_DB_CONTAINER, SUPABASE_URL.
// Só roda contra 127.0.0.1/localhost. Em produção valem os backups gerenciados do Supabase (PITR + cópia de
// Storage); este script NÃO é o mecanismo de produção. A pasta backups/ contém dados reais: fica fora do git.
// Auth (contas/senhas/MFA) não é copiado aqui: restaure-o pelo mecanismo da plataforma.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const URL_ = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const KEY = process.env.E2E_SECRET_KEY;
const DOCKER = process.env.DOCKER_BIN ?? 'docker';
const DB = process.env.E2E_DB_CONTAINER ?? 'supabase_db_ramazzoni-the-gallery';
const BUCKETS = ['media-private', 'media-public'];
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(URL_)) throw new Error('Somente ambiente local.');
if (!KEY) throw new Error('Defina E2E_SECRET_KEY.');

const env = { ...process.env, MSYS_NO_PATHCONV: '1' };
const dock = (args, input) => execFileSync(DOCKER, ['exec', '-i', DB, ...args], { encoding: 'utf8', env, input, maxBuffer: 1 << 28 });
const psql = (q) => dock(['psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-c', q]);
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const api = (path, init = {}) => fetch(`${URL_}/storage/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, ...(init.headers ?? {}) } });

async function listObjects() {
  const rows = psql("select bucket_id || '|' || name || '|' || coalesce(metadata->>'mimetype','application/octet-stream') from storage.objects where bucket_id in ('media-private','media-public') order by 1").trim();
  return rows ? rows.split('\n').map((l) => { const [bucket, name, mime] = l.split('|'); return { bucket, name, mime }; }) : [];
}
const tables = () => psql("select string_agg(format('%I.%I', schemaname, tablename), ' ') from pg_tables where schemaname = 'public'").trim().split(' ');

async function backup() {
  const dir = resolve('backups', new Date().toISOString().replace(/[:.]/g, '-'));
  mkdirSync(join(dir, 'storage'), { recursive: true });
  const dump = dock(['pg_dump', '-U', 'supabase_admin', '-d', 'postgres', '--data-only', '--no-owner', '--disable-triggers', '--schema=public']);
  writeFileSync(join(dir, 'db.sql'), dump);
  const files = [];
  for (const o of await listObjects()) {
    const res = await api(`object/${o.bucket}/${o.name.split('/').map(encodeURIComponent).join('/')}`);
    if (!res.ok) throw new Error(`falha ao baixar ${o.bucket}/${o.name}: ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const p = join(dir, 'storage', o.bucket, ...o.name.split('/'));
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, buf);
    files.push({ ...o, bytes: buf.length, sha256: sha(buf) });
  }
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ createdAt: new Date().toISOString(), db: { file: 'db.sql', sha256: sha(Buffer.from(dump)) }, files }, null, 2));
  console.log(`backup: ${dir} (${files.length} arquivos, dump ${dump.length} bytes)`);
  return dir;
}

function verify(dir) {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  let bad = 0;
  if (sha(readFileSync(join(dir, 'db.sql'))) !== m.db.sha256) { bad += 1; console.log('dump alterado'); }
  for (const f of m.files) {
    const p = join(dir, 'storage', f.bucket, ...f.name.split('/'));
    if (!existsSync(p) || sha(readFileSync(p)) !== f.sha256) { bad += 1; console.log(`inválido: ${f.bucket}/${f.name}`); }
  }
  console.log(bad ? `verify: ${bad} problema(s)` : `verify: ok (${m.files.length} arquivos + dump)`);
  if (bad) process.exitCode = 1;
  return m;
}

async function restore(dir) {
  const m = verify(dir);
  if (process.exitCode) throw new Error('backup inválido; nada foi restaurado');
  // Uma única transação (-1): se qualquer parte falhar, NADA muda (nunca deixa o banco vazio). Superusuário
  // local é necessário para desativar os gatilhos de FK durante a carga.
  const script = `truncate ${tables().join(', ')} restart identity cascade;
${readFileSync(join(dir, 'db.sql'), 'utf8')}`;
  dock(['psql', '-U', 'supabase_admin', '-d', 'postgres', '-1', '-v', 'ON_ERROR_STOP=1', '-q'], script);
  for (const o of await listObjects()) {
    await api(`object/${o.bucket}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [o.name] }) });
  }
  for (const f of m.files) {
    const buf = readFileSync(join(dir, 'storage', f.bucket, ...f.name.split('/')));
    const res = await api(`object/${f.bucket}/${f.name.split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { 'Content-Type': f.mime }, body: buf });
    if (!res.ok) throw new Error(`falha ao restaurar ${f.bucket}/${f.name}: ${res.status}`);
  }
  console.log(`restore: ok (${m.files.length} arquivos)`);
}

const [cmd, arg, flag] = process.argv.slice(2);
if (cmd === 'backup') await backup();
else if (cmd === 'verify' && arg) verify(resolve(arg));
else if (cmd === 'restore' && arg) {
  if (flag !== '--confirm') throw new Error('restore substitui dados: repita com --confirm');
  await restore(resolve(arg));
} else console.log('uso: backup | verify <pasta> | restore <pasta> --confirm');
export { backup };
