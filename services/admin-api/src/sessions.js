import { createHash, randomBytes } from 'node:crypto';

// Sessões do BFF: tokens do Supabase ficam SOMENTE aqui (memória do servidor); o navegador recebe
// apenas um identificador opaco em cookie HttpOnly. O mapa é indexado pelo hash do identificador,
// então um despejo de memória/log das chaves não revela cookies utilizáveis.
//
// LIMITAÇÃO (fase 3): memória de processo — reiniciar o servidor encerra todas as sessões e não há
// compartilhamento entre instâncias. Persistência (ex.: tabela `admin_sessions` privada) fica para
// quando a hospedagem for definida.

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

function keyOf(id) {
  return createHash('sha256').update(id).digest('hex');
}

export class SessionStore {
  constructor({ idleMs, maxMs, now = Date.now }) {
    this.idleMs = idleMs;
    this.maxMs = maxMs;
    this.now = now;
    this.map = new Map();
  }

  create(data) {
    const id = randomToken(32);
    const t = this.now();
    this.map.set(keyOf(id), { ...data, createdAt: t, lastSeen: t });
    return id;
  }

  get(id) {
    if (typeof id !== 'string' || id.length < 20 || id.length > 100) return null;
    const k = keyOf(id);
    const s = this.map.get(k);
    if (!s) return null;
    const t = this.now();
    if (t - s.lastSeen > this.idleMs || t - s.createdAt > this.maxMs) {
      this.map.delete(k);
      return null;
    }
    s.lastSeen = t;
    return s;
  }

  // Troca o identificador mantendo os dados (rotação após login/MFA contra fixação de sessão).
  rotate(id) {
    const k = keyOf(id);
    const s = this.map.get(k);
    if (!s) return null;
    this.map.delete(k);
    const newId = randomToken(32);
    this.map.set(keyOf(newId), s);
    return newId;
  }

  destroy(id) {
    if (typeof id === 'string') this.map.delete(keyOf(id));
  }

  destroyByUser(userId) {
    for (const [k, s] of this.map) if (s.userId === userId) this.map.delete(k);
  }

  sweep() {
    const t = this.now();
    for (const [k, s] of this.map) {
      if (t - s.lastSeen > this.idleMs || t - s.createdAt > this.maxMs) this.map.delete(k);
    }
  }

  get size() {
    return this.map.size;
  }
}
