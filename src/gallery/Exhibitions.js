import * as THREE from 'three';
import { GALLERY_METRICS } from './Architecture.js';
import { PRODUCTS } from '../data/products.js';

function createPlaqueTexture(stationCode, title, isProvisional) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#151210';
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = '#c8a45d';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 492, 140);

    ctx.fillStyle = '#c8a45d';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(`EXPOSIÇÃO ${stationCode}`, 30, 48);

    ctx.fillStyle = '#f4f0e8';
    ctx.font = '500 32px Georgia, "Times New Roman", serif';
    ctx.fillText(title, 30, 92);

    ctx.fillStyle = isProvisional ? '#d8b26e' : '#a89c8d';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(
      isProvisional ? 'Asset visual provisório · Ramazzoni' : 'Acervo Fotográfico Real · Ramazzoni',
      30,
      128
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GalleryExhibitions {
  constructor({ assetLoader }) {
    this.assetLoader = assetLoader;
    this.group = new THREE.Group();
    this.group.name = 'RamazzoniExhibitions';
    this.interactiveMeshes = [];
    this.stationAnchors = new Map();
    this.photoMeshesByProduct = new Map();

    this.maxPhotoOpeningWidth = 1.66;
    this.maxPhotoOpeningHeight = 2.08;

    this.buildFrames();
  }

  buildFrames() {
    // Entrada (Estação 00)
    this.stationAnchors.set(0, {
      stationIndex: 0,
      kind: 'intro',
      focusPoint: new THREE.Vector3(0, 2.05, -15.2),
      z: 2.6,
      side: 'center',
    });

    const nicheMat = new THREE.MeshStandardMaterial({
      color: 0x15120f,
      roughness: 0.9,
      metalness: 0.05,
    });

    const goldFrameMat = new THREE.MeshStandardMaterial({
      color: 0xc8a45d,
      roughness: 0.3,
      metalness: 0.85,
    });

    const matboardMat = new THREE.MeshStandardMaterial({
      color: 0xf2ede4,
      roughness: 0.92,
      metalness: 0.0,
    });

    const nicheGeo = new THREE.BoxGeometry(0.08, 3.25, 2.68);
    const outerFrameGeo = new THREE.BoxGeometry(0.11, 2.54, 2.04);
    const matboardGeo = new THREE.PlaneGeometry(1.88, 2.38);
    const plaqueGeo = new THREE.PlaneGeometry(0.66, 0.21);

    PRODUCTS.forEach((product, idx) => {
      const zPos = GALLERY_METRICS.exhibitionBaysZ[idx];
      const isLeft = product.gallerySide === 'left';
      const wallX = isLeft ? -GALLERY_METRICS.wallHalfWidth : GALLERY_METRICS.wallHalfWidth;
      const inwardDir = isLeft ? 1 : -1;
      const rotationY = isLeft ? Math.PI / 2 : -Math.PI / 2;

      const stationGroup = new THREE.Group();
      stationGroup.position.set(wallX + inwardDir * 0.04, GALLERY_METRICS.frameCenterY, zPos);

      // Nicho arquitetônico escuro
      const niche = new THREE.Mesh(nicheGeo, nicheMat);
      stationGroup.add(niche);

      // Moldura dourada escovada
      const outerFrame = new THREE.Mesh(outerFrameGeo, goldFrameMat);
      outerFrame.position.x = inwardDir * 0.045;
      outerFrame.castShadow = true;
      outerFrame.receiveShadow = true;
      stationGroup.add(outerFrame);

      // Passe-partout off-white de museu
      const matboard = new THREE.Mesh(matboardGeo, matboardMat);
      matboard.position.x = inwardDir * 0.104;
      matboard.rotation.y = rotationY;
      stationGroup.add(matboard);

      // Plano fotográfico com fidelidade cromática comercial 100% (sem distorção de toneMapping/bloom)
      const primaryImg = product.images[0];
      const aspect =
        primaryImg && primaryImg.width && primaryImg.height
          ? primaryImg.width / primaryImg.height
          : 0.8;
      const { width, height } = this.computeContainedDimensions(aspect);

      const photoGeo = new THREE.PlaneGeometry(width, height);
      const photoMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false,
      });

      const photoMesh = new THREE.Mesh(photoGeo, photoMat);
      photoMesh.position.x = inwardDir * 0.109;
      photoMesh.rotation.y = rotationY;
      photoMesh.userData = {
        stationIndex: product.stationIndex,
        productId: product.id,
      };
      stationGroup.add(photoMesh);

      this.interactiveMeshes.push(photoMesh);
      this.photoMeshesByProduct.set(product.id, photoMesh);

      // Placa museológica lateral/inferior
      const plaqueTex = createPlaqueTexture(
        product.stationCode,
        product.name,
        product.isProvisionalPhoto
      );
      const plaqueMat = new THREE.MeshBasicMaterial({
        map: plaqueTex,
        toneMapped: false,
      });
      const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
      plaqueMesh.position.set(inwardDir * 0.05, -1.46, 0);
      plaqueMesh.rotation.y = rotationY;
      stationGroup.add(plaqueMesh);

      this.group.add(stationGroup);

      this.stationAnchors.set(product.stationIndex, {
        stationIndex: product.stationIndex,
        productId: product.id,
        kind: 'exhibition',
        side: product.gallerySide,
        z: zPos,
        focusPoint: new THREE.Vector3(
          wallX + inwardDir * 0.12,
          GALLERY_METRICS.frameCenterY,
          zPos
        ),
      });
    });

    // Encerramento (Estação 06)
    this.stationAnchors.set(6, {
      stationIndex: 6,
      kind: 'outro',
      side: 'center',
      z: GALLERY_METRICS.endWallZ,
      focusPoint: new THREE.Vector3(0, 2.22, GALLERY_METRICS.endWallZ + 0.15),
    });
  }

  computeContainedDimensions(aspect) {
    let width = this.maxPhotoOpeningWidth;
    let height = width / aspect;

    if (height > this.maxPhotoOpeningHeight) {
      height = this.maxPhotoOpeningHeight;
      width = height * aspect;
    }

    return { width, height };
  }

  async loadProgressiveTextures(anisotropy = 2) {
    if (!this.assetLoader || PRODUCTS.length === 0) return;

    // 1. Carrega prioritariamente a primeira exposição (Estação 01 — Moletom Gola real)
    const firstProduct = PRODUCTS[0];
    await this.applyTextureToProduct(firstProduct, anisotropy);

    // 2. Pré-carrega progressivamente as próximas estações (02 a 05) sem travar a thread principal
    const remainingQueue = PRODUCTS.slice(1).map((prod) => ({
      product: prod,
      url: prod.images[0].src,
      label: prod.name,
    }));

    for (const entry of remainingQueue) {
      this.assetLoader
        .loadProductTexture(entry.url, { anisotropy, label: entry.label })
        .then((texture) => {
          this.bindTexture(entry.product, texture);
        });
    }
  }

  async applyTextureToProduct(product, anisotropy) {
    const img = product.images[0];
    if (!img) return;
    const texture = await this.assetLoader.loadProductTexture(img.src, {
      anisotropy,
      label: product.name,
    });
    this.bindTexture(product, texture);
  }

  bindTexture(product, texture) {
    const mesh = this.photoMeshesByProduct.get(product.id);
    if (!mesh || !texture) return;

    // Ajusta geometria exatamente à proporção natural da foto carregada para zero deformação
    const imageEl = texture.image;
    if (imageEl && imageEl.width > 0 && imageEl.height > 0) {
      const naturalAspect = imageEl.width / imageEl.height;
      const { width, height } = this.computeContainedDimensions(naturalAspect);
      mesh.geometry.dispose();
      mesh.geometry = new THREE.PlaneGeometry(width, height);
    }

    mesh.material.map = texture;
    mesh.material.needsUpdate = true;
  }

  getStationAnchor(stationIndex) {
    return this.stationAnchors.get(stationIndex) || this.stationAnchors.get(0);
  }
}
