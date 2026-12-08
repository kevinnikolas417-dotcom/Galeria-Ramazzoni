// Limitador de janela deslizante em memória (por chave). Suficiente para uma instância; com várias
// instâncias é preciso um armazenamento compartilhado (pendência registrada na documentação).

const MAX_KEYS = 20_000;

export class RateLimiter {
  constructor({ now = Date.now } = {}) {
    this.now = now;
    this.hits = new Map();
  }

  // Registra uma tentativa; devolve { ok } ou { ok:false, retryAfterSec }.
  hit(key, limit, windowMs) {
    const t = this.now();
    const fresh = (this.hits.get(key) ?? []).filter((x) => t - x < windowMs);
    if (fresh.length >= limit) {
      this.hits.set(key, fresh);
      const retryAfterSec = Math.max(1, Math.ceil((fresh[0] + windowMs - t) / 1000));
      return { ok: false, retryAfterSec };
    }
    fresh.push(t);
    this.hits.set(key, fresh);
    if (this.hits.size > MAX_KEYS) this.#prune(windowMs);
    return { ok: true };
  }

  reset(key) {
    this.hits.delete(key);
  }

  #prune(windowMs) {
    const t = this.now();
    for (const [k, arr] of this.hits) {
      if (arr.length === 0 || t - arr[arr.length - 1] >= windowMs) this.hits.delete(k);
    }
  }
}
