import {
  PRODUCTS,
  STATIONS,
  getProductById,
  getProductByStation,
  getStationByIndex,
} from './data/products.js';
import { BagStore } from './state/BagStore.js';
import { Preferences } from './state/Preferences.js';
import { Header } from './ui/Header.js';
import { ProductCard } from './ui/ProductCard.js';
import { BottomSheet } from './ui/BottomSheet.js';
import { ProductDetails } from './ui/ProductDetails.js';
import { ShoppingBag } from './ui/ShoppingBag.js';
import { FallbackCatalog } from './ui/FallbackCatalog.js';
import { StationRail } from './navigation/StationRail.js';
import { ScrollController } from './navigation/ScrollController.js';
import { Breakpoints } from './responsive/Breakpoints.js';
import { MobileCameraProfile } from './responsive/MobileCamera.js';
import { DesktopCameraProfile } from './responsive/DesktopCamera.js';
import { TouchController } from './responsive/TouchController.js';
import { GalleryScene } from './core/Scene.js';
import { GalleryCamera } from './core/Camera.js';
import { GalleryRenderer, isWebGLAvailable } from './core/Renderer.js';
import { GalleryArchitecture } from './gallery/Architecture.js';
import { GalleryLighting } from './gallery/Lighting.js';
import { GalleryExhibitions } from './gallery/Exhibitions.js';
import { FPSMonitor } from './performance/FPSMonitor.js';
import { QualityManager } from './performance/QualityManager.js';
import { AdaptiveResolution } from './performance/AdaptiveResolution.js';
import { AssetLoader } from './performance/AssetLoader.js';

class RamazzoniGalleryApp {
  constructor() {
    this.bootTimestamp = performance.now();
    this.preferences = new Preferences();
    this.bagStore = new BagStore();

    this.selectionByProduct = new Map();
    for (const prod of PRODUCTS) {
      this.selectionByProduct.set(prod.id, {
        colorId: prod.colors[0]?.id || null,
        size: null,
        feedbackMessage: null,
        feedbackType: null,
      });
    }

    this.activeStationIndex = 0;
    this.continuousProgress = 0;
    this.isManualZoomed = false;
    this.isHoverZoomed = false;
    this.isBottomSheetExpanded = false;
    this.webglOperational = false;

    this.rafId = null;
    this.settleFramesRemaining = 0;
    this.lastFrameTime = 0;

    this.cacheDOM();
    this.initCommercialUI();
    this.initEnvironment();
  }

  cacheDOM() {
    this.headerEl = document.getElementById('site-header');
    this.webglStageEl = document.getElementById('webgl-stage');
    this.canvasEl = document.getElementById('gallery-canvas');
    this.scrollTrackEl = document.getElementById('scroll-track');
    this.stationOverlayEl = document.getElementById('station-overlay');

    this.editorialPanelEl = document.getElementById('editorial-panel');
    this.editorialKickerEl = document.getElementById('editorial-kicker');
    this.editorialTitleEl = document.getElementById('editorial-title');
    this.editorialSubtitleEl = document.getElementById('editorial-subtitle');
    this.editorialDescEl = document.getElementById('editorial-description');
    this.editorialPrimaryBtn = document.getElementById('editorial-primary-btn');
    this.editorialCatalogBtn = document.getElementById('editorial-catalog-btn');
    this.statusBannerEl = document.getElementById('status-banner');

    this.desktopCardRoot = document.getElementById('desktop-card-root');
    this.mobileSheetRoot = document.getElementById('mobile-sheet-root');
    this.stationRailEl = document.getElementById('station-rail');
    this.fallbackCatalogEl = document.getElementById('fallback-catalog');

    this.prevStationBtn = document.getElementById('btn-prev-station');
    this.nextStationBtn = document.getElementById('btn-next-station');
    this.zoomToggleBtn = document.getElementById('btn-zoom-toggle');

    this.detailsRoot = document.getElementById('product-details-root');
    this.bagRoot = document.getElementById('shopping-bag-root');
    this.announcerEl = document.getElementById('a11y-announcer');
  }

