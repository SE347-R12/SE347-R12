import * as THREE from 'three';

export type LandmarkId =
  | 'turtle-tower'
  | 'landmark-81'
  | 'golden-bridge'
  | 'golden-gate'
  | 'tokyo-tower'
  | 'namsan-tower'
  | 'big-ben'
  | 'statue-liberty'
  | 'giza-pyramids'
  | 'cern-ring'
  | 'sydney-opera'
  | 'saturn-rocket'
  | 'eiffel-tower'
  | 'torii-gate'
  | 'christ-redeemer'
  | 'taj-mahal'
  | 'st-basil'
  | 'hagia-sophia'
  | 'colosseum'
  | 'burj-khalifa'
  | 'taipei-101'
  | 'marina-bay'
  | 'petronas-towers'
  | 'great-wall'
  | 'angkor-wat'
  | 'parthenon'
  | 'mayan-pyramid'
  | 'mount-fuji'
  | 'uluru-rock'
  | 'moai-statue'
  | 'stonehenge'
  | 'windmill'
  | 'pagoda-multi'
  | 'cathedral-spires'
  | 'space-needle'
  | 'arch-bridge'
  | 'observatory-dome'
  | 'lighthouse'
  | 'triumph-arch'
  | 'ha-long-karst'
  | 'one-pillar';

export interface LandmarkBuildResult {
  root: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  tipHeight: number;
}

interface SharedPalette {
  stone: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  vermilion: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  ivory: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  cedar: THREE.MeshStandardMaterial;
  emerald: THREE.MeshStandardMaterial;
  ochre: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  cobalt: THREE.MeshStandardMaterial;
  pinkDome: THREE.MeshStandardMaterial;
  ambientRing: THREE.MeshStandardMaterial;
}

let paletteCache: SharedPalette | null = null;
let sharedPrimitives: {
  unitBox: THREE.BoxGeometry;
  plinthGeo: THREE.CylinderGeometry;
  collarGeo: THREE.TorusGeometry;
} | null = null;

function makeMat(hex: number, roughness = 0.55, metalness = 0.12): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: hex, roughness, metalness });
}

function getSharedMaterials(): SharedPalette {
  if (!paletteCache) {
    paletteCache = {
      stone: makeMat(0xc8beb0, 0.75, 0.06),
      sandstone: makeMat(0xe2d3b5, 0.72, 0.05),
      marble: makeMat(0xf4f0e8, 0.42, 0.06),
      terracotta: makeMat(0xc55b3c, 0.55, 0.1),
      vermilion: makeMat(0xc23828, 0.46, 0.18),
      gold: makeMat(0xd6a646, 0.3, 0.7),
      brass: makeMat(0xb68d40, 0.36, 0.55),
      bronze: makeMat(0x2b2621, 0.46, 0.44),
      copper: makeMat(0x5fa08d, 0.52, 0.25),
      iron: makeMat(0x634d3a, 0.46, 0.55),
      slate: makeMat(0x2c353d, 0.5, 0.32),
      glass: makeMat(0x7fa6bc, 0.26, 0.52),
      steel: makeMat(0xd6e1e7, 0.28, 0.62),
      ivory: makeMat(0xeae4d8, 0.58, 0.08),
      white: makeMat(0xf7f4ec, 0.44, 0.1),
      dark: makeMat(0x1f2124, 0.52, 0.34),
      cedar: makeMat(0xb88652, 0.65, 0.12),
      emerald: makeMat(0x3f6e45, 0.62, 0.06),
      ochre: makeMat(0xbc6a3f, 0.76, 0.04),
      snow: makeMat(0xf2f5f7, 0.48, 0.04),
      cobalt: makeMat(0x2c6396, 0.44, 0.22),
      pinkDome: makeMat(0xd47d72, 0.46, 0.14),
      ambientRing: makeMat(0xb68d40, 0.36, 0.55),
    };
  }
  return paletteCache;
}

