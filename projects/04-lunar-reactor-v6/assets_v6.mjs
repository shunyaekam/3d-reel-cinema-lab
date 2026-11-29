import * as T from '/three.js';
import { GLTFLoader } from '/lib/GLTFLoader.js';
import { DRACOLoader } from '/lib/DRACOLoader.js';
import { RGBELoader } from '/lib/RGBELoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/lib/draco/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
const texLoader = new T.TextureLoader();
const rgbeLoader = new RGBELoader();

function loadTex(url, { srgb = true, repeat = null, wrap = T.ClampToEdgeWrapping } = {}) {
  return new Promise((resolve, reject) => {
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
        tex.wrapS = wrap;
        tex.wrapT = wrap;
        tex.anisotropy = 8;
        if (repeat) tex.repeat.set(repeat[0], repeat[1]);
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      (err) => reject(new Error(`Texture failed: ${url} (${err?.message || err})`))
    );
  });
}

function loadGLTF(url) {
  return new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      (err) => reject(new Error(`GLTF failed: ${url} (${err?.message || err})`))
    );
  });
}

function loadHDR(url, renderer) {
  return new Promise((resolve, reject) => {
    rgbeLoader.load(
      url,
      (hdr) => {
        const pmrem = new T.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envRT = pmrem.fromEquirectangular(hdr);
        hdr.dispose();
        pmrem.dispose();
        resolve(envRT.texture);
      },
      undefined,
      (err) => reject(new Error(`HDR failed: ${url} (${err?.message || err})`))
    );
  });
}

/**
 * Auto-scale & anchor any downloaded GLTF/GLB model cleanly.
 * anchor = 'bottom' puts lowest vertex at y=0, centered on XZ.
 * anchor = 'center' centers XYZ at (0,0,0).
 */
export function normalizeModel(raw, targetMaxDim = 1.0, anchor = 'bottom', castShadow = true) {
  const root = new T.Group();
  const clone = raw.clone(true);
  clone.updateMatrixWorld(true);

  const box = new T.Box3().setFromObject(clone);
  const size = new T.Vector3();
  const center = new T.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
  const scale = targetMaxDim / maxDim;
  clone.scale.setScalar(scale);

  if (anchor === 'bottom') {
    clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  } else {
    clone.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  }

  clone.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = castShadow;
      o.receiveShadow = true;
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.envMapIntensity !== undefined) m.envMapIntensity = 1.15;
          m.needsUpdate = true;
        }
      }
    }
  });

  root.add(clone);
  root.userData.size = size.multiplyScalar(scale);
  return root;
}

function desaturateToLunar(tex, repeat = [6, 6]) {
  const img = tex.image;
  const c = document.createElement('canvas');
  c.width = Math.min(1024, img.width || 1024);
  c.height = Math.min(1024, img.height || 1024);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const id = ctx.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    // Authentic Apollo-17 monochrome charcoal/silver lunar regolith
    const l = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) * 0.86;
    const cVal = Math.max(0, Math.min(255, (l - 128) * 1.18 + 112));
    d[i] = cVal * 0.96;
    d[i + 1] = cVal * 0.98;
    d[i + 2] = Math.min(255, cVal * 1.04);
  }
  ctx.putImageData(id, 0, 0);
  const out = new T.CanvasTexture(c);
  out.colorSpace = T.SRGBColorSpace;
  out.wrapS = T.RepeatWrapping;
  out.wrapT = T.RepeatWrapping;
  out.repeat.set(repeat[0], repeat[1]);
  out.anisotropy = 8;
  out.needsUpdate = true;
  return out;
}

