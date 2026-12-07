import { getProductById } from '../data/products.js';
import { formatCentsToBRL } from '../utils/Formatters.js';
import { validateExternalUrl } from '../utils/Validation.js';
import { buildVariantControlsDOM } from './ProductCard.js';

export class ProductDetails {
  constructor({
    container,
    getSelection,
    onUpdateSelection,
    onAddToBag,
    onOpenStateChange,
  }) {
    this.container = container;
    this.getSelection = getSelection;
    this.onUpdateSelection = onUpdateSelection;
    this.onAddToBag = onAddToBag;
    this.onOpenStateChange = onOpenStateChange;

    this.activeProductId = null;
    this.returnFocusEl = null;

    this.handleKeyDown = (event) => {
      if (event.key === 'Escape' && this.isOpen()) {
        event.preventDefault();
        this.close();
      }
    };
    window.addEventListener('keydown', this.handleKeyDown);
  }

  isOpen() {
    return Boolean(this.activeProductId);
  }

  open(productId) {
    const product = getProductById(productId);
    if (!product) return;

    this.returnFocusEl = document.activeElement;
    this.activeProductId = productId;
    if (typeof this.onOpenStateChange === 'function') {
      this.onOpenStateChange(true);
    }
    this.render(true);
  }

  close() {
    if (!this.activeProductId) return;
    this.activeProductId = null;
    if (this.container) {
      this.container.replaceChildren();
    }
    if (typeof this.onOpenStateChange === 'function') {
      this.onOpenStateChange(false);
    }
    if (this.returnFocusEl && typeof this.returnFocusEl.focus === 'function') {
      this.returnFocusEl.focus();
    }
  }

  render(focusCloseButton = false) {
    if (!this.container || !this.activeProductId) return;
    const product = getProductById(this.activeProductId);
    if (!product) return;

    this.container.replaceChildren();
    const selection = this.getSelection(product);

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        this.close();
      }
    });

    const dialog = document.createElement('div');
    dialog.className = 'modal-panel';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'details-modal-title');

    // Cabeçalho
    const header = document.createElement('div');
    header.className = 'modal-header';

    const title = document.createElement('h2');
    title.id = 'details-modal-title';
    title.className = 'modal-title';
    title.textContent = product.name;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close-btn';
    closeBtn.textContent = 'Fechar';
    closeBtn.setAttribute('aria-label', `Fechar detalhes de ${product.name}`);
    closeBtn.addEventListener('click', () => this.close());

    header.append(title, closeBtn);

    // Corpo rolável
    const body = document.createElement('div');
    body.className = 'modal-body';

    if (product.provisionalBadge) {
      const badge = document.createElement('span');
      badge.className = 'provisional-pill';
      badge.textContent = product.provisionalBadge;
      body.appendChild(badge);
    }

    for (const imgData of product.images) {
      const mediaWrap = document.createElement('div');
      mediaWrap.className = 'details-media';

      const img = document.createElement('img');
      img.src = imgData.src;
      img.alt = imgData.alt;
      img.loading = 'lazy';
      mediaWrap.appendChild(img);
      body.appendChild(mediaWrap);
    }

    const priceRow = document.createElement('div');
    priceRow.className = 'product-card-price-row';

    const priceEl = document.createElement('span');
    priceEl.className = 'product-card-price';
    priceEl.textContent = formatCentsToBRL(product.priceCents);

    const priceNote = document.createElement('span');
    priceNote.className = 'product-card-price-note';
    priceNote.textContent = product.isProvisionalPrice
      ? 'Valor demonstrativo (aguardando tabela oficial)'
      : '';

    priceRow.append(priceEl, priceNote);
    body.appendChild(priceRow);

    const fullDesc = document.createElement('p');
    fullDesc.className = 'product-card-desc';
    fullDesc.textContent = product.description;
    body.appendChild(fullDesc);

    const controls = buildVariantControlsDOM({
      product,
      selection,
      showDetailsButton: false,
      onSelectColor: (colorId) => {
        this.onUpdateSelection(product.id, { colorId, feedbackMessage: null });
        this.render(false);
      },
      onSelectSize: (size) => {
        this.onUpdateSelection(product.id, { size, feedbackMessage: null });
        this.render(false);
      },
      onAddToBag: () => {
        this.onAddToBag(product.id);
        this.render(false);
      },
    });
    body.appendChild(controls);

    // Metadados: SKU, Composição e Origem
    const metaList = document.createElement('div');
    metaList.className = 'details-meta-list';

    const metaEntries = [
      ['Referência base', product.sku],
      ['Composição', product.composition],
      ['Origem', product.origin],
      ['Status comercial', product.availabilityLabel],
    ];

    for (const [label, value] of metaEntries) {
      const row = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = `${label}: `;
      const span = document.createElement('span');
      span.textContent = value;
      row.append(strong, span);
      metaList.appendChild(row);
    }
    body.appendChild(metaList);

    // Guia de Medidas
    const guideHeading = document.createElement('h3');
    guideHeading.className = 'variant-label';
    guideHeading.textContent = 'Guia de medidas (cm)';
    body.appendChild(guideHeading);

    const table = document.createElement('table');
    table.className = 'size-table';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const col of ['Tamanho', 'Tórax/Busto', 'Comprimento', 'Manga/Cintura']) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = col;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const rowData of product.sizeGuide) {
      const tr = document.createElement('tr');
      for (const cell of [rowData.size, rowData.chestCm, rowData.lengthCm, rowData.sleeveCm]) {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    body.appendChild(table);

    // Links externos comerciais (somente se aprovados e validados via HTTPS allowlist)
    if (Array.isArray(product.approvedLinks) && product.approvedLinks.length > 0) {
      const linksWrap = document.createElement('div');
      linksWrap.className = 'card-actions';
      for (const linkItem of product.approvedLinks) {
        const check = validateExternalUrl(linkItem.url);
        if (!check.valid) continue;

        const anchor = document.createElement('a');
        anchor.href = check.url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.className = 'btn btn-ghost';
        anchor.textContent = linkItem.label || 'Canal Oficial';
        linksWrap.appendChild(anchor);
      }
      body.appendChild(linksWrap);
    }

    dialog.append(header, body);
    backdrop.appendChild(dialog);
    this.container.appendChild(backdrop);

    if (focusCloseButton) {
      closeBtn.focus();
    }
  }

  dispose() {
    window.removeEventListener('keydown', this.handleKeyDown);
    if (this.container) {
      this.container.replaceChildren();
    }
  }
}
