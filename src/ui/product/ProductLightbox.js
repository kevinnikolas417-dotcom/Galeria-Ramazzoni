function formatCounter(index, total) {
  return `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

export class ProductLightbox {
  constructor({ onIndexChange, onClose }) {
    this.onIndexChange = onIndexChange;
    this.onClose = onClose;

    this.rootEl = null;
    this.mediaList = [];
    this.activeIndex = 0;
    this.isZoomed = false;
    this.returnFocusEl = null;
  }

  isOpen() {
    return Boolean(this.rootEl);
  }

  open({ container, mediaList, activeIndex, returnFocusEl }) {
    if (!container || !Array.isArray(mediaList) || mediaList.length === 0) return;
    this.mediaList = mediaList;
    this.activeIndex = Math.max(0, Math.min(mediaList.length - 1, activeIndex || 0));
    this.isZoomed = false;
    this.returnFocusEl = returnFocusEl || document.activeElement;

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'pe-lightbox';
    this.rootEl.setAttribute('role', 'dialog');
    this.rootEl.setAttribute('aria-modal', 'true');
    this.rootEl.setAttribute('aria-label', 'Fotografia ampliada do produto');

    container.appendChild(this.rootEl);
    this.render(true);
  }

  close() {
    if (!this.rootEl) return;
    const el = this.rootEl;
    this.rootEl = null;
    this.isZoomed = false;
    el.remove();

    if (typeof this.onClose === 'function') {
      this.onClose(this.activeIndex);
    }
    if (this.returnFocusEl && typeof this.returnFocusEl.focus === 'function') {
      this.returnFocusEl.focus();
    }
  }

  step(delta) {
    if (this.mediaList.length <= 1) return;
    const total = this.mediaList.length;
    this.activeIndex = (this.activeIndex + delta + total) % total;
    this.isZoomed = false;
    if (typeof this.onIndexChange === 'function') {
      this.onIndexChange(this.activeIndex);
    }
    this.render(false);
  }

  handleKeyDown(event) {
    if (!this.isOpen()) return false;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return true;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.step(1);
      return true;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.step(-1);
      return true;
    }
    return false;
  }

  render(focusClose = false) {
    if (!this.rootEl) return;
    this.rootEl.replaceChildren();

    const currentMedia = this.mediaList[this.activeIndex];
    const total = this.mediaList.length;

    // Barra superior do Lightbox
    const topBar = document.createElement('div');
    topBar.className = 'pe-lightbox-bar';

    const counter = document.createElement('span');
    counter.className = 'pe-lightbox-counter';
    counter.textContent = `${formatCounter(this.activeIndex, total)} · ${
      currentMedia.roleLabel || 'Fotografia'
    }`;

    const controls = document.createElement('div');
    controls.className = 'pe-lightbox-actions';

    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 'pe-lightbox-btn';
    zoomBtn.setAttribute('aria-pressed', this.isZoomed ? 'true' : 'false');
    zoomBtn.textContent = this.isZoomed ? 'Ajustar à tela (1×)' : 'Zoom 2×';
    zoomBtn.addEventListener('click', () => {
      this.isZoomed = !this.isZoomed;
      this.render(false);
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pe-lightbox-btn pe-lightbox-close';
    closeBtn.textContent = 'Fechar';
    closeBtn.setAttribute('aria-label', 'Fechar visualização ampliada');
    closeBtn.addEventListener('click', () => this.close());

    controls.append(zoomBtn, closeBtn);
    topBar.append(counter, controls);

    // Palco central com suporte a scroll/pinça nativos
    const stage = document.createElement('div');
    stage.className = 'pe-lightbox-stage';
    if (this.isZoomed) {
      stage.classList.add('is-zoomed');
    }

    const img = document.createElement('img');
    // Carrega imagem de alta resolução sob demanda somente quando o lightbox abre (Seção 7)
    img.src = currentMedia.zoomSrc || currentMedia.fallbackSrc;
    img.alt = currentMedia.alt;
    img.width = currentMedia.width || 900;
    img.height = currentMedia.height || 1200;
    img.className = 'pe-lightbox-img';
    img.addEventListener('click', () => {
      this.isZoomed = !this.isZoomed;
      this.render(false);
    });

    stage.appendChild(img);

    // Navegação inferior anterior / próxima
    const navBar = document.createElement('div');
    navBar.className = 'pe-lightbox-nav';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pe-lightbox-btn';
    prevBtn.disabled = total <= 1;
    prevBtn.textContent = '‹ Foto anterior';
    prevBtn.addEventListener('click', () => this.step(-1));

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pe-lightbox-btn';
    nextBtn.disabled = total <= 1;
    nextBtn.textContent = 'Próxima foto ›';
    nextBtn.addEventListener('click', () => this.step(1));

    navBar.append(prevBtn, nextBtn);

    this.rootEl.append(topBar, stage, navBar);

    if (focusClose) {
      closeBtn.focus();
    }
  }
}