function getSharedPrimitives() {
  if (!sharedPrimitives) {
    sharedPrimitives = {
      unitBox: new THREE.BoxGeometry(1, 1, 1),
      plinthGeo: new THREE.CylinderGeometry(0.088, 0.098, 0.022, 16),
      collarGeo: new THREE.TorusGeometry(0.105, 0.011, 8, 22),
    };
  }
  return sharedPrimitives;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  yBottom: number,
  z: number,
  ry = 0
): THREE.Mesh {
  const { unitBox } = getSharedPrimitives();
  const mesh = new THREE.Mesh(unitBox, mat);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, yBottom + h * 0.5, z);
  mesh.rotation.y = ry;
  parent.add(mesh);
  return mesh;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  x: number,
  yBottom: number,
  z: number,
  ry = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  mesh.position.set(x, yBottom + h * 0.5, z);
  mesh.rotation.y = ry;
  parent.add(mesh);
  return mesh;
}

function addCone(
  parent: THREE.Object3D,
  r: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  x: number,
  yBottom: number,
  z: number,
  ry = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  mesh.position.set(x, yBottom + h * 0.5, z);
  mesh.rotation.y = ry;
  parent.add(mesh);
  return mesh;
}

function addSphere(
  parent: THREE.Object3D,
  r: number,
  mat: THREE.Material,
  x: number,
  yCenter: number,
  z: number,
  seg = 12
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg), mat);
  mesh.position.set(x, yCenter, z);
  parent.add(mesh);
  return mesh;
}

function buildTurtleTower(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.115, 0.022, 0.095, m.sandstone, 0, 0.022, 0);
  addBox(g, 0.082, 0.056, 0.068, m.sandstone, 0, 0.044, 0);
  addCyl(g, 0.036, 0.072, 0.024, 4, m.vermilion, 0, 0.1, 0, Math.PI / 4);
  addBox(g, 0.058, 0.05, 0.048, m.sandstone, 0, 0.124, 0);
  addCyl(g, 0.026, 0.054, 0.022, 4, m.vermilion, 0, 0.174, 0, Math.PI / 4);
  addBox(g, 0.038, 0.038, 0.034, m.sandstone, 0, 0.196, 0);
  addCone(g, 0.042, 0.034, 4, m.vermilion, 0, 0.234, 0, Math.PI / 4);
  addCyl(g, 0.002, 0.006, 0.032, 6, m.gold, 0, 0.268, 0);
  return 0.3;
}

function buildLandmark81(g: THREE.Group, m: SharedPalette): number {
  const offsets: Array<[number, number, number]> = [
    [-0.036, 0.0, 0.11],
    [0.036, 0.0, 0.125],
    [0.0, -0.036, 0.145],
    [0.0, 0.036, 0.165],
    [-0.02, -0.02, 0.205],
    [0.02, 0.02, 0.245],
    [0.0, 0.0, 0.305],
  ];
  offsets.forEach(([x, z, h], idx) => {
    addBox(g, 0.026, h, 0.026, idx % 2 === 0 ? m.glass : m.steel, x, 0.022, z);
  });
  addCyl(g, 0.0015, 0.0055, 0.053, 6, m.steel, 0, 0.327, 0);
  return 0.38;
}

function buildGoldenBridge(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.02, 0.028, 0.095, 8, m.stone, -0.048, 0.022, 0.01);
  addCyl(g, 0.018, 0.025, 0.088, 8, m.stone, 0.048, 0.022, 0.01);
  addBox(g, 0.044, 0.028, 0.032, m.stone, -0.048, 0.105, 0.005, 0.25);
  addBox(g, 0.042, 0.026, 0.03, m.stone, 0.048, 0.102, 0.005, -0.25);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.082, 0.132, -0.018),
    new THREE.Vector3(-0.042, 0.158, 0.038),
    new THREE.Vector3(0.0, 0.168, 0.052),
    new THREE.Vector3(0.042, 0.158, 0.038),
    new THREE.Vector3(0.082, 0.132, -0.018),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.013, 6, false), m.gold));
  return 0.23;
}

function buildGoldenGate(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.185, 0.012, 0.024, m.slate, 0, 0.09, 0);
  for (const tx of [-0.052, 0.052]) {
    addBox(g, 0.011, 0.255, 0.011, m.vermilion, tx, 0.022, -0.016);
    addBox(g, 0.011, 0.255, 0.011, m.vermilion, tx, 0.022, 0.016);
    addBox(g, 0.012, 0.012, 0.042, m.vermilion, tx, 0.145, 0);
    addBox(g, 0.012, 0.012, 0.042, m.vermilion, tx, 0.215, 0);
  }
  for (const cz of [-0.016, 0.016]) {
    const mainSpan = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.052, 0.276, cz),
      new THREE.Vector3(0, 0.105, cz),
      new THREE.Vector3(0.052, 0.276, cz)
    );
    g.add(new THREE.Mesh(new THREE.TubeGeometry(mainSpan, 14, 0.0035, 5, false), m.brass));
  }
  return 0.31;
}

