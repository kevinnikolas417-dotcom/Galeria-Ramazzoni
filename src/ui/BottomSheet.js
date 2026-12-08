import { formatCentsToBRL } from '../utils/Formatters.js';
import { buildCardCommercialControlsDOM } from './ProductCard.js';

export class BottomSheet {
  constructor({
    container,
    productSelection,
    onAddToBag,
    onOpenDetails,
    onExpandedChange,
  }) {
    this.container = container;
    this.productSelection = productSelection;
    this.onAddToBag = onAddToBag;
    this.onOpenDetails = onOpenDetails;
    this.onExpandedChange = onExpandedChange;

    this.currentProduct = null;
    this.isExpanded = false;
  }

  showProduct(product) {
    const productChanged = this.currentProduct?.id !== product?.id;
    this.currentProduct = product;

    if (productChanged) {
      this.setExpanded(false, false);
    }

    if (!this.container) return;
    if (!product) {
      this.container.hidden = true;
      this.container.replaceChildren();
      return;
    }

    this.container.hidden = false;
    this.render();
  }

  setExpanded(nextExpanded, shouldRender = true) {
    if (this.isExpanded === nextExpanded) return;
    this.isExpanded = nextExpanded;
    if (typeof this.onExpandedChange === 'function') {
      this.onExpandedChange(this.isExpanded);
    }
    if (shouldRender) {
      this.render();
    }
  }

  render() {
    const product = this.currentProduct;
    if (!this.container || !product) return;

    this.container.replaceChildren();
    const selection = this.productSelection.get(product);

    const sheet = document.createElement('div');
    sheet.className = 'bottom-sheet';

    const bar = document.createElement('div');
    bar.className = 'bottom-sheet-bar';

    const summary = document.createElement('div');
    summary.className = 'bottom-sheet-summary';

    const title = document.createElement('h2');
    title.className = 'bottom-sheet-title';
    title.textContent = `${product.stationCode} · ${product.name}`;

    const price = document.createElement('span');
    price.className = 'bottom-sheet-price';
    price.textContent = `${formatCentsToBRL(product.priceCents)}${
      product.isProvisionalPrice ? ' · demonstrativo' : ''
    }`;

    summary.append(title, price);

    const barActions = document.createElement('div');
    barActions.className = 'bottom-sheet-bar-actions';

    // Botão direto Ver detalhes sempre acessível no mobile (PRODUCT_EXPERIENCE Seção 2.4)
    const directDetailsBtn = document.createElement('button');
    directDetailsBtn.type = 'button';
    directDetailsBtn.className = 'bottom-sheet-details-btn';
    directDetailsBtn.textContent = 'Ver detalhes';
    directDetailsBtn.addEventListener('click', () => {
      this.setExpanded(false, false);
      this.onOpenDetails(product.id, directDetailsBtn);
    });

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'bottom-sheet-toggle';
    toggleBtn.setAttribute('aria-expanded', this.isExpanded ? 'true' : 'false');
    toggleBtn.textContent = this.isExpanded ? 'Recolher' : 'Opções';
    toggleBtn.addEventListener('click', () => {
      this.setExpanded(!this.isExpanded);
    });

    barActions.append(directDetailsBtn, toggleBtn);
    bar.append(summary, barActions);
    sheet.appendChild(bar);

    if (this.isExpanded) {
      const body = document.createElement('div');
      body.className = 'bottom-sheet-body';

      if (product.provisionalBadge) {
        const badge = document.createElement('span');
        badge.className = 'provisional-pill';
        badge.textContent = product.provisionalBadge;
        body.appendChild(badge);
      }

      const desc = document.createElement('p');
      desc.className = 'product-card-desc';
      desc.textContent = product.shortDescription;
      body.appendChild(desc);

      const controls = buildCardCommercialControlsDOM({
        product,
        selection,
        onSelectColor: (colorId) => this.productSelection.selectColor(product.id, colorId),
        onSelectSize: (size) => this.productSelection.selectSize(product.id, size),
        onAddToBag: (id) => this.onAddToBag(id),
        onOpenDetails: (prodId, btnEl) => {
          this.setExpanded(false, false);
          this.onOpenDetails(prodId, btnEl);
        },
      });

      body.appendChild(controls);
      sheet.appendChild(body);
    }

    this.container.appendChild(sheet);
  }
}
