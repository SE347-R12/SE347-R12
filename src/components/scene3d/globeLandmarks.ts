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
  | 'christ-redeemer';

export interface LandmarkBuildResult {
  root: THREE.Group;
  accentMaterials: THREE.MeshStandardMaterial[];
  ringMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  tipHeight: number;
}

function makeMat(hex: number, roughness = 0.55, metalness = 0.15): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness,
  });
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
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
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

function buildTurtleTower(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const stone = makeMat(0xe6d9be, 0.72, 0.05);
  const roof = makeMat(0xb83b24, 0.52, 0.12);
  const gold = makeMat(0xd6a646, 0.35, 0.65);
  accents.push(roof, gold);

  // Island stone plinth step
  addBox(group, 0.115, 0.022, 0.095, stone, 0, 0.022, 0);
  // First tier + vermilion roof eaves
  addBox(group, 0.082, 0.056, 0.068, stone, 0, 0.044, 0);
  addCyl(group, 0.036, 0.072, 0.024, 4, roof, 0, 0.1, 0, Math.PI / 4);
  // Second tier + roof eaves
  addBox(group, 0.058, 0.05, 0.048, stone, 0, 0.124, 0);
  addCyl(group, 0.026, 0.054, 0.022, 4, roof, 0, 0.174, 0, Math.PI / 4);
  // Third tier + peaked top roof + finial
  addBox(group, 0.038, 0.038, 0.034, stone, 0, 0.196, 0);
  addCone(group, 0.042, 0.034, 4, roof, 0, 0.234, 0, Math.PI / 4);
  addCyl(group, 0.002, 0.006, 0.032, 8, gold, 0, 0.268, 0);
  return 0.3;
}

function buildLandmark81(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const glass = makeMat(0x7fa6bc, 0.26, 0.52);
  const steel = makeMat(0xd8e4ea, 0.3, 0.58);
  const spireMat = makeMat(0xf0f4f7, 0.25, 0.72);
  accents.push(glass, steel);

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
    const mat = idx % 2 === 0 ? glass : steel;
    addBox(group, 0.026, h, 0.026, mat, x, 0.022, z);
  });
  addCyl(group, 0.0015, 0.0055, 0.053, 8, spireMat, 0, 0.327, 0);
  return 0.38;
}

function buildGoldenBridge(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const stone = makeMat(0xc8beb0, 0.75, 0.06);
  const gold = makeMat(0xcfa044, 0.32, 0.65);
  const rail = makeMat(0xb83b24, 0.45, 0.25);
  accents.push(gold, rail);

  // Two cliff piers cradling the golden arc
  addCyl(group, 0.02, 0.028, 0.095, 10, stone, -0.048, 0.022, 0.01);
  addCyl(group, 0.018, 0.025, 0.088, 10, stone, 0.048, 0.022, 0.01);
  // Stylized finger supports atop piers
  addBox(group, 0.044, 0.028, 0.032, stone, -0.048, 0.105, 0.005, 0.25);
  addBox(group, 0.042, 0.026, 0.03, stone, 0.048, 0.102, 0.005, -0.25);

  // Curved golden walkway arc
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.082, 0.132, -0.018),
    new THREE.Vector3(-0.042, 0.158, 0.038),
    new THREE.Vector3(0.0, 0.168, 0.052),
    new THREE.Vector3(0.042, 0.158, 0.038),
    new THREE.Vector3(0.082, 0.132, -0.018),
  ]);
  const bridgeMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.013, 8, false), gold);
  group.add(bridgeMesh);

  // Subtle decorative crest spire above bridge center
  const crest = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 20), rail);
  crest.position.set(0, 0.205, 0.03);
  group.add(crest);
  return 0.24;
}