function buildTokyoTower(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.042, 0.068, 0.072, 4, m.vermilion, 0, 0.022, 0, Math.PI / 4);
  addCyl(g, 0.032, 0.042, 0.052, 4, m.white, 0, 0.094, 0, Math.PI / 4);
  addBox(g, 0.052, 0.022, 0.052, m.vermilion, 0, 0.146, 0);
  addCyl(g, 0.02, 0.03, 0.056, 4, m.white, 0, 0.168, 0, Math.PI / 4);
  addCyl(g, 0.013, 0.02, 0.044, 4, m.vermilion, 0, 0.224, 0, Math.PI / 4);
  addBox(g, 0.026, 0.016, 0.026, m.white, 0, 0.268, 0);
  addCyl(g, 0.005, 0.009, 0.048, 6, m.vermilion, 0, 0.284, 0);
  addCyl(g, 0.0018, 0.0045, 0.048, 6, m.white, 0, 0.332, 0);
  return 0.38;
}

function buildNamsanTower(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.052, 0.062, 0.028, 8, m.ivory, 0, 0.022, 0);
  addCyl(g, 0.016, 0.022, 0.175, 10, m.ivory, 0, 0.05, 0);
  addCyl(g, 0.042, 0.036, 0.026, 10, m.vermilion, 0, 0.225, 0);
  addCyl(g, 0.044, 0.044, 0.036, 10, m.glass, 0, 0.251, 0);
  addCyl(g, 0.028, 0.042, 0.018, 10, m.ivory, 0, 0.287, 0);
  addCyl(g, 0.002, 0.007, 0.065, 6, m.vermilion, 0, 0.305, 0);
  return 0.37;
}

function buildBigBen(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.054, 0.185, 0.054, m.sandstone, 0, 0.022, 0);
  addBox(g, 0.062, 0.054, 0.062, m.sandstone, 0, 0.207, 0);
  for (let i = 0; i < 4; i++) {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.004, 12), m.white);
    const angle = (i * Math.PI) / 2;
    face.position.set(Math.sin(angle) * 0.032, 0.234, Math.cos(angle) * 0.032);
    face.rotation.x = Math.PI / 2;
    face.rotation.z = -angle;
    g.add(face);
  }
  addBox(g, 0.044, 0.024, 0.044, m.slate, 0, 0.261, 0);
  addCone(g, 0.034, 0.066, 4, m.slate, 0, 0.285, 0, Math.PI / 4);
  addCyl(g, 0.0015, 0.004, 0.02, 6, m.gold, 0, 0.35, 0);
  return 0.37;
}

function buildStatueLiberty(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.072, 0.028, 0.072, m.stone, 0, 0.022, 0);
  addBox(g, 0.072, 0.028, 0.072, m.stone, 0, 0.022, 0, Math.PI / 4);
  addBox(g, 0.054, 0.088, 0.054, m.stone, 0, 0.05, 0);
  addCyl(g, 0.018, 0.028, 0.125, 10, m.copper, 0, 0.138, 0);
  addSphere(g, 0.015, m.copper, 0, 0.278, 0, 10);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.072, 6), m.copper);
  arm.position.set(0.024, 0.292, 0);
  arm.rotation.z = -0.25;
  g.add(arm);
  addCone(g, 0.009, 0.024, 6, m.gold, 0.032, 0.345, 0);
  return 0.37;
}

function buildGizaPyramids(g: THREE.Group, m: SharedPalette): number {
  addCone(g, 0.068, 0.158, 4, m.sandstone, -0.02, 0.022, -0.018, Math.PI / 4);
  addCone(g, 0.056, 0.13, 4, m.cedar, 0.036, 0.022, 0.028, Math.PI / 4);
  addCone(g, 0.038, 0.088, 4, m.ivory, 0.046, 0.022, -0.036, Math.PI / 4);
  return 0.22;
}

