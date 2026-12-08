import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig } from '../src/config.js';

const jwt = (payload) => `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;
const dev = { SUPABASE_URL: 'http://127.0.0.1:54321', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x', ADMIN_ORIGIN: 'http://127.0.0.1:5174' };
const prod = { SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_real', ADMIN_ORIGIN: 'https://admin.exemplo.com.br', ADMIN_ENV: 'production', ADMIN_TRUST_PROXY: 'true' };

test('desenvolvimento continua funcionando com localhost', () => {
  const c = loadConfig(dev);
  assert.equal(c.production, false);
  assert.equal(c.cookieSecure, false);
});

test('chave secreta ou service_role é recusada em qualquer ambiente', () => {
  assert.throws(() => loadConfig({ ...dev, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }), /chave secreta/);
  assert.throws(() => loadConfig({ ...dev, SUPABASE_PUBLISHABLE_KEY: jwt({ role: 'service_role' }) }), /service_role/);
  assert.doesNotThrow(() => loadConfig({ ...dev, SUPABASE_PUBLISHABLE_KEY: jwt({ role: 'anon' }) }));
});

test('produção válida: cookie Secure com prefixo __Host-', () => {
  const c = loadConfig(prod);
  assert.equal(c.production, true);
  assert.equal(c.cookieSecure, true);
  assert.equal(c.cookieName, '__Host-rmz_sid');
  assert.equal(c.trustProxy, true);
});

test('produção recusa configuração de desenvolvimento', () => {
  const bad = (over, re) => assert.throws(() => loadConfig({ ...prod, ...over }), re);
  bad({ SUPABASE_URL: 'http://127.0.0.1:54321' }, /SUPABASE_URL/);
  bad({ SUPABASE_URL: 'https://localhost:54321' }, /SUPABASE_URL/);
  bad({ ADMIN_ORIGIN: 'http://admin.exemplo.com.br' }, /ADMIN_ORIGIN/);
  bad({ ADMIN_ORIGIN: 'https://127.0.0.1:5174' }, /ADMIN_ORIGIN/);
  bad({ SUPABASE_PUBLISHABLE_KEY: 'PUBLIC_KEY_PLACEHOLDER' }, /exemplo/);
  bad({ ADMIN_TRUST_PROXY: undefined }, /ADMIN_TRUST_PROXY/);
  bad({ ADMIN_TRUST_PROXY: 'sim' }, /ADMIN_TRUST_PROXY/);
  bad({ ADMIN_COOKIE_SECURE: 'false' }, /COOKIE_SECURE|Secure/);
});
