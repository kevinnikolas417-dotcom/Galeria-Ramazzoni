import {
  BRAND_INFO,
  PRODUCTS,
  STATIONS,
  getExhibitionMediaForColor,
} from '../data/products.js';
import { formatCentsToBRL } from '../utils/Formatters.js';
import { buildCardCommercialControlsDOM } from './ProductCard.js';

export class FallbackCatalog {
  constructor({
    container,
    productSelection,
    onAddToBag,
    onOpenDetails,
    onReturnTo3D,
  }) {
    this.container = container;
    this.productSelection = productSelection;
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
      'Navegue por todas as cinco exposições da galeria em leitura linear acessível, com seleção de variantes, Product Experience completa e sacola compartilhada.';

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

    const grid = document.createElement('div');
    grid.className = 'catalog-grid';

    for (const product of PRODUCTS) {
      const selection = this.productSelection.get(product);
      const primaryMedia = getExhibitionMediaForColor(product, selection.colorId);

      const card = document.createElement('article');
      card.className = 'catalog-item-card';

      const mediaBox = document.createElement('div');
      mediaBox.className = 'catalog-item-media';

      if (primaryMedia) {
        const picture = document.createElement('picture');
        if (primaryMedia.srcsetWebp) {
          const source = document.createElement('source');
          source.type = 'image/webp';
          source.srcset = primaryMedia.srcsetWebp;
          source.sizes = '(min-width: 960px) 360px, 92vw';
          picture.appendChild(source);
        }
        const img = document.createElement('img');
        img.src = primaryMedia.fallbackSrc;
        img.alt = primaryMedia.alt;
        img.width = primaryMedia.width || 765;
        img.height = primaryMedia.height || 1024;
        img.loading = 'lazy';
        img.decoding = 'async';
        picture.appendChild(img);
        mediaBox.appendChild(picture);
      }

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

      const controls = buildCardCommercialControlsDOM({
        product,
        selection,
        onSelectColor: (colorId) => this.productSelection.selectColor(product.id, colorId),
        onSelectSize: (size) => this.productSelection.selectSize(product.id, size),
        onAddToBag: (id) => this.onAddToBag(id),
        onOpenDetails: (id, btnEl) => this.onOpenDetails(id, btnEl),
      });

      content.append(itemKicker, itemTitle, priceRow, desc, controls);
      card.append(mediaBox, content);
      grid.appendChild(card);
    }

    wrapper.appendChild(grid);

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
