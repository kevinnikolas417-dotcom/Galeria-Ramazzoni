import { api, setCsrf } from './api.js';

const app = document.getElementById('app');

const MESSAGES = {
  invalid_credentials: 'E-mail ou senha inválidos, ou acesso não autorizado.',
  invalid_code: 'Código inválido. Confira o aplicativo autenticador.',
  invalid_request: 'Confira os campos informados.',
  rate_limited: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
  upstream_unavailable: 'Serviço indisponível no momento. Tente novamente.',
  csrf_failed: 'Sessão inválida. Recarregue a página.',
  origin_not_allowed: 'Origem não permitida.',
  forbidden: 'Acesso negado.',
  unauthenticated: 'Sessão expirada. Entre novamente.',
};
const messageFor = (res) => MESSAGES[res.data?.error] ?? 'Não foi possível concluir. Tente novamente.';

// Construção de DOM somente com createElement/textContent (nunca innerHTML).
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

function shell(...content) {
  app.replaceChildren(el('h1', { class: 'brand', text: 'RAMAZZONI ' }, el('span', { text: 'Administração' })), ...content);
}

function field(id, label, attrs) {
  return [el('label', { for: id, text: label }), el('input', { id, name: id, ...attrs })];
}

async function submit(form, button, errorBox, action) {
  errorBox.textContent = '';
  button.disabled = true;
  try {
    await action();
  } catch {
    errorBox.textContent = MESSAGES.upstream_unavailable;
  } finally {
    button.disabled = false;
  }
}

function showLogin() {
  const error = el('p', { class: 'error', role: 'alert' });
  const button = el('button', { type: 'submit', text: 'Entrar' });
  const form = el('form', { novalidate: '' },
    ...field('email', 'E-mail', { type: 'email', autocomplete: 'username', required: '', maxlength: '254' }),
    ...field('password', 'Senha', { type: 'password', autocomplete: 'current-password', required: '', maxlength: '256' }),
    error, button);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    submit(form, button, error, async () => {
      const res = await api('POST', '/api/auth/login', { email: form.email.value, password: form.password.value });
      form.password.value = '';
      if (!res.ok) { error.textContent = messageFor(res); return; }
      setCsrf(res.data.csrfToken);
      route(res.data.stage);
    });
  });
  shell(el('h2', { text: 'Entrar' }), form);
  form.email.focus();
}

function codeForm(onDone, intro) {
  const error = el('p', { class: 'error', role: 'alert' });
  const button = el('button', { type: 'submit', text: 'Confirmar' });
  const form = el('form', { novalidate: '' },
    ...field('code', 'Código de 6 dígitos', { inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxlength: '6', required: '' }),
    error, button);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    submit(form, button, error, async () => {
      const res = await api('POST', '/api/auth/mfa/verify', { code: form.code.value.trim() });
      form.code.value = '';
      if (!res.ok) { error.textContent = messageFor(res); return; }
      setCsrf(res.data.csrfToken);
      onDone();
    });
  });
  return { form, intro };
}

function showChallenge() {
  const { form } = codeForm(() => route('active'));
  shell(el('h2', { text: 'Verificação em duas etapas' }), el('p', { class: 'muted', text: 'Informe o código do seu aplicativo autenticador.' }), form);
  form.code.focus();
}

async function showEnroll() {
  const res = await api('POST', '/api/auth/mfa/enroll', {});
  if (!res.ok) { shell(el('p', { class: 'error', text: messageFor(res) })); return; }
  const { form } = codeForm(() => route('active'));
  const nodes = [
    el('h2', { text: 'Ativar verificação em duas etapas' }),
    el('p', { class: 'muted', text: 'Leia o QR code no aplicativo autenticador (ou digite a chave) e informe o código gerado.' }),
  ];
  // Só aceita imagem SVG em data: URI vinda do servidor.
  if (typeof res.data.qrCode === 'string' && res.data.qrCode.startsWith('data:image/svg+xml')) {
    nodes.push(el('img', { class: 'qr', alt: 'QR code para o aplicativo autenticador', src: res.data.qrCode }));
  }
  if (typeof res.data.secret === 'string') nodes.push(el('p', { class: 'muted', text: 'Chave manual:' }), el('code', { text: res.data.secret }));
  shell(...nodes, form);
  form.code.focus();
}

function showActive() {
  const error = el('p', { class: 'error', role: 'alert' });
  const out = el('button', { type: 'button', text: 'Sair' });
  out.addEventListener('click', async () => {
    out.disabled = true;
    await api('POST', '/api/auth/logout').catch(() => {});
    setCsrf(null);
    showLogin();
  });
  shell(el('h2', { text: 'Sessão ativa' }), el('p', { class: 'muted', text: 'Autenticação em duas etapas concluída. Os módulos do painel chegam nas próximas fases.' }), error, out);
  api('GET', '/api/admin/me').then((r) => {
    if (r.status === 401 || r.status === 403) { setCsrf(null); showLogin(); }
  }).catch(() => { error.textContent = MESSAGES.upstream_unavailable; });
}

function route(stage) {
  if (stage === 'mfa_challenge') return showChallenge();
  if (stage === 'mfa_enroll') return showEnroll();
  if (stage === 'active') return showActive();
  return showLogin();
}

(async () => {
  try {
    const res = await api('GET', '/api/auth/session');
    if (res.ok && res.data?.authenticated) {
      setCsrf(res.data.csrfToken);
      route(res.data.stage);
    } else {
      showLogin();
    }
  } catch {
    shell(el('p', { class: 'error', text: MESSAGES.upstream_unavailable }));
  }
})();