function buildCernRing(g: THREE.Group, m: SharedPalette): number {
  addSphere(g, 0.054, m.cedar, 0, 0.082, 0, 12);
  const lhc = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.0075, 8, 24), m.steel);
  lhc.position.set(0, 0.158, 0);
  lhc.rotation.set(Math.PI * 0.34, 0.2, 0.38);
  g.add(lhc);
  return 0.26;
}

function buildSydneyOpera(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.132, 0.022, 0.095, m.slate, 0, 0.022, 0);
  const specs: Array<[number, number, number, number, number]> = [
    [-0.036, 0.042, 0.0, 0.052, -0.25],
    [0.0, 0.044, -0.008, 0.068, -0.18],
    [0.04, 0.042, 0.01, 0.048, -0.28],
  ];
  specs.forEach(([x, y, z, r, rotZ]) => {
    const sail = new THREE.Mesh(
      new THREE.SphereGeometry(r, 10, 8, 0, Math.PI * 0.72, 0, Math.PI * 0.55),
      m.white
    );
    sail.position.set(x, y, z);
    sail.scale.set(0.85, 1.35, 0.92);
    sail.rotation.set(0.18, Math.PI * 0.15, rotZ);
    g.add(sail);
  });
  return 0.24;
}

function buildSaturnRocket(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.026, 0.03, 0.044, 10, m.dark, 0, 0.022, 0);
  addBox(g, 0.072, 0.032, 0.006, m.dark, 0, 0.024, 0);
  addBox(g, 0.006, 0.032, 0.072, m.dark, 0, 0.024, 0);
  addCyl(g, 0.025, 0.026, 0.125, 10, m.white, 0, 0.066, 0);
  addCyl(g, 0.022, 0.025, 0.028, 10, m.dark, 0, 0.191, 0);
  addCyl(g, 0.017, 0.022, 0.065, 10, m.white, 0, 0.219, 0);
  addCone(g, 0.017, 0.044, 10, m.white, 0, 0.284, 0);
  addCyl(g, 0.0018, 0.005, 0.052, 6, m.vermilion, 0, 0.328, 0);
  return 0.38;
}

function buildEiffelTower(g: THREE.Group, m: SharedPalette): number {
  const legs: Array<[number, number]> = [
    [-0.044, -0.044],
    [0.044, -0.044],
    [-0.044, 0.044],
    [0.044, 0.044],
  ];
  legs.forEach(([cx, cz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.013, 0.125, 5), m.iron);
    leg.position.set(cx * 0.65, 0.082, cz * 0.65);
    leg.lookAt(new THREE.Vector3(0, 0.25, 0));
    leg.rotateX(Math.PI / 2);
    g.add(leg);
  });
  addBox(g, 0.062, 0.016, 0.062, m.iron, 0, 0.115, 0);
  addCyl(g, 0.018, 0.032, 0.075, 4, m.iron, 0, 0.131, 0, Math.PI / 4);
  addBox(g, 0.04, 0.014, 0.04, m.iron, 0, 0.206, 0);
  addCone(g, 0.019, 0.135, 4, m.iron, 0, 0.22, 0, Math.PI / 4);
  addCyl(g, 0.0015, 0.004, 0.035, 6, m.gold, 0, 0.355, 0);
  return 0.39;
}

function buildToriiGate(g: THREE.Group, m: SharedPalette): number {
  for (const px of [-0.044, 0.044]) {
    addCyl(g, 0.014, 0.016, 0.028, 8, m.dark, px, 0.022, 0);
    addCyl(g, 0.01, 0.011, 0.175, 8, m.vermilion, px, 0.05, 0);
  }
  addBox(g, 0.118, 0.014, 0.012, m.vermilion, 0, 0.165, 0);
  addBox(g, 0.018, 0.026, 0.015, m.gold, 0, 0.188, 0);
  addBox(g, 0.148, 0.018, 0.02, m.vermilion, 0, 0.224, 0);
  addBox(g, 0.156, 0.011, 0.022, m.dark, 0, 0.242, 0);
  return 0.27;
}