  announce(message) {
    if (!this.announcerEl) return;
    this.announcerEl.textContent = '';
    window.setTimeout(() => {
      if (this.announcerEl) {
        this.announcerEl.textContent = message;
      }
    }, 30);
  }

  setStatusBanner(message) {
    if (!this.statusBannerEl) return;
    if (!message) {
      this.statusBannerEl.hidden = true;
      this.statusBannerEl.textContent = '';
      return;
    }
    this.statusBannerEl.textContent = message;
    this.statusBannerEl.hidden = false;
  }

  getSelection(product) {
    return (
      this.selectionByProduct.get(product.id) || {
        colorId: product.colors[0]?.id || null,
        size: null,
        feedbackMessage: null,
        feedbackType: null,
      }
    );
  }

  updateSelection(productId, patch) {
    const prod = getProductById(productId);
    if (!prod) return;
    const current = this.getSelection(prod);
    this.selectionByProduct.set(productId, { ...current, ...patch });
  }

  handleAddToBag(productId) {
    const product = getProductById(productId);
    if (!product) return;

    const sel = this.getSelection(product);
    const result = this.bagStore.addItem(productId, {
      colorId: sel.colorId,
      size: sel.size,
      quantity: 1,
    });

    if (!result.ok) {
      this.updateSelection(productId, {
        feedbackMessage: result.error,
        feedbackType: 'error',
      });
      this.announce(result.error);
      return;
    }

    const okMsg = `${product.name} (${sel.size}) adicionado à sacola demonstrativa.`;
    this.updateSelection(productId, {
      feedbackMessage: okMsg,
      feedbackType: 'success',
    });
    this.announce(okMsg);
  }

  isCameraInteractionLocked() {
    const detailsOpen = this.productDetails?.isOpen() || false;
    const bagOpen = this.shoppingBag?.isOpen() || false;
    const catalogActive = document.body.classList.contains('is-catalog-mode');
    return detailsOpen || bagOpen || this.isBottomSheetExpanded || catalogActive;
  }

  syncModalBodyLock() {
    const modalOpen =
      (this.productDetails?.isOpen() || false) || (this.shoppingBag?.isOpen() || false);
    document.body.classList.toggle('is-dialog-open', modalOpen);
  }

