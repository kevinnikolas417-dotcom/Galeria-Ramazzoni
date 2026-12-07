import * as THREE from 'three';

export class GalleryScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0908);
    // Neblina arquitetônica quente suave ao fundo do corredor para profundidade espacial
    this.scene.fog = new THREE.FogExp2(0x0d0a08, 0.0175);
  }

  add(object3d) {
    this.scene.add(object3d);
  }

  dispose() {
    this.scene.traverse((child) => {
      if (child.geometry) {
        child.geometry.dispose();
      }
      if (child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of materials) {
          for (const value of Object.values(mat)) {
            if (value && typeof value === 'object' && value.isTexture) {
              value.dispose();
            }
          }
          mat.dispose();
        }
      }
    });
    this.scene.clear();
  }
}