function buildChristRedeemer(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.068, 0.042, 0.068, m.stone, 0, 0.022, 0);
  addBox(g, 0.048, 0.058, 0.048, m.stone, 0, 0.064, 0);
  addCyl(g, 0.016, 0.024, 0.168, 10, m.marble, 0, 0.122, 0);
  addBox(g, 0.148, 0.017, 0.018, m.marble, 0, 0.262, 0);
  addSphere(g, 0.016, m.marble, 0, 0.305, 0, 10);
  return 0.34;
}

function buildTajMahal(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.142, 0.022, 0.142, m.marble, 0, 0.022, 0);
  addBox(g, 0.088, 0.072, 0.088, m.marble, 0, 0.044, 0);
  addSphere(g, 0.042, m.white, 0, 0.145, 0, 12);
  addCyl(g, 0.002, 0.006, 0.032, 6, m.gold, 0, 0.184, 0);
  for (const [mx, mz] of [
    [-0.056, -0.056],
    [0.056, -0.056],
    [-0.056, 0.056],
    [0.056, 0.056],
  ]) {
    addCyl(g, 0.008, 0.011, 0.105, 8, m.marble, mx, 0.044, mz);
    addCone(g, 0.01, 0.018, 8, m.gold, mx, 0.149, mz);
  }
  return 0.24;
}

function buildStBasil(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.118, 0.042, 0.118, m.ivory, 0, 0.022, 0);
  addCone(g, 0.032, 0.14, 6, m.terracotta, 0, 0.064, 0);
  addSphere(g, 0.022, m.gold, 0, 0.212, 0, 10);
  const domes: Array<[number, number, THREE.Material]> = [
    [-0.038, 0, m.cobalt],
    [0.038, 0, m.vermilion],
    [0, -0.038, m.emerald],
    [0, 0.038, m.pinkDome],
  ];
  domes.forEach(([x, z, mat]) => {
    addCyl(g, 0.015, 0.016, 0.068, 8, m.white, x, 0.064, z);
    addSphere(g, 0.022, mat, x, 0.146, z, 10);
  });
  return 0.25;
}

function buildHagiaSophia(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.124, 0.068, 0.102, m.terracotta, 0, 0.022, 0);
  addSphere(g, 0.048, m.slate, 0, 0.112, 0, 12);
  addCyl(g, 0.002, 0.005, 0.025, 6, m.gold, 0, 0.158, 0);
  for (const [mx, mz] of [
    [-0.062, -0.048],
    [0.062, -0.048],
    [-0.062, 0.048],
    [0.062, 0.048],
  ]) {
    addCyl(g, 0.007, 0.009, 0.142, 8, m.ivory, mx, 0.022, mz);
    addCone(g, 0.009, 0.028, 8, m.slate, mx, 0.164, mz);
  }
  return 0.21;
}

function buildColosseum(g: THREE.Group, m: SharedPalette): number {
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.074, 0.088, 18, 1, true),
    m.sandstone
  );
  outer.scale.set(1.12, 1, 0.88);
  outer.position.set(0, 0.066, 0);
  g.add(outer);

  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.065, 0.062, 16, 1, true),
    m.ivory
  );
  upper.scale.set(1.12, 1, 0.88);
  upper.position.set(0, 0.052, 0);
  g.add(upper);

  addBox(g, 0.105, 0.016, 0.08, m.cedar, 0, 0.022, 0);
  return 0.14;
}

function buildBurjKhalifa(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.072, 0.06, 0.072, m.glass, 0, 0.022, 0);
  addBox(g, 0.056, 0.075, 0.056, m.steel, 0, 0.082, 0, Math.PI / 6);
  addCyl(g, 0.02, 0.028, 0.085, 6, m.glass, 0, 0.157, 0);
  addCyl(g, 0.01, 0.02, 0.085, 6, m.steel, 0, 0.242, 0);
  addCyl(g, 0.0012, 0.008, 0.095, 6, m.white, 0, 0.327, 0);
  return 0.42;
}

function buildTaipei101(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.058, 0.075, 0.058, m.glass, 0, 0.022, 0);
  for (let i = 0; i < 6; i++) {
    addCyl(g, 0.032 - i * 0.002, 0.022 - i * 0.001, 0.034, 4, m.emerald, 0, 0.097 + i * 0.034, 0, Math.PI / 4);
  }
  addCyl(g, 0.002, 0.008, 0.062, 6, m.gold, 0, 0.301, 0);
  return 0.37;
}

