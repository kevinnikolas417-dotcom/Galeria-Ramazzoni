const status = document.getElementById('api-status');

fetch('/api/health', { credentials: 'same-origin' })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
  .then((d) => {
    status.textContent = d.ok === true ? 'API: disponível.' : 'API: resposta inesperada.';
  })
  .catch(() => {
    status.textContent = 'API: indisponível.';
  });