export function createSoftGlowTexture(r = 255, g = 178, b = 72) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
  gr.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, 1.0)`);
  gr.addColorStop(0.25, `rgba(${r}, ${g}, ${b}, 0.55)`);
  gr.addColorStop(0.60, `rgba(${r}, ${g}, ${b}, 0.14)`);
  gr.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Load all free online HD 3D models, PBR maps, and Studio HDRI in parallel.
 */
export async function loadAllAssets(renderer) {
  const [
    envMap,
    moonColor,
    moonDisp,
    earthColor,
    marsColor,
    woodDiff,
    woodNor,
    woodRough,
    lunarRockDiffRaw,
    lunarRockNor,
    lunarRockRough,
    apolloLM,
    lro,
    insightSolar,
    saturnV,
    deskLamp,
    magGlass,
    clipboard,
    moonRock1,
    moonRock2,
  ] = await Promise.all([
    loadHDR('/assets/Textures/studio_1k.hdr', renderer),
    loadTex('/assets/Textures/moon_color_4k.jpg', { srgb: true, wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/moon_disp.jpg', { srgb: false, wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/earth_2k.jpg', { srgb: true, wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/mars_2k.jpg', { srgb: true, wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/wood_diff.jpg', { srgb: true, repeat: [2.2, 2.2], wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/wood_nor.jpg', { srgb: false, repeat: [2.2, 2.2], wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/wood_rough.jpg', { srgb: false, repeat: [2.2, 2.2], wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/lunar_rock_diff.jpg', { srgb: true, repeat: [6, 6], wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/lunar_rock_nor.jpg', { srgb: false, repeat: [6, 6], wrap: T.RepeatWrapping }),
    loadTex('/assets/Textures/lunar_rock_rough.jpg', { srgb: false, repeat: [6, 6], wrap: T.RepeatWrapping }),
    loadGLTF('/assets/Models/apollo_lm.glb'),
    loadGLTF('/assets/Models/lro.glb'),
    loadGLTF('/assets/Models/insight_solar.glb'),
    loadGLTF('/assets/Models/saturn_v.glb'),
    loadGLTF('/assets/Models/lamp/desk_lamp_arm_01.gltf'),
    loadGLTF('/assets/Models/magnifying_glass/magnifying_glass_01_1k.gltf'),
    loadGLTF('/assets/Models/clipboard/clipboard_1k.gltf'),
    loadGLTF('/assets/Models/moon_rock_01/moon_rock_01_1k.gltf'),
    loadGLTF('/assets/Models/moon_rock_02/moon_rock_02_1k.gltf'),
  ]);

  const lunarRockDiff = desaturateToLunar(lunarRockDiffRaw, [6, 6]);
  const glowWarmTex = createSoftGlowTexture(255, 178, 72);
  const glowSmokeTex = createSoftGlowTexture(255, 200, 128);
  const glowIceTex = createSoftGlowTexture(110, 205, 255);

  return {
    envMap,
    textures: {
      moonColor,
      moonDisp,
      earthColor,
      marsColor,
      woodDiff,
      woodNor,
      woodRough,
      lunarRockDiff,
      lunarRockNor,
      lunarRockRough,
      glowWarmTex,
      glowSmokeTex,
      glowIceTex,
    },
    models: {
      apolloLM,
      lro,
      insightSolar,
      saturnV,
      deskLamp,
      magGlass,
      clipboard,
      moonRock1,
      moonRock2,
    },
  };
}

/**
 * Create a museum-grade, multi-part aerospace 3D LR-1 Fission Reactor
 * (modeled after NASA FSP / Kilopower hardware: titanium pressure vessel, gold-Kapton foil,
 *  glowing ceramic U-235 core behind structural ribs, and 8 radial radiator wings).
 */
export function createLR1Reactor({ height = 2.4, emissiveInit = 1.6 } = {}) {
  const g = new T.Group();
  const s = height / 2.4;

  const titaniumMat = new T.MeshStandardMaterial({
    color: 0xbec5ce,
    metalness: 0.88,
    roughness: 0.28,
    envMapIntensity: 1.35,
  });
  const darkMetalMat = new T.MeshStandardMaterial({
    color: 0x252a32,
    metalness: 0.82,
    roughness: 0.34,
    envMapIntensity: 1.2,
  });
  const goldKaptonMat = new T.MeshStandardMaterial({
    color: 0xdca43a,
    metalness: 0.92,
    roughness: 0.24,
    envMapIntensity: 1.5,
  });
  const radiatorMat = new T.MeshStandardMaterial({
    color: 0x1a1f28,
    metalness: 0.65,
    roughness: 0.32,
    envMapIntensity: 1.15,
  });
  const coreGlowMat = new T.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: new T.Color(0xff9422),
    emissiveIntensity: emissiveInit,
    roughness: 0.15,
    metalness: 0.1,
  });
  const pipeGlowMat = new T.MeshStandardMaterial({
    color: 0xffb85c,
    emissive: new T.Color(0xe87b1e),
    emissiveIntensity: emissiveInit * 0.72,
    roughness: 0.22,
    metalness: 0.4,
  });
  const glassMat = new T.MeshPhysicalMaterial({
    color: 0xfff0d6,
    metalness: 0.05,
    roughness: 0.08,
    transmission: 0.75,
    transparent: true,
    opacity: 0.42,
    ior: 1.48,
  });

  // 1. Landing deck + 4 articulated legs & footpads
  const deck = new T.Mesh(new T.CylinderGeometry(0.46, 0.54, 0.16, 12), darkMetalMat);
  deck.position.y = 0.28;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const legGroup = new T.Group();
    legGroup.rotation.y = ang;

    // Angled titanium landing strut connecting upper deck rim (0.44, 0.30) cleanly down to footpad (0.72, 0.03)!
    const strut = new T.Mesh(new T.CylinderGeometry(0.028, 0.024, 0.42, 10), titaniumMat);
    strut.position.set(0.58, 0.165, 0);
    strut.rotation.z = 0.80;
    strut.castShadow = true;
    legGroup.add(strut);

    // Secondary horizontal brace strut into lower deck
    const brace = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.30, 8), darkMetalMat);
    brace.position.set(0.54, 0.10, 0);
    brace.rotation.z = Math.PI / 2 - 0.18;
    legGroup.add(brace);

    const pad = new T.Mesh(new T.CylinderGeometry(0.085, 0.125, 0.042, 14), darkMetalMat);
    pad.position.set(0.72, 0.021, 0);
    pad.castShadow = true;
    pad.receiveShadow = true;
    legGroup.add(pad);
    g.add(legGroup);
  }

  // 2. Gold Kapton lower shielding & Stirling converter housing
  const kaptonCollar = new T.Mesh(new T.CylinderGeometry(0.36, 0.44, 0.34, 16), goldKaptonMat);
  kaptonCollar.position.y = 0.52;
  kaptonCollar.castShadow = true;
  g.add(kaptonCollar);

  // 3. Glowing Fission Core Chamber (inner fuel rods + sapphire sleeve + 8 structural titanium ribs)
  const coreCenter = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.62, 24), coreGlowMat);
  coreCenter.position.y = 1.02;
  g.add(coreCenter);

  // 6 concentric glowing fuel rods around inner core
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rod = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.58, 10), coreGlowMat);
    rod.position.set(Math.cos(a) * 0.21, 1.02, Math.sin(a) * 0.21);
    g.add(rod);
  }

  const glassSleeve = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.64, 24), glassMat);
  glassSleeve.position.y = 1.02;
  g.add(glassSleeve);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new T.Mesh(new T.BoxGeometry(0.036, 0.68, 0.055), titaniumMat);
    rib.position.set(Math.cos(a) * 0.30, 1.02, Math.sin(a) * 0.30);
    rib.rotation.y = -a;
    rib.castShadow = true;
    g.add(rib);
  }

  // Titanium upper & lower containment rings
  for (const ry of [0.70, 1.34]) {
    const ring = new T.Mesh(new T.TorusGeometry(0.32, 0.036, 12, 32), titaniumMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    ring.castShadow = true;
    g.add(ring);
  }

  // 4. Upper power-conversion mast + cooling ring
  const mast = new T.Mesh(new T.CylinderGeometry(0.18, 0.25, 0.88, 16), titaniumMat);
  mast.position.y = 1.78;
  mast.castShadow = true;
  g.add(mast);

  const topCap = new T.Mesh(new T.CylinderGeometry(0.26, 0.22, 0.14, 16), goldKaptonMat);
  topCap.position.y = 2.24;
  topCap.castShadow = true;
  g.add(topCap);

  // 5. 8 Sleek Chamfered Heat-Rejection Radiator Wings (NASA FSP umbrella silhouette!)
  const radGroup = new T.Group();
  radGroup.position.y = 1.88;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const wing = new T.Group();
    wing.rotation.y = a;

    // Angled sleek carbon radiator fin
    const panel = new T.Mesh(new T.BoxGeometry(0.76, 0.44, 0.022), radiatorMat);
    panel.position.set(0.56, 0.08, 0);
    panel.rotation.z = 0.22;
    panel.castShadow = true;
    panel.receiveShadow = true;
    wing.add(panel);

    // Brushed titanium trim edge
    const edge = new T.Mesh(new T.BoxGeometry(0.78, 0.03, 0.03), titaniumMat);
    edge.position.set(0.56, 0.30, 0);
    edge.rotation.z = 0.22;
    wing.add(edge);

    // Glowing sodium heat-pipe vein running along wing
    const pipe = new T.Mesh(new T.BoxGeometry(0.68, 0.026, 0.032), pipeGlowMat);
    pipe.position.set(0.54, 0.08, 0);
    pipe.rotation.z = 0.22;
    wing.add(pipe);

    radGroup.add(wing);
  }
  g.add(radGroup);

  // Spinning telemetry/containment halo (subtle kinetic motion!)
  const halo = new T.Mesh(
    new T.TorusGeometry(0.46, 0.008, 8, 48),
    new T.MeshBasicMaterial({ color: 0xf0b254, transparent: true, opacity: 0.45 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.02;
  g.add(halo);

  g.scale.setScalar(s);
  g.userData = { coreGlowMat, pipeGlowMat, radGroup, halo };
  return g;
}

/**
 * Create a glowing translucent holographic LR-1 projection for Scene 2 (rising off the printed RFP paper!).
 */
export function createHologramLR1() {
  const g = new T.Group();
  const wireMat = new T.MeshBasicMaterial({
    color: 0xf4b252,
    wireframe: true,
    transparent: true,
    opacity: 0.65,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const solidHoloMat = new T.MeshBasicMaterial({
    color: 0xe69832,
    transparent: true,
    opacity: 0.22,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const coreBrightMat = new T.MeshBasicMaterial({
    color: 0xffc86b,
    transparent: true,
    opacity: 0.48,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });

  // Base projection disc
  const baseRing = new T.Mesh(new T.RingGeometry(0.26, 0.29, 48), coreBrightMat);
  baseRing.rotation.x = -Math.PI / 2;
  g.add(baseRing);

  const outerRing = new T.Mesh(new T.RingGeometry(0.46, 0.48, 64), solidHoloMat);
  outerRing.rotation.x = -Math.PI / 2;
  g.add(outerRing);

  // Delicate upward holographic projection cone
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.38, 0.22, 1.05, 32, 1, true),
    new T.MeshBasicMaterial({
      color: 0xe89830,
      transparent: true,
      opacity: 0.022,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  beam.position.y = 0.52;
  g.add(beam);

  // Spinning reactor hologram body (crisp architectural golden wireframe!)
  const body = new T.Group();
  body.position.y = 0.10;

  const lower = new T.Mesh(new T.CylinderGeometry(0.14, 0.19, 0.22, 12, 2), wireMat);
  lower.position.y = 0.11;
  body.add(lower);

  const core = new T.Mesh(new T.CylinderGeometry(0.068, 0.068, 0.32, 16), coreBrightMat);
  core.position.y = 0.36;
  body.add(core);

  const cage = new T.Mesh(new T.CylinderGeometry(0.135, 0.135, 0.34, 12, 3), wireMat);
  cage.position.y = 0.36;
  body.add(cage);

  const mast = new T.Mesh(new T.CylinderGeometry(0.072, 0.11, 0.34, 10, 2), wireMat);
  mast.position.y = 0.68;
  body.add(mast);

  // 8 sleek holographic radiator fins
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const fin = new T.Mesh(new T.PlaneGeometry(0.28, 0.16), solidHoloMat);
    const finWire = new T.Mesh(new T.PlaneGeometry(0.28, 0.16, 3, 2), wireMat);
    const fg = new T.Group();
    fg.rotation.y = a;
    fin.position.set(0.22, 0.72, 0);
    fin.rotation.z = 0.22;
    finWire.position.copy(fin.position);
    finWire.rotation.copy(fin.rotation);
    fg.add(fin, finWire);
    body.add(fg);
  }

  // Orbiting telemetry rings
  const ring1 = new T.Mesh(new T.TorusGeometry(0.38, 0.005, 8, 64), coreBrightMat);
  ring1.rotation.x = Math.PI * 0.46;
  ring1.position.y = 0.44;
  body.add(ring1);

  const ring2 = new T.Mesh(new T.TorusGeometry(0.48, 0.004, 8, 64), wireMat);
  ring2.rotation.x = Math.PI * 0.54;
  ring2.rotation.y = 0.4;
  ring2.position.y = 0.58;
  body.add(ring2);

  g.add(body);
  g.userData = { body, ring1, ring2, beam, wireMat, solidHoloMat, coreBrightMat };
  return g;
}

/**
 * Create a sleek architectural miniature modern glass-and-concrete house (for Scene 3: 20 kW = 10 homes!).
 * Each house has a real controllable warm interior window glow!
 */
export function createModernHouse(glowTex) {
  const g = new T.Group();
  const concreteMat = new T.MeshStandardMaterial({
    color: 0x262b35,
    metalness: 0.30,
    roughness: 0.55,
  });
  const roofMat = new T.MeshStandardMaterial({
    color: 0x13171e,
    metalness: 0.65,
    roughness: 0.32,
  });
  const winMat = new T.MeshStandardMaterial({
    color: 0x1d242e,
    emissive: new T.Color(0xffb44c),
    emissiveIntensity: 0.0,
    roughness: 0.12,
    metalness: 0.2,
  });

  // Main modern two-volume minimalist architectural form
  const base = new T.Mesh(new T.BoxGeometry(0.44, 0.22, 0.36), concreteMat);
  base.position.y = 0.11;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const upper = new T.Mesh(new T.BoxGeometry(0.28, 0.16, 0.26), concreteMat);
  upper.position.set(-0.05, 0.30, -0.02);
  upper.castShadow = true;
  g.add(upper);

  // Cantilevered flat overhang roof slab
  const slab = new T.Mesh(new T.BoxGeometry(0.50, 0.024, 0.42), roofMat);
  slab.position.y = 0.225;
  slab.castShadow = true;
  g.add(slab);

  const topSlab = new T.Mesh(new T.BoxGeometry(0.32, 0.022, 0.30), roofMat);
  topSlab.position.set(-0.05, 0.388, -0.02);
  g.add(topSlab);

  // Floor-to-ceiling wraparound windows
  const winFront = new T.Mesh(new T.BoxGeometry(0.34, 0.13, 0.372), winMat);
  winFront.position.set(0.02, 0.11, 0);
  g.add(winFront);

  const winUpper = new T.Mesh(new T.BoxGeometry(0.20, 0.095, 0.272), winMat);
  winUpper.position.set(-0.05, 0.30, -0.02);
  g.add(winUpper);

  // Soft radial-gradient warm light pool melting smoothly onto the obsidian grid floor!
  const poolMat = new T.MeshBasicMaterial({
    map: glowTex,
    color: 0xffb24c,
    transparent: true,
    opacity: 0.0,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const pool = new T.Mesh(new T.PlaneGeometry(1.05, 1.05), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.006;
  g.add(pool);

  g.userData = { winMat, poolMat };
  return g;
}

/**
 * Create a razor-sharp 2048x1400 printed NASA Solicitation Dossier texture for the mahogany desk.
 */
export function createRFPDocumentTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1400;
  const ctx = c.getContext('2d');

  // Warm archival heavy cotton paper
  const grad = ctx.createLinearGradient(0, 0, 2048, 1400);
  grad.addColorStop(0, '#f4efe2');
  grad.addColorStop(0.5, '#ede5d4');
  grad.addColorStop(1, '#e3d9c4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1400);

  // Subtle paper fiber grain
  ctx.fillStyle = 'rgba(70, 56, 38, 0.032)';
  for (let i = 0; i < 4200; i++) {
    const x = (i * 7919) % 2048;
    const y = (i * 104729) % 1400;
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp archival outer double border
  ctx.strokeStyle = 'rgba(28, 30, 36, 0.80)';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, 1936, 1288);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 68, 1912, 1264);

  // Header band
  ctx.fillStyle = '#181a20';
  ctx.font = '700 30px SFMono, Menlo, monospace';
  ctx.fillText('NATIONAL AERONAUTICS AND SPACE ADMINISTRATION', 108, 138);

  ctx.fillStyle = '#6c5f4c';
  ctx.font = '500 24px SFMono, Menlo, monospace';
  ctx.fillText('SOLICITATION NO. 80GRC026R0001  ·  FISSION SURFACE POWER', 108, 180);

  // Right date block
  ctx.textAlign = 'right';
  ctx.fillStyle = '#bf3126';
  ctx.font = '700 34px SFMono, Menlo, monospace';
  ctx.fillText('NOVEMBER 23, 2026', 1936, 140);
  ctx.fillStyle = '#3d3a34';
  ctx.font = '500 22px SFMono, Menlo, monospace';
  ctx.fillText('GLENN RESEARCH CENTER · CLEVELAND, OH', 1936, 180);
  ctx.textAlign = 'left';

  // Horizontal rule
  ctx.fillStyle = '#181a20';
  ctx.fillRect(108, 206, 1832, 3);

  // Main document title
  ctx.fillStyle = '#14161b';
  ctx.font = '700 94px ArialNarrowBold, Helvetica, sans-serif';
  ctx.fillText('LUNAR REACTOR-1 (LR-1)', 108, 316);

  ctx.fillStyle = '#4e473c';
  ctx.font = '500 28px SFMono, Menlo, monospace';
  ctx.fillText('REQUEST FOR PROPOSALS  —  SURFACE FISSION POWER SYSTEM', 108, 364);

  ctx.fillStyle = 'rgba(24, 26, 32, 0.25)';
  ctx.fillRect(108, 396, 1832, 2);

  // Left technical specifications table
  const specs = [
    ['CONTINUOUS OUTPUT', '20 kWe (ELECTRICAL)'],
    ['OPERATIONAL LIFE', '5 YEARS AUTONOMOUS'],
    ['TARGET LAUNCH', '2030 · SOUTH POLE'],
    ['DUTY CYCLE', '14-DAY LUNAR NIGHT'],
    ['STATUS', 'OPEN FOR INDUSTRY BIDS'],
  ];
  let sy = 468;
  for (const [k, v] of specs) {
    ctx.fillStyle = '#706554';
    ctx.font = '600 22px SFMono, Menlo, monospace';
    ctx.fillText(k, 108, sy);
    ctx.fillStyle = '#15171c';
    ctx.font = '700 34px SFMono, Menlo, monospace';
    ctx.fillText(v, 108, sy + 42);
    ctx.fillStyle = 'rgba(24, 26, 32, 0.14)';
    ctx.fillRect(108, sy + 64, 620, 1.5);
    sy += 116;
  }

  // Center-right crisp circular engineering target blueprint (where 3D hologram projects up!)
  const cx = 1360;
  const cy = 835;
  ctx.save();
  ctx.strokeStyle = 'rgba(26, 38, 56, 0.38)';
  ctx.lineWidth = 2;
  for (const r of [140, 230, 320, 365]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, 275, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crosshair axes
  ctx.beginPath();
  ctx.moveTo(cx - 410, cy); ctx.lineTo(cx + 410, cy);
  ctx.moveTo(cx, cy - 390); ctx.lineTo(cx, cy + 390);
  ctx.strokeStyle = 'rgba(26, 38, 56, 0.25)';
  ctx.stroke();

  // Blueprint schematic ticks
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 320, cy + Math.sin(a) * 320);
    ctx.lineTo(cx + Math.cos(a) * 345, cy + Math.sin(a) * 345);
    ctx.strokeStyle = 'rgba(180, 112, 28, 0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(26, 38, 56, 0.65)';
  ctx.font = '600 22px SFMono, Menlo, monospace';
  ctx.fillText('FIG 1.4 — LR-1 FISSION CORE PROJECTION AXIS', cx - 280, cy + 418);
  ctx.restore();

  // Footer micro-line
  ctx.fillStyle = '#6f6556';
  ctx.font = '500 20px SFMono, Menlo, monospace';
  ctx.fillText('ARTEMIS LUNAR ARCHITECTURE · PUBLIC SOLICITATION RELEASE · PAGE 01 / 48', 108, 1296);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create red archival "RFP · BIDS OPEN" ink stamp texture (animated slam onto the paper!).
 */
export function createStampTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 180;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 180);

  ctx.strokeStyle = '#bf3126';
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, 480, 148);
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 456, 124);

  ctx.fillStyle = '#bf3126';
  ctx.font = '700 58px SFMono, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RFP · OPEN', 256, 94);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a glossy architectural dark-obsidian perspective grid texture (Df9SPAVJzEN 0:04 style!).
 */
export function createObsidianGridTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle brushed dark metallic micro-grain
  ctx.fillStyle = 'rgba(255,255,255,0.015)';
  for (let i = 0; i < 3000; i++) {
    ctx.fillRect((i * 4219) % 1024, (i * 8191) % 1024, 6, 1);
  }

  // Fine sub-grid lines
  ctx.strokeStyle = 'rgba(185, 200, 225, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 1024; i += 128) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
  }

  // Crisp major grid line + small intersection crosshairs
  ctx.strokeStyle = 'rgba(232, 174, 86, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(1, 1, 1022, 1022);

  ctx.fillStyle = 'rgba(240, 184, 88, 0.45)';
  ctx.fillRect(0, 0, 14, 4);
  ctx.fillRect(0, 0, 4, 14);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a clean architectural glowing floor/sky typographic plaque texture (e.g. "2030" or "20 kW · 10 HOMES").
 */
export function createTypoPlaneTexture(bigText, subText = '', accent = '#f0b858') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 384);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f6f2e9';
  ctx.font = '700 210px ArialNarrowBold, Helvetica, sans-serif';
  ctx.fillText(bigText, 512, subText ? 156 : 196);

  if (subText) {
    ctx.fillStyle = accent;
    ctx.font = '700 44px SFMono, Menlo, monospace';
    ctx.fillText(subText, 512, 304);
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a razor-sharp 2048x1400 printed archival "1967 OUTER SPACE TREATY · ARTICLE II" cotton paper texture.
 */
export function createTreatyDocumentTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1400;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 2048, 1400);
  grad.addColorStop(0, '#f3ecdc');
  grad.addColorStop(0.5, '#eae0cb');
  grad.addColorStop(1, '#dfd2b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1400);

  ctx.fillStyle = 'rgba(72, 56, 38, 0.036)';
  for (let i = 0; i < 4200; i++) {
    ctx.fillRect((i * 7919) % 2048, (i * 104729) % 1400, 2, 2);
  }

  ctx.strokeStyle = 'rgba(28, 30, 36, 0.80)';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, 1936, 1288);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 68, 1912, 1264);

  ctx.fillStyle = '#181a20';
  ctx.font = '700 28px SFMono, Menlo, monospace';
  ctx.fillText('UNITED NATIONS  ·  TREATY SERIES VOL. 610', 108, 138);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6c5f4c';
  ctx.font = '700 30px SFMono, Menlo, monospace';
  ctx.fillText('JANUARY 27, 1967', 1936, 138);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#181a20';
  ctx.fillRect(108, 168, 1832, 3);

  ctx.fillStyle = '#14161b';
  ctx.font = '700 92px ArialNarrowBold, Helvetica, sans-serif';
  ctx.fillText('OUTER SPACE TREATY', 108, 286);

  ctx.fillStyle = '#4e473c';
  ctx.font = '600 28px SFMono, Menlo, monospace';
  ctx.fillText('ARTICLE II  —  PROHIBITION OF NATIONAL APPROPRIATION', 108, 338);

  ctx.fillStyle = 'rgba(24, 26, 32, 0.22)';
  ctx.fillRect(108, 372, 1832, 2);

  // Highlighted legal clause block
  ctx.fillStyle = 'rgba(191, 49, 38, 0.11)';
  ctx.fillRect(108, 430, 1832, 270);
  ctx.fillStyle = '#bf3126';
  ctx.fillRect(108, 430, 10, 270);

  ctx.fillStyle = '#16181e';
  ctx.font = '700 44px ArialNarrowBold, Helvetica, sans-serif';
  ctx.fillText('"OUTER SPACE, INCLUDING THE MOON AND OTHER CELESTIAL BODIES,', 148, 514);
  ctx.fillStyle = '#a82319';
  ctx.fillText('IS NOT SUBJECT TO NATIONAL APPROPRIATION BY CLAIM OF', 148, 582);
  ctx.fillText('SOVEREIGNTY, BY MEANS OF USE OR OCCUPATION."', 148, 650);

  // Subtle Article IX loophole footnote right below
  ctx.fillStyle = '#38342d';
  ctx.font = '700 26px SFMono, Menlo, monospace';
  ctx.fillText('ARTICLE IX  ·  DUE REGARD & SAFETY EXCLUSION PERIMETERS', 108, 792);
  ctx.fillStyle = '#5c5346';
  ctx.font = '500 24px SFMono, Menlo, monospace';
  ctx.fillText('STATES OPERATING NUCLEAR SURFACE POWER MAY ESTABLISH', 108, 842);
  ctx.fillText('NON-INTERFERENCE SAFETY KEEP-OUT ZONES AROUND ACTIVE CORES.', 108, 882);

  // Polar reticle where 3D keep-out zone erupts!
  const cx = 1024;
  const cy = 1095;
  ctx.strokeStyle = 'rgba(28, 36, 48, 0.28)';
  ctx.lineWidth = 2;
  for (const r of [90, 155, 210]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#6f6556';
  ctx.font = '500 20px SFMono, Menlo, monospace';
  ctx.fillText('SIGNED AT WASHINGTON, LONDON & MOSCOW  ·  115 STATE PARTIES', 108, 1296);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createTextStampTexture(text, color = '#bf3126') {
  const c = document.createElement('canvas');
  c.width = 560;
  c.height = 180;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 560, 180);
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, 528, 148);
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 504, 124);
  ctx.fillStyle = color;
  ctx.font = '700 50px SFMono, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 280, 94);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a rival crimson/gunmetal CN-RU ILRS nuclear monolith for the Geopolitical Standoff scene.
 */
export function createRivalReactor({ height = 1.65 } = {}) {
  const g = new T.Group();
  const s = height / 1.65;
  const darkHull = new T.MeshStandardMaterial({ color: 0x20232b, metalness: 0.85, roughness: 0.30 });
  const redTrim = new T.MeshStandardMaterial({ color: 0xb82c24, metalness: 0.55, roughness: 0.38 });
  const redGlow = new T.MeshStandardMaterial({
    color: 0xff6254,
    emissive: new T.Color(0xe62e22),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const base = new T.Mesh(new T.CylinderGeometry(0.42, 0.52, 0.22, 8), darkHull);
  base.position.y = 0.11;
  g.add(base);

  const body = new T.Mesh(new T.CylinderGeometry(0.26, 0.34, 0.88, 8), darkHull);
  body.position.y = 0.65;
  g.add(body);

  const coreBand = new T.Mesh(new T.CylinderGeometry(0.29, 0.29, 0.24, 16), redGlow);
  coreBand.position.y = 0.72;
  g.add(coreBand);

  const cap = new T.Mesh(new T.CylinderGeometry(0.18, 0.28, 0.22, 8), redTrim);
  cap.position.y = 1.20;
  g.add(cap);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new T.Mesh(new T.BoxGeometry(0.68, 0.42, 0.03), darkHull);
    const fg = new T.Group();
    fg.rotation.y = a;
    fin.position.set(0.48, 1.32, 0);
    fin.rotation.z = 0.18;
    const strip = new T.Mesh(new T.BoxGeometry(0.62, 0.03, 0.038), redGlow);
    strip.position.copy(fin.position);
    strip.rotation.copy(fin.rotation);
    fg.add(fin, strip);
    g.add(fg);
  }
  g.scale.setScalar(s);
  return g;
}

/**
 * Create a sleek cinematic 3D Nuclear-Thermal Mars Spacecraft ("SR-1 FREEDOM") for Scene 9!
 * Modeled after DARPA DRACO / NASA NTP architecture: white LH2 cryo-tank, brushed titanium truss,
 * angled thermal radiators, command module, and blazing blue-white NTP plasma thruster!
 */
export function createMarsShipFreedom(glowIceTex) {
  const g = new T.Group();
  const whiteMat = new T.MeshStandardMaterial({ color: 0xe6eaf0, metalness: 0.25, roughness: 0.36 });
  const titaniumMat = new T.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.88, roughness: 0.26 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xdca43a, metalness: 0.92, roughness: 0.24 });
  const radMat = new T.MeshStandardMaterial({ color: 0x181d26, metalness: 0.72, roughness: 0.28 });
  const plasmaGlow = new T.MeshStandardMaterial({
    color: 0xa8e4ff,
    emissive: new T.Color(0x48b4ff),
    emissiveIntensity: 3.2,
    roughness: 0.1,
  });

  // Ship oriented along +X (nose at +X, NTP thruster at -X)
  // 1. Forward Command Capsule & Docking Collar (+X)
  const nose = new T.Mesh(new T.ConeGeometry(0.24, 0.46, 20), whiteMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 1.85;
  g.add(nose);

  const hab = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.56, 24), whiteMat);
  hab.rotation.z = Math.PI / 2;
  hab.position.x = 1.38;
  g.add(hab);

  const goldRing = new T.Mesh(new T.CylinderGeometry(0.295, 0.295, 0.10, 24), goldMat);
  goldRing.rotation.z = Math.PI / 2;
  goldRing.position.x = 1.08;
  g.add(goldRing);

  // 2. Large Cryogenic LH2 Propellant Tank (center-forward)
  const tank = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 1.35, 28), whiteMat);
  tank.rotation.z = Math.PI / 2;
  tank.position.x = 0.32;
  g.add(tank);

  // Structural titanium bands around LH2 tank
  for (const bx of [-0.25, 0.32, 0.88]) {
    const band = new T.Mesh(new T.TorusGeometry(0.37, 0.018, 10, 32), titaniumMat);
    band.rotation.y = Math.PI / 2;
    band.position.x = bx;
    g.add(band);
  }

  // 3. Long Titanium Radiation-Shadow Truss Spine (separating crew/tank from NTP reactor!)
  const spine = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 1.15, 12), titaniumMat);
  spine.rotation.z = Math.PI / 2;
  spine.position.x = -0.88;
  g.add(spine);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 1.15, 8), titaniumMat);
    strut.rotation.z = Math.PI / 2;
    strut.position.set(-0.88, Math.sin(a) * 0.16, Math.cos(a) * 0.16);
    g.add(strut);
  }

  // 4. Twin Swept Heat-Rejection Radiator Wings (mounted off truss)
  for (const side of [-1, 1]) {
    const wing = new T.Mesh(new T.BoxGeometry(1.18, 0.022, 0.72), radMat);
    wing.position.set(-0.78, 0, side * 0.62);
    wing.rotation.x = side * 0.12;
    g.add(wing);

    const vein = new T.Mesh(
      new T.BoxGeometry(1.06, 0.030, 0.028),
      new T.MeshBasicMaterial({ color: 0xf4b24c })
    );
    vein.position.set(-0.78, 0, side * 0.62);
    g.add(vein);
  }

  // 5. Rear Nuclear Thermal Propulsion (NTP) Reactor Core & Engine Bell (-X)
  const reactorDrum = new T.Mesh(new T.CylinderGeometry(0.22, 0.24, 0.42, 20), goldMat);
  reactorDrum.rotation.z = Math.PI / 2;
  reactorDrum.position.x = -1.58;
  g.add(reactorDrum);

  const coreRing = new T.Mesh(new T.CylinderGeometry(0.235, 0.235, 0.14, 20), plasmaGlow);
  coreRing.rotation.z = Math.PI / 2;
  coreRing.position.x = -1.58;
  g.add(coreRing);

  const bell = new T.Mesh(new T.ConeGeometry(0.24, 0.44, 24, 1, true), titaniumMat);
  bell.rotation.z = -Math.PI / 2;
  bell.position.x = -1.96;
  bell.material.side = T.DoubleSide;
  g.add(bell);

  // Blazing blue-white NTP plasma exhaust cone + soft nozzle halo sprite!
  const plume = new T.Mesh(
    new T.ConeGeometry(0.22, 2.35, 24, 1, true),
    new T.MeshBasicMaterial({
      color: 0x6ecbff,
      transparent: true,
      opacity: 0.72,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  plume.rotation.z = Math.PI / 2;
  plume.position.x = -3.28;
  g.add(plume);

  const plumeInner = new T.Mesh(
    new T.ConeGeometry(0.11, 1.55, 16, 1, true),
    new T.MeshBasicMaterial({
      color: 0xe8f8ff,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  plumeInner.rotation.z = Math.PI / 2;
  plumeInner.position.x = -2.85;
  g.add(plumeInner);

  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: glowIceTex,
      color: 0x72ccff,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.x = -2.18;
  halo.scale.set(1.35, 1.35, 1);
  g.add(halo);

  g.userData = { plume, plumeInner, halo };
  return g;
}

/**
 * Create a pressurized 3D Artemis Lunar Base Habitat Dome with controllable warm golden interior windows!
 */
export function createLunarHabitat(glowWarmTex) {
  const g = new T.Group();
  const hullMat = new T.MeshStandardMaterial({ color: 0xc2c8d0, metalness: 0.45, roughness: 0.48 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x262b34, metalness: 0.75, roughness: 0.35 });
  const winMat = new T.MeshStandardMaterial({
    color: 0x1a2028,
    emissive: new T.Color(0xffb448),
    emissiveIntensity: 0.0,
    roughness: 0.12,
  });

  // Pressurized white/titanium cylindrical-dome habitat
  const baseRing = new T.Mesh(new T.CylinderGeometry(0.68, 0.74, 0.16, 24), darkMat);
  baseRing.position.y = 0.08;
  baseRing.castShadow = true;
  baseRing.receiveShadow = true;
  g.add(baseRing);

  const dome = new T.Mesh(
    new T.SphereGeometry(0.66, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hullMat
  );
  dome.position.y = 0.14;
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  // Airlock tunnel extension
  const airlock = new T.Mesh(new T.BoxGeometry(0.46, 0.34, 0.34), hullMat);
  airlock.position.set(0.62, 0.22, 0);
  airlock.castShadow = true;
  g.add(airlock);

  // Panoramic curved observation windows (ignite warm golden on "turns the lights on first"!)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.45;
    const win = new T.Mesh(new T.BoxGeometry(0.28, 0.15, 0.06), winMat);
    win.position.set(Math.cos(a) * 0.62, 0.34, Math.sin(a) * 0.62);
    win.rotation.y = -a + Math.PI / 2;
    g.add(win);
  }

  // Soft warm ground light pool
  const poolMat = new T.MeshBasicMaterial({
    map: glowWarmTex,
    color: 0xffb24c,
    transparent: true,
    opacity: 0.0,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const pool = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.02;
  g.add(pool);

  g.userData = { winMat, poolMat };
  return g;
}

/**
 * Create a solitary silver-lit lunar flag for Scene 10 ("isn't about planting flags anymore").
 */
export function createLunarFlag() {
  const g = new T.Group();
  const poleMat = new T.MeshStandardMaterial({ color: 0xc8d0da, metalness: 0.88, roughness: 0.25 });
  const clothMat = new T.MeshStandardMaterial({
    color: 0x8d95a2,
    roughness: 0.78,
    metalness: 0.12,
    side: T.DoubleSide,
  });

  const pole = new T.Mesh(new T.CylinderGeometry(0.014, 0.016, 1.35, 10), poleMat);
  pole.position.y = 0.675;
  pole.castShadow = true;
  g.add(pole);

  const crossbar = new T.Mesh(new T.CylinderGeometry(0.010, 0.010, 0.72, 8), poleMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0.36, 1.30, 0);
  g.add(crossbar);

  // Subtly rippled metallic-silver/monochrome flag banner
  const flagGeo = new T.PlaneGeometry(0.70, 0.42, 16, 8);
  const p = flagGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, Math.sin((x + 0.35) * 9.5) * 0.028);
  }
  flagGeo.computeVertexNormals();
  const cloth = new T.Mesh(flagGeo, clothMat);
  cloth.position.set(0.36, 1.09, 0);
  cloth.castShadow = true;
  g.add(cloth);

  return g;
}
