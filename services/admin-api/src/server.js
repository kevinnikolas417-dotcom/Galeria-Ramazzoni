import { createServer } from 'node:http';

// Esqueleto da Fase 1: somente localhost, apenas /api/health, sem dados nem autenticação.
const HOST = '127.0.0.1';
const PORT = Number(process.env.ADMIN_API_PORT) || 3001;

const server = createServer((req, res) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (req.method === 'GET' && req.url === '/api/health') {
    res.writeHead(200, headers);
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404, headers);
  res.end(JSON.stringify({ error: 'not_found' }));
});

server.listen(PORT, HOST, () => {
  console.log(`admin-api (esqueleto) em http://${HOST}:${PORT}`);
});
