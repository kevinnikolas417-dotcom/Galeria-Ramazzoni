import { BRAND_INFO, PRODUCTS, STATIONS } from '../data/products.js';
import { formatCentsToBRL } from '../utils/Formatters.js';
import { buildVariantControlsDOM } from './ProductCard.js';

export class FallbackCatalog {
  constructor({
    container,
    getSelection,
    onUpdateSelection,
    onAddToBag,
    onOpenDetails,
    onReturnTo3D,
  }) {
    this.container = container;
    this.getSelection = getSelection;
    this.onUpdateSelection = onUpdateSelection;
    this.onAddToBag = onAddToBag;
    this.onOpenDetails = onOpenDetails;
    this.onReturnTo3D = onReturnTo3D;

    this.reasonMessage = null;
    this.webglAvailable = true;
  }

  show({ reasonMessage = null, webglAvailable = true } = {}) {
    this.reasonMessage = reasonMessage;
    this.webglAvailable = webglAvailable;
    if (!this.container) return;
    this.container.hidden = false;
    this.render();
  }

  hide() {
    if (!this.container) return;
    this.container.hidden = true;
  }

  render() {
    if (!this.container || this.container.hidden) return;
    this.container.replaceChildren();

    const wrapper = document.createElement('div');
    wrapper.className = 'catalog-container';

    // Cabeçalho editorial com vista pré-renderizada da galeria de arcos
    const hero = document.createElement('header');
    hero.className = 'catalog-hero';

    const heroBanner = document.createElement('img');
    heroBanner.src = '/fallback/gallery-hero.svg';
    heroBanner.alt = 'Perspectiva arquitetônica dos arcos iluminados da Galeria Ramazzoni';
    heroBanner.width = 1600;
    heroBanner.height = 420;

    const kicker = document.createElement('span');
    kicker.className = 'editorial-kicker';
    kicker.textContent = 'CATÁLOGO EDITORIAL ACESSÍVEL · RAMAZZONI';

    const title = document.createElement('h1');
    title.className = 'editorial-title';
    title.textContent = BRAND_INFO.name;

    const subtitle = document.createElement('p');
    subtitle.className = 'editorial-subtitle';
    subtitle.textContent = BRAND_INFO.slogan;

    const introText = document.createElement('p');
    introText.className = 'editorial-description';
    introText.textContent =
      this.reasonMessage ||
      'Navegue por todas as cinco exposições da galeria em leitura linear acessível, com seleção completa de variantes, guia de medidas e sacola demonstrativa.';

    hero.append(heroBanner, kicker, title, subtitle, introText);

    if (this.webglAvailable && typeof this.onReturnTo3D === 'function') {
      const returnBtn = document.createElement('button');
      returnBtn.type = 'button';
      returnBtn.className = 'btn btn-gold';
      returnBtn.textContent = 'Explorar na Galeria 3D';
      returnBtn.addEventListener('click', () => this.onReturnTo3D());
      hero.appendChild(returnBtn);
    }

    wrapper.appendChild(hero);

    // Grade das 5 exposições comerciais
    const grid = document.createElement('div');
    grid.className = 'catalog-grid';

    for (const product of PRODUCTS) {
      const card = document.createElement('article');
      card.className = 'catalog-item-card';

      const media = document.createElement('div');
      media.className = 'catalog-item-media';

      const img = document.createElement('img');
      img.src = product.images[0].src;
      img.alt = product.images[0].alt;
      img.loading = 'lazy';
      media.appendChild(img);

      const content = document.createElement('div');
      content.className = 'catalog-item-content';

      if (product.provisionalBadge) {
        const badge = document.createElement('span');
        badge.className = 'provisional-pill';
        badge.textContent = product.provisionalBadge;
        content.appendChild(badge);
      }

      const itemKicker = document.createElement('span');
      itemKicker.className = 'product-card-kicker';
      itemKicker.textContent = `ESTAÇÃO ${product.stationCode}`;

      const itemTitle = document.createElement('h2');
      itemTitle.className = 'product-card-title';
      itemTitle.textContent = product.name;

      const priceRow = document.createElement('div');
      priceRow.className = 'product-card-price-row';

      const priceEl = document.createElement('span');
      priceEl.className = 'product-card-price';
      priceEl.textContent = formatCentsToBRL(product.priceCents);

      const priceNote = document.createElement('span');
      priceNote.className = 'product-card-price-note';
      priceNote.textContent = product.isProvisionalPrice ? '(demonstrativo)' : '';

      priceRow.append(priceEl, priceNote);

      const desc = document.createElement('p');
      desc.className = 'product-card-desc';
      desc.textContent = product.shortDescription;

      const selection = this.getSelection(product);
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

      content.append(itemKicker, itemTitle, priceRow, desc, controls);
      card.append(media, content);
      grid.appendChild(card);
    }

    wrapper.appendChild(grid);

    // Encerramento institucional (Estação 06 equivalente)
    const outroStation = STATIONS[6];
    const story = document.createElement('section');
    story.className = 'catalog-story';

    const storyKicker = document.createElement('span');
    storyKicker.className = 'editorial-kicker';
    storyKicker.textContent = `ESTAÇÃO ${outroStation.code} · ${outroStation.subtitle}`;

    const storyTitle = document.createElement('h2');
    storyTitle.className = 'product-card-title';
    storyTitle.textContent = outroStation.title;

    const storyDesc = document.createElement('p');
    storyDesc.className = 'editorial-description';
    storyDesc.textContent = outroStation.description;

    const contactNote = document.createElement('p');
    contactNote.className = 'product-card-price-note';
    contactNote.textContent = outroStation.contactNote;

    story.append(storyKicker, storyTitle, storyDesc, contactNote);
    wrapper.appendChild(story);

    this.container.appendChild(wrapper);
  }
}
