export const QUALITY_PROFILES = Object.freeze({
  economy: {
    id: 'economy',
    label: 'Econômica',
    textureSize: 512,
    maxDpr: 1.0,
    shadows: false,
    bloom: false,
    spotlightsActive: 2,
    anisotropy: 1,
    targetFps: 30,
  },
  balanced: {
    id: 'balanced',
    label: 'Equilibrada',
    textureSize: 1024,
    maxDpr: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    bloom: false,
    spotlightsActive: 3,
    anisotropy: 2,
    targetFps: 45,
  },
  high: {
    id: 'high',
    label: 'Alta',
    textureSize: 2048,
    maxDpr: 1.5,
    shadows: true,
    shadowMapSize: 1536,
    bloom: true,
    bloomStrength: 0.24,
    spotlightsActive: 5,
    anisotropy: 4,
    targetFps: 60,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    textureSize: 2048,
    maxDpr: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    bloomStrength: 0.32,
    spotlightsActive: 5,
    anisotropy: 8,
    targetFps: 60,
  },
});

const PROFILE_ORDER = ['economy', 'balanced', 'high', 'ultra'];

export class QualityManager {
  constructor({ initialProfile = 'balanced', onProfileChange = null } = {}) {
    // Inicia de forma conservadora conforme Seção 7 da especificação
    this.currentIndex = Math.max(0, PROFILE_ORDER.indexOf(initialProfile));
    this.manualLock = null;
    this.onProfileChange = onProfileChange;

    this.stableHighSince = null;
    this.degradedLowSince = null;
    this.lastSwitchAt = -Infinity;

    // Janelas de histerese para impedir oscilação visual
    this.upgradeHoldMs = 3600;
    this.downgradeHoldMs = 1700;
    this.cooldownMs = 4000;
  }

  getProfile() {
    const key = this.manualLock || PROFILE_ORDER[this.currentIndex];
    return QUALITY_PROFILES[key] || QUALITY_PROFILES.balanced;
  }

  setPreference(pref) {
    if (pref === 'auto') {
      this.manualLock = null;
      return;
    }
    if (QUALITY_PROFILES[pref]) {
      this.manualLock = pref;
      this.notify();
    }
  }

  evaluate(metrics, nowMs) {
    if (this.manualLock || !metrics || !metrics.ready) return;
    if (nowMs - this.lastSwitchAt < this.cooldownMs) return;

    const { fps } = metrics;

    // Queda sustentada de FPS -> reduz um nível com histerese
    const downgradeThreshold = this.currentIndex >= 2 ? 46 : 27;
    if (fps < downgradeThreshold && this.currentIndex > 0) {
      this.stableHighSince = null;
      if (this.degradedLowSince === null) {
        this.degradedLowSince = nowMs;
      } else if (nowMs - this.degradedLowSince >= this.downgradeHoldMs) {
        this.currentIndex -= 1;
        this.lastSwitchAt = nowMs;
        this.degradedLowSince = null;
        this.notify();
      }
      return;
    }

    this.degradedLowSince = null;

    // Estabilidade alta sustentada -> sobe um nível com histerese
    if (fps >= 57 && this.currentIndex < PROFILE_ORDER.length - 1) {
      if (this.stableHighSince === null) {
        this.stableHighSince = nowMs;
      } else if (nowMs - this.stableHighSince >= this.upgradeHoldMs) {
        this.currentIndex += 1;
        this.lastSwitchAt = nowMs;
        this.stableHighSince = null;
        this.notify();
      }
    } else {
      this.stableHighSince = null;
    }
  }

  notify() {
    if (typeof this.onProfileChange === 'function') {
      this.onProfileChange(this.getProfile());
    }
  }
}
