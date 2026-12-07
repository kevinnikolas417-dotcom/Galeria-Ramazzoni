export class FPSMonitor {
  constructor({ sampleSize = 45 } = {}) {
    this.sampleSize = sampleSize;
    this.frameTimes = [];
    this.lastTimestamp = 0;
    this.isActive = true;
  }

  reset() {
    this.frameTimes.length = 0;
    this.lastTimestamp = 0;
  }

  recordFrame(nowMs) {
    if (!this.isActive) {
      this.lastTimestamp = nowMs;
      return null;
    }

    if (this.lastTimestamp > 0) {
      const delta = nowMs - this.lastTimestamp;
      // Ignora pausas longas de troca de aba (> 250ms) para não distorcer a média
      if (delta > 1 && delta < 250) {
        this.frameTimes.push(delta);
        if (this.frameTimes.length > this.sampleSize) {
          this.frameTimes.shift();
        }
      }
    }

    this.lastTimestamp = nowMs;
    return this.getMetrics();
  }

  getMetrics() {
    if (this.frameTimes.length < 12) {
      return { ready: false, avgFrameMs: 16.67, fps: 60 };
    }

    let sum = 0;
    for (let i = 0; i < this.frameTimes.length; i += 1) {
      sum += this.frameTimes[i];
    }

    const avgFrameMs = sum / this.frameTimes.length;
    const fps = avgFrameMs > 0 ? 1000 / avgFrameMs : 60;
    return {
      ready: true,
      avgFrameMs,
      fps,
    };
  }
}
