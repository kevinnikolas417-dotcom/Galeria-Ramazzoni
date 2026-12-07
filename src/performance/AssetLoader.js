import * as THREE from 'three';

export class AssetLoader {
  constructor({ onAssetError = null, onTextureReady = null } = {}) {
    this.textureLoader = new THREE.TextureLoader();
    this.cache = new Map();
    this.disposed = false;
    this.onAssetError = onAssetError;
    this.onTextureReady = onTextureReady;
  }

  loadProductTexture(url, { anisotropy = 2, label = 'Peça Ramazzoni' } = {}) {
    if (this.cache.has(url)) {
      return Promise.resolve(this.cache.get(url));
    }

    return new Promise((resolve) => {
      this.textureLoader.load(
        url,
        (texture) => {
          if (this.disposed) {
            texture.dispose();
            return;
          }
          // Preserva fidelidade cromática comercial exata (Seção 3)
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = anisotropy;
          texture.generateMipmaps = true;
          texture.minFilter = THREE.LinearMipmapLinearFilter;
          texture.magFilter = THREE.LinearFilter;
          texture.needsUpdate = true;

          this.cache.set(url, texture);
          if (typeof this.onTextureReady === 'function') {
            this.onTextureReady(url, texture);
          }
          resolve(texture);
        },
        undefined,
        () => {
          const fallback = this.createRecoverableTexture(label);
          this.cache.set(url, fallback);
          if (typeof this.onAssetError === 'function') {
            this.onAssetError(url);
          }
          resolve(fallback);
        }
      );
    });
  }

  preloadQueue(items, anisotropy = 2) {
    let chain = Promise.resolve();
    for (const item of items) {
      chain = chain.then(
        () =>
          new Promise((resolve) => {
            const schedule =
              typeof window !== 'undefined' && 'requestIdleCallback' in window
                ? (cb) => window.requestIdleCallback(cb, { timeout: 600 })
                : (cb) => window.setTimeout(cb, 90);

            schedule(() => {
              if (this.disposed) {
                resolve();
                return;
              }
              this.loadProductTexture(item.url, {
                anisotropy,
                label: item.label,
              }).then(() => resolve());
            });
          })
      );
    }
    return chain;
  }

  updateAnisotropy(level) {
    for (const texture of this.cache.values()) {
      texture.anisotropy = level;
      texture.needsUpdate = true;
    }
  }

  createRecoverableTexture(label) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f2ede4';
      ctx.fillRect(0, 0, 512, 640);
      ctx.strokeStyle = '#c8a45d';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, 472, 600);
      ctx.fillStyle = '#181512';
      ctx.font = '600 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 256, 300);
      ctx.fillStyle = '#6c5d4e';
      ctx.font = '14px sans-serif';
      ctx.fillText('Imagem indisponível — consulte o catálogo', 256, 336);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  dispose() {
    this.disposed = true;
    for (const texture of this.cache.values()) {
      texture.dispose();
    }
    this.cache.clear();
  }
}
