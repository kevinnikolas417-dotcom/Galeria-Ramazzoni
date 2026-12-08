// Cliente do BFF. Tokens de acesso NUNCA chegam ao navegador: só o cookie HttpOnly de sessão
// (enviado automaticamente) e o token CSRF devolvido pelo servidor, mantido apenas em memória.
let csrfToken = null;

export function setCsrf(token) {
  csrfToken = typeof token === 'string' ? token : null;
}

export async function api(method, path, body) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;
  const res = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  if (res.status !== 204) {
    try { data = await res.json(); } catch { data = null; }
  }
  return { status: res.status, ok: res.ok, data, retryAfter: res.headers.get('Retry-After') };
}
