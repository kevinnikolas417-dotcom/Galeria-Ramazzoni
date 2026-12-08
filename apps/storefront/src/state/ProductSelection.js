import {
  PRODUCTS,
  getMediaListForColor,
  getProductById,
  getVariantForSelection,
} from '../data/products.js';

/**
 * Estado compartilhado de seleção de variante e mídia ativa por produto.
 * Sincroniza Galeria 3D, ProductCard, BottomSheet, Product Experience e FallbackCatalog.
 */
export class ProductSelection {
  constructor() {
    this.map = new Map();
    this.listeners = new Set();

    for (const product of PRODUCTS) {
      const initialColorId = product.colors[0]?.id || null;
      this.map.set(product.id, {
        colorId: initialColorId,
        size: null,
        activeMediaIndex: 0,
        feedbackMessage: null,
        feedbackType: null,
      });
    }
  }

  get(productOrId) {
    const product =
      typeof productOrId === 'string' ? getProductById(productOrId) : productOrId;
    if (!product) {
      return {
        colorId: null,
        size: null,
        activeMediaIndex: 0,
        feedbackMessage: null,
        feedbackType: null,
      };
    }

    const stored = this.map.get(product.id);
    if (!stored) {
      const fallback = {
        colorId: product.colors[0]?.id || null,
        size: null,
        activeMediaIndex: 0,
        feedbackMessage: null,
        feedbackType: null,
      };
      this.map.set(product.id, fallback);
      return { ...fallback };
    }
    return { ...stored };
  }

  selectColor(productId, nextColorId) {
    const product = getProductById(productId);
    if (!product) return;

    const validColor = product.colors.find((c) => c.id === nextColorId);
    if (!validColor) return;

    const current = this.get(product);
    if (current.colorId === nextColorId) return;

    // Preserva o mesmo papel fotográfico (role) se existir na nova cor; caso contrário volta para 0
    const prevMediaList = getMediaListForColor(product, current.colorId);
    const prevRole = prevMediaList[current.activeMediaIndex]?.role || null;
    const nextMediaList = getMediaListForColor(product, nextColorId);

    let nextMediaIndex = 0;
    if (prevRole) {
      const foundIdx = nextMediaList.findIndex((m) => m.role === prevRole);
      if (foundIdx >= 0) {
        nextMediaIndex = foundIdx;
      }
    }

    let nextSize = current.size;
    let feedbackMessage = null;
    let feedbackType = null;

    if (nextSize) {
      const variant = getVariantForSelection(product, nextColorId, nextSize);
      if (!variant || variant.availability === 'unavailable') {
        feedbackMessage = `O tamanho ${nextSize} está indisponível em ${validColor.label}. Selecione outro tamanho.`;
        feedbackType = 'error';
        nextSize = null;
      }
    }

    const updated = {
      ...current,
      colorId: nextColorId,
      size: nextSize,
      activeMediaIndex: nextMediaIndex,
      feedbackMessage,
      feedbackType,
    };

    this.map.set(productId, updated);
    this.emit(productId, updated, 'color');
  }

  selectSize(productId, nextSize) {
    const product = getProductById(productId);
    if (!product) return;

    const current = this.get(product);
    const variant = getVariantForSelection(product, current.colorId, nextSize);
    if (!variant || variant.availability === 'unavailable') {
      const updatedErr = {
        ...current,
        feedbackMessage: `Tamanho ${nextSize} indisponível nesta cor.`,
        feedbackType: 'error',
      };
      this.map.set(productId, updatedErr);
      this.emit(productId, updatedErr, 'feedback');
      return;
    }

    const updated = {
      ...current,
      size: nextSize,
      feedbackMessage: null,
      feedbackType: null,
    };
    this.map.set(productId, updated);
    this.emit(productId, updated, 'size');
  }

  setActiveMediaIndex(productId, index) {
    const product = getProductById(productId);
    if (!product) return;
    const current = this.get(product);
    const mediaList = getMediaListForColor(product, current.colorId);
    const maxIdx = Math.max(0, mediaList.length - 1);
    const clamped = Math.max(0, Math.min(maxIdx, index));

    if (current.activeMediaIndex === clamped) return;

    const updated = {
      ...current,
      activeMediaIndex: clamped,
    };
    this.map.set(productId, updated);
    this.emit(productId, updated, 'media');
  }

  setFeedback(productId, feedbackMessage, feedbackType = 'error') {
    const product = getProductById(productId);
    if (!product) return;
    const current = this.get(product);
    const updated = {
      ...current,
      feedbackMessage,
      feedbackType,
    };
    this.map.set(productId, updated);
    this.emit(productId, updated, 'feedback');
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(productId, selectionSnapshot, reason) {
    for (const listener of this.listeners) {
      listener({ productId, selection: { ...selectionSnapshot }, reason });
    }
  }
}
