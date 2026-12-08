import * as THREE from 'three';

export class GalleryCamera {
  constructor({ width = 1280, height = 720 } = {}) {
    const aspect = height > 0 ? width / height : 16 / 9;
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.12, 85);
    this.currentPosition = new THREE.Vector3(0, 1.65, 3.2);
    this.currentLookAt = new THREE.Vector3(0, 1.65, -10);
    this.targetPosition = this.currentPosition.clone();
    this.targetLookAt = this.currentLookAt.clone();
    this.targetFov = 50;

    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookAt);
  }

  resize(width, height) {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setTarget({ position, lookAt, fov }, immediate = false) {
    if (position) {
      this.targetPosition.set(position.x, position.y, position.z);
    }
    if (lookAt) {
      this.targetLookAt.set(lookAt.x, lookAt.y, lookAt.z);
    }
    if (typeof fov === 'number' && fov > 20 && fov < 95) {
      this.targetFov = fov;
    }

    if (immediate) {
      this.currentPosition.copy(this.targetPosition);
      this.currentLookAt.copy(this.targetLookAt);
      this.camera.fov = this.targetFov;
      this.camera.position.copy(this.currentPosition);
      this.camera.lookAt(this.currentLookAt);
      this.camera.updateProjectionMatrix();
    }
  }

  update(deltaSeconds, reducedMotion = false) {
    const damping = reducedMotion ? 1 : 1 - Math.exp(-6.5 * Math.min(deltaSeconds, 0.1));

    this.currentPosition.lerp(this.targetPosition, damping);
    this.currentLookAt.lerp(this.targetLookAt, damping);

    if (Math.abs(this.camera.fov - this.targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.targetFov, damping);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookAt);

    const posDelta = this.currentPosition.distanceToSquared(this.targetPosition);
    const lookDelta = this.currentLookAt.distanceToSquared(this.targetLookAt);
    const fovDelta = Math.abs(this.camera.fov - this.targetFov);

    // Retorna true se a câmera ainda estiver em movimento perceptível
    return posDelta > 0.000015 || lookDelta > 0.000015 || fovDelta > 0.03;
  }
}
