import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { STATIONS } from '../data/products.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export class ScrollController {
  constructor({ trackElement, onProgressChange, onSettledStationChange, isLocked }) {
    this.trackElement = trackElement;
    this.onProgressChange = onProgressChange;
    this.onSettledStationChange = onSettledStationChange;
    this.isLocked = isLocked;

    this.stationCount = STATIONS.length;
    this.maxIndex = this.stationCount - 1;
    this.progress = 0;
    this.activeStation = 0;
    this.scrollTween = null;
    this.settleTimer = null;

    this.setupScrollTrigger();
    this.handleKeyDown = this.onKeyDown.bind(this);
    window.addEventListener('keydown', this.handleKeyDown);
  }

  setupScrollTrigger() {
    if (!this.trackElement) return;

    this.trigger = ScrollTrigger.create({
      trigger: this.trackElement,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.35,
      onUpdate: (self) => {
        if (typeof this.isLocked === 'function' && this.isLocked()) {
          return;
        }
        const nextProgress = self.progress * this.maxIndex;
        this.applyProgress(nextProgress);
      },
    });
  }

  applyProgress(nextProgress) {
    this.progress = Math.max(0, Math.min(this.maxIndex, nextProgress));
    if (typeof this.onProgressChange === 'function') {
      this.onProgressChange(this.progress);
    }

    const nearest = Math.round(this.progress);
    if (nearest !== this.activeStation) {
      this.activeStation = nearest;
      if (typeof this.onSettledStationChange === 'function') {
        this.onSettledStationChange(this.activeStation);
      }
    }

    window.clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => {
      const settled = Math.round(this.progress);
      if (settled !== this.activeStation) {
        this.activeStation = settled;
      }
      if (typeof this.onSettledStationChange === 'function') {
        this.onSettledStationChange(this.activeStation);
      }
    }, 140);
  }

  goToStation(targetIndex, { immediate = false, reducedMotion = false } = {}) {
    const safeIndex = Math.max(0, Math.min(this.maxIndex, Math.round(targetIndex)));
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const targetY = this.maxIndex > 0 ? (safeIndex / this.maxIndex) * maxScroll : 0;

    if (this.scrollTween) {
      this.scrollTween.kill();
      this.scrollTween = null;
    }

    if (immediate || reducedMotion || maxScroll === 0) {
      window.scrollTo(0, targetY);
      this.applyProgress(safeIndex);
      return;
    }

    const proxy = { y: window.scrollY };
    this.scrollTween = gsap.to(proxy, {
      y: targetY,
      duration: 0.95,
      ease: 'power2.inOut',
      onUpdate: () => {
        window.scrollTo(0, proxy.y);
      },
      onComplete: () => {
        this.scrollTween = null;
        this.applyProgress(safeIndex);
      },
    });
  }

  preserveStationOnResize() {
    ScrollTrigger.refresh();
    this.goToStation(this.activeStation, { immediate: true });
  }

  onKeyDown(event) {
    if (typeof this.isLocked === 'function' && this.isLocked()) return;

    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.goToStation(this.activeStation + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'PageUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      this.goToStation(this.activeStation - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.goToStation(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      this.goToStation(this.maxIndex);
    }
  }

  dispose() {
    window.clearTimeout(this.settleTimer);
    window.removeEventListener('keydown', this.handleKeyDown);
    if (this.scrollTween) {
      this.scrollTween.kill();
    }
    if (this.trigger) {
      this.trigger.kill();
    }
  }
}
