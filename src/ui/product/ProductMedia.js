function formatCounter(index, total) {
  return `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

export class ProductMedia {
  constructor({ onSelectMediaIndex, onOpenZoom }) {
    this.onSelectMediaIndex = onSelectMediaIndex;
    this.onOpenZoom = onOpenZoom;
    this.touchStart = null;
  }

  render({ product, mediaList, activeIndex }) {
    const section = document.createElement('section');
    section.className = 'pe-media-column';
    section.setAttribute('aria-label', `Galeria de fotografias de ${product.name}`);

    if (!Array.isArray(mediaList) || mediaList.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'pe-media-unavailable';
      emptyBox.textContent = 'Fotografia oficial desta variante ainda não cadastrada.';
      section.appendChild(emptyBox);
      return section;
    }

    const safeIndex = Math.max(0, Math.min(mediaList.length - 1, activeIndex || 0));
    const activeMedia = mediaList[safeIndex];
    const total = mediaList.length;

    // 1. Coluna / faixa de miniaturas (vertical no desktop, horizontal compacta no mobile)
    const thumbList = document.createElement('div');
    thumbList.className = 'pe-thumb-rail';
    thumbList.setAttribute('role', 'tablist');
    thumbList.setAttribute('aria-label', 'Miniaturas das fotografias');

    mediaList.forEach((media, idx) => {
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
      thumbImg.loading = idx < 4 ? 'eager' : 'lazy';
      thumbImg.decoding = 'async';

      const numBadge = document.createElement('span');
      numBadge.className = 'pe-thumb-num';
      numBadge.textContent = String(idx + 1).padStart(2, '0');

      thumbBtn.append(thumbImg, numBadge);
      thumbBtn.addEventListener('click', () => {
        this.onSelectMediaIndex(idx);
      });
      thumbList.appendChild(thumbBtn);
    });

    // 2. Palco principal 3:4 com <picture>, srcset e suporte a gesto horizontal sem bloquear scroll vertical
    const mainWrap = document.createElement('div');
    mainWrap.className = 'pe-main-stage-wrap';

    const frameBox = document.createElement('div');
    frameBox.className = 'pe-main-figure';

    // Gesto horizontal por toque no mobile (só dispara quando |dx| domina claramente sobre |dy|)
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
          const next = dx < 0 ? (safeIndex + 1) % total : (safeIndex - 1 + total) % total;
          this.onSelectMediaIndex(next);
        }
      },
      { passive: true }
    );

    const picture = document.createElement('picture');
    picture.className = 'pe-picture';

    if (activeMedia.srcsetWebp) {
      const sourceWebp = document.createElement('source');
      sourceWebp.type = 'image/webp';
      sourceWebp.srcset = activeMedia.srcsetWebp;
      sourceWebp.sizes = '(min-width: 960px) 52vw, 94vw';
      picture.appendChild(sourceWebp);
    }

    const mainImg = document.createElement('img');
    mainImg.src = activeMedia.fallbackSrc;
    mainImg.alt = activeMedia.alt;
    mainImg.width = activeMedia.width || 900;
    mainImg.height = activeMedia.height || 1200;
    mainImg.decoding = 'async';
    mainImg.fetchPriority = 'high';
    mainImg.className = 'pe-main-img';

    mainImg.addEventListener('error', () => {
      const errNote = document.createElement('p');
      errNote.className = 'pe-media-error';
      errNote.textContent = 'Não foi possível carregar esta fotografia. Sua seleção permanece salva.';
      frameBox.replaceChildren(errNote);
    });

    picture.appendChild(mainImg);
    frameBox.appendChild(picture);

    if (activeMedia.isUnavailableMedia && activeMedia.unavailableNotice) {
      const notice = document.createElement('p');
      notice.className = 'pe-provisional-caption';
      notice.textContent = activeMedia.unavailableNotice;
      frameBox.appendChild(notice);
    }

    // Pré-carrega discretamente apenas a próxima imagem da sequência quando aplicável
    if (total > 1) {
      const nextMedia = mediaList[(safeIndex + 1) % total];
      if (nextMedia && nextMedia.threeStandardSrc && !nextMedia.isPlaceholder) {
        const preImg = new Image();
        preImg.decoding = 'async';
        preImg.src = nextMedia.threeStandardSrc;
      }
    }

    // Barra de controles da fotografia: Anterior · 01 / 08 · Papel · Próxima · Ampliar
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
      this.onSelectMediaIndex((safeIndex - 1 + total) % total);
    });

    const counterEl = document.createElement('span');
    counterEl.className = 'pe-media-counter';
    counterEl.textContent = `${formatCounter(safeIndex, total)} · ${
      activeMedia.roleLabel || 'Vista'
    }`;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pe-media-ctrl-btn';
    nextBtn.disabled = total <= 1;
    nextBtn.setAttribute('aria-label', 'Próxima fotografia');
    nextBtn.textContent = 'Próxima ›';
    nextBtn.addEventListener('click', () => {
      this.onSelectMediaIndex((safeIndex + 1) % total);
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

    mainImg.addEventListener('click', () => {
      if (typeof this.onOpenZoom === 'function') {
        this.onOpenZoom(zoomBtn);
      }
    });

    captionBar.append(navCluster, zoomBtn);
    mainWrap.append(frameBox, captionBar);

    section.append(thumbList, mainWrap);
    return section;
  }
}
