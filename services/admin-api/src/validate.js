import { HttpError } from './http.js';

// Validação de entrada por lista branca: campo desconhecido é recusado (anti mass-assignment) e cada
// campo é normalizado. O banco revalida tudo (CHECK/RLS/GRANT); aqui só damos erro claro e barramos cedo.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SKU_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
const SWATCH_RE = /^#[0-9A-Fa-f]{6}$/;
const KEY_RE = /^[a-z][A-Za-z0-9]{0,31}$/;
// Sem caracteres de controle (exceto quebra de linha/tab nos textos longos).
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function isUuid(v) {
  return typeof v === 'string' && UUID_RE.test(v);
}
export function requireUuid(v, field = 'id') {
  if (!isUuid(v)) throw new HttpError(400, 'invalid_id', [field]);
  return v.toLowerCase();
}

const fail = () => { throw new Error('invalid'); };

export const t = {
  str: ({ min = 0, max, re, nullable = false, multiline = false, emptyToNull = false } = {}) => (v) => {
    if (v === null) return nullable ? null : fail();
    if (typeof v !== 'string') fail();
    const s = v.trim();
    if (CONTROL_RE.test(s) || (!multiline && /[\r\n\t]/.test(s))) fail();
    if (nullable && emptyToNull && s === '') return null;
    if (s.length < min || s.length > max) fail();
    if (re && !re.test(s)) fail();
    return s;
  },
  uuid: ({ nullable = false } = {}) => (v) => {
    if (v === null) return nullable ? null : fail();
    return isUuid(v) ? v.toLowerCase() : fail();
  },
  int: ({ min, max, nullable = false, nonZero = false } = {}) => (v) => {
    if (v === null) return nullable ? null : fail();
    if (!Number.isSafeInteger(v) || v < min || v > max || (nonZero && v === 0)) fail();
    return v;
  },
  bool: () => (v) => (typeof v === 'boolean' ? v : fail()),
  oneOf: (values) => (v) => (values.includes(v) ? v : fail()),
  strArray: ({ maxItems, maxLen }) => (v) => {
    if (!Array.isArray(v) || v.length > maxItems) fail();
    return v.map((x) => t.str({ min: 1, max: maxLen })(x));
  },
  sizeGuide: () => (v) => {
    if (v === null || typeof v !== 'object' || Array.isArray(v)) fail();
    if (Object.keys(v).some((k) => k !== 'columns' && k !== 'rows')) fail();
    const { columns, rows } = v;
    if (!Array.isArray(columns) || columns.length < 1 || columns.length > 8) fail();
    if (!Array.isArray(rows) || rows.length > 20) fail();
    const cols = columns.map((c) => {
      if (c === null || typeof c !== 'object' || Array.isArray(c)) fail();
      if (Object.keys(c).some((k) => k !== 'key' && k !== 'label')) fail();
      return { key: t.str({ min: 1, max: 32, re: KEY_RE })(c.key), label: t.str({ min: 1, max: 40 })(c.label) };
    });
    const keys = cols.map((c) => c.key);
    if (new Set(keys).size !== keys.length) fail();
    const outRows = rows.map((r) => {
      if (r === null || typeof r !== 'object' || Array.isArray(r)) fail();
      if (Object.keys(r).some((k) => !keys.includes(k))) fail();
      return Object.fromEntries(keys.map((k) => [k, t.str({ min: 1, max: 40 })(r[k])]));
    });
    return { columns: cols, rows: outRows };
  },
};

export const patterns = { SLUG_RE, SKU_RE, SWATCH_RE };

// spec: { campoJson: validador }. required: campos obrigatórios. Devolve só campos presentes e válidos.
export function parseBody(body, spec, { required = [], atLeastOne = false } = {}) {
  const bad = [];
  const out = {};
  for (const k of Object.keys(body)) if (!Object.hasOwn(spec, k)) bad.push(k);
  for (const k of required) if (!Object.hasOwn(body, k)) bad.push(k);
  for (const [k, fn] of Object.entries(spec)) {
    if (!Object.hasOwn(body, k)) continue;
    try {
      out[k] = fn(body[k]);
    } catch {
      bad.push(k);
    }
  }
  if (bad.length || (atLeastOne && Object.keys(out).length === 0)) {
    throw new HttpError(422, 'validation_failed', bad.length ? [...new Set(bad)] : ['body']);
  }
  return out;
}
