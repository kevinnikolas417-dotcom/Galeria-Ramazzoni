import { canFitInStorage, safeParseStorageJSON } from '../utils/Validation.js';

const STORAGE_KEY = 'ramazzoni_gallery_prefs_v1';
const SCHEMA_VERSION = 1;

const VALID_VIEW_MODES = new Set(['3d', 'catalog']);
const VALID_QUALITY_MODES = new Set(['auto', 'ultra', 'high', 'balanced', 'economy']);

export class Preferences {
  constructor() {
    this.listeners = new Set();
    this.reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    this.state = {
      viewMode: '3d',
      qualityPreference: 'auto',
      systemReducedMotion: Boolean(this.reducedMotionQuery?.matches),
    };

    this.load();

    if (this.reducedMotionQuery) {
      this.handleMotionChange = (event) => {
        this.state.systemReducedMotion = Boolean(event.matches);
        this.emit();
      };
      this.reducedMotionQuery.addEventListener('change', this.handleMotionChange);
    }
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;

      const parsed = safeParseStorageJSON(raw);
      if (!parsed.ok || parsed.data.version !== SCHEMA_VERSION) {
        window.localStorage.removeItem(STORAGE_KEY);
        return;
      }

      const { viewMode, qualityPreference } = parsed.data;
      if (VALID_VIEW_MODES.has(viewMode)) {
        this.state.viewMode = viewMode;
      }
      if (VALID_QUALITY_MODES.has(qualityPreference)) {
        this.state.qualityPreference = qualityPreference;
      }
    } catch {
      // Storage indisponível (modo privado restrito); segue em memória sem quebrar.
    }
  }

  save() {
    try {
      const payload = JSON.stringify({
        version: SCHEMA_VERSION,
        viewMode: this.state.viewMode,
        qualityPreference: this.state.qualityPreference,
      });
      if (canFitInStorage(payload)) {
        window.localStorage.setItem(STORAGE_KEY, payload);
      }
    } catch {
      // Ignora falha de escrita em ambientes com storage bloqueado.
    }
  }

  getState() {
    return { ...this.state };
  }

  setViewMode(mode) {
    if (!VALID_VIEW_MODES.has(mode) || this.state.viewMode === mode) return;
    this.state.viewMode = mode;
    this.save();
    this.emit();
  }

  setQualityPreference(profile) {
    if (!VALID_QUALITY_MODES.has(profile) || this.state.qualityPreference === profile) return;
    this.state.qualityPreference = profile;
    this.save();
    this.emit();
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  dispose() {
    if (this.reducedMotionQuery && this.handleMotionChange) {
      this.reducedMotionQuery.removeEventListener('change', this.handleMotionChange);
    }
    this.listeners.clear();
  }
}
