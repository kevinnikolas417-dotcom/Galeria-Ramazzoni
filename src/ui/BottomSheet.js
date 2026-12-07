import { formatCentsToBRL } from '../utils/Formatters.js';
import { buildVariantControlsDOM } from './ProductCard.js';

export class BottomSheet {
  constructor({
    container,
    getSelection,
    onUpdateSelection,
    onAddToBag,
    onOpenDetails,
    onExpandedChange,
  }) {
    this.container = container;
    this.getSelection = getSelection;
    this.onUpdateSelection = onUpdateSelection;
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
    const selection = this.getSelection(product);

    const sheet = document.createElement('div');
    sheet.className = 'bottom-sheet';

    // Barra compacta sempre visível sem cobrir a moldura 3D centralizada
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

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'bottom-sheet-toggle';
    toggleBtn.setAttribute('aria-expanded', this.isExpanded ? 'true' : 'false');
    toggleBtn.textContent = this.isExpanded ? 'Recolher' : 'Opções';
    toggleBtn.addEventListener('click', () => {
      this.setExpanded(!this.isExpanded);
    });

    bar.append(summary, toggleBtn);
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
        onOpenDetails: (prodId) => {
          this.setExpanded(false, false);
          this.onOpenDetails(prodId);
        },
      });

      body.appendChild(controls);
      sheet.appendChild(body);
    }

    this.container.appendChild(sheet);
  }
}
