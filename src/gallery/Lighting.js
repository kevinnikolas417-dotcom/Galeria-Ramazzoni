import * as THREE from 'three';
import { GALLERY_METRICS } from './Architecture.js';
import { PRODUCTS } from '../data/products.js';

export class GalleryLighting {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'RamazzoniLighting';
    this.exhibitionSpotlights = [];
    this.build();
  }

  build() {
    // Luz hemisférica quente/neutra para preenchimento arquitetônico suave (simula GI / AO)
    const hemiLight = new THREE.HemisphereLight(0xffe6c2, 0x1a1410, 0.68);
    this.group.add(hemiLight);

    // Luz ambiente controlada para não achatar volumes
    const ambientLight = new THREE.AmbientLight(0xffdfb8, 0.24);
    this.group.add(ambientLight);

    // Luzes quentes indiretas ao longo do corredor
    const warmPointPositionsZ = [-3.8, -19.0, -34.2, -49.5];
    for (const zPos of warmPointPositionsZ) {
      const pointLight = new THREE.PointLight(0xffc987, 2.2, 16, 1.7);
      pointLight.position.set(0, 4.75, zPos);
      this.group.add(pointLight);
    }

    // Spotlights dedicados às 5 exposições + luminárias físicas no teto
    const fixtureBodyGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.22, 12);
    const fixtureMat = new THREE.MeshStandardMaterial({
      color: 0x181512,
      roughness: 0.4,
      metalness: 0.75,
    });
    const lensGeo = new THREE.CircleGeometry(0.055, 12);
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: new THREE.Color(0xffd699),
      emissiveIntensity: 1.35,
    });

    PRODUCTS.forEach((product, idx) => {
      const zPos = GALLERY_METRICS.exhibitionBaysZ[idx];
      const isLeft = product.gallerySide === 'left';
      const wallX = isLeft ? -GALLERY_METRICS.wallHalfWidth : GALLERY_METRICS.wallHalfWidth;
      const fixtureX = isLeft ? -1.45 : 1.45;

      const spot = new THREE.SpotLight(0xfff1dc, 7.5, 11.5, Math.PI / 5.2, 0.52, 1.35);
      spot.position.set(fixtureX, 4.55, zPos);
      spot.target.position.set(wallX, GALLERY_METRICS.frameCenterY, zPos);

      // Apenas os primeiros spotlights projetam sombra estática controlada conforme perfil
      spot.castShadow = idx < 2;
      spot.shadow.mapSize.width = 1024;
      spot.shadow.mapSize.height = 1024;
      spot.shadow.bias = -0.0006;

      this.group.add(spot);
      this.group.add(spot.target);
      this.exhibitionSpotlights.push(spot);

      // Luminária física direcionada ao quadro
      const fixture = new THREE.Group();
      fixture.position.set(fixtureX, 4.62, zPos);
      fixture.lookAt(wallX, GALLERY_METRICS.frameCenterY, zPos);

      const cylinder = new THREE.Mesh(fixtureBodyGeo, fixtureMat);
      cylinder.rotation.x = Math.PI / 2;
      fixture.add(cylinder);

      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.z = 0.112;
      fixture.add(lens);

      this.group.add(fixture);
    });

    // Spotlight dedicado ao brasão de encerramento (Estação 06)
    const sanctumSpot = new THREE.SpotLight(0xffe2b0, 6.4, 12, Math.PI / 4.8, 0.55, 1.3);
    sanctumSpot.position.set(0, 4.7, GALLERY_METRICS.endWallZ + 3.2);
    sanctumSpot.target.position.set(0, 2.25, GALLERY_METRICS.endWallZ);
    this.group.add(sanctumSpot);
    this.group.add(sanctumSpot.target);
  }

  applyQualityProfile(profile) {
    const activeShadows = profile.shadows ? Math.min(2, profile.spotlightsActive) : 0;
    this.exhibitionSpotlights.forEach((spot, index) => {
      spot.visible = index < Math.max(2, profile.spotlightsActive + 2);
      spot.castShadow = index < activeShadows;
      if (spot.castShadow && profile.shadowMapSize) {
        spot.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      }
    });
  }
}
