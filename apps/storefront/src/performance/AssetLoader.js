import * as THREE from 'three';

export class AssetLoader {
  constructor({ onAssetError = null, onTextureReady = null } = {}) {
    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin('anonymous'); // fotos publicadas vêm do Storage público (CORS aberto para leitura)
    this.cache = new Map();
    this.disposed = false;
    this.onAssetError = onAssetError;
    this.onTextureReady = onTextureReady;
  }

  loadProductTexture(url, { anisotropy = 2, label = 'Peça Ramazzoni' } = {}) {
    if (!url) {
      return Promise.resolve(this.createRecoverableTexture(label));
    }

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
          // sRGB sem dupla correção gama — preserva fidelidade cromática comercial (Guia Fotográfico Seção 9)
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

  evictTexture(url, activeTexturesSet = new Set()) {
    if (!url || !this.cache.has(url)) return;
    const tex = this.cache.get(url);
    if (activeTexturesSet.has(tex)) return;
    tex.dispose();
    this.cache.delete(url);
  }

  updateAnisotropy(level) {
    for (const texture of this.cache.values()) {
      texture.anisotropy = level;
      texture.needsUpdate = true;
    }
  }

  createRecoverableTexture(label) {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#F1EDE5';
      ctx.fillRect(0, 0, 480, 640);
      ctx.strokeStyle = '#B58A3A';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, 440, 600);
      ctx.fillStyle = '#191817';
      ctx.font = '500 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 240, 300);
      ctx.fillStyle = '#6c5d4e';
      ctx.font = '14px sans-serif';
      ctx.fillText('Fotografia indisponível nesta variante', 240, 336);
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