function buildMarinaBay(g: THREE.Group, m: SharedPalette): number {
  for (const x of [-0.044, 0, 0.044]) {
    addBox(g, 0.024, 0.185, 0.034, m.glass, x, 0.022, 0);
  }
  addBox(g, 0.155, 0.018, 0.044, m.steel, 0, 0.207, 0);
  addBox(g, 0.09, 0.01, 0.028, m.emerald, 0, 0.225, 0);
  return 0.25;
}

function buildPetronasTowers(g: THREE.Group, m: SharedPalette): number {
  for (const x of [-0.034, 0.034]) {
    addCyl(g, 0.02, 0.024, 0.175, 8, m.steel, x, 0.022, 0);
    addCyl(g, 0.012, 0.02, 0.07, 8, m.glass, x, 0.197, 0);
    addCyl(g, 0.0015, 0.006, 0.068, 6, m.white, x, 0.267, 0);
  }
  addBox(g, 0.068, 0.012, 0.014, m.steel, 0, 0.145, 0);
  return 0.34;
}

function buildGreatWall(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.168, 0.056, 0.036, m.stone, 0, 0.022, 0);
  addBox(g, 0.068, 0.115, 0.064, m.sandstone, 0, 0.022, 0);
  for (const bx of [-0.065, -0.024, 0.024, 0.065]) {
    addBox(g, 0.016, 0.022, 0.042, m.stone, bx, 0.078, 0);
  }
  addBox(g, 0.074, 0.018, 0.07, m.slate, 0, 0.137, 0);
  return 0.17;
}

function buildAngkorWat(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.145, 0.034, 0.115, m.cedar, 0, 0.022, 0);
  addBox(g, 0.095, 0.036, 0.08, m.sandstone, 0, 0.056, 0);
  addCone(g, 0.024, 0.115, 6, m.cedar, 0, 0.092, 0);
  for (const [tx, tz] of [
    [-0.045, -0.034],
    [0.045, -0.034],
    [-0.045, 0.034],
    [0.045, 0.034],
  ]) {
    addCone(g, 0.016, 0.078, 6, m.cedar, tx, 0.056, tz);
  }
  return 0.22;
}

function buildParthenon(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.138, 0.024, 0.092, m.stone, 0, 0.022, 0);
  for (const cx of [-0.052, -0.026, 0, 0.026, 0.052]) {
    addCyl(g, 0.007, 0.008, 0.078, 6, m.marble, cx, 0.046, -0.032);
    addCyl(g, 0.007, 0.008, 0.078, 6, m.marble, cx, 0.046, 0.032);
  }
  addBox(g, 0.132, 0.016, 0.084, m.marble, 0, 0.124, 0);
  addCyl(g, 0.001, 0.062, 0.036, 4, m.sandstone, 0, 0.14, 0, Math.PI / 4);
  return 0.19;
}

function buildMayanPyramid(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.136, 0.036, 0.136, m.stone, 0, 0.022, 0);
  addBox(g, 0.106, 0.036, 0.106, m.sandstone, 0, 0.058, 0);
  addBox(g, 0.076, 0.036, 0.076, m.stone, 0, 0.094, 0);
  addBox(g, 0.044, 0.042, 0.044, m.ivory, 0, 0.13, 0);
  return 0.19;
}

function buildMountFuji(g: THREE.Group, m: SharedPalette): number {
  addCone(g, 0.086, 0.12, 12, m.slate, 0, 0.022, 0);
  addCone(g, 0.045, 0.068, 12, m.snow, 0, 0.096, 0);
  return 0.18;
}

function buildUluruRock(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.058, 0.082, 0.078, 10, m.ochre, 0, 0.022, 0);
  addBox(g, 0.095, 0.024, 0.062, m.terracotta, 0, 0.08, 0);
  return 0.12;
}

function buildMoaiStatue(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.052, 0.155, 0.044, m.stone, 0, 0.022, 0);
  addBox(g, 0.064, 0.024, 0.054, m.terracotta, 0, 0.177, 0); // Red Pukao topknot
  addBox(g, 0.016, 0.048, 0.018, m.ivory, 0, 0.095, 0.024); // Nose ridge
  return 0.21;
}

