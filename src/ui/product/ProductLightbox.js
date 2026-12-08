function formatCounter(index, total) {
  return `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

export class ProductLightbox {
  constructor({ onIndexChange, onClose }) {
    this.onIndexChange = onIndexChange;
    this.onClose = onClose;

    this.rootEl = null;
    this.stageEl = null;
    this.counterEl = null;
    this.zoomBtnEl = null;
    this.mediaList = [];
    this.activeIndex = 0;
    this.isZoomed = false;
    this.returnFocusEl = null;
    this.transitionToken = 0;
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
    this.transitionToken += 1;

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'pe-lightbox';
    this.rootEl.setAttribute('role', 'dialog');
    this.rootEl.setAttribute('aria-modal', 'true');
    this.rootEl.setAttribute('aria-label', 'Fotografia ampliada do produto');

    container.appendChild(this.rootEl);
    this.buildShell(true);
  }

  close() {
    if (!this.rootEl) return;
    const el = this.rootEl;
    this.rootEl = null;
    this.stageEl = null;
    this.counterEl = null;
    this.zoomBtnEl = null;
    this.isZoomed = false;
    el.remove();

    if (typeof this.onClose === 'function') {
      this.onClose(this.activeIndex);
    }
    if (this.returnFocusEl && typeof this.returnFocusEl.focus === 'function') {
      this.returnFocusEl.focus();
    }
  }

  toggleZoom() {
    if (!this.stageEl || !this.zoomBtnEl) return;
    this.isZoomed = !this.isZoomed;
    this.stageEl.classList.toggle('is-zoomed', this.isZoomed);
    this.zoomBtnEl.setAttribute('aria-pressed', this.isZoomed ? 'true' : 'false');
    this.zoomBtnEl.textContent = this.isZoomed ? 'Ajustar à tela (1×)' : 'Zoom 2×';
  }

  step(delta) {
    if (this.mediaList.length <= 1 || !this.stageEl) return;
    const total = this.mediaList.length;
    this.activeIndex = (this.activeIndex + delta + total) % total;

    if (this.isZoomed) {
      this.toggleZoom();
    }

    if (typeof this.onIndexChange === 'function') {
      this.onIndexChange(this.activeIndex);
    }

    const currentMedia = this.mediaList[this.activeIndex];
    if (this.counterEl) {
      this.counterEl.textContent = `${formatCounter(this.activeIndex, total)} · ${
        currentMedia.roleLabel || 'Fotografia'
      }`;
    }

    this.transitionImage(currentMedia, delta >= 0 ? 1 : -1);
  }

  transitionImage(media, direction = 1) {
    if (!this.stageEl) return;
    this.transitionToken += 1;
    const token = this.transitionToken;

    const incomingWrap = document.createElement('div');
    incomingWrap.className = `pe-lightbox-layer ${
      direction >= 0 ? 'is-from-next' : 'is-from-prev'
    }`;

    const img = this.createLightboxImg(media);
    incomingWrap.appendChild(img);

    const prevLayers = Array.from(
      this.stageEl.querySelectorAll('.pe-lightbox-layer')
    );
    this.stageEl.appendChild(incomingWrap);

    const reveal = () => {
      if (token !== this.transitionToken) {
        incomingWrap.remove();
        return;
      }
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (token !== this.transitionToken) {
            incomingWrap.remove();
            return;
          }
          incomingWrap.classList.add('is-visible');
          for (const old of prevLayers) {
            old.classList.add('is-leaving');
          }
          window.setTimeout(() => {
            for (const old of prevLayers) {
              if (old.parentNode === this.stageEl) {
                old.remove();
              }
            }
          }, 460);
        });
      });
    };

    if (typeof img.decode === 'function') {
      img.decode().then(reveal, reveal);
    } else {
      reveal();
    }
  }

  createLightboxImg(media) {
    const img = document.createElement('img');
    img.src = media.zoomSrc || media.fallbackSrc;
    img.alt = media.alt;
    img.width = media.width || 900;
    img.height = media.height || 1200;
    img.decoding = 'async';
    img.className = 'pe-lightbox-img';
    img.addEventListener('click', () => this.toggleZoom());
    return img;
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

  buildShell(focusClose = false) {
    if (!this.rootEl) return;
    this.rootEl.replaceChildren();

    const currentMedia = this.mediaList[this.activeIndex];
    const total = this.mediaList.length;

    const topBar = document.createElement('div');
    topBar.className = 'pe-lightbox-bar';

    const counter = document.createElement('span');
    counter.className = 'pe-lightbox-counter';
    counter.textContent = `${formatCounter(this.activeIndex, total)} · ${
      currentMedia.roleLabel || 'Fotografia'
    }`;
    this.counterEl = counter;

    const controls = document.createElement('div');
    controls.className = 'pe-lightbox-actions';

    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 'pe-lightbox-btn';
    zoomBtn.setAttribute('aria-pressed', 'false');
    zoomBtn.textContent = 'Zoom 2×';
    zoomBtn.addEventListener('click', () => this.toggleZoom());
    this.zoomBtnEl = zoomBtn;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pe-lightbox-btn pe-lightbox-close';
    closeBtn.textContent = 'Fechar';
    closeBtn.setAttribute('aria-label', 'Fechar visualização ampliada');
    closeBtn.addEventListener('click', () => this.close());

    controls.append(zoomBtn, closeBtn);
    topBar.append(counter, controls);

    const stage = document.createElement('div');
    stage.className = 'pe-lightbox-stage';
    this.stageEl = stage;

    const initialLayer = document.createElement('div');
    initialLayer.className = 'pe-lightbox-layer is-visible';
    initialLayer.appendChild(this.createLightboxImg(currentMedia));
    stage.appendChild(initialLayer);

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
