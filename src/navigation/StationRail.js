import { STATIONS } from '../data/products.js';

export class StationRail {
  constructor({ container, onSelectStation }) {
    this.container = container;
    this.onSelectStation = onSelectStation;
    this.buttons = new Map();
    this.activeIndex = 0;
    this.render();
  }

  render() {
    if (!this.container) return;
    this.container.replaceChildren();
    this.buttons.clear();

    for (const station of STATIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rail-btn';
      btn.textContent = station.code;
      btn.setAttribute('aria-label', `Estação ${station.code}: ${station.title}`);
      if (station.index === this.activeIndex) {
        btn.setAttribute('aria-current', 'step');
      }

      btn.addEventListener('click', () => {
        if (typeof this.onSelectStation === 'function') {
          this.onSelectStation(station.index);
        }
      });

      this.container.appendChild(btn);
      this.buttons.set(station.index, btn);
    }
  }

  setActiveStation(stationIndex) {
    this.activeIndex = stationIndex;
    for (const [idx, btn] of this.buttons.entries()) {
      if (idx === stationIndex) {
        btn.setAttribute('aria-current', 'step');
      } else {
        btn.removeAttribute('aria-current');
      }
    }
  }

  dispose() {
    if (this.container) {
      this.container.replaceChildren();
    }
    this.buttons.clear();
  }
}