function buildGoldenGate(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const orange = makeMat(0xc23b2b, 0.48, 0.25);
  const deckMat = makeMat(0x2d3238, 0.55, 0.45);
  const cableMat = makeMat(0xb68d40, 0.4, 0.55);
  accents.push(orange);

  // Roadway deck
  addBox(group, 0.185, 0.012, 0.024, deckMat, 0, 0.09, 0);

  // Twin Art-Deco towers (columns + crossbeams)
  for (const tx of [-0.052, 0.052]) {
    addBox(group, 0.011, 0.255, 0.011, orange, tx, 0.022, -0.016);
    addBox(group, 0.011, 0.255, 0.011, orange, tx, 0.022, 0.016);
    addBox(group, 0.012, 0.012, 0.042, orange, tx, 0.145, 0);
    addBox(group, 0.012, 0.012, 0.042, orange, tx, 0.215, 0);
    addBox(group, 0.013, 0.014, 0.044, orange, tx, 0.268, 0);
  }

  // Twin catenary suspension cables
  for (const cz of [-0.016, 0.016]) {
    const mainSpan = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.052, 0.276, cz),
      new THREE.Vector3(0, 0.105, cz),
      new THREE.Vector3(0.052, 0.276, cz)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(mainSpan, 18, 0.0035, 6, false), cableMat));

    const leftApproach = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.092, 0.098, cz),
      new THREE.Vector3(-0.074, 0.175, cz),
      new THREE.Vector3(-0.052, 0.276, cz)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(leftApproach, 10, 0.0032, 6, false), cableMat));

    const rightApproach = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.052, 0.276, cz),
      new THREE.Vector3(0.074, 0.175, cz),
      new THREE.Vector3(0.092, 0.098, cz)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(rightApproach, 10, 0.0032, 6, false), cableMat));
  }
  return 0.31;
}

function buildTokyoTower(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const red = makeMat(0xc93828, 0.45, 0.22);
  const white = makeMat(0xf7f4ec, 0.52, 0.12);
  accents.push(red, white);

  // Tapered lattice silhouette in classic alternating red/white bands
  addCyl(group, 0.042, 0.068, 0.072, 4, red, 0, 0.022, 0, Math.PI / 4);
  addCyl(group, 0.032, 0.042, 0.052, 4, white, 0, 0.094, 0, Math.PI / 4);
  addBox(group, 0.052, 0.022, 0.052, red, 0, 0.146, 0); // Main observation deck
  addCyl(group, 0.02, 0.03, 0.056, 4, white, 0, 0.168, 0, Math.PI / 4);
  addCyl(group, 0.013, 0.02, 0.044, 4, red, 0, 0.224, 0, Math.PI / 4);
  addBox(group, 0.026, 0.016, 0.026, white, 0, 0.268, 0); // Top observatory
  addCyl(group, 0.005, 0.009, 0.048, 8, red, 0, 0.284, 0);
  addCyl(group, 0.0018, 0.0045, 0.048, 8, white, 0, 0.332, 0);
  return 0.38;
}

function buildNamsanTower(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const ivory = makeMat(0xeae5da, 0.62, 0.1);
  const glassPod = makeMat(0x4b6d80, 0.3, 0.45);
  const collar = makeMat(0xb83b24, 0.45, 0.25);
  accents.push(collar, glassPod);

  addCyl(group, 0.052, 0.062, 0.028, 8, ivory, 0, 0.022, 0);
  addCyl(group, 0.016, 0.022, 0.175, 16, ivory, 0, 0.05, 0);
  addCyl(group, 0.042, 0.036, 0.026, 16, collar, 0, 0.225, 0);
  addCyl(group, 0.044, 0.044, 0.036, 16, glassPod, 0, 0.251, 0);
  addCyl(group, 0.028, 0.042, 0.018, 16, ivory, 0, 0.287, 0);
  addCyl(group, 0.002, 0.007, 0.065, 8, collar, 0, 0.305, 0);
  return 0.37;
}

function buildBigBen(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const stone = makeMat(0xdfd1b3, 0.72, 0.06);
  const slate = makeMat(0x2c353d, 0.48, 0.3);
  const dial = makeMat(0xfaf7f0, 0.4, 0.05);
  const gold = makeMat(0xc99d44, 0.32, 0.7);
  accents.push(gold);

  // Main sandstone tower shaft
  addBox(group, 0.054, 0.185, 0.054, stone, 0, 0.022, 0);
  // Belfry/clock box stage slightly wider
  addBox(group, 0.062, 0.054, 0.062, stone, 0, 0.207, 0);

  // Four glowing clock faces framed cleanly on all sides
  for (let i = 0; i < 4; i++) {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 16), dial);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0028, 8, 16), gold);
    const angle = (i * Math.PI) / 2;
    const dist = 0.032;
    const cx = Math.sin(angle) * dist;
    const cz = Math.cos(angle) * dist;
    face.position.set(cx, 0.234, cz);
    face.rotation.x = Math.PI / 2;
    face.rotation.z = -angle;
    rim.position.set(cx * 1.04, 0.234, cz * 1.04);
    rim.rotation.y = angle;
    group.add(face, rim);
  }

  // Lantern + Gothic pyramidal spire + gold finial
  addBox(group, 0.044, 0.024, 0.044, slate, 0, 0.261, 0);
  addCone(group, 0.034, 0.066, 4, slate, 0, 0.285, 0, Math.PI / 4);
  addCyl(group, 0.0015, 0.004, 0.02, 8, gold, 0, 0.35, 0);
  return 0.37;
}

