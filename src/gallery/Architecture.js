import * as THREE from 'three';

export const GALLERY_METRICS = Object.freeze({
  corridorWidth: 7.2,
  wallHalfWidth: 3.6,
  baySpacing: 7.6,
  archCount: 8,
  endWallZ: -53.4,
  frameCenterY: 2.18,
  exhibitionBaysZ: [-11.4, -19.0, -26.6, -34.2, -41.8],
});

function createPlasterRoughnessTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#b6afa6';
    ctx.fillRect(0, 0, size, size);

    // Microtextura mineral sutil para paredes arquitetônicas e ambient occlusion
    const step = Math.max(2, Math.floor(size / 128));
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const shade = Math.floor(150 + frac * 65);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(x, y, step, step);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  return tex;
}

function createFloorTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181614';
    ctx.fillRect(0, 0, size, size);

    // Placas arquitetônicas de basalto escuro polido com juntas discretas
    ctx.strokeStyle = '#25211d';
    ctx.lineWidth = 2;
    const half = size / 2;
    ctx.strokeRect(1, 1, half - 2, half - 2);
    ctx.strokeRect(half + 1, 1, half - 2, half - 2);
    ctx.strokeRect(1, half + 1, half - 2, half - 2);
    ctx.strokeRect(half + 1, half + 1, half - 2, half - 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEndWallCrestTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#120f0d';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.strokeStyle = '#c8a45d';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 968, 456);

    // Coroa de louros minimalista inspirada na etiqueta oficial Ramazzoni
    ctx.beginPath();
    ctx.arc(512, 175, 64, 0.25 * Math.PI, 0.75 * Math.PI, true);
    ctx.strokeStyle = '#d9b56d';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#e7cf9b';
    ctx.font = '500 56px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText('R A M A Z Z O N I', 512, 316);

    ctx.fillStyle = '#c8a45d';
    ctx.font = 'italic 28px Georgia, "Times New Roman", serif';
    ctx.fillText('Muito mais que roupas.', 512, 372);

    ctx.fillStyle = '#9a8c7b';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('THE GALLERY · ARQUITETURA & CURADORIA AUTORAL', 512, 424);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GalleryArchitecture {
  constructor({ textureSize = 1024 } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'RamazzoniArchitecture';
    this.generatedTextures = [];
    this.build(textureSize);
  }

  build(textureSize) {
    const plasterRoughMap = createPlasterRoughnessTexture(Math.min(1024, textureSize));
    const floorColorMap = createFloorTexture(Math.min(1024, textureSize));
    const endCrestMap = createEndWallCrestTexture();
    this.generatedTextures.push(plasterRoughMap, floorColorMap, endCrestMap);

    // Materiais PBR compartilhados
    const wallMaterial = new THREE.MeshStandardMaterial({
      color: 0x1e1a17,
      roughness: 0.86,
      roughnessMap: plasterRoughMap,
      bumpMap: plasterRoughMap,
      bumpScale: 0.015,
      metalness: 0.04,
    });

    const archStoneMaterial = new THREE.MeshStandardMaterial({
      color: 0x28221d,
      roughness: 0.76,
      roughnessMap: plasterRoughMap,
      bumpMap: plasterRoughMap,
      bumpScale: 0.012,
      metalness: 0.08,
    });

    const floorMaterial = new THREE.MeshStandardMaterial({
      map: floorColorMap,
      roughness: 0.28,
      metalness: 0.16,
    });

    const brassTrimMaterial = new THREE.MeshStandardMaterial({
      color: 0xc8a45d,
      roughness: 0.32,
      metalness: 0.84,
    });

    // Fita de iluminação indireta quente embutida nos arcos (HDR leve para bloom controlado)
    const coveEmissiveMaterial = new THREE.MeshStandardMaterial({
      color: 0xffdfa8,
      emissive: new THREE.Color(0xffc773),
      emissiveIntensity: 1.28,
      roughness: 0.2,
      metalness: 0.0,
    });

    const walnutWoodMaterial = new THREE.MeshStandardMaterial({
      color: 0x2d1e15,
      roughness: 0.58,
      metalness: 0.06,
    });

    const darkLeatherMaterial = new THREE.MeshStandardMaterial({
      color: 0x17120f,
      roughness: 0.42,
      metalness: 0.08,
    });

    const totalLength = 62;
    const centerZ = -26;

    // 1. Piso escuro com reflexos discretos + filetes guia dourados
    const floorGeo = new THREE.PlaneGeometry(GALLERY_METRICS.corridorWidth, totalLength);
    const floorMesh = new THREE.Mesh(floorGeo, floorMaterial);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, centerZ);
    floorMesh.receiveShadow = true;
    this.group.add(floorMesh);

    const railStripGeo = new THREE.PlaneGeometry(0.035, totalLength - 4);
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(railStripGeo, brassTrimMaterial);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(side * 2.15, 0.003, centerZ);
      this.group.add(strip);
    }

    // 2. Paredes laterais, rodapés em madeira escura/ouro e teto abobadado escuro
    const sideWallGeo = new THREE.PlaneGeometry(totalLength, 6.2);
    const baseboardGeo = new THREE.BoxGeometry(0.08, 0.18, totalLength);

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(sideWallGeo, wallMaterial);
      wall.position.set(side * GALLERY_METRICS.wallHalfWidth, 3.1, centerZ);
      wall.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      wall.receiveShadow = true;
      this.group.add(wall);

      const baseboard = new THREE.Mesh(baseboardGeo, walnutWoodMaterial);
      baseboard.position.set(side * (GALLERY_METRICS.wallHalfWidth - 0.04), 0.09, centerZ);
      this.group.add(baseboard);
    }

    const ceilingGeo = new THREE.PlaneGeometry(GALLERY_METRICS.corridorWidth, totalLength);
    const ceilingMesh = new THREE.Mesh(ceilingGeo, wallMaterial);
    ceilingMesh.rotation.x = Math.PI / 2;
    ceilingMesh.position.set(0, 6.1, centerZ);
    this.group.add(ceilingMesh);

    // Parede de fundo (Estação 06 — Encerramento Institucional) e parede traseira
    const endWallGeo = new THREE.PlaneGeometry(GALLERY_METRICS.corridorWidth, 6.2);
    const endWall = new THREE.Mesh(endWallGeo, wallMaterial);
    endWall.position.set(0, 3.1, GALLERY_METRICS.endWallZ);
    endWall.receiveShadow = true;
    this.group.add(endWall);

    const backWall = new THREE.Mesh(endWallGeo, wallMaterial);
    backWall.position.set(0, 3.1, 5.0);
    backWall.rotation.y = Math.PI;
    this.group.add(backWall);

    // Painel monumental com brasão e assinatura Ramazzoni na Estação 06
    const sanctumBacking = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 1.85, 0.09),
      brassTrimMaterial
    );
    sanctumBacking.position.set(0, 2.25, GALLERY_METRICS.endWallZ + 0.08);
    this.group.add(sanctumBacking);

    const sanctumPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.36, 1.71),
      new THREE.MeshBasicMaterial({ map: endCrestMap, toneMapped: false })
    );
    sanctumPlaque.position.set(0, 2.25, GALLERY_METRICS.endWallZ + 0.135);
    this.group.add(sanctumPlaque);

    // 3. Arcos sequenciais monumentais (geometria extrudada compartilhada)
    const archOuterW = GALLERY_METRICS.wallHalfWidth;
    const archInnerW = 2.38;
    const archSpringY = 3.25;
    const archTopY = 6.1;

    const archShape = new THREE.Shape();
    archShape.moveTo(-archOuterW, 0);
    archShape.lineTo(archOuterW, 0);
    archShape.lineTo(archOuterW, archTopY);
    archShape.lineTo(-archOuterW, archTopY);
    archShape.closePath();

    const archHole = new THREE.Path();
    archHole.moveTo(-archInnerW, 0);
    archHole.lineTo(-archInnerW, archSpringY);
    archHole.absarc(0, archSpringY, archInnerW, Math.PI, 0, true);
    archHole.lineTo(archInnerW, 0);
    archHole.closePath();
    archShape.holes.push(archHole);

    const archGeometry = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 2,
      curveSegments: 28,
    });
    archGeometry.translate(0, 0, -0.28);

    // Fita interna luminosa do arco (luz indireta quente)
    const coveCurvePoints = [];
    coveCurvePoints.push(new THREE.Vector3(-archInnerW + 0.03, 0.1, 0));
    coveCurvePoints.push(new THREE.Vector3(-archInnerW + 0.03, archSpringY, 0));
    const arcSegments = 26;
    for (let s = 0; s <= arcSegments; s += 1) {
      const angle = Math.PI - (s / arcSegments) * Math.PI;
      coveCurvePoints.push(
        new THREE.Vector3(
          Math.cos(angle) * (archInnerW - 0.03),
          archSpringY + Math.sin(angle) * (archInnerW - 0.03),
          0
        )
      );
    }
    coveCurvePoints.push(new THREE.Vector3(archInnerW - 0.03, 0.1, 0));

    const covePath = new THREE.CatmullRomCurve3(coveCurvePoints, false, 'catmullrom', 0.02);
    const coveTubeGeo = new THREE.TubeGeometry(covePath, 54, 0.024, 6, false);

    for (let i = 0; i < GALLERY_METRICS.archCount; i += 1) {
      const zPos = -i * GALLERY_METRICS.baySpacing;
      const archMesh = new THREE.Mesh(archGeometry, archStoneMaterial);
      archMesh.position.set(0, 0, zPos);
      archMesh.castShadow = i < 5;
      archMesh.receiveShadow = true;
      this.group.add(archMesh);

      const coveMesh = new THREE.Mesh(coveTubeGeo, coveEmissiveMaterial);
      coveMesh.position.set(0, 0, zPos + 0.31);
      this.group.add(coveMesh);
    }

    // 4. Bancos de galeria em madeira escura e couro (Seção 3)
    const benchPositionsZ = [-15.2, -30.4, -46.8];
    const benchWoodGeo = new THREE.BoxGeometry(1.85, 0.11, 0.62);
    const benchCushionGeo = new THREE.BoxGeometry(1.76, 0.1, 0.54);
    const benchLegGeo = new THREE.BoxGeometry(0.08, 0.34, 0.52);
    const benchBrassFootGeo = new THREE.BoxGeometry(0.1, 0.04, 0.54);

    for (const zBench of benchPositionsZ) {
      const benchGroup = new THREE.Group();
      benchGroup.position.set(0, 0, zBench);

      const woodBase = new THREE.Mesh(benchWoodGeo, walnutWoodMaterial);
      woodBase.position.y = 0.37;
      woodBase.castShadow = true;
      woodBase.receiveShadow = true;
      benchGroup.add(woodBase);

      const leatherCushion = new THREE.Mesh(benchCushionGeo, darkLeatherMaterial);
      leatherCushion.position.y = 0.47;
      leatherCushion.castShadow = true;
      benchGroup.add(leatherCushion);

      for (const legSide of [-0.74, 0.74]) {
        const leg = new THREE.Mesh(benchLegGeo, walnutWoodMaterial);
        leg.position.set(legSide, 0.19, 0);
        leg.castShadow = true;
        benchGroup.add(leg);

        const brassFoot = new THREE.Mesh(benchBrassFootGeo, brassTrimMaterial);
        brassFoot.position.set(legSide, 0.02, 0);
        benchGroup.add(brassFoot);
      }

      this.group.add(benchGroup);
    }
  }
}