function buildStonehenge(g: THREE.Group, m: SharedPalette): number {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addBox(g, 0.018, 0.082, 0.026, m.stone, Math.cos(a) * 0.056, 0.022, Math.sin(a) * 0.056, -a);
  }
  for (const a of [0.3, 2.4, 4.5]) {
    addBox(g, 0.056, 0.016, 0.026, m.sandstone, Math.cos(a) * 0.054, 0.104, Math.sin(a) * 0.054, -a + Math.PI / 2);
  }
  return 0.14;
}

function buildWindmill(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.028, 0.044, 0.145, 8, m.terracotta, 0, 0.022, 0);
  addCone(g, 0.032, 0.036, 8, m.dark, 0, 0.167, 0);
  const hub = new THREE.Group();
  hub.position.set(0, 0.152, 0.036);
  addBox(hub, 0.135, 0.012, 0.008, m.white, 0, -0.006, 0, 0);
  const bladeV = new THREE.Mesh(getSharedPrimitives().unitBox, m.cedar);
  bladeV.scale.set(0.012, 0.135, 0.008);
  hub.add(bladeV);
  hub.rotation.z = Math.PI * 0.2;
  g.add(hub);
  return 0.23;
}

function buildPagodaMulti(g: THREE.Group, m: SharedPalette): number {
  for (let tier = 0; tier < 5; tier++) {
    const s = 1 - tier * 0.14;
    const y = 0.022 + tier * 0.05;
    addCyl(g, 0.024 * s, 0.028 * s, 0.032, 6, m.ivory, 0, y, 0);
    addCone(g, 0.054 * s, 0.022, 6, m.gold, 0, y + 0.032, 0);
  }
  addCyl(g, 0.002, 0.005, 0.044, 6, m.gold, 0, 0.272, 0);
  return 0.32;
}

function buildCathedralSpires(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.088, 0.105, 0.078, m.sandstone, 0, 0.022, 0);
  for (const x of [-0.034, 0.034]) {
    addBox(g, 0.024, 0.125, 0.024, m.sandstone, x, 0.022, 0.026);
    addCone(g, 0.018, 0.105, 4, m.terracotta, x, 0.147, 0.026, Math.PI / 4);
  }
  addCone(g, 0.022, 0.145, 6, m.gold, 0, 0.127, 0);
  return 0.29;
}

function buildSpaceNeedle(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.012, 0.034, 0.205, 8, m.white, 0, 0.022, 0);
  addCyl(g, 0.056, 0.044, 0.026, 12, m.glass, 0, 0.227, 0);
  addCyl(g, 0.016, 0.048, 0.02, 12, m.steel, 0, 0.253, 0);
  addCyl(g, 0.002, 0.006, 0.095, 6, m.vermilion, 0, 0.273, 0);
  return 0.37;
}

function buildArchBridge(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.185, 0.014, 0.028, m.slate, 0, 0.056, 0);
  const arch = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.082, 0.056, 0),
    new THREE.Vector3(0, 0.21, 0),
    new THREE.Vector3(0.082, 0.056, 0)
  );
  g.add(new THREE.Mesh(new THREE.TubeGeometry(arch, 16, 0.0085, 6, false), m.steel));
  for (const x of [-0.082, 0.082]) {
    addBox(g, 0.024, 0.098, 0.038, m.stone, x, 0.022, 0);
  }
  return 0.16;
}

function buildObservatoryDome(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.056, 0.062, 0.062, 12, m.ivory, 0, 0.022, 0);
  addSphere(g, 0.054, m.white, 0, 0.084, 0, 12);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.075, 8), m.steel);
  scope.position.set(0.022, 0.124, 0);
  scope.rotation.z = -Math.PI * 0.28;
  g.add(scope);
  return 0.17;
}

function buildLighthouse(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.032, 0.044, 0.065, 10, m.white, 0, 0.022, 0);
  addCyl(g, 0.025, 0.032, 0.065, 10, m.vermilion, 0, 0.087, 0);
  addCyl(g, 0.019, 0.025, 0.065, 10, m.white, 0, 0.152, 0);
  addCyl(g, 0.024, 0.024, 0.028, 10, m.gold, 0, 0.217, 0);
  addCone(g, 0.028, 0.032, 10, m.dark, 0, 0.245, 0);
  return 0.28;
}

