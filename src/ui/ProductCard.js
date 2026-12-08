import { getVariantForSelection } from '../data/products.js';
import { formatCentsToBRL } from '../utils/Formatters.js';
import { buildVariantSelectorDOM } from './product/VariantSelector.js';

export function buildCardCommercialControlsDOM({
  product,
  selection,
  onSelectColor,
  onSelectSize,
  onAddToBag,
  onOpenDetails,
}) {
  const fragment = document.createDocumentFragment();

  const variantDom = buildVariantSelectorDOM({
    product,
    selection,
    onSelectColor,
    onSelectSize,
    theme: 'dark',
  });
  fragment.appendChild(variantDom);

  const feedbackEl = document.createElement('p');
  feedbackEl.className = 'feedback-msg';
  feedbackEl.setAttribute('role', 'status');
  if (selection.feedbackMessage) {
    feedbackEl.textContent = selection.feedbackMessage;
    feedbackEl.classList.add(
      selection.feedbackType === 'error' ? 'is-error' : 'is-success'
    );
  }
  fragment.appendChild(feedbackEl);

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const detailsBtn = document.createElement('button');
  detailsBtn.type = 'button';
  detailsBtn.className = 'btn btn-ghost';
  detailsBtn.textContent = 'Ver detalhes';
  detailsBtn.addEventListener('click', () => onOpenDetails(product.id, detailsBtn));

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn btn-gold';
  addBtn.textContent = 'Adicionar à sacola';
  addBtn.addEventListener('click', () => onAddToBag(product.id));

  actions.append(addBtn, detailsBtn);
  fragment.appendChild(actions);

  return fragment;
}

export class ProductCard {
  constructor({
    container,
    productSelection,
    onAddToBag,
    onOpenDetails,
  }) {
    this.container = container;
    this.productSelection = productSelection;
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
    this.container.classList.toggle('is-docked-left', product.gallerySide === 'right');
    this.render();
  }

  render() {
    const product = this.currentProduct;
    if (!this.container || !product) return;

    this.container.replaceChildren();
    const selection = this.productSelection.get(product);
    const variant = selection.size
      ? getVariantForSelection(product, selection.colorId, selection.size)
      : null;
    const priceCents =
      variant && Number.isInteger(variant.priceCents)
        ? variant.priceCents
        : product.priceCents;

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
    priceEl.textContent = formatCentsToBRL(priceCents);

    const priceNote = document.createElement('span');
    priceNote.className = 'product-card-price-note';
    priceNote.textContent = product.isProvisionalPrice ? '(demonstrativo)' : '';

    priceRow.append(priceEl, priceNote);
    card.appendChild(priceRow);

    const desc = document.createElement('p');
    desc.className = 'product-card-desc';
    desc.textContent = product.shortDescription;
    card.appendChild(desc);

    const controls = buildCardCommercialControlsDOM({
      product,
      selection,
      onSelectColor: (colorId) => this.productSelection.selectColor(product.id, colorId),
      onSelectSize: (size) => this.productSelection.selectSize(product.id, size),
      onAddToBag: (id) => this.onAddToBag(id),
      onOpenDetails: (id, btnEl) => this.onOpenDetails(id, btnEl),
    });

    card.appendChild(controls);
    this.container.appendChild(card);
  }
}