  initCommercialUI() {
    this.header = new Header({
      container: this.headerEl,
      onNavigateStation: (stationIndex) => {
        if (document.body.classList.contains('is-catalog-mode')) {
          if (this.webglOperational) {
            this.switchMode('3d');
          } else {
            window.scrollTo({ top: 0, behavior: 'auto' });
            return;
          }
        }
        this.navigateToStation(stationIndex);
      },
      onToggleCatalogMode: () => {
        const currentlyCatalog = document.body.classList.contains('is-catalog-mode');
        this.switchMode(currentlyCatalog ? '3d' : 'catalog');
      },
      onOpenBag: () => {
        if (this.productDetails?.isOpen()) {
          this.productDetails.close();
        }
        this.shoppingBag.open();
      },
    });

    this.productDetails = new ProductDetails({
      container: this.detailsRoot,
      getSelection: (prod) => this.getSelection(prod),
      onUpdateSelection: (id, patch) => this.updateSelection(id, patch),
      onAddToBag: (id) => {
        this.handleAddToBag(id);
        this.refreshVisibleCards();
      },
      onOpenStateChange: () => {
        this.syncModalBodyLock();
      },
    });

    this.shoppingBag = new ShoppingBag({
      container: this.bagRoot,
      bagStore: this.bagStore,
      onAnnounce: (msg) => this.announce(msg),
      onOpenStateChange: () => {
        this.syncModalBodyLock();
      },
    });

    this.productCard = new ProductCard({
      container: this.desktopCardRoot,
      getSelection: (prod) => this.getSelection(prod),
      onUpdateSelection: (id, patch) => this.updateSelection(id, patch),
      onAddToBag: (id) => this.handleAddToBag(id),
      onOpenDetails: (id) => this.productDetails.open(id),
    });

    this.bottomSheet = new BottomSheet({
      container: this.mobileSheetRoot,
      getSelection: (prod) => this.getSelection(prod),
      onUpdateSelection: (id, patch) => this.updateSelection(id, patch),
      onAddToBag: (id) => this.handleAddToBag(id),
      onOpenDetails: (id) => this.productDetails.open(id),
      onExpandedChange: (expanded) => {
        this.isBottomSheetExpanded = expanded;
      },
    });

    this.fallbackCatalog = new FallbackCatalog({
      container: this.fallbackCatalogEl,
      getSelection: (prod) => this.getSelection(prod),
      onUpdateSelection: (id, patch) => this.updateSelection(id, patch),
      onAddToBag: (id) => this.handleAddToBag(id),
      onOpenDetails: (id) => this.productDetails.open(id),
      onReturnTo3D: () => this.switchMode('3d'),
    });

    this.stationRail = new StationRail({
      container: this.stationRailEl,
      onSelectStation: (index) => this.navigateToStation(index),
    });

    // Sincroniza contador da sacola no cabeçalho
    const initialBag = this.bagStore.getDetailedSnapshot();
    this.header.updateBagCount(initialBag.totalItems);
    if (initialBag.recoveredFromCorruption) {
      this.announce('Dados inválidos anteriores da sacola foram limpos com segurança.');
    }

    this.bagStore.subscribe((snapshot) => {
      this.header.updateBagCount(snapshot.totalItems);
    });

    // Botões do painel editorial e controles rápidos
    this.editorialPrimaryBtn?.addEventListener('click', () => {
      const target = this.activeStationIndex === 6 ? 1 : 1;
      this.navigateToStation(target);
    });

    this.editorialCatalogBtn?.addEventListener('click', () => {
      this.switchMode('catalog');
    });

    this.prevStationBtn?.addEventListener('click', () => {
      this.navigateToStation(this.activeStationIndex - 1);
    });

    this.nextStationBtn?.addEventListener('click', () => {
      this.navigateToStation(this.activeStationIndex + 1);
    });

    this.zoomToggleBtn?.addEventListener('click', () => {
      this.isManualZoomed = !this.isManualZoomed;
      this.zoomToggleBtn.setAttribute('aria-pressed', this.isManualZoomed ? 'true' : 'false');
      this.zoomToggleBtn.textContent = this.isManualZoomed ? 'Recuar vista' : 'Aproximar peça';
      this.updateCameraTarget();
      this.requestRender(35);
    });
  }

  initEnvironment() {
    const params = new URLSearchParams(window.location.search);
    const forceNoWebGL = params.get('nowebgl') === '1';
    const forceCatalog = params.get('mode') === 'catalog';
    const prefState = this.preferences.getState();

    this.breakpoints = new Breakpoints({
      stageElement: this.webglStageEl || document.documentElement,
      onChange: (vp) => this.handleViewportChange(vp),
    });

    if (forceNoWebGL || !isWebGLAvailable()) {
      this.webglOperational = false;
      this.activateCatalogFallback(
        'Aceleração 3D WebGL indisponível neste dispositivo ou navegador. O catálogo editorial completo foi ativado automaticamente.'
      );
      this.publishDiagnostics();
      return;
    }

    try {
      this.setup3DEngine();
      this.webglOperational = true;
    } catch {
      this.webglOperational = false;
      this.activateCatalogFallback(
        'Não foi possível inicializar o contexto gráfico 3D. Você está visualizando o catálogo editorial completo.'
      );
      this.publishDiagnostics();
      return;
    }

    // Se usuário preferiu catálogo ou URL solicitou catálogo, abre modo catálogo mantendo 3D disponível
    if (forceCatalog || prefState.viewMode === 'catalog') {
      this.switchMode('catalog');
    } else {
      this.applyStationUI(0);
      if (prefState.systemReducedMotion) {
        this.setStatusBanner(
          'Movimento reduzido detectado: transições suavizadas. O Catálogo Convencional também está disponível no topo.'
        );
      }
    }

    this.publishDiagnostics();
  }

