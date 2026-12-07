import * as THREE from 'three';

export class TouchController {
  constructor({
    canvas,
    camera,
    interactiveMeshes,
    getActiveStation,
    isInteractionLocked,
    onHoverZoomChange,
    onFrameActivate,
  }) {
    this.canvas = canvas;
    this.camera = camera;
    this.interactiveMeshes = interactiveMeshes || [];
    this.getActiveStation = getActiveStation;
    this.isInteractionLocked = isInteractionLocked;
    this.onHoverZoomChange = onHoverZoomChange;
    this.onFrameActivate = onFrameActivate;

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.isHoveringActiveFrame = false;
    this.pointerDownPos = null;

    this.handlePointerMove = this.onPointerMove.bind(this);
    this.handlePointerDown = this.onPointerDown.bind(this);
    this.handlePointerUp = this.onPointerUp.bind(this);

    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp, { passive: true });
  }

  isTargetOverUIOverlay(eventTarget) {
    if (!eventTarget || !(eventTarget instanceof Element)) return false;
    return Boolean(
      eventTarget.closest(
        'button, a, input, select, .product-card, .bottom-sheet, .editorial-panel, .station-rail, .quick-controls, .site-header, .modal-backdrop'
      )
    );
  }

  pickExhibition(clientX, clientY) {
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    this.pointerNDC.x = (clientX / width) * 2 - 1;
    this.pointerNDC.y = -(clientY / height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
    if (hits.length === 0) return null;
    return hits[0].object.userData || null;
  }

  onPointerMove(event) {
    if (event.pointerType !== 'mouse') return;
    if (this.isInteractionLocked() || this.isTargetOverUIOverlay(event.target)) {
      this.setHoverState(false);
      return;
    }

    const hit = this.pickExhibition(event.clientX, event.clientY);
    const activeStation = this.getActiveStation();
    const hoveringCurrent = Boolean(hit && hit.stationIndex === activeStation);
    this.setHoverState(hoveringCurrent);
  }

  onPointerDown(event) {
    if (this.isInteractionLocked() || this.isTargetOverUIOverlay(event.target)) {
      this.pointerDownPos = null;
      return;
    }
    this.pointerDownPos = { x: event.clientX, y: event.clientY, time: performance.now() };
  }

  onPointerUp(event) {
    if (!this.pointerDownPos || this.isInteractionLocked() || this.isTargetOverUIOverlay(event.target)) {
      this.pointerDownPos = null;
      return;
    }

    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    const elapsed = performance.now() - this.pointerDownPos.time;
    this.pointerDownPos = null;

    // Distingue toque/clique intencional de gesto de rolagem
    if (Math.hypot(dx, dy) > 14 || elapsed > 550) return;

    const hit = this.pickExhibition(event.clientX, event.clientY);
    if (hit && hit.stationIndex === this.getActiveStation() && hit.productId) {
      if (typeof this.onFrameActivate === 'function') {
        this.onFrameActivate(hit.productId);
      }
    }
  }

  setHoverState(nextHover) {
    if (this.isHoveringActiveFrame === nextHover) return;
    this.isHoveringActiveFrame = nextHover;
    document.body.classList.toggle('is-frame-hovered', nextHover);
    if (typeof this.onHoverZoomChange === 'function') {
      this.onHoverZoomChange(nextHover);
    }
  }

  dispose() {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    document.body.classList.remove('is-frame-hovered');
  }
}
