// Configuração do BFF. Lê SOMENTE variáveis de ambiente; nenhum segredo é fixado no código.
// A fase 3 usa apenas a chave PUBLICÁVEL do Supabase (nunca a secret/service_role).

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

function required(env, key) {
  const value = env[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Variável de ambiente obrigatória ausente: ${key}`);
  }
  return value.trim();
}

function integer(env, key, fallback, { min = 1, max = 1_000_000 } = {}) {
  const raw = env[key];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`Valor inválido para ${key}: esperado inteiro entre ${min} e ${max}`);
  }
  return n;
}

export function loadConfig(env = process.env) {
  const supabaseUrl = new URL(required(env, 'SUPABASE_URL'));
  // Credenciais só trafegam em claro para loopback (desenvolvimento).
  if (supabaseUrl.protocol !== 'https:' && !LOOPBACK.has(supabaseUrl.hostname)) {
    throw new Error('SUPABASE_URL deve usar https (http só é aceito em localhost).');
  }

  const adminOrigin = new URL(required(env, 'ADMIN_ORIGIN'));
  if (adminOrigin.protocol !== 'https:' && !LOOPBACK.has(adminOrigin.hostname)) {
    throw new Error('ADMIN_ORIGIN deve usar https (http só é aceito em localhost).');
  }

  const secureByOrigin = adminOrigin.protocol === 'https:';
  const cookieSecure = env.ADMIN_COOKIE_SECURE ? env.ADMIN_COOKIE_SECURE === 'true' : secureByOrigin;
  if (secureByOrigin && !cookieSecure) {
    throw new Error('Com ADMIN_ORIGIN https, o cookie de sessão deve ser Secure.');
  }

  return Object.freeze({
    host: env.ADMIN_API_HOST || '127.0.0.1',
    port: integer(env, 'ADMIN_API_PORT', 3001, { min: 1, max: 65535 }),
    supabaseUrl: supabaseUrl.origin,
    publishableKey: required(env, 'SUPABASE_PUBLISHABLE_KEY'),
    adminOrigin: adminOrigin.origin,
    cookieSecure,
    // Prefixo __Host- exige Secure + Path=/ + sem Domain: só em produção/HTTPS.
    cookieName: cookieSecure ? '__Host-rmz_sid' : 'rmz_sid',
    trustProxy: env.ADMIN_TRUST_PROXY === 'true',
    // ADMIN_SECURITY §7.7 (parâmetros iniciais a homologar): 30 min de inatividade, 8 h de duração máxima.
    idleMs: integer(env, 'ADMIN_SESSION_IDLE_MS', 30 * 60_000, { min: 1000 }),
    maxMs: integer(env, 'ADMIN_SESSION_MAX_MS', 8 * 3_600_000, { min: 1000 }),
    refreshSkewMs: 60_000,
    upstreamTimeoutMs: integer(env, 'ADMIN_UPSTREAM_TIMEOUT_MS', 8000, { min: 100 }),
    limits: Object.freeze({
      windowMs: integer(env, 'ADMIN_RL_WINDOW_MS', 15 * 60_000, { min: 1000 }),
      loginPerIp: integer(env, 'ADMIN_RL_LOGIN_IP', 30),
      loginPerAccount: integer(env, 'ADMIN_RL_LOGIN_ACCOUNT', 5),
      mfaPerSession: integer(env, 'ADMIN_RL_MFA_SESSION', 5),
      mfaPerUser: integer(env, 'ADMIN_RL_MFA_USER', 10),
      uploadPerUser: integer(env, 'ADMIN_RL_UPLOAD_USER', 60),
      publishPerUser: integer(env, 'ADMIN_RL_PUBLISH_USER', 60),
    }),
  });
}