  setup3DEngine() {
    const vp = this.breakpoints.getState();
    const prefState = this.preferences.getState();
    const initialQuality = prefState.systemReducedMotion ? 'economy' : 'balanced';

    this.fpsMonitor = new FPSMonitor();
    this.qualityManager = new QualityManager({
      initialProfile: initialQuality,
      onProfileChange: (profile) => this.applyQualityProfile(profile),
    });

    const activeProfile = this.qualityManager.getProfile();

    this.galleryScene = new GalleryScene();
    this.galleryCamera = new GalleryCamera({ width: vp.width, height: vp.height });

    this.galleryRenderer = new GalleryRenderer({
      canvas: this.canvasEl,
      scene: this.galleryScene.scene,
      camera: this.galleryCamera.camera,
      onContextLost: () => {
        this.setStatusBanner(
          'Contexto WebGL pausado pelo sistema. Sua sacola está preservada; use "Catálogo" no topo se desejar.'
        );
      },
      onContextRestored: () => {
        this.setStatusBanner(null);
        this.requestRender(30);
      },
    });

    this.adaptiveResolution = new AdaptiveResolution(this.galleryRenderer);

    this.assetLoader = new AssetLoader({
      onAssetError: () => {
        this.setStatusBanner(
          'Alguma imagem de exposição não pôde ser carregada; consulte o Catálogo para visualização alternativa.'
        );
        this.requestRender(10);
      },
      onTextureReady: () => {
        this.galleryRenderer?.requestShadowUpdate();
        this.requestRender(16);
      },
    });

    this.architecture = new GalleryArchitecture({ textureSize: activeProfile.textureSize });
    this.lighting = new GalleryLighting();
    this.exhibitions = new GalleryExhibitions({ assetLoader: this.assetLoader });

    this.galleryScene.add(this.architecture.group);
    this.galleryScene.add(this.lighting.group);
    this.galleryScene.add(this.exhibitions.group);

    this.mobileCameraProfile = new MobileCameraProfile(this.exhibitions);
    this.desktopCameraProfile = new DesktopCameraProfile(this.exhibitions);

    this.applyQualityProfile(activeProfile);
    this.updateCameraTarget(true);

    // Carregamento progressivo das texturas (Estação 01 imediata -> 02..05 em fila)
    this.exhibitions.loadProgressiveTextures(activeProfile.anisotropy).then(() => {
      this.requestRender(20);
    });

    this.scrollController = new ScrollController({
      trackElement: this.scrollTrackEl,
      isLocked: () => this.isCameraInteractionLocked(),
      onProgressChange: (progress) => {
        this.continuousProgress = progress;
        this.updateCameraTarget(false);
        this.requestRender(25);
      },
      onSettledStationChange: (stationIdx) => {
        if (stationIdx !== this.activeStationIndex) {
          this.isManualZoomed = false;
          this.isHoverZoomed = false;
          this.applyStationUI(stationIdx);
          this.updateCameraTarget(false);
          this.requestRender(25);
        }
      },
    });

    this.touchController = new TouchController({
      canvas: this.canvasEl,
      camera: this.galleryCamera.camera,
      interactiveMeshes: this.exhibitions.interactiveMeshes,
      getActiveStation: () => this.activeStationIndex,
      isInteractionLocked: () => this.isCameraInteractionLocked(),
      onHoverZoomChange: (hovered) => {
        this.isHoverZoomed = hovered;
        this.updateCameraTarget(false);
        this.requestRender(30);
      },
      onFrameActivate: (productId) => {
        this.productDetails.open(productId);
      },
    });

    this.handleVisibilityChange = () => {
      if (document.hidden) {
        this.fpsMonitor.isActive = false;
        this.stopRenderLoop();
      } else {
        this.fpsMonitor.reset();
        this.fpsMonitor.isActive = true;
        this.requestRender(20);
      }
    };
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    // Primeiro frame 3D interativo concluído
    this.galleryRenderer.render();
    this.galleryInteractiveMs = Math.round(performance.now() - this.bootTimestamp);
    performance.mark('ramazzoni:gallery-interactive');
    this.requestRender(24);
  }

