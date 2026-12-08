import {
  getExhibitionMediaForColor,
  getProductById,
  getVariantForSelection,
} from '../data/products.js';
import {
  MAX_BAG_ITEMS,
  MAX_QUANTITY_PER_ITEM,
  canFitInStorage,
  isPositiveInteger,
  safeParseStorageJSON,
  validateProductSelection,
} from '../utils/Validation.js';

const STORAGE_KEY = 'ramazzoni_gallery_bag_v1';
const SCHEMA_VERSION = 1;

export class BagStore {
  constructor() {
    this.items = [];
    this.listeners = new Set();
    this.recoveredFromCorruption = false;
    this.load();
  }

  load() {
    let raw = null;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return;
    }

    if (!raw) return;

    const parsed = safeParseStorageJSON(raw);
    if (!parsed.ok || parsed.data.version !== SCHEMA_VERSION || !Array.isArray(parsed.data.items)) {
      this.resetCorruptedStorage();
      return;
    }

    const sanitized = [];
    for (const entry of parsed.data.items.slice(0, MAX_BAG_ITEMS)) {
      if (!entry || typeof entry !== 'object') {
        this.recoveredFromCorruption = true;
        continue;
      }

      const product = getProductById(entry.productId);
      const check = validateProductSelection(product, {
        colorId: entry.colorId,
        size: entry.size,
      });

      if (!check.valid || !isPositiveInteger(entry.quantity, MAX_QUANTITY_PER_ITEM)) {
        this.recoveredFromCorruption = true;
        continue;
      }

      const existing = sanitized.find((item) => item.sku === check.variant.sku);
      if (existing) {
        existing.quantity = Math.min(MAX_QUANTITY_PER_ITEM, existing.quantity + entry.quantity);
      } else {
        sanitized.push({
          ...check.variant,
          quantity: entry.quantity,
        });
      }
    }

    this.items = sanitized;
    if (this.recoveredFromCorruption) {
      this.persist();
    }
  }

  resetCorruptedStorage() {
    this.items = [];
    this.recoveredFromCorruption = true;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sem ação necessária se storage estiver bloqueado.
    }
  }

  persist() {
    try {
      const payload = JSON.stringify({
        version: SCHEMA_VERSION,
        items: this.items.map((item) => ({
          productId: item.productId,
          sku: item.sku,
          colorId: item.colorId,
          size: item.size,
          quantity: item.quantity,
        })),
      });

      if (!canFitInStorage(payload)) {
        return false;
      }
      window.localStorage.setItem(STORAGE_KEY, payload);
      return true;
    } catch {
      return false;
    }
  }

  addItem(productId, { colorId, size, quantity = 1 } = {}) {
    const product = getProductById(productId);
    const check = validateProductSelection(product, { colorId, size });
    if (!check.valid) {
      return { ok: false, error: check.error };
    }

    if (!isPositiveInteger(quantity, MAX_QUANTITY_PER_ITEM)) {
      return { ok: false, error: 'Quantidade inválida.' };
    }

    const existing = this.items.find((item) => item.sku === check.variant.sku);
    if (existing) {
      if (existing.quantity >= MAX_QUANTITY_PER_ITEM) {
        return {
          ok: false,
          error: `Limite demonstrativo de ${MAX_QUANTITY_PER_ITEM} unidades por variante atingido.`,
        };
      }
      existing.quantity = Math.min(MAX_QUANTITY_PER_ITEM, existing.quantity + quantity);
    } else {
      if (this.items.length >= MAX_BAG_ITEMS) {
        return { ok: false, error: 'Limite de variantes na sacola demonstrativa atingido.' };
      }
      this.items.push({
        ...check.variant,
        quantity,
      });
    }

    this.persist();
    this.emit();
    return {
      ok: true,
      error: null,
      item: existing || this.items[this.items.length - 1],
      product,
    };
  }

  updateQuantity(sku, nextQuantity) {
    const index = this.items.findIndex((item) => item.sku === sku);
    if (index === -1) return { ok: false, error: 'Item não localizado na sacola.' };

    if (nextQuantity === 0) {
      return this.removeItem(sku);
    }

    if (!isPositiveInteger(nextQuantity, MAX_QUANTITY_PER_ITEM)) {
      return { ok: false, error: 'Quantidade fora do intervalo permitido.' };
    }

    this.items[index].quantity = nextQuantity;
    this.persist();
    this.emit();
    return { ok: true, error: null };
  }

  removeItem(sku) {
    const before = this.items.length;
    this.items = this.items.filter((item) => item.sku !== sku);
    if (this.items.length !== before) {
      this.persist();
      this.emit();
      return { ok: true, error: null };
    }
    return { ok: false, error: 'Item não localizado.' };
  }

  clear() {
    this.items = [];
    this.persist();
    this.emit();
  }

  getDetailedSnapshot() {
    let totalItems = 0;
    let subtotalCents = 0;

    const detailedItems = [];
    for (const item of this.items) {
      const product = getProductById(item.productId);
      if (!product) continue;

      const variant = getVariantForSelection(product, item.colorId, item.size);
      const unitPriceCents =
        variant && Number.isInteger(variant.priceCents)
          ? variant.priceCents
          : product.priceCents;

      const media = getExhibitionMediaForColor(product, item.colorId);
      const lineTotalCents = Number.isInteger(unitPriceCents)
        ? unitPriceCents * item.quantity
        : 0;

      totalItems += item.quantity;
      subtotalCents += lineTotalCents;

      detailedItems.push({
        ...item,
        name: product.name,
        priceCents: unitPriceCents,
        lineTotalCents,
        isProvisionalPrice: product.isProvisionalPrice,
        image: media
          ? { src: media.thumbSrc || media.fallbackSrc, alt: media.alt }
          : null,
      });
    }

    return {
      items: detailedItems,
      totalItems,
      subtotalCents,
      recoveredFromCorruption: this.recoveredFromCorruption,
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    const snapshot = this.getDetailedSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
