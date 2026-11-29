import {
  T, smooth, smoother, mix, rng, painter, tex,
  roundedBox, makeBrushedMetalMaps, makeSiliconDieMaps, makeGpuPcbTexture,
  makeClapboardMaps, makeShingleMaps, makeBrickMaps, group, mesh,
} from './stage_hd.mjs';

const PI = Math.PI;
const cam = (x, y, z, lx, ly, lz, fov = 36) => ({ x, y, z, lx, ly, lz, fov });
const interpCam = (a, b, u) => {
  const k = smoother(u);
  return {
    x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k),
    lx: mix(a.lx, b.lx, k), ly: mix(a.ly, b.ly, k), lz: mix(a.lz, b.lz, k),
    fov: mix(a.fov, b.fov, k),
  };
};

// =============================================================================
// HIGH-DEFINITION PHOTO-REALISTIC ENGINEERING SHOWCASE (3 Connected Studios)
//   Station A (x =  0.0): NVIDIA H100 / Blackwell SXM AI GPU Module (Cutaway Vapor Chamber + 320 SMDs)
//   Station B (x = 12.0): Anatomically Accurate 2008 Suburban House (Clapboard, Shingles, Porch, Garage)
//   Station C (x = 24.0): Hyperscale 42U Liquid-Cooled AI Server Rack (Blades, Fans, Manifolds, Fiber)
// =============================================================================
export function buildHDShowcaseWorld(envMap) {
  const s = new T.Scene();
  s.background = new T.Color(0x0b0f14);
  s.fog = new T.FogExp2(0x0b0f14, 0.016);
  s.environment = envMap;

  // Grounded studio cyclorama floor receiving soft physical contact shadows
  const brushed = makeBrushedMetalMaps(42);
  const floorMat = new T.MeshStandardMaterial({
    color: 0x161c22,
    roughness: 0.68,
    metalness: 0.22,
    bumpMap: brushed,
    bumpScale: 0.008,
  });
  const floor = mesh(s, new T.PlaneGeometry(60, 26), floorMat, 12, 0, 0, false, true);
  floor.rotation.x = -PI / 2;

  // Studio Three-Point Key + Rim + Hemisphere Lighting
  s.add(new T.HemisphereLight(0xa4c2d8, 0x182028, 0.55));
  const key = new T.DirectionalLight(0xfff1dc, 2.8);
  key.position.set(-4, 12, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -22;
  key.shadow.camera.right = 22;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -12;
  key.shadow.normalBias = 0.03;
  key.shadow.bias = -0.00025;
  key.shadow.radius = 3.0;
  s.add(key);

  const rim = new T.DirectionalLight(0x7cc8f0, 1.6);
  rim.position.set(16, 8, -10);
  s.add(rim);

  // Shared high-definition physical metals
  const brushedAlu = new T.MeshPhysicalMaterial({
    color: 0xd0d8de,
    metalness: 0.92,
    roughness: 0.26,
    bumpMap: brushed,
    bumpScale: 0.006,
    clearcoat: 0.15,
    envMapIntensity: 1.35,
  });
  const darkAnodized = new T.MeshPhysicalMaterial({
    color: 0x222930,
    metalness: 0.78,
    roughness: 0.38,
    bumpMap: brushed,
    bumpScale: 0.005,
    envMapIntensity: 1.15,
  });
  const brushedCopper = new T.MeshPhysicalMaterial({
    color: 0xd98a54,
    metalness: 0.94,
    roughness: 0.24,
    bumpMap: brushed,
    bumpScale: 0.007,
    clearcoat: 0.2,
    envMapIntensity: 1.45,
  });
  const goldMat = new T.MeshPhysicalMaterial({
    color: 0xf0c250,
    metalness: 0.96,
    roughness: 0.18,
    envMapIntensity: 1.5,
  });
  const stainlessMat = new T.MeshPhysicalMaterial({
    color: 0xe6ecf0,
    metalness: 0.96,
    roughness: 0.16,
    envMapIntensity: 1.45,
  });

  // =========================================================================
  // STATION A (x = 0): PHOTOREALISTIC NVIDIA H100 / BLACKWELL SXM AI GPU MODULE
  // =========================================================================
  const gpuRoot = group(s, 0, 1.58, 0);
  gpuRoot.rotation.set(0.46, -0.22, 0.0);

  // 1. Multi-layer matte-black PCB with 2048x2048 copper trace & silkscreen top texture!
  const pcbTex = makeGpuPcbTexture();
  const pcbBaseMat = new T.MeshPhysicalMaterial({ color: 0x10171a, roughness: 0.42, metalness: 0.18, clearcoat: 0.25 });
  const pcbTopMat = new T.MeshPhysicalMaterial({ map: pcbTex, roughness: 0.34, metalness: 0.28, clearcoat: 0.35 });
  mesh(gpuRoot, roundedBox(2.50, 2.50, 0.085, 0.09, 0.012), pcbBaseMat, 0, 0, 0);
  mesh(gpuRoot, new T.PlaneGeometry(2.38, 2.38), pcbTopMat, 0, 0, 0.044);

  // 2. Machined Silver-Titanium Interposer Substrate + Retention Bracket Frame
  const substrateMat = new T.MeshPhysicalMaterial({ color: 0x173226, roughness: 0.28, metalness: 0.22, clearcoat: 0.65 });
  mesh(gpuRoot, roundedBox(1.36, 1.36, 0.045, 0.04, 0.008), substrateMat, 0, 0, 0.062);
  // 4-sided precision milled titanium retainer stiffener rim around interposer
  for (const [w, h, px, py] of [[1.44, 0.09, 0, 0.68], [1.44, 0.09, 0, -0.68], [0.09, 1.28, -0.68, 0], [0.09, 1.28, 0.68, 0]]) {
    mesh(gpuRoot, roundedBox(w, h, 0.065, 0.015, 0.006), brushedAlu, px, py, 0.072);
  }

  // 3. Mirror-Finish Iridescent Silicon GPU Die (Center!) + 6 HBM3 Memory Stacks!
  const { colorMap: dieTex } = makeSiliconDieMaps();
  const gpuDieMat = new T.MeshPhysicalMaterial({
    map: dieTex,
    metalness: 0.72,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.95,
    iridescenceIOR: 1.6,
    envMapIntensity: 1.85,
  });
  mesh(gpuRoot, roundedBox(0.56, 0.72, 0.036, 0.012, 0.005), darkAnodized, 0, 0, 0.095);
  mesh(gpuRoot, new T.PlaneGeometry(0.53, 0.69), gpuDieMat, 0, 0, 0.115);

  const hbmMat = new T.MeshPhysicalMaterial({
    color: 0x161d26,
    metalness: 0.68,
    roughness: 0.12,
    clearcoat: 0.9,
    iridescence: 0.45,
    envMapIntensity: 1.5,
  });
  for (const sx of [-0.42, 0.42]) {
    for (const sy of [-0.25, 0.0, 0.25]) {
      mesh(gpuRoot, roundedBox(0.18, 0.21, 0.032, 0.008, 0.004), hbmMat, sx, sy, 0.096);
    }
  }

  // 4. 4 Precision Chamfered Stainless Hex Mounting Bolts & Brass Corner Standoffs
  const hexGeo = new T.CylinderGeometry(0.065, 0.065, 0.09, 6);
  hexGeo.rotateX(PI / 2);
  const washerGeo = new T.CylinderGeometry(0.095, 0.095, 0.025, 20);
  washerGeo.rotateX(PI / 2);
  for (const sx of [-1.06, 1.06]) {
    for (const sy of [-1.06, 1.06]) {
      mesh(gpuRoot, washerGeo, goldMat, sx, sy, 0.052);
      mesh(gpuRoot, hexGeo, stainlessMat, sx, sy, 0.088);
    }
  }

  // 5. 14 High-Current R22 VRM Power Inductors (Chokes) flanking top & bottom power stages!
  const chokeMat = new T.MeshPhysicalMaterial({ color: 0x262c32, roughness: 0.48, metalness: 0.35 });
  for (let i = -3; i <= 3; i++) {
    mesh(gpuRoot, roundedBox(0.16, 0.16, 0.11, 0.02, 0.008), chokeMat, i * 0.24, 0.94, 0.095);
    mesh(gpuRoot, roundedBox(0.16, 0.16, 0.11, 0.02, 0.008), chokeMat, i * 0.24, -0.94, 0.095);
    // Silver electrolytic solid capacitors tucked beside each inductor
    const cap = mesh(gpuRoot, new T.CylinderGeometry(0.058, 0.058, 0.12, 18), stainlessMat, i * 0.24 + 0.12, 0.80, 0.10);
    cap.rotation.x = PI / 2;
  }

  // 6. 280+ Instanced Micro-SMD Ceramic Capacitors with Silver End-Caps around the GPU!
  const smdGeo = new T.BoxGeometry(0.042, 0.022, 0.024);
  const smdMat = new T.MeshStandardMaterial({ color: 0xb88b54, roughness: 0.35, metalness: 0.45 });
  const smdPositions = [];
  for (let i = -14; i <= 14; i++) {
    smdPositions.push([i * 0.054, 0.56], [i * 0.054, -0.56], [0.56, i * 0.054], [-0.56, i * 0.054]);
    smdPositions.push([i * 0.068, 0.78], [i * 0.068, -0.78], [0.88, i * 0.068], [-0.88, i * 0.068]);
    smdPositions.push([0.96, i * 0.068], [-0.96, i * 0.068]);
  }
  const smdInst = new T.InstancedMesh(smdGeo, smdMat, smdPositions.length);
  const dummy = new T.Object3D();
  smdPositions.forEach(([px, py], idx) => {
    dummy.position.set(px, py, 0.065);
    dummy.rotation.set(0, 0, Math.abs(px) > Math.abs(py) ? PI / 2 : 0);
    dummy.updateMatrix();
    smdInst.setMatrixAt(idx, dummy.matrix);
  });
  smdInst.instanceMatrix.needsUpdate = true;
  gpuRoot.add(smdInst);

  // 7. Gold NVLink / SXM Edge Finger Contact Strip along bottom edge
  const pinGeo = new T.BoxGeometry(0.026, 0.14, 0.014);
  const pinInst = new T.InstancedMesh(pinGeo, goldMat, 44);
  for (let i = 0; i < 44; i++) {
    dummy.position.set(-0.98 + i * 0.0455, -1.18, 0.048);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pinInst.setMatrixAt(i, dummy.matrix);
  }
  pinInst.instanceMatrix.needsUpdate = true;
  gpuRoot.add(pinInst);

  // 8. Exploded Cutaway 38-Fin Brushed Copper Vapor-Chamber Heatsink sliding cleanly off to reveal the silicon die & HBM3!
  const heatsink = group(gpuRoot, 0.58, 0.42, 0.52);
  heatsink.scale.setScalar(0.76);
  mesh(heatsink, roundedBox(1.88, 1.56, 0.05, 0.04, 0.008), brushedCopper, 0, 0, 0);
  const finGeo = new T.BoxGeometry(1.82, 0.016, 0.34);
  const finInst = new T.InstancedMesh(finGeo, brushedCopper, 36);
  for (let i = 0; i < 36; i++) {
    dummy.position.set(0, -0.72 + (i / 35) * 1.44, 0.18);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    finInst.setMatrixAt(i, dummy.matrix);
  }
  finInst.instanceMatrix.needsUpdate = true;
  heatsink.add(finInst);
  // Brushed aluminum top shroud rails framing the copper fins
  mesh(heatsink, roundedBox(1.92, 0.10, 0.36, 0.02, 0.008), darkAnodized, 0, 0.77, 0.18);
  mesh(heatsink, roundedBox(1.92, 0.10, 0.36, 0.02, 0.008), darkAnodized, 0, -0.77, 0.18);

  const gpuPt = new T.PointLight(0x8cd8ff, 2.8, 9, 1.4);
  gpuPt.position.set(-1.6, 3.2, 3.6);
  s.add(gpuPt);

  // =========================================================================
  // STATION B (x = 12): ANATOMICALLY ACCURATE 2008 AMERICAN SUBURBAN HOUSE
  // Real architectural proportions: concrete slab, brick foundation skirt,
  // horizontal clapboard siding, pitched shingled gable roofs, fascia/gutters,
  // recessed multi-pane lit windows, turned-column covered porch, brick chimney,
  // and attached garage with paneled overhead door!
  // =========================================================================
  const house = group(s, 12.0, 0.0, 0.0);
  house.rotation.y = -0.38;

  const { map: sidingCol, bump: sidingBmp } = makeClapboardMaps();
  const { map: roofCol, bump: roofBmp } = makeShingleMaps();
  const { map: brickCol, bump: brickBmp } = makeBrickMaps();

  const sidingMat = new T.MeshStandardMaterial({ color: 0xbcb8ac, map: sidingCol, bumpMap: sidingBmp, bumpScale: 0.042, roughness: 0.82, metalness: 0.04 });
  const roofMat = new T.MeshStandardMaterial({ map: roofCol, bumpMap: roofBmp, bumpScale: 0.044, roughness: 0.90, metalness: 0.05 });
  const brickMat = new T.MeshStandardMaterial({ map: brickCol, bumpMap: brickBmp, bumpScale: 0.040, roughness: 0.86, metalness: 0.05 });
  const trimMat = new T.MeshStandardMaterial({ color: 0xdad6cc, roughness: 0.62, metalness: 0.04 });
  const concreteMat = new T.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.92, metalness: 0.04 });

  // Realistic procedural warm-interior reflective window glass (blinds + soft lamp gradient + dark top reflection!)
  const winCtx = painter(256, 256);
  const wgGrad = winCtx.createLinearGradient(0, 0, 0, 256);
  wgGrad.addColorStop(0.0, '#121c26');
  wgGrad.addColorStop(0.42, '#242c30');
  wgGrad.addColorStop(0.72, '#6e5232');
  wgGrad.addColorStop(1.0, '#b8823c');
  winCtx.fillStyle = wgGrad; winCtx.fillRect(0, 0, 256, 256);
  winCtx.fillStyle = 'rgba(12, 16, 20, 0.45)';
  winCtx.fillRect(0, 0, 38, 256); winCtx.fillRect(218, 0, 38, 256); // subtle interior curtains!
  const winTex = tex(winCtx.canvas, true);

  const windowGlassMat = new T.MeshPhysicalMaterial({
    map: winTex,
    emissive: 0xffae52,
    emissiveMap: winTex,
    emissiveIntensity: 0.45,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
  });
  const doorMat = new T.MeshStandardMaterial({ color: 0x4e2722, roughness: 0.48, metalness: 0.08 });

  // Ground concrete base pad + manicured dark grass lawn plinth
  mesh(house, roundedBox(4.8, 0.14, 3.8, 0.06, 0.015), concreteMat, 0.15, 0.07, 0.1);
  // Brick foundation skirt under main house & garage
  mesh(house, new T.BoxGeometry(2.46, 0.34, 1.96), brickMat, -0.52, 0.30, -0.05);
  mesh(house, new T.BoxGeometry(1.52, 0.30, 1.72), brickMat, 1.42, 0.28, 0.08);

  // Main two-story clapboard volume
  mesh(house, new T.BoxGeometry(2.42, 1.68, 1.92), sidingMat, -0.52, 1.30, -0.05);
  // Corner vertical white trim boards
  for (const cx of [-1.72, 0.68]) for (const cz of [-1.00, 0.90]) mesh(house, new T.BoxGeometry(0.07, 1.70, 0.07), trimMat, cx, 1.30, cz);

  // Attached 1-story garage wing (right)
  mesh(house, new T.BoxGeometry(1.48, 1.06, 1.68), sidingMat, 1.42, 0.96, 0.08);
  // Paneled Overhead Garage Door (4 horizontal recessed panels + top glass lites!)
  mesh(house, new T.BoxGeometry(1.12, 0.84, 0.06), trimMat, 1.42, 0.82, 0.92);
  for (let p = 0; p < 3; p++) {
    mesh(house, new T.BoxGeometry(1.00, 0.15, 0.03), new T.MeshStandardMaterial({ color: 0xd8d5cc, roughness: 0.6 }), 1.42, 0.52 + p * 0.20, 0.945);
  }
  for (let w = 0; w < 4; w++) {
    mesh(house, new T.BoxGeometry(0.20, 0.11, 0.03), windowGlassMat, 1.06 + w * 0.24, 1.12, 0.945);
  }

  // Helper: True pitched gable prism roof with overhanging eaves & white fascia trim!
  const addGableRoof = (w, h, d, px, py, pz) => {
    const sh = new T.Shape();
    sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.closePath();
    // Gable wall infill triangle
    const gWall = new T.ExtrudeGeometry(sh, { depth: d - 0.18, bevelEnabled: false });
    gWall.center();
    mesh(house, gWall, sidingMat, px, py + h * 0.5 - 0.02, pz);
    // Two pitched shingled roof planes with crisp overhang!
    const slopeLen = Math.hypot(w / 2 + 0.18, h + 0.08);
    const angle = Math.atan2(h, w / 2);
    for (const side of [-1, 1]) {
      const plane = mesh(house, new T.BoxGeometry(slopeLen, 0.075, d + 0.24), roofMat, px + side * (w * 0.25 + 0.04), py + h * 0.50, pz);
      plane.rotation.z = -side * angle;
      // White aluminum rain gutter along eave edge
      mesh(house, new T.BoxGeometry(0.06, 0.05, d + 0.26), trimMat, px + side * (w * 0.5 + 0.14), py - 0.04, pz);
    }
    // Roof ridge cap beam
    mesh(house, new T.BoxGeometry(0.11, 0.08, d + 0.26), roofMat, px, py + h + 0.02, pz);
  };
  addGableRoof(2.50, 0.88, 2.04, -0.52, 2.15, -0.05);
  addGableRoof(1.56, 0.56, 1.80, 1.42, 1.50, 0.08);

  // Brick Chimney rising cleanly above the left roof slope with concrete crown & flue!
  mesh(house, new T.BoxGeometry(0.38, 1.25, 0.38), brickMat, -1.42, 2.48, -0.45);
  mesh(house, new T.BoxGeometry(0.45, 0.07, 0.45), concreteMat, -1.42, 3.12, -0.45);
  mesh(house, new T.CylinderGeometry(0.07, 0.07, 0.18, 12), concreteMat, -1.42, 3.22, -0.45);

  // Covered Front Porch with sloped roof, 4 turned white wood columns, railings & concrete steps!
  mesh(house, new T.BoxGeometry(2.38, 0.16, 0.68), concreteMat, -0.52, 0.36, 1.24);
  mesh(house, new T.BoxGeometry(0.76, 0.10, 0.26), concreteMat, -0.52, 0.21, 1.66);
  const porchRoof = mesh(house, new T.BoxGeometry(2.46, 0.06, 0.82), roofMat, -0.52, 1.38, 1.26);
  porchRoof.rotation.x = 0.24;
  mesh(house, new T.BoxGeometry(2.46, 0.07, 0.06), trimMat, -0.52, 1.28, 1.64);
  for (const px of [-1.62, -0.92, -0.12, 0.58]) {
    mesh(house, new T.CylinderGeometry(0.036, 0.044, 0.88, 14), trimMat, px, 0.86, 1.52);
    mesh(house, new T.BoxGeometry(0.11, 0.06, 0.11), trimMat, px, 0.45, 1.52);
  }
  // Porch front handrails flanking steps
  for (const [rx, rw] of [[-1.27, 0.68], [0.23, 0.68]]) {
    mesh(house, new T.BoxGeometry(rw, 0.04, 0.04), trimMat, rx, 0.72, 1.52);
    for (let b = -3; b <= 3; b++) mesh(house, new T.BoxGeometry(0.02, 0.26, 0.02), trimMat, rx + b * 0.09, 0.58, 1.52);
  }

  // Front Door + Brass Handle + Warm Porch Lantern
  mesh(house, new T.BoxGeometry(0.46, 0.82, 0.06), trimMat, -0.52, 0.84, 0.91);
  mesh(house, new T.BoxGeometry(0.38, 0.76, 0.05), doorMat, -0.52, 0.83, 0.93);
  mesh(house, new T.SphereGeometry(0.022, 12, 10), goldMat, -0.38, 0.80, 0.97);
  mesh(house, new T.BoxGeometry(0.07, 0.12, 0.07), new T.MeshBasicMaterial({ color: 0xffd584 }), -0.22, 1.06, 0.96);

  // Recessed Multi-Pane Architectural Windows with white frames, mullions & shutters!
  const addWindow = (wx, wy, wz, w = 0.42, h = 0.54) => {
    const wg = group(house, wx, wy, wz);
    mesh(wg, new T.BoxGeometry(w + 0.07, h + 0.07, 0.05), trimMat, 0, 0, 0);
    mesh(wg, new T.BoxGeometry(w, h, 0.02), windowGlassMat, 0, 0, 0.022);
    // Cross mullions
    mesh(wg, new T.BoxGeometry(w, 0.024, 0.03), trimMat, 0, 0, 0.032);
    mesh(wg, new T.BoxGeometry(0.024, h, 0.03), trimMat, 0, 0, 0.032);
    // Decorative dark slate shutters on left & right
    const shutMat = new T.MeshStandardMaterial({ color: 0x2a363e, roughness: 0.65 });
    mesh(wg, new T.BoxGeometry(0.11, h + 0.04, 0.03), shutMat, -(w / 2 + 0.09), 0, 0.01);
    mesh(wg, new T.BoxGeometry(0.11, h + 0.04, 0.03), shutMat, +(w / 2 + 0.09), 0, 0.01);
  };
  addWindow(-1.26, 0.92, 0.91, 0.44, 0.52);
  addWindow(0.22, 0.92, 0.91, 0.44, 0.52);
  addWindow(-1.26, 1.72, 0.91, 0.42, 0.50);
  addWindow(-0.52, 1.72, 0.91, 0.42, 0.50);
  addWindow(0.22, 1.72, 0.91, 0.42, 0.50);

  const housePt = new T.PointLight(0xffcb80, 2.2, 11, 1.4);
  housePt.position.set(11.4, 1.8, 3.6);
  s.add(housePt);

  // =========================================================================
  // STATION C (x = 24): HYPERSCALE 42U LIQUID-COOLED AI SERVER RACK
  // True industrial cabinet: U-rails, 7 detailed 4U GPU compute blades,
  // spinning 7-blade fans behind intake grilles, OLED readouts, red/blue
  // anodized vertical coolant manifolds + braided curved TubeGeometry hoses,
  // and bundled cyan/yellow fiber-optic patch cables!
  // =========================================================================
  const rack = group(s, 24.0, 0.0, 0.0);
  rack.rotation.y = -0.26;

  // Heavy welded steel outer cabinet frame (left/right side walls, top/bottom chassis, vertical U-rails)
  mesh(rack, roundedBox(1.56, 0.12, 1.32, 0.03, 0.01), darkAnodized, 0, 0.08, 0);
  mesh(rack, roundedBox(1.56, 0.12, 1.32, 0.03, 0.01), darkAnodized, 0, 3.16, 0);
  mesh(rack, new T.BoxGeometry(0.07, 3.04, 1.26), darkAnodized, -0.74, 1.62, 0);
  mesh(rack, new T.BoxGeometry(0.07, 3.04, 1.26), darkAnodized, 0.74, 1.62, 0);
  mesh(rack, new T.BoxGeometry(1.42, 3.04, 0.06), darkAnodized, 0, 1.62, -0.60);
  // Brushed steel vertical mounting U-rails with instanced hex rack bolts
  mesh(rack, new T.BoxGeometry(0.06, 2.98, 0.05), brushedAlu, -0.66, 1.62, 0.58);
  mesh(rack, new T.BoxGeometry(0.06, 2.98, 0.05), brushedAlu, 0.66, 1.62, 0.58);

  const boltGeo = new T.CylinderGeometry(0.016, 0.016, 0.03, 6);
  boltGeo.rotateX(PI / 2);
  const boltInst = new T.InstancedMesh(boltGeo, stainlessMat, 28);
  let bi = 0;

  // Procedural OLED blade telemetry display texture
  const oledCtx = painter(256, 64);
  oledCtx.fillStyle = '#061210'; oledCtx.fillRect(0, 0, 256, 64);
  oledCtx.strokeStyle = '#6ce2b8'; oledCtx.lineWidth = 3; oledCtx.strokeRect(3, 3, 250, 58);
  oledCtx.fillStyle = '#c8f25a'; oledCtx.font = '700 22px SFMono'; oledCtx.fillText('8x GPU  74°C', 16, 30);
  oledCtx.fillStyle = '#8ee4ee'; oledCtx.font = '600 16px SFMono'; oledCtx.fillText('NVLINK 900GB/s OK', 16, 52);
  const oledMat = new T.MeshBasicMaterial({ map: tex(oledCtx.canvas, true) });

  const coolantBlue = new T.MeshPhysicalMaterial({ color: 0x2b7cb8, metalness: 0.85, roughness: 0.25, clearcoat: 0.4 });
  const coolantRed = new T.MeshPhysicalMaterial({ color: 0xb8382e, metalness: 0.85, roughness: 0.25, clearcoat: 0.4 });
  const hoseMat = new T.MeshStandardMaterial({ color: 0x1c2226, roughness: 0.72, metalness: 0.25 });
  const fiberYellow = new T.MeshStandardMaterial({ color: 0xe8c448, roughness: 0.45, metalness: 0.1 });
  const fiberCyan = new T.MeshStandardMaterial({ color: 0x48c4d8, roughness: 0.45, metalness: 0.1 });
  const ledGreen = new T.MeshBasicMaterial({ color: 0xc8f25a });
  const ledCyan = new T.MeshBasicMaterial({ color: 0x72e2f0 });

  // Vertical anodized Supply (Blue) & Return (Red) Liquid-Cooling Manifolds running up left & right!
  mesh(rack, new T.CylinderGeometry(0.042, 0.042, 2.94, 18), coolantBlue, -0.58, 1.62, 0.64);
  mesh(rack, new T.CylinderGeometry(0.042, 0.042, 2.94, 18), coolantRed, 0.58, 1.62, 0.64);

  // 7 High-Density 4U GPU Compute Blades stacked cleanly inside the rack!
  const fans = [];
  for (let i = 0; i < 7; i++) {
    const by = 0.38 + i * 0.40;
    const blade = group(rack, 0, by, 0.02);
    // Chassis body + brushed aluminum faceplate
    mesh(blade, new T.BoxGeometry(1.24, 0.34, 1.14), darkAnodized, 0, 0, 0);
    mesh(blade, roundedBox(1.28, 0.34, 0.045, 0.015, 0.005), brushedAlu, 0, 0, 0.56);
    // Left & right machined steel extraction handles
    for (const sx of [-0.57, 0.57]) {
      mesh(blade, new T.BoxGeometry(0.032, 0.22, 0.09), stainlessMat, sx, 0, 0.61);
      dummy.position.set(sx * 1.16, by + 0.09, 0.61); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      boltInst.setMatrixAt(bi++, dummy.matrix);
      dummy.position.set(sx * 1.16, by - 0.09, 0.61); dummy.updateMatrix();
      boltInst.setMatrixAt(bi++, dummy.matrix);
    }

    // 3 Recessed Intake Cooling Fan Bays with actual spinning 7-blade turbine fans!
    for (let f = 0; f < 3; f++) {
      const fx = -0.34 + f * 0.24;
      mesh(blade, new T.CylinderGeometry(0.098, 0.098, 0.025, 24), darkAnodized, fx, 0, 0.576).rotation.x = PI / 2;
      const rotor = group(blade, fx, 0, 0.596);
      mesh(rotor, new T.CylinderGeometry(0.028, 0.028, 0.022, 16), stainlessMat, 0, 0, 0).rotation.x = PI / 2;
      for (let b = 0; b < 7; b++) {
        const ang = (b / 7) * PI * 2;
        const fin = mesh(rotor, new T.BoxGeometry(0.068, 0.020, 0.006), brushedAlu, Math.cos(ang) * 0.052, Math.sin(ang) * 0.052, 0);
        fin.rotation.set(0.32, 0, ang);
      }
      fans.push({ rotor, speed: 6.5 + ((i + f) % 3) * 2.4 });
    }

    // Crisp Blade OLED Telemetry Screen + Status LEDs
    mesh(blade, new T.PlaneGeometry(0.28, 0.095), oledMat, 0.34, 0.06, 0.588);
    mesh(blade, new T.BoxGeometry(0.025, 0.025, 0.02), ledGreen, 0.24, -0.08, 0.586);
    mesh(blade, new T.BoxGeometry(0.025, 0.025, 0.02), ledCyan, 0.29, -0.08, 0.586);
    mesh(blade, new T.BoxGeometry(0.025, 0.025, 0.02), ledGreen, 0.34, -0.08, 0.586);

    // Quick-disconnect anodized coolant fittings + curved braided TubeGeometry hoses from manifolds into each blade!
    const cL = new T.CatmullRomCurve3([
      new T.Vector3(-0.58, by + 0.04, 0.64),
      new T.Vector3(-0.56, by + 0.02, 0.72),
      new T.Vector3(-0.48, by - 0.02, 0.69),
      new T.Vector3(-0.46, by - 0.04, 0.58),
    ]);
    mesh(rack, new T.TubeGeometry(cL, 16, 0.016, 8, false), hoseMat);
    const cR = new T.CatmullRomCurve3([
      new T.Vector3(0.58, by + 0.04, 0.64),
      new T.Vector3(0.56, by + 0.02, 0.72),
      new T.Vector3(0.48, by - 0.02, 0.69),
      new T.Vector3(0.46, by - 0.04, 0.58),
    ]);
    mesh(rack, new T.TubeGeometry(cR, 16, 0.016, 8, false), hoseMat);

    // Bundled yellow & cyan fiber-optic patch cables cascading down right cable manager!
    const fCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.40, by - 0.08, 0.59),
      new T.Vector3(0.52, by - 0.14, 0.68),
      new T.Vector3(0.67, by - 0.16, 0.63),
      new T.Vector3(0.69, 0.22, 0.61),
    ]);
    mesh(rack, new T.TubeGeometry(fCurve, 20, 0.0085, 6, false), i % 2 === 0 ? fiberYellow : fiberCyan);
  }
  boltInst.instanceMatrix.needsUpdate = true;
  rack.add(boltInst);

  const rackPt = new T.PointLight(0x88dcf0, 2.2, 12, 1.4);
  rackPt.position.set(25.6, 3.8, 4.4);
  s.add(rackPt);

  return {
    s,
    pose(t) {
      // 1. GPU sculptural orbital tilt + exploded copper vapor-chamber heatsink smoothly lifting up-right to expose iridescent silicon die + 6 HBM3 stacks!
      gpuRoot.rotation.set(0.38, -0.26 + Math.sin(t * 0.85) * 0.22, 0.0);
      const lift = smooth(t / 1.4);
      heatsink.position.set(mix(0.0, 0.88, lift), mix(0.0, 0.72, lift), mix(0.28, 0.68, lift));

      // 2. Subtle architectural turntable drift on 2008 house
      house.rotation.y = -0.40 + (t - 3.4) * 0.10;

      // 3. Spin all 21 cooling turbine fans inside the 42U liquid-cooled server rack!
      for (const f of fans) f.rotor.rotation.z = -t * f.speed;
      rack.rotation.y = -0.28 + Math.sin((t - 6.8) * 0.55) * 0.14;

      // Continuous 3-station lateral camera choreography — comfortable medium-distance framing showing FULL hero models cleanly!
      const P1A = cam(0.55, 2.25, 7.65, 0.12, 1.62, 0.0, 36);
      const P1B = cam(-0.45, 2.08, 7.15, 0.12, 1.62, 0.0, 35);
      const P2A = cam(11.35, 2.55, 11.45, 12.0, 1.38, 0.0, 36);
      const P2B = cam(12.75, 2.38, 10.75, 12.0, 1.38, 0.0, 35);
      const P3A = cam(23.15, 2.02, 7.85, 24.0, 1.62, 0.0, 37);
      const P3B = cam(24.75, 1.92, 7.35, 24.0, 1.62, 0.0, 36);

      let pose, annotations = [], sweepBlur = 0;
      if (t < 3.18) {
        pose = interpCam(P1A, P1B, t / 3.18);
        annotations.push({ worldPos: new T.Vector3(0.95, 2.52, 0.12), label: 'SXM5 AI GPU', sub: '6x HBM3 · 3-5 yr shelf life', dx: 42, dy: -52, accent: '#c8f25a', alpha: smooth(t / 0.35) });
      } else if (t < 3.62) {
        const u = (t - 3.18) / 0.44;
        pose = interpCam(P1B, P2A, u);
        sweepBlur = Math.sin(u * PI) * 0.042;
      } else if (t < 6.58) {
        pose = interpCam(P2A, P2B, (t - 3.62) / 2.96);
        annotations.push({ worldPos: new T.Vector3(12.65, 2.85, 0.0), label: '2008 housing', sub: 'debt-backed real asset', dx: 46, dy: -48, accent: '#f5d976', alpha: smooth((t - 3.62) / 0.35) });
      } else if (t < 7.02) {
        const u = (t - 6.58) / 0.44;
        pose = interpCam(P2B, P3A, u);
        sweepBlur = Math.sin(u * PI) * 0.042;
      } else {
        pose = interpCam(P3A, P3B, (t - 7.02) / 3.18);
        annotations.push({ worldPos: new T.Vector3(24.68, 3.18, 0.45), label: '42U liquid-cooled rack', sub: 'hyperscale AI infrastructure', dx: 38, dy: -46, accent: '#8ee4ee', alpha: smooth((t - 7.02) / 0.35) });
      }
      return { pose, annotations, sweepBlur };
    },
  };
}