function buildStatueLiberty(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const stone = makeMat(0xd7ccb8, 0.75, 0.05);
  const copper = makeMat(0x5fa08d, 0.52, 0.25);
  const torchGold = makeMat(0xe2b24c, 0.28, 0.72);
  accents.push(copper, torchGold);

  // Star-cut limestone pedestal
  addBox(group, 0.072, 0.028, 0.072, stone, 0, 0.022, 0);
  addBox(group, 0.072, 0.028, 0.072, stone, 0, 0.022, 0, Math.PI / 4);
  addBox(group, 0.054, 0.088, 0.054, stone, 0, 0.05, 0);
  // Draped robed figure
  addCyl(group, 0.018, 0.028, 0.125, 12, copper, 0, 0.138, 0);
  // Head & spiky crown halo
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 12), copper);
  head.position.set(0, 0.278, 0);
  group.add(head);

  for (let i = -2; i <= 2; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.0025, 0.016, 4), copper);
    ray.position.set(Math.sin(i * 0.42) * 0.018, 0.288 + Math.cos(i * 0.42) * 0.012, 0);
    ray.rotation.z = -i * 0.42;
    group.add(ray);
  }

  // Upraised right arm + golden torch
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.072, 8), copper);
  arm.position.set(0.024, 0.292, 0);
  arm.rotation.z = -0.25;
  group.add(arm);

  addCone(group, 0.009, 0.024, 8, torchGold, 0.032, 0.345, 0);
  return 0.37;
}

function buildGizaPyramids(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const sandA = makeMat(0xdec79b, 0.78, 0.04);
  const sandB = makeMat(0xd3ba8c, 0.8, 0.04);
  const sandC = makeMat(0xe5d2aa, 0.76, 0.04);
  accents.push(sandA);

  // Great Pyramid (Khufu), Khafre, Menkaure in diagonal formation
  addCone(group, 0.068, 0.158, 4, sandA, -0.02, 0.022, -0.018, Math.PI / 4);
  addCone(group, 0.056, 0.13, 4, sandB, 0.036, 0.022, 0.028, Math.PI / 4);
  addCone(group, 0.038, 0.088, 4, sandC, 0.046, 0.022, -0.036, Math.PI / 4);
  return 0.22;
}

function buildCernRing(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const cedar = makeMat(0xb88652, 0.65, 0.12);
  const brass = makeMat(0xcfa044, 0.35, 0.65);
  const ringSilver = makeMat(0xd8e0e6, 0.25, 0.75);
  const accentBeam = makeMat(0xb83b24, 0.4, 0.4);
  accents.push(accentBeam, brass);

  // Globe of Science & Innovation wooden sphere dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.054, 18, 18), cedar);
  dome.position.set(0, 0.082, 0);
  group.add(dome);

  const rib = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.004, 8, 24), brass);
  rib.position.set(0, 0.082, 0);
  rib.rotation.x = Math.PI / 2;
  group.add(rib);

  // Inclined particle accelerator LHC torus loop
  const lhc = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.0075, 10, 32), ringSilver);
  lhc.position.set(0, 0.158, 0);
  lhc.rotation.set(Math.PI * 0.34, 0.2, 0.38);
  group.add(lhc);

  const beam = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.0032, 8, 32), accentBeam);
  beam.position.set(0, 0.158, 0);
  beam.rotation.set(Math.PI * 0.34, 0.2, 0.38);
  group.add(beam);
  return 0.26;
}

