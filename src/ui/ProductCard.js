import { formatCentsToBRL } from '../utils/Formatters.js';

/**
 * Construtor compartilhado e seguro (zero innerHTML) dos seletores de variante
 * e ações comerciais para Desktop Card, BottomSheet, Detalhes e Catálogo.
 */
export function buildVariantControlsDOM({
  product,
  selection,
  onSelectColor,
  onSelectSize,
  onAddToBag,
  onOpenDetails,
  showDetailsButton = true,
}) {
  const fragment = document.createDocumentFragment();

  // Grupo de Cores
  const colorGroup = document.createElement('div');
  colorGroup.className = 'variant-group';

  const colorLabel = document.createElement('span');
  colorLabel.className = 'variant-label';
  const activeColorObj = product.colors.find((c) => c.id === selection.colorId);
  colorLabel.textContent = activeColorObj
    ? `Cor: ${activeColorObj.label}`
    : 'Cor: selecione uma opção';
  colorGroup.appendChild(colorLabel);

  const colorOptions = document.createElement('div');
  colorOptions.className = 'variant-options';
  colorOptions.setAttribute('role', 'group');
  colorOptions.setAttribute('aria-label', `Cores disponíveis para ${product.name}`);

  for (const color of product.colors) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch-btn';
    const isSelected = selection.colorId === color.id;
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

    const dot = document.createElement('span');
    dot.className = `color-dot color-dot-${color.id}`;
    dot.setAttribute('aria-hidden', 'true');

    const txt = document.createElement('span');
    txt.textContent = color.label;

    btn.append(dot, txt);
    btn.addEventListener('click', () => onSelectColor(color.id));
    colorOptions.appendChild(btn);
  }
  colorGroup.appendChild(colorOptions);
  fragment.appendChild(colorGroup);

  // Grupo de Tamanhos
  const sizeGroup = document.createElement('div');
  sizeGroup.className = 'variant-group';

  const sizeLabel = document.createElement('span');
  sizeLabel.className = 'variant-label';
  sizeLabel.textContent = selection.size
    ? `Tamanho selecionado: ${selection.size}`
    : 'Tamanho: obrigatório selecionar';
  sizeGroup.appendChild(sizeLabel);

  const sizeOptions = document.createElement('div');
  sizeOptions.className = 'variant-options';
  sizeOptions.setAttribute('role', 'group');
  sizeOptions.setAttribute('aria-label', `Tamanhos disponíveis para ${product.name}`);

  for (const size of product.sizes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'size-btn';
    const isSelected = selection.size === size;
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    btn.textContent = size;
    btn.addEventListener('click', () => onSelectSize(size));
    sizeOptions.appendChild(btn);
  }
  sizeGroup.appendChild(sizeOptions);
  fragment.appendChild(sizeGroup);

  // Feedback de validação / adição
  const feedbackEl = document.createElement('p');
  feedbackEl.className = 'feedback-msg';
  feedbackEl.setAttribute('role', 'status');
  if (selection.feedbackMessage) {
    feedbackEl.textContent = selection.feedbackMessage;
    feedbackEl.classList.add(selection.feedbackType === 'error' ? 'is-error' : 'is-success');
  }
  fragment.appendChild(feedbackEl);

  // Botões de ação
  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn btn-gold';
  addBtn.textContent = 'Adicionar à sacola';
  addBtn.addEventListener('click', () => onAddToBag());
  actions.appendChild(addBtn);

  if (showDetailsButton && typeof onOpenDetails === 'function') {
    const detailsBtn = document.createElement('button');
    detailsBtn.type = 'button';
    detailsBtn.className = 'btn btn-ghost';
    detailsBtn.textContent = 'Ver detalhes e medidas';
    detailsBtn.addEventListener('click', () => onOpenDetails(product.id));
    actions.appendChild(detailsBtn);
  }

  fragment.appendChild(actions);
  return fragment;
}

export class ProductCard {
  constructor({
    container,
    getSelection,
    onUpdateSelection,
    onAddToBag,
    onOpenDetails,
  }) {
    this.container = container;
    this.getSelection = getSelection;
    this.onUpdateSelection = onUpdateSelection;
    this.onAddToBag = onAddToBag;
    this.onOpenDetails = onOpenDetails;
    this.currentProduct = null;
  }

  showProduct(product) {
    this.currentProduct = product;
    if (!this.container) return;

    if (!product) {
      this.container.hidden = true;
      this.container.replaceChildren();
      return;
    }

    this.container.hidden = false;
    // Posiciona o card do lado oposto ao quadro 3D para jamais cobrir a peça
    this.container.classList.toggle('is-docked-left', product.gallerySide === 'right');
    this.render();
  }

  render() {
    const product = this.currentProduct;
    if (!this.container || !product) return;

    this.container.replaceChildren();
    const selection = this.getSelection(product);

    const card = document.createElement('article');
    card.className = 'product-card';

    if (product.provisionalBadge) {
      const badge = document.createElement('span');
      badge.className = 'provisional-pill';
      badge.textContent = product.provisionalBadge;
      card.appendChild(badge);
    }

    const kicker = document.createElement('div');
    kicker.className = 'product-card-kicker';
    kicker.textContent = `EXPOSIÇÃO ${product.stationCode} · ${product.availabilityLabel}`;
    card.appendChild(kicker);

    const title = document.createElement('h2');
    title.className = 'product-card-title';
    title.textContent = product.name;
    card.appendChild(title);

    const priceRow = document.createElement('div');
    priceRow.className = 'product-card-price-row';

    const priceEl = document.createElement('span');
    priceEl.className = 'product-card-price';
    priceEl.textContent = formatCentsToBRL(product.priceCents);

    const priceNote = document.createElement('span');
    priceNote.className = 'product-card-price-note';
    priceNote.textContent = product.isProvisionalPrice ? '(valor demonstrativo)' : '';

    priceRow.append(priceEl, priceNote);
    card.appendChild(priceRow);

    const desc = document.createElement('p');
    desc.className = 'product-card-desc';
    desc.textContent = product.shortDescription;
    card.appendChild(desc);

    const controls = buildVariantControlsDOM({
      product,
      selection,
      onSelectColor: (colorId) => {
        this.onUpdateSelection(product.id, { colorId, feedbackMessage: null });
        this.render();
      },
      onSelectSize: (size) => {
        this.onUpdateSelection(product.id, { size, feedbackMessage: null });
        this.render();
      },
      onAddToBag: () => {
        this.onAddToBag(product.id);
        this.render();
      },
      onOpenDetails: this.onOpenDetails,
    });

    card.appendChild(controls);
    this.container.appendChild(card);
  }
}
