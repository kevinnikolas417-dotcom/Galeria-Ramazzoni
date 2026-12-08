import { api, setCsrf } from './api.js';
import { showCatalog } from './catalog.js';
import { MESSAGES, el, messageFor } from './ui.js';

const app = document.getElementById('app');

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

async function logout() {
  await api('POST', '/api/auth/logout').catch(() => {});
  setCsrf(null);
  app.classList.remove('wide');
  showLogin();
}

async function showActive() {
  const res = await api('GET', '/api/admin/me').catch(() => null);
  if (!res) { shell(el('p', { class: 'error', text: MESSAGES.upstream_unavailable })); return; }
  if (!res.ok) { setCsrf(null); app.classList.remove('wide'); showLogin(); return; }
  showCatalog({ role: res.data.role, onLogout: logout, onSessionLost: () => { setCsrf(null); app.classList.remove('wide'); showLogin(); } });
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