function buildSydneyOpera(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const granite = makeMat(0x55524c, 0.7, 0.1);
  const porcelain = makeMat(0xf6f3ec, 0.32, 0.08);
  accents.push(porcelain);

  // Dark stepped podium
  addBox(group, 0.132, 0.022, 0.095, granite, 0, 0.022, 0);

  // Three overlapping glazed white shell sails (half-hemisphere slices tilted like sails)
  const shellSpecs: Array<[number, number, number, number, number, number]> = [
    [-0.036, 0.042, 0.0, 0.052, -0.25, 0.92],
    [0.0, 0.044, -0.008, 0.068, -0.18, 1.0],
    [0.04, 0.042, 0.01, 0.048, -0.28, 0.85],
  ];

  shellSpecs.forEach(([x, y, z, r, rotZ, scaleZ]) => {
    const geo = new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 0.72, 0, Math.PI * 0.55);
    const sail = new THREE.Mesh(geo, porcelain);
    sail.position.set(x, y, z);
    sail.scale.set(0.85, 1.35, scaleZ);
    sail.rotation.set(0.18, Math.PI * 0.15, rotZ);
    group.add(sail);
  });
  return 0.24;
}

function buildSaturnRocket(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const white = makeMat(0xf5f2ea, 0.42, 0.12);
  const dark = makeMat(0x1d1d1d, 0.48, 0.35);
  const redTip = makeMat(0xb83b24, 0.42, 0.2);
  accents.push(redTip);

  // Engine skirt + 4 delta fins
  addCyl(group, 0.026, 0.03, 0.044, 14, dark, 0, 0.022, 0);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.034, 0.005), dark);
    const angle = (i * Math.PI) / 2;
    fin.position.set(Math.cos(angle) * 0.026, 0.04, Math.sin(angle) * 0.026);
    fin.rotation.y = -angle;
    group.add(fin);
  }
  // Stage 1 white body + interstage black collar + upper white stage + Apollo capsule
  addCyl(group, 0.025, 0.026, 0.125, 14, white, 0, 0.066, 0);
  addCyl(group, 0.022, 0.025, 0.028, 14, dark, 0, 0.191, 0);
  addCyl(group, 0.017, 0.022, 0.065, 14, white, 0, 0.219, 0);
  addCone(group, 0.017, 0.044, 14, white, 0, 0.284, 0);
  addCyl(group, 0.0018, 0.005, 0.052, 8, redTip, 0, 0.328, 0);
  return 0.38;
}

function buildEiffelTower(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const iron = makeMat(0x634d3a, 0.46, 0.55);
  const gold = makeMat(0xd6a646, 0.32, 0.72);
  accents.push(iron, gold);

  // Four inward-angled corner legs
  const legCorners: Array<[number, number]> = [
    [-0.044, -0.044],
    [0.044, -0.044],
    [-0.044, 0.044],
    [0.044, 0.044],
  ];
  legCorners.forEach(([cx, cz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.013, 0.125, 6), iron);
    leg.position.set(cx * 0.65, 0.082, cz * 0.65);
    leg.lookAt(new THREE.Vector3(0, 0.25, 0));
    leg.rotateX(Math.PI / 2);
    group.add(leg);
  });

  // First deck + second stage + second deck + upper needle shaft + gold finial
  addBox(group, 0.062, 0.016, 0.062, iron, 0, 0.115, 0);
  addCyl(group, 0.018, 0.032, 0.075, 4, iron, 0, 0.131, 0, Math.PI / 4);
  addBox(group, 0.04, 0.014, 0.04, iron, 0, 0.206, 0);
  addCone(group, 0.019, 0.135, 4, iron, 0, 0.22, 0, Math.PI / 4);
  addCyl(group, 0.0015, 0.004, 0.035, 8, gold, 0, 0.355, 0);
  return 0.39;
}

