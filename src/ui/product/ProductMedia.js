function formatCounter(index, total) {
  return `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

export class ProductMedia {
  constructor({ onSelectMediaIndex, onOpenZoom }) {
    this.onSelectMediaIndex = onSelectMediaIndex;
    this.onOpenZoom = onOpenZoom;
    this.touchStart = null;

    this.currentProductId = null;
    this.currentMediaList = [];
    this.currentIndex = 0;
    this.transitionToken = 0;

    this.frameBoxEl = null;
    this.counterEl = null;
    this.zoomBtnEl = null;
    this.thumbBtns = [];
  }

  buildPictureLayer(media, { isInitial = false, direction = 1 } = {}) {
    const layer = document.createElement('div');
    layer.className = 'pe-stage-layer';
    if (isInitial) {
      layer.classList.add('is-visible');
    } else {
      layer.classList.add(direction >= 0 ? 'is-from-next' : 'is-from-prev');
    }

    const picture = document.createElement('picture');
    picture.className = 'pe-picture';

    if (media.srcsetWebp) {
      const sourceWebp = document.createElement('source');
      sourceWebp.type = 'image/webp';
      sourceWebp.srcset = media.srcsetWebp;
      sourceWebp.sizes = '(min-width: 960px) 52vw, 94vw';
      picture.appendChild(sourceWebp);
    }

    const mainImg = document.createElement('img');
    mainImg.src = media.fallbackSrc;
    mainImg.alt = media.alt;
    mainImg.width = media.width || 900;
    mainImg.height = media.height || 1200;
    mainImg.decoding = 'async';
    mainImg.fetchPriority = 'high';
    mainImg.className = 'pe-main-img';

    mainImg.addEventListener('click', () => {
      if (typeof this.onOpenZoom === 'function') {
        this.onOpenZoom(this.zoomBtnEl || mainImg);
      }
    });

    mainImg.addEventListener('error', () => {
      const errNote = document.createElement('p');
      errNote.className = 'pe-media-error';
      errNote.textContent =
        'Não foi possível carregar esta fotografia. Sua seleção permanece salva.';
      layer.replaceChildren(errNote);
    });

    picture.appendChild(mainImg);
    layer.appendChild(picture);

    if (media.isUnavailableMedia && media.unavailableNotice) {
      const notice = document.createElement('p');
      notice.className = 'pe-provisional-caption';
      notice.textContent = media.unavailableNotice;
      layer.appendChild(notice);
    }

    return { layer, mainImg };
  }

  warmAdjacentMedia(mediaList, centerIndex) {
    if (!Array.isArray(mediaList) || mediaList.length <= 1) return;
    const total = mediaList.length;
    const indicesToWarm = [
      (centerIndex + 1) % total,
      (centerIndex - 1 + total) % total,
    ];

    for (const idx of indicesToWarm) {
      const item = mediaList[idx];
      if (!item || item.isPlaceholder) continue;
      const pre = new Image();
      pre.decoding = 'async';
      if (item.srcsetWebp) {
        pre.srcset = item.srcsetWebp;
        pre.sizes = '(min-width: 960px) 52vw, 94vw';
      }
      pre.src = item.threeStandardSrc || item.fallbackSrc;
    }
  }

  /**
   * Atualiza apenas a foto ativa in-place com pré-decodificação GPU e crossfade editorial suave,
   * sem recriar o restante do painel nem perder foco ou rolagem das miniaturas.
   */
  updateActiveIndex(nextIndex) {
    if (!this.frameBoxEl || this.currentMediaList.length === 0) return false;
    const total = this.currentMediaList.length;
    const safeIndex = Math.max(0, Math.min(total - 1, nextIndex));
    if (safeIndex === this.currentIndex) return true;

    const prevIndex = this.currentIndex;
    const direction =
      safeIndex > prevIndex || (prevIndex === total - 1 && safeIndex === 0) ? 1 : -1;
    this.currentIndex = safeIndex;

    const activeMedia = this.currentMediaList[safeIndex];

    // 1. Atualiza estado visual e acessível das miniaturas imediatamente
    this.thumbBtns.forEach((btn, idx) => {
      const isCurrent = idx === safeIndex;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      if (isCurrent && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }
    });

    if (this.counterEl) {
      this.counterEl.textContent = `${formatCounter(safeIndex, total)} · ${
        activeMedia.roleLabel || 'Vista'
      }`;
    }

    // 2. Monta nova camada sobre a anterior e aguarda decode() antes de iniciar o fade
    this.transitionToken += 1;
    const token = this.transitionToken;

    const { layer: incomingLayer, mainImg } = this.buildPictureLayer(activeMedia, {
      isInitial: false,
      direction,
    });

    const previousLayers = Array.from(
      this.frameBoxEl.querySelectorAll('.pe-stage-layer')
    );
    this.frameBoxEl.appendChild(incomingLayer);

    const revealLayer = () => {
      if (token !== this.transitionToken) {
        incomingLayer.remove();
        return;
      }

      // Duplo rAF garante que o navegador pintou o estado inicial (opacity: 0) antes da transição
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (token !== this.transitionToken) {
            incomingLayer.remove();
            return;
          }
          incomingLayer.classList.add('is-visible');
          for (const oldLayer of previousLayers) {
            oldLayer.classList.add('is-leaving');
          }

          window.setTimeout(() => {
            for (const oldLayer of previousLayers) {
              if (oldLayer.parentNode === this.frameBoxEl) {
                oldLayer.remove();
              }
            }
          }, 480);
        });
      });
    };

    if (typeof mainImg.decode === 'function') {
      mainImg.decode().then(revealLayer, revealLayer);
    } else {
      revealLayer();
    }

    this.warmAdjacentMedia(this.currentMediaList, safeIndex);
    return true;
  }

  render({ product, mediaList, activeIndex }) {
    this.currentProductId = product.id;
    this.currentMediaList = Array.isArray(mediaList) ? mediaList : [];
    this.thumbBtns = [];
    this.transitionToken += 1;

    const section = document.createElement('section');
    section.className = 'pe-media-column';
    section.setAttribute('aria-label', `Galeria de fotografias de ${product.name}`);

    if (this.currentMediaList.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'pe-media-unavailable';
      emptyBox.textContent = 'Fotografia oficial desta variante ainda não cadastrada.';
      section.appendChild(emptyBox);
      return section;
    }

    const total = this.currentMediaList.length;
    const safeIndex = Math.max(0, Math.min(total - 1, activeIndex || 0));
    this.currentIndex = safeIndex;
    const activeMedia = this.currentMediaList[safeIndex];

    // 1. Trilho de miniaturas
    const thumbList = document.createElement('div');
    thumbList.className = 'pe-thumb-rail';
    thumbList.setAttribute('role', 'tablist');
    thumbList.setAttribute('aria-label', 'Miniaturas das fotografias');

    this.currentMediaList.forEach((media, idx) => {
      const isCurrent = idx === safeIndex;
      const thumbBtn = document.createElement('button');
      thumbBtn.type = 'button';
      thumbBtn.className = 'pe-thumb-btn';
      if (isCurrent) thumbBtn.classList.add('is-active');
      thumbBtn.setAttribute('role', 'tab');
      thumbBtn.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      thumbBtn.setAttribute(
        'aria-label',
        `Foto ${idx + 1} de ${total}: ${media.roleLabel || product.name}`
      );

      const thumbImg = document.createElement('img');
      thumbImg.src = media.thumbSrc || media.fallbackSrc;
      thumbImg.alt = '';
      thumbImg.width = 240;
      thumbImg.height = 320;
      thumbImg.loading = idx < 5 ? 'eager' : 'lazy';
      thumbImg.decoding = 'async';

      const numBadge = document.createElement('span');
      numBadge.className = 'pe-thumb-num';
      numBadge.textContent = String(idx + 1).padStart(2, '0');

      thumbBtn.append(thumbImg, numBadge);
      thumbBtn.addEventListener('click', () => {
        this.onSelectMediaIndex(idx);
      });
      thumbList.appendChild(thumbBtn);
      this.thumbBtns.push(thumbBtn);
    });

    // 2. Palco principal 3:4 com camadas sobrepostas para crossfade
    const mainWrap = document.createElement('div');
    mainWrap.className = 'pe-main-stage-wrap';

    const frameBox = document.createElement('div');
    frameBox.className = 'pe-main-figure';
    this.frameBoxEl = frameBox;

    frameBox.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) {
          this.touchStart = null;
          return;
        }
        this.touchStart = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      },
      { passive: true }
    );

    frameBox.addEventListener(
      'touchend',
      (e) => {
        if (!this.touchStart || e.changedTouches.length !== 1 || total <= 1) return;
        const dx = e.changedTouches[0].clientX - this.touchStart.x;
        const dy = e.changedTouches[0].clientY - this.touchStart.y;
        this.touchStart = null;

        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          const next =
            dx < 0
              ? (this.currentIndex + 1) % total
              : (this.currentIndex - 1 + total) % total;
          this.onSelectMediaIndex(next);
        }
      },
      { passive: true }
    );

    const { layer: initialLayer } = this.buildPictureLayer(activeMedia, {
      isInitial: true,
    });
    frameBox.appendChild(initialLayer);

    this.warmAdjacentMedia(this.currentMediaList, safeIndex);

    // Barra inferior de controles da fotografia
    const captionBar = document.createElement('div');
    captionBar.className = 'pe-media-toolbar';

    const navCluster = document.createElement('div');
    navCluster.className = 'pe-media-nav-cluster';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pe-media-ctrl-btn';
    prevBtn.disabled = total <= 1;
    prevBtn.setAttribute('aria-label', 'Fotografia anterior');
    prevBtn.textContent = '‹ Anterior';
    prevBtn.addEventListener('click', () => {
      this.onSelectMediaIndex((this.currentIndex - 1 + total) % total);
    });

    const counterEl = document.createElement('span');
    counterEl.className = 'pe-media-counter';
    counterEl.textContent = `${formatCounter(safeIndex, total)} · ${
      activeMedia.roleLabel || 'Vista'
    }`;
    this.counterEl = counterEl;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pe-media-ctrl-btn';
    nextBtn.disabled = total <= 1;
    nextBtn.setAttribute('aria-label', 'Próxima fotografia');
    nextBtn.textContent = 'Próxima ›';
    nextBtn.addEventListener('click', () => {
      this.onSelectMediaIndex((this.currentIndex + 1) % total);
    });

    navCluster.append(prevBtn, counterEl, nextBtn);

    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 'pe-media-zoom-btn';
    zoomBtn.textContent = 'Ampliar';
    zoomBtn.setAttribute('aria-label', 'Ampliar fotografia em alta resolução');
    zoomBtn.addEventListener('click', () => {
      if (typeof this.onOpenZoom === 'function') {
        this.onOpenZoom(zoomBtn);
      }
    });
    this.zoomBtnEl = zoomBtn;

    captionBar.append(navCluster, zoomBtn);
    mainWrap.append(frameBox, captionBar);

    section.append(thumbList, mainWrap);
    return section;
  }
}
