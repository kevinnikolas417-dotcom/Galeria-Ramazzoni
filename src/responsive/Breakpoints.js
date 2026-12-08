export const DESKTOP_MIN_WIDTH = 960;

export class Breakpoints {
  constructor({ stageElement, onChange }) {
    this.stageElement = stageElement || document.documentElement;
    this.onChange = onChange;
    this.state = this.measure();

    this.resizeObserver = null;
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.stageElement);
    }

    this.windowResizeHandler = () => this.handleResize();
    window.addEventListener('resize', this.windowResizeHandler, { passive: true });
    window.addEventListener('orientationchange', this.windowResizeHandler, { passive: true });
  }

  measure() {
    const rect = this.stageElement.getBoundingClientRect();
    const width = Math.round(rect.width || window.innerWidth || 390);
    const height = Math.round(rect.height || window.innerHeight || 844);
    const isMobile = width < DESKTOP_MIN_WIDTH;
    const isLandscape = width > height;

    return {
      width,
      height,
      aspect: height > 0 ? width / height : 1,
      isMobile,
      isDesktop: !isMobile,
      isLandscapeMobile: isMobile && isLandscape,
      profile: isMobile ? 'mobile' : 'desktop',
    };
  }

  handleResize() {
    const next = this.measure();
    const widthChanged = next.width !== this.state.width;
    const heightDelta = Math.abs(next.height - this.state.height);
    const orientationChanged = next.isLandscapeMobile !== this.state.isLandscapeMobile;

    // Evita recalcular layout completo em microvariações de barra de URL mobile (< 64px), mas atualiza canvas
    if (!widthChanged && !orientationChanged && next.isMobile && heightDelta < 4) {
      return;
    }

    this.state = next;
    if (typeof this.onChange === 'function') {
      this.onChange(this.state);
    }
  }

  getState() {
    return { ...this.state };
  }

  dispose() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    window.removeEventListener('resize', this.windowResizeHandler);
    window.removeEventListener('orientationchange', this.windowResizeHandler);
  }
}