function buildTriumphArch(g: THREE.Group, m: SharedPalette): number {
  addBox(g, 0.038, 0.115, 0.062, m.sandstone, -0.042, 0.022, 0);
  addBox(g, 0.038, 0.115, 0.062, m.sandstone, 0.042, 0.022, 0);
  addBox(g, 0.126, 0.042, 0.068, m.ivory, 0, 0.137, 0);
  addBox(g, 0.134, 0.014, 0.074, m.sandstone, 0, 0.179, 0);
  return 0.2;
}

function buildHaLongKarst(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.024, 0.038, 0.135, 7, m.stone, -0.028, 0.022, 0.01);
  addSphere(g, 0.032, m.emerald, -0.028, 0.158, 0.01, 8);
  addCyl(g, 0.02, 0.032, 0.105, 7, m.stone, 0.034, 0.022, -0.012);
  addSphere(g, 0.026, m.emerald, 0.034, 0.126, -0.012, 8);
  return 0.19;
}

function buildOnePillar(g: THREE.Group, m: SharedPalette): number {
  addCyl(g, 0.016, 0.018, 0.095, 10, m.stone, 0, 0.022, 0);
  addBox(g, 0.088, 0.042, 0.088, m.cedar, 0, 0.117, 0);
  addCone(g, 0.068, 0.042, 4, m.vermilion, 0, 0.159, 0, Math.PI / 4);
  return 0.21;
}

const BUILDERS: Record<LandmarkId, (g: THREE.Group, m: SharedPalette) => number> = {
  'turtle-tower': buildTurtleTower,
  'landmark-81': buildLandmark81,
  'golden-bridge': buildGoldenBridge,
  'golden-gate': buildGoldenGate,
  'tokyo-tower': buildTokyoTower,
  'namsan-tower': buildNamsanTower,
  'big-ben': buildBigBen,
  'statue-liberty': buildStatueLiberty,
  'giza-pyramids': buildGizaPyramids,
  'cern-ring': buildCernRing,
  'sydney-opera': buildSydneyOpera,
  'saturn-rocket': buildSaturnRocket,
  'eiffel-tower': buildEiffelTower,
  'torii-gate': buildToriiGate,
  'christ-redeemer': buildChristRedeemer,
  'taj-mahal': buildTajMahal,
  'st-basil': buildStBasil,
  'hagia-sophia': buildHagiaSophia,
  'colosseum': buildColosseum,
  'burj-khalifa': buildBurjKhalifa,
  'taipei-101': buildTaipei101,
  'marina-bay': buildMarinaBay,
  'petronas-towers': buildPetronasTowers,
  'great-wall': buildGreatWall,
  'angkor-wat': buildAngkorWat,
  'parthenon': buildParthenon,
  'mayan-pyramid': buildMayanPyramid,
  'mount-fuji': buildMountFuji,
  'uluru-rock': buildUluruRock,
  'moai-statue': buildMoaiStatue,
  'stonehenge': buildStonehenge,
  'windmill': buildWindmill,
  'pagoda-multi': buildPagodaMulti,
  'cathedral-spires': buildCathedralSpires,
  'space-needle': buildSpaceNeedle,
  'arch-bridge': buildArchBridge,
  'observatory-dome': buildObservatoryDome,
  'lighthouse': buildLighthouse,
  'triumph-arch': buildTriumphArch,
  'ha-long-karst': buildHaLongKarst,
  'one-pillar': buildOnePillar,
};

export function createLandmarkModel(
  landmarkId: LandmarkId,
  isPrimary = true
): LandmarkBuildResult {
  const m = getSharedMaterials();
  const { plinthGeo, collarGeo } = getSharedPrimitives();
  const root = new THREE.Group();

  const plinth = new THREE.Mesh(plinthGeo, m.bronze);
  plinth.position.y = 0.011;
  root.add(plinth);

  const ringMat = isPrimary ? makeMat(0xb68d40, 0.35, 0.55) : m.ambientRing;
  const ringMesh = new THREE.Mesh(collarGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.012;
  root.add(ringMesh);

  const builder = BUILDERS[landmarkId] ?? buildTurtleTower;
  const tipHeight = builder(root, m);

  return {
    root,
    ringMat,
    ringMesh,
    tipHeight,
  };
}

export function resetSharedLandmarkCache() {
  paletteCache = null;
  sharedPrimitives = null;
}
