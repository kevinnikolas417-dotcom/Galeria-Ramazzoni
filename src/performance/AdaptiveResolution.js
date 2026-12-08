export class AdaptiveResolution {
  constructor(rendererWrapper) {
    this.rendererWrapper = rendererWrapper;
    this.currentMaxDpr = 1.25;
  }

  applyProfile(profile) {
    if (!profile) return;
    this.currentMaxDpr = profile.maxDpr;
    this.sync();
  }

  sync() {
    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const effectiveDpr = Math.min(deviceDpr, this.currentMaxDpr);
    this.rendererWrapper.setPixelRatio(effectiveDpr);
  }
}
