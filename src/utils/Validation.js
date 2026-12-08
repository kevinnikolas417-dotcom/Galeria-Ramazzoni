const MAX_STORAGE_BYTES = 16 * 1024;
const MAX_QUANTITY_PER_ITEM = 20;
const MAX_BAG_ITEMS = 30;

const APPROVED_EXTERNAL_DOMAINS = Object.freeze([
  'ramazzoni.com.br',
  'www.ramazzoni.com.br',
  'mercadolivre.com.br',
  'produto.mercadolivre.com.br',
  'shopee.com.br',
  'wa.me',
]);

export function isNonEmptyString(value, maxLength = 120) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

export function isPositiveInteger(value, max = MAX_QUANTITY_PER_ITEM) {
  return Number.isInteger(value) && value >= 1 && value <= max;
}

export function isNonNegativeInteger(value, max = 100_000_000) {
  return Number.isInteger(value) && value >= 0 && value <= max;
}

export function validateExternalUrl(rawUrl, extraApprovedDomains = []) {
  if (!isNonEmptyString(rawUrl, 2048)) {
    return { valid: false, url: null, reason: 'URL vazia ou fora do limite.' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, url: null, reason: 'Formato de URL inválido.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, url: null, reason: 'Somente protocolo HTTPS é permitido.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, url: null, reason: 'Credenciais em URL não são permitidas.' };
  }

  const allowed = new Set([...APPROVED_EXTERNAL_DOMAINS, ...extraApprovedDomains]);
  const hostname = parsed.hostname.toLowerCase();

  if (!allowed.has(hostname)) {
    return { valid: false, url: null, reason: 'Domínio externo não homologado.' };
  }

  return { valid: true, url: parsed.toString(), reason: null };
}

export function validateProductSelection(product, { colorId, size } = {}) {
  if (!product || typeof product !== 'object') {
    return { valid: false, error: 'Produto não encontrado no catálogo.' };
  }

  const validColor = Array.isArray(product.colors)
    ? product.colors.find((color) => color.id === colorId)
    : null;

  if (!validColor) {
    return { valid: false, error: 'Selecione uma cor disponível.' };
  }

  const validSize = Array.isArray(product.sizes) && product.sizes.includes(size);
  if (!validSize) {
    return { valid: false, error: 'Selecione um tamanho disponível.' };
  }

  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const matchedVariant = product.variants.find(
      (v) => v.colorId === validColor.id && v.size === size
    );
    if (!matchedVariant) {
      return { valid: false, error: 'Combinação de cor e tamanho não cadastrada.' };
    }
    if (matchedVariant.availability === 'unavailable') {
      return {
        valid: false,
        error: `O tamanho ${size} não está disponível na cor ${validColor.label}.`,
      };
    }

    return {
      valid: true,
      error: null,
      variant: {
        productId: product.id,
        sku: matchedVariant.sku,
        colorId: validColor.id,
        colorLabel: validColor.label,
        size,
        priceCents: matchedVariant.priceCents,
      },
    };
  }

  const variantSku = `${product.sku}-${validColor.skuCode}-${size}`;
  return {
    valid: true,
    error: null,
    variant: {
      productId: product.id,
      sku: variantSku,
      colorId: validColor.id,
      colorLabel: validColor.label,
      size,
      priceCents: product.priceCents,
    },
  };
}

export function safeParseStorageJSON(rawString) {
  if (typeof rawString !== 'string' || rawString.length === 0) {
    return { ok: false, data: null };
  }

  if (rawString.length > MAX_STORAGE_BYTES) {
    return { ok: false, data: null };
  }

  try {
    const parsed = JSON.parse(rawString);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, data: null };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, data: null };
  }
}

export function canFitInStorage(serializedString) {
  return typeof serializedString === 'string' && serializedString.length <= MAX_STORAGE_BYTES;
}

export { MAX_BAG_ITEMS, MAX_QUANTITY_PER_ITEM, MAX_STORAGE_BYTES };