function buildToriiGate(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const vermilion = makeMat(0xc23624, 0.46, 0.15);
  const darkBase = makeMat(0x2c2a28, 0.68, 0.2);
  const gold = makeMat(0xd6a646, 0.35, 0.65);
  accents.push(vermilion);

  // Two stone pillar bases + vermilion hashira pillars
  for (const px of [-0.044, 0.044]) {
    addCyl(group, 0.014, 0.016, 0.028, 10, darkBase, px, 0.022, 0);
    addCyl(group, 0.01, 0.011, 0.175, 12, vermilion, px, 0.05, 0);
  }

  // Lower nuki tie beam & central tablet
  addBox(group, 0.118, 0.014, 0.012, vermilion, 0, 0.165, 0);
  addBox(group, 0.018, 0.026, 0.015, gold, 0, 0.188, 0);

  // Sweeping upturned kasagi top beam + charcoal roof cap
  const kasagiCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.08, 0.244, 0),
    new THREE.Vector3(0, 0.222, 0),
    new THREE.Vector3(0.08, 0.244, 0)
  );
  group.add(new THREE.Mesh(new THREE.TubeGeometry(kasagiCurve, 14, 0.011, 8, false), vermilion));

  const capCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.084, 0.256, 0),
    new THREE.Vector3(0, 0.234, 0),
    new THREE.Vector3(0.084, 0.256, 0)
  );
  group.add(new THREE.Mesh(new THREE.TubeGeometry(capCurve, 14, 0.0065, 6, false), darkBase));
  return 0.28;
}

function buildChristRedeemer(group: THREE.Group, accents: THREE.MeshStandardMaterial[]): number {
  const stone = makeMat(0xb8b0a0, 0.74, 0.05);
  const soapstone = makeMat(0xede8dc, 0.56, 0.06);
  accents.push(soapstone);

  // Corcovado stepped pedestal
  addBox(group, 0.068, 0.042, 0.068, stone, 0, 0.022, 0);
  addBox(group, 0.048, 0.058, 0.048, stone, 0, 0.064, 0);
  // Robed statue column + outstretched horizontal arms + sculpted head
  addCyl(group, 0.016, 0.024, 0.168, 12, soapstone, 0, 0.122, 0);
  addBox(group, 0.148, 0.017, 0.018, soapstone, 0, 0.262, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 12), soapstone);
  head.position.set(0, 0.305, 0);
  group.add(head);
  return 0.34;
}

export function createLandmarkModel(landmarkId: LandmarkId): LandmarkBuildResult {
  const root = new THREE.Group();
  const accentMaterials: THREE.MeshStandardMaterial[] = [];

  // Precision dark architectural bronze plinth resting flush at y = 0
  const plinthMat = makeMat(0x2b2621, 0.45, 0.45);
  addCyl(root, 0.088, 0.098, 0.022, 24, plinthMat, 0, 0, 0);

  // Concentric brass/vermilion highlight collar ring around plinth base
  const ringMat = makeMat(0xb68d40, 0.35, 0.55);
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.011, 10, 28), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.012;
  root.add(ringMesh);

  let tipHeight = 0.3;
  switch (landmarkId) {
    case 'turtle-tower':
      tipHeight = buildTurtleTower(root, accentMaterials);
      break;
    case 'landmark-81':
      tipHeight = buildLandmark81(root, accentMaterials);
      break;
    case 'golden-bridge':
      tipHeight = buildGoldenBridge(root, accentMaterials);
      break;
    case 'golden-gate':
      tipHeight = buildGoldenGate(root, accentMaterials);
      break;
    case 'tokyo-tower':
      tipHeight = buildTokyoTower(root, accentMaterials);
      break;
    case 'namsan-tower':
      tipHeight = buildNamsanTower(root, accentMaterials);
      break;
    case 'big-ben':
      tipHeight = buildBigBen(root, accentMaterials);
      break;
    case 'statue-liberty':
      tipHeight = buildStatueLiberty(root, accentMaterials);
      break;
    case 'giza-pyramids':
      tipHeight = buildGizaPyramids(root, accentMaterials);
      break;
    case 'cern-ring':
      tipHeight = buildCernRing(root, accentMaterials);
      break;
    case 'sydney-opera':
      tipHeight = buildSydneyOpera(root, accentMaterials);
      break;
    case 'saturn-rocket':
      tipHeight = buildSaturnRocket(root, accentMaterials);
      break;
    case 'eiffel-tower':
      tipHeight = buildEiffelTower(root, accentMaterials);
      break;
    case 'torii-gate':
      tipHeight = buildToriiGate(root, accentMaterials);
      break;
    case 'christ-redeemer':
      tipHeight = buildChristRedeemer(root, accentMaterials);
      break;
  }

  return {
    root,
    accentMaterials,
    ringMat,
    ringMesh,
    tipHeight,
  };
}