  applyQualityProfile(profile) {
    if (!this.galleryRenderer) return;
    this.lighting?.applyQualityProfile(profile);
    this.adaptiveResolution?.applyProfile(profile);
    this.galleryRenderer.applyQualityProfile(profile);
    this.assetLoader?.updateAnisotropy(profile.anisotropy);
    this.publishDiagnostics();
    this.requestRender(12);
  }

  handleViewportChange(vp) {
    if (this.galleryCamera && this.galleryRenderer) {
      this.galleryCamera.resize(vp.width, vp.height);
      this.adaptiveResolution?.sync();
      this.galleryRenderer.resize(vp.width, vp.height);
      this.scrollController?.preserveStationOnResize();
      this.updateCameraTarget(true);
      this.requestRender(18);
    }
    this.refreshVisibleCards();
    this.publishDiagnostics();
  }

  updateCameraTarget(immediate = false) {
    if (!this.galleryCamera || !this.mobileCameraProfile || !this.desktopCameraProfile) return;
    const vp = this.breakpoints.getState();
    const effectiveZoom = this.isManualZoomed || (vp.isDesktop && this.isHoverZoomed);
    const cameraDriver = vp.isMobile ? this.mobileCameraProfile : this.desktopCameraProfile;
    const pose = cameraDriver.evaluateProgress(this.continuousProgress, vp, effectiveZoom);
    this.galleryCamera.setTarget(pose, immediate);
  }

  navigateToStation(stationIndex) {
    const safeIdx = Math.max(0, Math.min(STATIONS.length - 1, stationIndex));
    if (this.isBottomSheetExpanded) {
      this.bottomSheet.setExpanded(false);
    }
    const reduced = this.preferences.getState().systemReducedMotion;
    if (this.scrollController) {
      this.scrollController.goToStation(safeIdx, { reducedMotion: reduced });
    } else {
      this.applyStationUI(safeIdx);
    }
  }

  applyStationUI(stationIndex) {
    this.activeStationIndex = stationIndex;
    const station = getStationByIndex(stationIndex);
    const product = getProductByStation(stationIndex);

    this.stationRail?.setActiveStation(stationIndex);

    if (this.prevStationBtn) {
      this.prevStationBtn.disabled = stationIndex <= 0;
    }
    if (this.nextStationBtn) {
      this.nextStationBtn.disabled = stationIndex >= STATIONS.length - 1;
    }

    if (this.zoomToggleBtn) {
      this.zoomToggleBtn.hidden = !product;
      this.zoomToggleBtn.setAttribute('aria-pressed', this.isManualZoomed ? 'true' : 'false');
      this.zoomToggleBtn.textContent = this.isManualZoomed ? 'Recuar vista' : 'Aproximar peça';
    }

    // Painel editorial visível nas estações 00 (Entrada) e 06 (Encerramento)
    if (this.editorialPanelEl) {
      if (station.kind === 'intro' || station.kind === 'outro') {
        this.editorialPanelEl.hidden = false;
        this.editorialKickerEl.textContent =
          station.kind === 'intro'
            ? 'ESTAÇÃO 00 · ENTRADA INSTITUCIONAL'
            : `ESTAÇÃO ${station.code} · ENCERRAMENTO`;
        this.editorialTitleEl.textContent = station.title;
        this.editorialSubtitleEl.textContent = station.subtitle;
        this.editorialDescEl.textContent = station.contactNote
          ? `${station.description} ${station.contactNote}`
          : station.description;
        if (this.editorialPrimaryBtn) {
          this.editorialPrimaryBtn.textContent =
            station.kind === 'intro' ? 'Explorar Galeria' : 'Rever Exposições';
        }
      } else {
        this.editorialPanelEl.hidden = true;
      }
    }

    this.stationOverlayEl?.classList.toggle('has-mobile-sheet', Boolean(product));
    this.productCard?.showProduct(product);
    this.bottomSheet?.showProduct(product);
    this.publishDiagnostics();
  }

