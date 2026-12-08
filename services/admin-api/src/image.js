import sharp from 'sharp';
import { HttpError } from './http.js';

// Validação e processamento de imagem (ADMIN_SECURITY §10, GUIA_FOTOGRAFICO §derivados).
// Nunca confia em nome nem MIME enviados: confere a assinatura e DECODIFICA com sharp. Derivados são
// sRGB, sem EXIF/GPS/ICC embutido, sem corte, sem filtro de cor e sem aumento de resolução.

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MIN_SHORT_SIDE = 480;
export const MAX_SIDE = 12_000;
const MAX_PIXELS = 60_000_000;

export const PUBLIC_WIDTHS = [240, 480, 768, 1200, 1800];
export const FALLBACK_JPEG_WIDTH = 768;
const FORMATS = { jpeg: { ext: 'jpg', mime: 'image/jpeg' }, png: { ext: 'png', mime: 'image/png' }, webp: { ext: 'webp', mime: 'image/webp' } };

export function detectFormat(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}

// Fila simples: no máximo N processamentos de imagem simultâneos (memória/CPU previsíveis).
function createGate(limit) {
  let running = 0;
  const waiting = [];
  return async (fn) => {
    if (running >= limit) await new Promise((r) => waiting.push(r));
    running += 1;
    try {
      return await fn();
    } finally {
      running -= 1;
      waiting.shift()?.();
    }
  };
}
const gate = createGate(2);
const open = (buf) => sharp(buf, { limitInputPixels: MAX_PIXELS, failOn: 'error', sequentialRead: true });

// Decodifica de verdade e devolve as dimensões já com a orientação EXIF aplicada.
export async function inspectImage(buf, declaredMime) {
  const kind = detectFormat(buf);
  if (!kind || (declaredMime && FORMATS[kind].mime !== declaredMime)) throw new HttpError(415, 'unsupported_image_type');
  let meta;
  try {
    meta = await gate(async () => {
      const m = await open(buf).metadata();
      await open(buf).stats(); // força a decodificação completa: arquivo truncado/corrompido falha aqui
      return m;
    });
  } catch {
    throw new HttpError(422, 'invalid_image');
  }
  if (meta.format !== kind || (meta.pages ?? 1) > 1) throw new HttpError(422, 'invalid_image');
  const width = meta.autoOrient?.width ?? meta.width;
  const height = meta.autoOrient?.height ?? meta.height;
  if (!width || !height) throw new HttpError(422, 'invalid_image');
  if (Math.min(width, height) < MIN_SHORT_SIDE) throw new HttpError(422, 'image_too_small', ['image']);
  if (Math.max(width, height) > MAX_SIDE) throw new HttpError(422, 'image_too_large', ['image']);
  const ratio = width / height;
  return { kind, ext: FORMATS[kind].ext, mime: FORMATS[kind].mime, width, height, nearThreeByFour: Math.abs(ratio - 0.75) <= 0.02 };
}

async function resized(buf, width, format) {
  let p = open(buf).rotate().resize({ width, withoutEnlargement: true, fit: 'inside' }).toColourspace('srgb');
  // JPEG não tem transparência: achata sobre o fundo neutro da galeria (#F1EDE5) em vez de ficar preto.
  p = format === 'jpeg' ? p.flatten({ background: '#F1EDE5' }).jpeg({ quality: 86, progressive: true }) : p.webp({ quality: 82, effort: 4 });
  const { data, info } = await gate(() => p.toBuffer({ resolveWithObject: true }));
  return { data, w: info.width, h: info.height };
}

// Miniatura e prévia PRIVADAS (apoio ao editor; nunca vão ao bucket público).
export async function makePreviews(buf) {
  const [thumb, preview] = await Promise.all([resized(buf, 240, 'webp'), resized(buf, 768, 'webp')]);
  return { thumb, preview };
}

// Derivados comerciais: WebP em várias larguras (sem ampliar) + JPEG de contingência.
export async function makePublicDerivatives(buf, sourceWidth) {
  const widths = PUBLIC_WIDTHS.filter((w) => w <= sourceWidth);
  if (!widths.length) widths.push(sourceWidth);
  const out = [];
  for (const w of widths) {
    const r = await resized(buf, w, 'webp');
    out.push({ w: r.w, h: r.h, format: 'webp', name: `w${r.w}.webp`, mime: 'image/webp', data: r.data });
  }
  const jw = Math.min(FALLBACK_JPEG_WIDTH, sourceWidth);
  const j = await resized(buf, jw, 'jpeg');
  out.push({ w: j.w, h: j.h, format: 'jpeg', name: `w${j.w}.jpg`, mime: 'image/jpeg', data: j.data });
  return out;
}