  refreshVisibleCards() {
    const product = getProductByStation(this.activeStationIndex);
    this.productCard?.showProduct(product);
    this.bottomSheet?.showProduct(product);
    if (!this.fallbackCatalogEl?.hidden) {
      this.fallbackCatalog?.render();
    }
  }

  activateCatalogFallback(reasonMessage) {
    document.body.classList.add('is-catalog-mode');
    this.header?.updateCatalogMode(true, false);
    this.fallbackCatalog?.show({
      reasonMessage,
      webglAvailable: false,
    });
  }

  switchMode(mode) {
    if (mode === 'catalog') {
      document.body.classList.add('is-catalog-mode');
      this.preferences.setViewMode('catalog');
      this.header?.updateCatalogMode(true, this.webglOperational);
      this.stopRenderLoop();
      this.fallbackCatalog?.show({
        webglAvailable: this.webglOperational,
      });
      window.scrollTo({ top: 0, behavior: 'auto' });
      this.announce('Catálogo editorial acessível ativado.');
    } else if (this.webglOperational) {
      document.body.classList.remove('is-catalog-mode');
      this.preferences.setViewMode('3d');
      this.header?.updateCatalogMode(false, true);
      this.fallbackCatalog?.hide();
      this.scrollController?.preserveStationOnResize();
      this.updateCameraTarget(true);
      this.requestRender(30);
      this.announce('Galeria 3D interativa ativada.');
    }
    this.publishDiagnostics();
  }

  requestRender(extraFrames = 16) {
    if (!this.webglOperational || document.hidden) return;
    if (document.body.classList.contains('is-catalog-mode')) return;

    this.settleFramesRemaining = Math.max(this.settleFramesRemaining, extraFrames);
    if (this.rafId === null) {
      this.lastFrameTime = performance.now();
      this.rafId = window.requestAnimationFrame((ts) => this.tick(ts));
    }
  }

  stopRenderLoop() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  tick(nowMs) {
    this.rafId = null;
    if (!this.webglOperational || document.hidden || document.body.classList.contains('is-catalog-mode')) {
      return;
    }

    const deltaSeconds = Math.max(0.001, (nowMs - this.lastFrameTime) / 1000);
    this.lastFrameTime = nowMs;

    const reducedMotion = this.preferences.getState().systemReducedMotion;
    const cameraMoving = this.galleryCamera.update(deltaSeconds, reducedMotion);
    this.galleryRenderer.render();

    if (cameraMoving) {
      const metrics = this.fpsMonitor.recordFrame(nowMs);
      this.qualityManager.evaluate(metrics, nowMs);
      this.settleFramesRemaining = Math.max(this.settleFramesRemaining, 10);
    } else {
      this.settleFramesRemaining -= 1;
    }

    if (cameraMoving || this.settleFramesRemaining > 0) {
      this.rafId = window.requestAnimationFrame((ts) => this.tick(ts));
    }
  }

  publishDiagnostics() {
    window.__RAMAZZONI_DIAGNOSTICS__ = Object.freeze({
      webglOperational: this.webglOperational,
      catalogMode: document.body.classList.contains('is-catalog-mode'),
      activeStation: this.activeStationIndex,
      viewport: this.breakpoints?.getState() || null,
      qualityProfile: this.qualityManager?.getProfile()?.id || 'none',
      galleryInteractiveMs: this.galleryInteractiveMs || null,
      drawCalls: this.galleryRenderer?.renderer?.info?.render?.calls ?? null,
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  performance.mark('ramazzoni:dom-ready');
  new RamazzoniGalleryApp();
});
