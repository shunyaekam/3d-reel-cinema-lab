import * as T from '/three.js';
import {
  normalizeModel,
  createLR1Reactor,
  createRivalReactor,
  createTreatyDocumentTexture,
  createTextStampTexture,
  createObsidianGridTexture,
  createTypoPlaneTexture,
  createMarsShipFreedom,
  createLunarHabitat,
  createLunarFlag,
} from './assets_v6.mjs';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => {
  const u = clamp01((x - a) / Math.max(1e-5, b - a));
  return u * u * (3 - 2 * u);
};
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOutCubic = (x) => {
  const u = clamp01(x);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
const lerp = (a, b, u) => a + (b - a) * u;
const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

function makeStarfield(count = 1500, rMin = 28, rMax = 70) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const r = rMin + rand() * (rMax - rMin);
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = r * s * Math.cos(th);
    pos[i * 3 + 1] = r * u;
    pos[i * 3 + 2] = r * s * Math.sin(th);
    const b = 0.45 + rand() * 0.55;
    col[i * 3] = b * 0.90;
    col[i * 3 + 1] = b * 0.94;
    col[i * 3 + 2] = b;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  return new T.Points(
    geo,
    new T.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false })
  );
}

/**
 * ============================================================================
 * SCENE 6 (20.66s -> 28.75s): PERMANENTLY SHADOWED SOUTH-POLE WATER-ICE CRATER
 * Deep Shackleton crater bowl gleaming cyan-blue frozen H2O ice -> cryo tanks
 * rising ("drinking water & rocket fuel") -> frozen InSight solar dies (0.0 kW)!
 * ============================================================================
 */
export function buildScene6IceCrater(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x02050b);
  scene.fog = new T.FogExp2(0x030710, 0.036);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.16;

  scene.add(makeStarfield(1400, 26, 65));

  // Grazing harsh sunlight ONLY kissing the top crater rim while floor stays in eternal icy shadow!
  const rimSun = new T.DirectionalLight(0xfff4e0, 2.8);
  rimSun.position.set(-14, 2.6, -8);
  rimSun.castShadow = true;
  rimSun.shadow.mapSize.set(2048, 2048);
  rimSun.shadow.camera.left = -10;
  rimSun.shadow.camera.right = 10;
  rimSun.shadow.camera.top = 10;
  rimSun.shadow.camera.bottom = -10;
  scene.add(rimSun);

  // Cold cyan ice glow radiating upward from the frozen Shackleton basin
  const iceUpLight = new T.PointLight(0x52c4ff, 8.5, 11.0, 1.5);
  iceUpLight.position.set(0, 0.75, 0);
  scene.add(iceUpLight);

  const amb = new T.AmbientLight(0x0d1b2c, 0.34);
  scene.add(amb);

  // 1. Deep Sculpted 3D Circular Shackleton Crater Bowl Terrain
  const terrainGeo = new T.PlaneGeometry(30, 30, 140, 140);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;

  function craterY(x, z) {
    const r = Math.hypot(x, z);
    const n = Math.sin(x * 0.75) * Math.cos(z * 0.72) * 0.14 + Math.sin(x * 1.9 + z * 1.4) * 0.05;
    if (r < 2.6) {
      return -0.25 + n * 0.18;
    }
    const wall = Math.pow(clamp01((r - 2.6) / 6.2), 1.45) * 4.4;
    const ridge = (0.78 + 0.22 * Math.sin(Math.atan2(z, x) * 5.0 + 0.6));
    return -0.25 + wall * ridge + n * 0.65;
  }

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, craterY(x, z));
  }
  terrainGeo.computeVertexNormals();

  const craterMat = new T.MeshStandardMaterial({
    map: assets.textures.lunarRockDiff,
    normalMap: assets.textures.lunarRockNor,
    normalScale: new T.Vector2(1.2, 1.2),
    roughnessMap: assets.textures.lunarRockRough,
    color: new T.Color(0x6e7b8e),
    roughness: 0.94,
    metalness: 0.04,
    envMapIntensity: 0.14,
  });
  const craterMesh = new T.Mesh(terrainGeo, craterMat);
  craterMesh.receiveShadow = true;
  scene.add(craterMesh);

  // 2. Gleaming Crystalline Frozen Water-Ice Floor Basin (H2O!)
  const iceMat = new T.MeshPhysicalMaterial({
    color: 0x62b8e8,
    emissive: new T.Color(0x165a8a),
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.10,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    normalMap: assets.textures.lunarRockNor,
    normalScale: new T.Vector2(0.35, 0.35),
    envMapIntensity: 0.9,
  });
  const iceBasin = new T.Mesh(new T.CircleGeometry(2.75, 64), iceMat);
  iceBasin.rotation.x = -Math.PI / 2;
  iceBasin.position.y = -0.14;
  iceBasin.receiveShadow = true;
  scene.add(iceBasin);

  // Shimmering crystalline ice-rim rings pulsing gently across the frozen pool
  const iceRing = new T.Mesh(
    new T.RingGeometry(1.75, 1.82, 64),
    new T.MeshBasicMaterial({
      color: 0x86dbff,
      transparent: true,
      opacity: 0.55,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  iceRing.rotation.x = -Math.PI / 2;
  iceRing.position.y = -0.12;
  scene.add(iceRing);

  // Scatter frost-rimmed Poly Haven CC0 moon rocks around the ice basin perimeter
  [
    [-2.5, 1.4, 0.72, 0.4, 0],
    [2.6, 1.2, 0.82, 1.9, 1],
    [-2.7, -1.6, 0.95, 2.2, 1],
    [2.4, -1.9, 0.88, 0.8, 0],
  ].forEach(([rx, rz, sc, ry, which]) => {
    const rock = normalizeModel(which === 0 ? assets.models.moonRock1 : assets.models.moonRock2, sc, 'bottom', true);
    rock.traverse((o) => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        m.color = new T.Color(0x6d7c92);
        o.material = m;
      }
    });
    rock.position.set(rx, craterY(rx, rz) - 0.04, rz);
    rock.rotation.y = ry;
    scene.add(rock);
  });

  // 3. Twin Rising 3D Cryo-Extraction Columns ("drinking water" H2O cyan + "rocket fuel" LH2/LOX amber!)
  function makeCryoTank(accentHex, posX) {
    const g = new T.Group();
    g.position.set(posX, -1.6, -0.2);

    const frameMat = new T.MeshStandardMaterial({ color: 0xaab4c2, metalness: 0.88, roughness: 0.25 });
    const glowMat = new T.MeshStandardMaterial({
      color: accentHex,
      emissive: new T.Color(accentHex),
      emissiveIntensity: 1.9,
      roughness: 0.16,
      transparent: true,
      opacity: 0.88,
    });

    const base = new T.Mesh(new T.CylinderGeometry(0.46, 0.52, 0.18, 16), frameMat);
    base.position.y = 0.09;
    g.add(base);

    const cyl = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 1.18, 24), glowMat);
    cyl.position.y = 0.78;
    g.add(cyl);

    for (const ry of [0.22, 0.78, 1.34]) {
      const band = new T.Mesh(new T.TorusGeometry(0.35, 0.025, 10, 32), frameMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      g.add(band);
    }
    const domeCap = new T.Mesh(new T.SphereGeometry(0.32, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), frameMat);
    domeCap.position.y = 1.36;
    g.add(domeCap);

    // Subtle glowing base halo ring
    const ring = new T.Mesh(
      new T.RingGeometry(0.54, 0.59, 48),
      new T.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.75, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    g.add(ring);

    return g;
  }

  const tankH2O = makeCryoTank(0x52ccff, -0.82);
  const tankFuel = makeCryoTank(0xf4a83c, 0.82);
  tankH2O.scale.setScalar(0.84);
  tankFuel.scale.setScalar(0.84);
  scene.add(tankH2O, tankFuel);

  // 4. Frozen dead NASA CAD InSight Solar Lander positioned cleanly ABOVE bottom captions!
  const deadSolar = normalizeModel(assets.models.insightSolar, 1.38, 'bottom', true);
  deadSolar.position.set(0.0, -0.14, 0.78);
  deadSolar.rotation.y = 0.35;
  scene.add(deadSolar);

  // Rising icy frost crystal particles drifting up out of the shadowed crater
  const frostN = 120;
  const frostPos = new Float32Array(frostN * 3);
  for (let i = 0; i < frostN; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const rad = 0.3 + ((i * 0.618) % 1) * 2.4;
    frostPos[i * 3] = Math.cos(a) * rad;
    frostPos[i * 3 + 1] = ((i * 0.37) % 1) * 3.2;
    frostPos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const frostGeo = new T.BufferGeometry();
  frostGeo.setAttribute('position', new T.BufferAttribute(frostPos, 3));
  const frostPts = new T.Points(
    frostGeo,
    new T.PointsMaterial({
      color: 0xa4e4ff,
      size: 0.045,
      transparent: true,
      opacity: 0.62,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(frostPts);

  const waterAnchorW = new T.Vector3(-0.82, 1.24, -0.2);
  const fuelAnchorW = new T.Vector3(0.82, 1.24, -0.2);
  const deadSolarAnchorW = new T.Vector3(0.0, 0.36, 0.78);

  function update(t) {
    frostPts.rotation.y = t * 0.08;
    frostPts.position.y = Math.sin(t * 0.9) * 0.14;
    iceRing.scale.setScalar(1.0 + 0.06 * Math.sin(t * 2.4));

    const wRise = easeOutCubic(smooth(22.95, 23.65, t));
    const fRise = easeOutCubic(smooth(23.95, 24.65, t));
    tankH2O.position.y = lerp(-1.85, -0.14, wRise);
    tankFuel.position.y = lerp(-1.85, -0.14, fRise);
    tankH2O.visible = wRise > 0.01;
    tankFuel.visible = fRise > 0.01;

    const u1 = easeInOutCubic(clamp01((t - 20.66) / 3.8));
    const u2 = easeInOutCubic(clamp01((t - 24.46) / 4.2));

    const p0 = [0.2, 4.4, 7.6];
    const p1 = [-1.05, 2.85, 6.55];
    const p2 = [0.85, 2.45, 6.25];

    const l0 = [0.0, -0.15, 0.35];
    const l1 = [0.0, 0.12, 0.35];
    const l2 = [0.0, 0.05, 0.45];

    let pos, look;
    if (t < 24.46) {
      pos = lerp3(p0, p1, u1);
      look = lerp3(l0, l1, u1);
    } else {
      pos = lerp3(p1, p2, u2);
      look = lerp3(l1, l2, u2);
    }

    const whipOut = smooth(28.50, 28.82, t);
    look[1] += whipOut * 3.8;

    const solarDead = t >= 27.35;

    return {
      pose: { pos, look, fov: 42, roll: lerp(-0.02, 0.02, u2) },
      callouts: [
        {
          worldPos: waterAnchorW,
          fixedPos: [76, 305],
          label: 'H₂O · WATER ICE',
          sub: 'DRINKING WATER · -240°C',
          accent: '#6ed4ff',
          alpha: smooth(23.20, 23.65, t) * (1 - smooth(27.05, 27.45, t)),
          align: 'left',
          pulse: (t * 1.0) % 1,
        },
        {
          worldPos: fuelAnchorW,
          fixedPos: [585, 365],
          label: 'LH₂ / LOX FUEL',
          sub: 'DEEP SPACE PROPELLANT',
          accent: '#f0b858',
          alpha: smooth(24.15, 24.60, t) * (1 - smooth(27.05, 27.45, t)),
          align: 'left',
          pulse: ((t + 0.4) * 1.0) % 1,
        },
        {
          worldPos: deadSolarAnchorW,
          fixedPos: [555, 295],
          label: 'SOLAR · 0.0 kW',
          sub: 'PERMANENT SHADOW · DEAD',
          accent: '#e04a3d',
          alpha: solarDead ? smooth(27.35, 27.70, t) * (1 - smooth(28.48, 28.72, t)) : 0,
          align: 'left',
          pulse: (t * 1.4) % 1,
        },
      ],
    };
  }

  return { scene, update };
}

/**
 * ============================================================================
 * SCENE 7 (28.75s -> 35.00s): GEOPOLITICAL TWIST — 3D POLAR TACTICAL WAR ROOM
 * U.S. LR-1 (2030 Amber) vs China-Russia ILRS Reactor Pact (2036 Crimson)
 * facing off across a displaced 3D Lunar South-Pole relief table!
 * ============================================================================
 */
export function buildScene7Geopolitics(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x04060a);
  scene.fog = new T.FogExp2(0x04060a, 0.048);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.72;

  const key = new T.SpotLight(0xfff0dc, 22, 24, Math.PI * 0.42, 0.65, 1.25);
  key.position.set(0, 8.5, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  scene.add(key);

  const amb = new T.AmbientLight(0x141a26, 0.45);
  scene.add(amb);

  // 1. Glossy Obsidian Perspective Grid Floor
  const floor = new T.Mesh(
    new T.PlaneGeometry(40, 40),
    new T.MeshStandardMaterial({
      map: createObsidianGridTexture(),
      roughness: 0.24,
      metalness: 0.74,
      envMapIntensity: 1.25,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // 2. Sculpted 3D Circular South-Pole Topographic Relief Plinth (floating tactical map!)
  const discGroup = new T.Group();
  discGroup.position.y = 0.24;
  scene.add(discGroup);

  const plinthBase = new T.Mesh(
    new T.CylinderGeometry(2.65, 2.82, 0.26, 64),
    new T.MeshStandardMaterial({ color: 0x10141c, metalness: 0.82, roughness: 0.24 })
  );
  plinthBase.position.y = -0.13;
  plinthBase.receiveShadow = true;
  discGroup.add(plinthBase);

  const reliefGeo = new T.CircleGeometry(2.58, 96);
  reliefGeo.rotateX(-Math.PI / 2);
  const rp = reliefGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i);
    const z = rp.getZ(i);
    const r = Math.hypot(x, z);
    // Central Shackleton water-ice crater depression + dramatic rim ridges
    let h = 0.14 * Math.sin(x * 1.4) * Math.cos(z * 1.3);
    if (r < 0.85) h -= (1 - (r / 0.85) ** 2) * 0.26;
    else if (r < 1.35) h += Math.sin(((r - 0.85) / 0.5) * Math.PI) * 0.16;
    rp.setY(i, h * (1 - smooth(2.15, 2.58, r)));
  }
  reliefGeo.computeVertexNormals();

  const reliefMesh = new T.Mesh(
    reliefGeo,
    new T.MeshStandardMaterial({
      map: assets.textures.lunarRockDiff,
      normalMap: assets.textures.lunarRockNor,
      normalScale: new T.Vector2(1.4, 1.4),
      color: new T.Color(0x9ca8ba),
      roughness: 0.86,
      metalness: 0.06,
    })
  );
  reliefMesh.position.y = 0.02;
  reliefMesh.receiveShadow = true;
  discGroup.add(reliefMesh);

  // Central cyan Shackleton ice target marker
  const iceCenter = new T.Mesh(
    new T.RingGeometry(0.38, 0.44, 48),
    new T.MeshBasicMaterial({ color: 0x62ccff, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false })
  );
  iceCenter.rotation.x = -Math.PI / 2;
  iceCenter.position.y = 0.05;
  discGroup.add(iceCenter);

  // Rotating holographic tactical polar radar ring around the plinth
  const radarRing = new T.Mesh(
    new T.TorusGeometry(2.74, 0.012, 8, 96),
    new T.MeshBasicMaterial({ color: 0x728aa8, transparent: true, opacity: 0.55 })
  );
  radarRing.rotation.x = Math.PI / 2;
  radarRing.position.y = 0.05;
  discGroup.add(radarRing);

  // 3. LEFT RIDGE: U.S. LR-1 (2030 Warm Amber — tucked cleanly inside 9:16 portrait margins!)
  const usBase = new T.Group();
  usBase.position.set(-1.05, 0.04, 0.18);
  const usReactor = createLR1Reactor({ height: 1.32, emissiveInit: 2.0 });
  usBase.add(usReactor);

  const usRing = new T.Mesh(
    new T.RingGeometry(0.60, 0.66, 48),
    new T.MeshBasicMaterial({ color: 0xf4b24c, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false })
  );
  usRing.rotation.x = -Math.PI / 2;
  usRing.position.y = 0.04;
  usBase.add(usRing);

  const usLight = new T.PointLight(0xffa638, 4.5, 4.5, 1.8);
  usLight.position.set(0, 0.85, 0);
  usBase.add(usLight);
  discGroup.add(usBase);

  // 4. RIGHT RIDGE: China–Russia ILRS Nuclear Reactor (2036 Crimson — tucked cleanly inside 9:16 margins!)
  const cnBase = new T.Group();
  cnBase.position.set(1.05, 0.04, -0.14);
  const cnReactor = createRivalReactor({ height: 1.32 });
  cnBase.add(cnReactor);

  const cnRing = new T.Mesh(
    new T.RingGeometry(0.60, 0.66, 48),
    new T.MeshBasicMaterial({ color: 0xe63529, transparent: true, opacity: 0.90, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false })
  );
  cnRing.rotation.x = -Math.PI / 2;
  cnRing.position.y = 0.04;
  cnBase.add(cnRing);

  const cnDome = new T.Mesh(
    new T.SphereGeometry(0.66, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new T.MeshBasicMaterial({ color: 0xe63529, wireframe: true, transparent: true, opacity: 0.36, blending: T.AdditiveBlending, depthWrite: false })
  );
  cnBase.add(cnDome);

  const cnLight = new T.PointLight(0xe63529, 0, 5.2, 1.7);
  cnLight.position.set(0, 0.95, 0);
  cnBase.add(cnLight);
  discGroup.add(cnBase);

  // Dramatic crimson orbital arc streaking in to drop the CN-RU reactor!
  const cnCurve = new T.QuadraticBezierCurve3(
    new T.Vector3(3.4, 3.6, -1.4),
    new T.Vector3(2.1, 2.3, -0.6),
    new T.Vector3(1.05, 0.55, -0.14)
  );
  const cnArcGeo = new T.TubeGeometry(cnCurve, 48, 0.018, 8, false);
  const cnArcTotal = cnArcGeo.index.count;
  const cnArcMat = new T.MeshBasicMaterial({ color: 0xf03d32, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false });
  const cnArcMesh = new T.Mesh(cnArcGeo, cnArcMat);
  discGroup.add(cnArcMesh);

  // Glowing standoff tension arc connecting US vs CN-RU across the South Pole ice crater!
  const tensionCurve = new T.QuadraticBezierCurve3(
    new T.Vector3(-1.05, 0.88, 0.18),
    new T.Vector3(0.0, 1.55, 0.02),
    new T.Vector3(1.05, 0.88, -0.14)
  );
  const tensionGeo = new T.TubeGeometry(tensionCurve, 48, 0.012, 6, false);
  const tensionTotal = tensionGeo.index.count;
  const tensionMat = new T.MeshBasicMaterial({ color: 0xffc88a, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, depthWrite: false });
  const tensionMesh = new T.Mesh(tensionGeo, tensionMat);
  discGroup.add(tensionMesh);

  const usAnchorW = new T.Vector3();
  const cnAnchorW = new T.Vector3();

  function update(t) {
    // Slow dramatic tactical table orbit
    discGroup.rotation.y = lerp(-0.18, 0.24, easeInOutCubic(clamp01((t - 28.75) / 6.2)));
    usReactor.userData.halo.rotation.z = t * 1.4;
    cnDome.rotation.y = -t * 0.45;

    // Crimson orbital arc streaks in on "China and Russia signed a pact" (30.45 -> 31.65s)
    const arcProg = easeOutCubic(smooth(30.45, 31.55, t));
    cnArcGeo.setDrawRange(0, Math.floor(cnArcTotal * arcProg));
    cnArcMat.opacity = 0.88 * (1 - smooth(32.5, 33.4, t));
    cnArcMesh.visible = arcProg > 0.01 && cnArcMat.opacity > 0.01;

    // Rival crimson reactor slams down & ignites at 31.45s!
    const cnDrop = easeOutCubic(smooth(31.40, 31.95, t));
    cnBase.visible = cnDrop > 0.01;
    cnBase.scale.setScalar(Math.max(0.001, cnDrop));
    cnBase.position.y = lerp(1.65, 0.04, cnDrop);
    cnLight.intensity = cnDrop * 5.8;

    // Standoff tension arc bridges both bases (32.4 -> 34.8s)
    const tensProg = easeOutCubic(smooth(32.35, 33.35, t));
    tensionGeo.setDrawRange(0, Math.floor(tensionTotal * tensProg));
    tensionMesh.visible = tensProg > 0.01;

    const u = easeInOutCubic(clamp01((t - 28.75) / 6.1));
    const pos = lerp3([-0.75, 4.25, 7.95], [0.45, 3.85, 7.55], u);
    const look = [0.0, 0.42, 0.12];

    const whipOut = smooth(34.72, 35.05, t);
    pos[0] -= whipOut * 1.5;

    discGroup.updateMatrixWorld(true);
    usAnchorW.set(-1.05, 1.42, 0.18).applyMatrix4(discGroup.matrixWorld);
    cnAnchorW.set(1.05, 1.42, -0.14).applyMatrix4(discGroup.matrixWorld);

    return {
      pose: { pos, look, fov: 41, roll: lerp(-0.015, 0.015, u) },
      callouts: [
        {
          worldPos: usAnchorW,
          fixedPos: [76, 285],
          label: 'U.S. · LR-1',
          sub: 'TARGET 2030 · SOUTH POLE',
          accent: '#f0b858',
          alpha: smooth(29.05, 29.50, t) * (1 - smooth(34.65, 34.95, t)),
          align: 'left',
          pulse: (t * 1.0) % 1,
        },
        {
          worldPos: cnAnchorW,
          fixedPos: [585, 345],
          label: 'CN–RU · ILRS',
          sub: 'SIGNED PACT · TARGET 2036',
          accent: '#e04a3d',
          alpha: smooth(31.65, 32.10, t) * (1 - smooth(34.65, 34.95, t)),
          align: 'left',
          pulse: ((t + 0.5) * 1.2) % 1,
        },
      ],
    };
  }

  return { scene, update };
}

/**
 * ============================================================================
 * SCENE 8 (35.00s -> 46.00s): 1967 OUTER SPACE TREATY DESK -> MASSIVE 3D
 * SAFETY KEEP-OUT ZONE LOCKING DOWN THE MOON'S BEST REAL ESTATE!
 * Callback to Scene 2's warm mahogany desk -> glowing LR-1 + huge expanding
 * golden 3D geodesic safety shield physically pushes out the rival claim!
 * ============================================================================
 */
export function buildScene8TreatyKeepout(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x060505);
  scene.fog = new T.FogExp2(0x060505, 0.080);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.48;

  // 1. Real 2K PBR Dark Walnut Mahogany Desk
  const desk = new T.Mesh(
    new T.BoxGeometry(12, 0.25, 9),
    new T.MeshStandardMaterial({
      map: assets.textures.woodDiff,
      normalMap: assets.textures.woodNor,
      normalScale: new T.Vector2(0.75, 0.75),
      roughnessMap: assets.textures.woodRough,
      roughness: 0.46,
      metalness: 0.08,
      color: new T.Color(0x6b4b35),
      envMapIntensity: 0.85,
    })
  );
  desk.position.y = -0.125;
  desk.receiveShadow = true;
  scene.add(desk);

  // Poly Haven Desk Lamp (upper-left) & Flat Brass Magnifying Glass (upper-right)
  const lamp = normalizeModel(assets.models.deskLamp, 1.92, 'bottom', true);
  lamp.position.set(-1.08, 0, -0.84);
  lamp.rotation.y = 0.72;
  scene.add(lamp);

  const lampSpot = new T.SpotLight(0xffcb82, 9.0, 11.0, Math.PI * 0.42, 0.82, 1.32);
  lampSpot.position.set(-0.55, 2.05, -0.45);
  lampSpot.target.position.set(0.10, 0.0, 0.05);
  lampSpot.castShadow = true;
  lampSpot.shadow.mapSize.set(2048, 2048);
  lampSpot.shadow.bias = -0.0004;
  scene.add(lampSpot, lampSpot.target);

  const rimLight = new T.DirectionalLight(0x7ca2d6, 0.78);
  rimLight.position.set(3.8, 2.8, -3.0);
  scene.add(rimLight);
  scene.add(new T.AmbientLight(0x261d16, 0.36));

  const magGlass = normalizeModel(assets.models.magGlass, 0.78, 'center', true);
  magGlass.position.set(1.02, 0.08, -0.62);
  magGlass.rotation.set(Math.PI / 2, 0, 0.56);
  scene.add(magGlass);

  // 2. Printed 1967 OUTER SPACE TREATY Dossier Stack
  const docGroup = new T.Group();
  docGroup.position.set(0.06, 0.0, 0.02);
  docGroup.rotation.y = -0.03;
  scene.add(docGroup);

  const paperSubMat = new T.MeshStandardMaterial({ color: 0xc8beaa, roughness: 0.88 });
  for (let i = 0; i < 3; i++) {
    const sub = new T.Mesh(new T.BoxGeometry(2.04, 0.014, 1.38), paperSubMat);
    sub.position.y = 0.007 + i * 0.015;
    sub.rotation.y = (i - 1) * 0.026;
    sub.castShadow = true;
    sub.receiveShadow = true;
    docGroup.add(sub);
  }

  const topPaper = new T.Mesh(
    new T.PlaneGeometry(2.02, 1.36),
    new T.MeshStandardMaterial({
      map: createTreatyDocumentTexture(),
      color: new T.Color(0xdad2c2),
      roughness: 0.78,
      envMapIntensity: 0.20,
    })
  );
  topPaper.rotation.x = -Math.PI / 2;
  topPaper.position.y = 0.054;
  topPaper.receiveShadow = true;
  docGroup.add(topPaper);

  // Crimson "NO OWNERSHIP" ink stamp slamming down on "no country can legally own the Moon" (35.95s)
  const stampMesh = new T.Mesh(
    new T.PlaneGeometry(0.68, 0.22),
    new T.MeshBasicMaterial({
      map: createTextStampTexture('NO OWNERSHIP', '#bf3126'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  stampMesh.rotation.x = -Math.PI / 2;
  stampMesh.rotation.z = 0.11;
  stampMesh.position.set(0.45, 0.060, -0.34);
  docGroup.add(stampMesh);

  // 3. RISING 3D LR-1 REACTOR + MASSIVE EXPANDING SAFETY KEEP-OUT SHIELD DOME right off the Treaty!
  const keepoutGroup = new T.Group();
  keepoutGroup.position.set(0.0, 0.058, 0.16);
  docGroup.add(keepoutGroup);

  const miniLR1 = createLR1Reactor({ height: 0.72, emissiveInit: 2.2 });
  keepoutGroup.add(miniLR1);

  const domeGeo = new T.SphereGeometry(1.0, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const shieldShellMat = new T.MeshBasicMaterial({
    color: 0xf4b24c,
    transparent: true,
    opacity: 0.18,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const shieldWireMat = new T.MeshBasicMaterial({
    color: 0xffc668,
    wireframe: true,
    transparent: true,
    opacity: 0.58,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const shieldBaseMat = new T.MeshBasicMaterial({
    color: 0xffbe52,
    transparent: true,
    opacity: 0.92,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    depthWrite: false,
  });

  const shieldGroup = new T.Group();
  shieldGroup.add(
    new T.Mesh(domeGeo, shieldShellMat),
    new T.Mesh(domeGeo, shieldWireMat),
    (() => {
      const r = new T.Mesh(new T.RingGeometry(0.95, 1.02, 64), shieldBaseMat);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.008;
      return r;
    })(),
    (() => {
      const r2 = new T.Mesh(new T.RingGeometry(1.14, 1.17, 64), shieldWireMat);
      r2.rotation.x = -Math.PI / 2;
      r2.position.y = 0.006;
      return r2;
    })()
  );
  keepoutGroup.add(shieldGroup);

  const shieldLight = new T.PointLight(0xffa838, 0, 5.0, 1.6);
  shieldLight.position.set(0, 0.55, 0);
  keepoutGroup.add(shieldLight);

  // Rival crimson marker on the paper edge getting physically PUSHED BACK by the expanding keep-out dome!
  const rivalMarker = new T.Group();
  const rDot = new T.Mesh(
    new T.ConeGeometry(0.08, 0.24, 12),
    new T.MeshBasicMaterial({ color: 0xe63529 })
  );
  rDot.rotation.x = Math.PI;
  rDot.position.y = 0.14;
  const rRing = new T.Mesh(
    new T.RingGeometry(0.12, 0.15, 32),
    new T.MeshBasicMaterial({ color: 0xe63529, side: T.DoubleSide })
  );
  rRing.rotation.x = -Math.PI / 2;
  rRing.position.y = 0.01;
  rivalMarker.add(rDot, rRing);
  keepoutGroup.add(rivalMarker);

  const shieldAnchorW = new T.Vector3();
  const rivalAnchorW = new T.Vector3();

  function update(t) {
    // Crimson "NO OWNERSHIP" stamp slams down at 35.95s
    const stU = smooth(35.90, 36.12, t);
    stampMesh.material.opacity = stU * 0.92;
    stampMesh.scale.setScalar(lerp(1.5, 1.0, easeOutCubic(stU)));

    // Mini LR-1 reactor materializes cleanly on "if you land an active nuclear reactor" (37.85 -> 38.65s)
    const lrRise = easeOutCubic(smooth(37.85, 38.65, t));
    miniLR1.visible = lrRise > 0.01;
    miniLR1.scale.setScalar(Math.max(0.001, lrRise * (0.72 / 2.4)));
    miniLR1.rotation.y = (t - 37.85) * 0.55;

    // MASSIVE SAFETY KEEP-OUT DOME INFLATES OUTWARD on "massive safety keep-out zone" (40.25 -> 41.85s)!
    const domeU = easeOutCubic(smooth(40.15, 41.85, t));
    const domeRadius = lerp(0.001, 1.18, domeU);
    shieldGroup.visible = domeU > 0.005;
    shieldGroup.scale.setScalar(domeRadius);
    shieldGroup.rotation.y = (t - 40.15) * 0.35;
    shieldLight.intensity = lrRise * 2.2 + domeU * 4.5;

    // Rival crimson marker stays cleanly on-screen left-front as it gets physically pushed outside the golden dome!
    const rivVis = smooth(39.4, 39.9, t);
    rivalMarker.visible = rivVis > 0.01;
    rivalMarker.position.set(lerp(-0.52, -1.16, domeU), 0, lerp(0.18, 0.42, domeU));

    // Smooth cinematic push-in & orbit around the walnut desk -> glowing keep-out dome!
    const u1 = easeInOutCubic(clamp01((t - 35.00) / 3.2));
    const u2 = easeInOutCubic(clamp01((t - 38.20) / 7.6));

    const p0 = [-0.35, 3.25, 3.90];
    const p1 = [-0.08, 2.35, 3.25];
    const p2 = [1.15, 1.85, 3.15];

    const l0 = [0.02, -0.02, 0.16];
    const l1 = [0.05, 0.18, 0.16];
    const l2 = [0.08, 0.42, 0.14];

    let pos, look;
    if (t < 38.20) {
      pos = lerp3(p0, p1, u1);
      look = lerp3(l0, l1, u1);
    } else {
      pos = lerp3(p1, p2, u2);
      look = lerp3(l1, l2, u2);
    }

    docGroup.updateMatrixWorld(true);
    shieldAnchorW.set(0.0, 1.12, 0.16).applyMatrix4(docGroup.matrixWorld);
    rivalAnchorW.copy(rivalMarker.position).add(new T.Vector3(0, 0.25, 0)).applyMatrix4(keepoutGroup.matrixWorld);

    return {
      pose: { pos, look, fov: 40, roll: lerp(0.015, -0.02, u2) },
      callouts: [
        {
          worldPos: shieldAnchorW,
          fixedPos: [545, 295],
          label: 'KEEP-OUT ZONE',
          sub: 'DE FACTO CONTROL · LOCKED',
          accent: '#f0b858',
          alpha: smooth(40.55, 41.05, t) * (1 - smooth(45.55, 45.90, t)),
          align: 'left',
          pulse: (t * 1.15) % 1,
        },
        {
          worldPos: rivalAnchorW,
          fixedPos: [76, 385],
          label: 'RIVAL ACCESS',
          sub: 'BLOCKED · SAFETY BUFFER',
          accent: '#e04a3d',
          alpha: smooth(41.95, 42.45, t) * (1 - smooth(45.55, 45.90, t)),
          align: 'left',
          pulse: ((t + 0.4) * 1.2) % 1,
        },
      ],
    };
  }

  return { scene, update };
}

/**
 * ============================================================================
 * SCENE 9 (46.00s -> 50.08s): NUCLEAR-POWERED MARS SHIP "SR-1 FREEDOM" (2028)
 * Real 3D Displaced 2K Mars Sphere with burnt-sienna Fresnel atmosphere +
 * sleek 3D NTP spacecraft sweeping past Mars beneath architectural "2028"!
 * ============================================================================
 */
export function buildScene9MarsFreedom(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x030306);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.55;

  const stars = makeStarfield(1800, 26, 70);
  scene.add(stars);

  const sun = new T.DirectionalLight(0xfff0dc, 3.1);
  sun.position.set(12, 5.5, 6.5);
  scene.add(sun);

  const marsBounce = new T.DirectionalLight(0xd96b38, 0.95);
  marsBounce.position.set(-4, -6, -2);
  scene.add(marsBounce);

  scene.add(new T.AmbientLight(0x1a1012, 0.30));

  // 1. Real 2K NASA Mars Sphere hanging dramatically in lower-center frame!
  const MARS_R = 3.25;
  const marsGroup = new T.Group();
  marsGroup.position.set(0.15, -2.05, -2.4);
  scene.add(marsGroup);

  const marsMesh = new T.Mesh(
    new T.SphereGeometry(MARS_R, 128, 96),
    new T.MeshStandardMaterial({
      map: assets.textures.marsColor,
      bumpMap: assets.textures.marsColor,
      bumpScale: 0.04,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.12,
    })
  );
  marsMesh.rotation.y = 0.85;
  marsGroup.add(marsMesh);

  // Warm rusty-amber Martian atmospheric Fresnel limb glow
  const marsAtmo = new T.Mesh(
    new T.SphereGeometry(MARS_R * 1.028, 64, 48),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        uColor: { value: new T.Color(0xe87b42) },
        uSunDir: { value: new T.Vector3(12, 5.5, 6.5).normalize() },
      },
      vertexShader: `
        varying vec3 vNormW;
        varying vec3 vViewW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormW = normalize(mat3(modelMatrix) * normal);
          vViewW = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uSunDir;
        varying vec3 vNormW;
        varying vec3 vViewW;
        void main() {
          float fres = pow(1.0 - max(dot(vNormW, vViewW), 0.0), 3.6);
          float lit = smoothstep(-0.2, 0.7, dot(vNormW, uSunDir));
          gl_FragColor = vec4(uColor, fres * (0.14 + 0.52 * lit));
        }
      `,
    })
  );
  marsGroup.add(marsAtmo);

  // 2. Gleaming 3D Nuclear-Thermal Mars Ship "SR-1 FREEDOM" — 100% uncropped hero 3/4 view!
  const ship = createMarsShipFreedom(assets.textures.glowIceTex);
  ship.scale.setScalar(0.56);
  ship.rotation.set(0.18, -0.44, 0.10);
  scene.add(ship);

  const ntpLight = new T.PointLight(0x6ecbff, 6.5, 6.5, 1.6);
  ntpLight.position.set(-2.0, 0, 0);
  ship.add(ntpLight);

  // 3. Architectural "2028" floating cleanly in upper starry sky ABOVE the ship!
  const tex2028 = createTypoPlaneTexture('2028', 'SR-1 FREEDOM · NUCLEAR MARS SHIP', '#6ed4ff');
  const sign2028 = new T.Mesh(
    new T.PlaneGeometry(3.85, 1.42),
    new T.MeshBasicMaterial({ map: tex2028, transparent: true, opacity: 0.94, depthWrite: false })
  );
  sign2028.position.set(0.0, 3.25, -2.6);
  scene.add(sign2028);

  const shipAnchorW = new T.Vector3();

  function update(t) {
    const u = clamp01((t - 46.00) / 4.08);
    marsMesh.rotation.y = 0.85 + u * 0.22;
    stars.rotation.y = u * 0.04;

    // Entire ship (from nose cone to blazing blue NTP plasma plume) glides heroically across Mars!
    ship.position.set(lerp(-0.18, 0.42, easeInOutCubic(u)), lerp(0.95, 1.15, u), lerp(1.05, 0.75, u));

    const flick = 0.88 + 0.12 * Math.sin(t * 44);
    ship.userData.plume.scale.set(1, 0.92 + 0.22 * flick, 1);
    ship.userData.plumeInner.scale.set(1, 0.94 + 0.16 * flick, 1);
    ship.userData.halo.scale.setScalar(1.25 + 0.25 * flick);
    ntpLight.intensity = 5.8 * flick;

    const pos = [lerp(-0.35, 0.35, u), lerp(1.12, 1.25, u), lerp(8.35, 7.65, u)];
    const look = [0.0, 0.78, -0.4];

    ship.updateMatrixWorld(true);
    shipAnchorW.set(0.15, 0.38, 0).applyMatrix4(ship.matrixWorld);

    return {
      pose: { pos, look, fov: 41, roll: lerp(-0.02, 0.02, u) },
      callouts: [
        {
          worldPos: shipAnchorW,
          fixedPos: [560, 495],
          label: 'SR-1 FREEDOM',
          sub: 'NUCLEAR THERMAL · 2028',
          accent: '#6ed4ff',
          alpha: smooth(46.55, 47.05, t) * (1 - smooth(49.65, 49.98, t)),
          align: 'left',
          pulse: (t * 1.2) % 1,
        },
      ],
    };
  }

  return { scene, update };
}

/**
 * ============================================================================
 * SCENE 10 (50.08s -> 55.93s): THE FINALE — NOT FLAGS, TURNING THE LIGHTS ON!
 * Cold solitary lunar flag in shadow (50.08 -> 52.85s) -> camera sweeps across
 * pitch-black South Pole basin as LR-1 IGNITES AN ENTIRE 3D LUNAR BASE at 53.21s
 * ("turns the lights on first") with blazing golden habitats & landers!
 * ============================================================================
 */
export function buildScene10LightsOnFinale(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x020408);
  scene.fog = new T.FogExp2(0x020408, 0.026);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.05; // Deep pitch-black lunar night!

  scene.add(makeStarfield(2000, 26, 70));

  // Cold silver Earthshine grazing ONLY the solitary flag in the opening seconds
  const earthRim = new T.DirectionalLight(0x5282c8, 0.62);
  earthRim.position.set(-8, 6, 7);
  scene.add(earthRim);

  const amb = new T.AmbientLight(0x0a1220, 0.18);
  scene.add(amb);

  // 1. Displaced Charcoal Apollo Lunar South-Pole Plateau & Distant Mountain Horizon
  const terrainGeo = new T.PlaneGeometry(42, 42, 160, 160);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;

  function terrainY(x, z) {
    let h = Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.14;
    if (z < -5.2) {
      const rz = clamp01((-5.2 - z) / 11.5);
      h += Math.pow(rz, 1.35) * 2.85 * (0.68 + 0.32 * Math.sin(x * 0.38 + 0.5));
    }
    const flatBase = smooth(1.8, 4.4, Math.hypot(x, z));
    return h * flatBase;
  }

  for (let i = 0; i < posAttr.count; i++) {
    posAttr.setY(i, terrainY(posAttr.getX(i), posAttr.getZ(i)));
  }
  terrainGeo.computeVertexNormals();

  const terrain = new T.Mesh(
    terrainGeo,
    new T.MeshStandardMaterial({
      map: assets.textures.lunarRockDiff,
      normalMap: assets.textures.lunarRockNor,
      normalScale: new T.Vector2(1.15, 1.15),
      roughnessMap: assets.textures.lunarRockRough,
      color: new T.Color(0xa0a8b4),
      roughness: 0.95,
      metalness: 0.02,
      envMapIntensity: 0.14,
    })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Solitary Cold Silver Lunar Flag standing cleanly in the dark foreground-left clearing (ZERO overlap with lm1!)
  const flag = createLunarFlag();
  flag.scale.setScalar(0.68);
  flag.position.set(-1.72, terrainY(-1.72, 3.65), 3.65);
  flag.rotation.y = 0.28;
  scene.add(flag);

  const flagSpot = new T.SpotLight(0x98c4f4, 7.2, 8.5, Math.PI * 0.28, 0.68, 1.4);
  flagSpot.position.set(-2.35, 2.45, 5.85);
  flagSpot.target.position.set(-1.55, 0.65, 3.65);
  scene.add(flagSpot, flagSpot.target);

  // 3. CENTERPIECE: Machined 3D LR-1 Fission Reactor (dark until 53.21s — then BLAZES TO LIFE!)
  const reactor = createLR1Reactor({ height: 2.25, emissiveInit: 0.05 });
  reactor.position.set(0, 0, -0.35);
  scene.add(reactor);

  // Offset PointLight slightly forward of the mast so titanium gleams cleanly with ZERO shadow acne!
  const mainFlood = new T.PointLight(0xff9c32, 0.0, 20.0, 1.32);
  mainFlood.position.set(0.0, 1.55, 0.45);
  mainFlood.castShadow = true;
  mainFlood.shadow.mapSize.set(2048, 2048);
  mainFlood.shadow.bias = -0.0012;
  scene.add(mainFlood);

  const coreHalo = new T.Sprite(
    new T.SpriteMaterial({
      map: assets.textures.glowWarmTex,
      color: 0xffb24c,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreHalo.position.set(0, 1.12, -0.35);
  coreHalo.scale.set(3.4, 3.4, 1);
  scene.add(coreHalo);

  // 4. 3D ARTEMIS LUNAR BASE: 3 Pressurized Habitat Domes + 2 Real NASA Apollo Landers (100% inside 9:16 margins!)
  const habConfigs = [
    { x: -1.48, z: -0.68, ry: 0.55 },
    { x:  1.48, z: -0.58, ry: -0.65 },
    { x:  0.10, z: -2.25, ry: 0.12 },
  ];
  const habitats = [];
  const conduits = [];
  const habLights = [];

  habConfigs.forEach((cfg) => {
    const h = createLunarHabitat(assets.textures.glowWarmTex);
    h.scale.setScalar(0.86);
    h.position.set(cfg.x, terrainY(cfg.x, cfg.z), cfg.z);
    h.rotation.y = cfg.ry;
    scene.add(h);
    habitats.push(h);

    const hl = new T.PointLight(0xffa83c, 0, 5.5, 1.6);
    hl.position.set(cfg.x, 0.95, cfg.z);
    scene.add(hl);
    habLights.push(hl);

    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(0, 0.35, -0.35),
      new T.Vector3(cfg.x * 0.5, 0.14, (cfg.z - 0.35) * 0.5),
      new T.Vector3(cfg.x, 0.18, cfg.z)
    );
    const geo = new T.TubeGeometry(curve, 32, 0.022, 6, false);
    const mat = new T.MeshBasicMaterial({
      color: 0xffbc52,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const tube = new T.Mesh(geo, mat);
    geo.setDrawRange(0, 0);
    scene.add(tube);
    conduits.push({ geo, mat, total: geo.index.count });
  });

  // 2 Real NASA CAD Apollo Lunar Modules cleanly visible inside the finale frame!
  const lm1 = normalizeModel(assets.models.apolloLM, 1.08, 'bottom', true);
  lm1.position.set(-1.92, terrainY(-1.92, 0.95), 0.95);
  lm1.rotation.y = 0.45;
  scene.add(lm1);

  const lm2 = normalizeModel(assets.models.apolloLM, 1.05, 'bottom', true);
  lm2.position.set(1.92, terrainY(1.92, 0.90), 0.90);
  lm2.rotation.y = -0.58;
  scene.add(lm2);

  // Subtle Poly Haven moon rocks framing the foreground base
  [
    [-3.6, 1.9, 0.72, 0.6, 0],
    [3.4, 1.8, 0.82, 1.9, 1],
    [1.1, 2.6, 0.44, 0.4, 0],
    [-1.2, 2.7, 0.42, 2.1, 1],
  ].forEach(([rx, rz, sc, ry, which]) => {
    const rock = normalizeModel(which === 0 ? assets.models.moonRock1 : assets.models.moonRock2, sc, 'bottom', true);
    rock.traverse((o) => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        m.color = new T.Color(0x88909c);
        o.material = m;
      }
    });
    rock.position.set(rx, terrainY(rx, rz) - 0.04, rz);
    rock.rotation.y = ry;
    scene.add(rock);
  });

  // Distant Earth shining quietly in the pitch-black lunar sky!
  const skyEarth = new T.Mesh(
    new T.SphereGeometry(0.62, 32, 24),
    new T.MeshStandardMaterial({
      map: assets.textures.earthColor,
      emissive: new T.Color(0x143c72),
      emissiveIntensity: 0.62,
      roughness: 0.72,
    })
  );
  skyEarth.position.set(-2.6, 6.2, -16.5);
  scene.add(skyEarth);

  const reactorAnchorW = new T.Vector3(0, 2.48, -0.35);

  function update(t) {
    // 50.08 -> 52.85s: Solitary silver flag in pitch-black darkness
    // 53.21s ("turns the lights on first"): EXPLOSIVE GOLDEN POWER-ON SURGE ACROSS THE ENTIRE LUNAR BASE!!
    const surgeU = easeOutCubic(smooth(53.08, 53.62, t));
    const flicker = 1.0 + 0.04 * Math.sin(t * 8.2);

    reactor.userData.coreGlowMat.emissiveIntensity = lerp(0.06, 3.6, surgeU) * flicker;
    reactor.userData.pipeGlowMat.emissiveIntensity = lerp(0.02, 2.4, surgeU) * flicker;
    reactor.userData.halo.rotation.z = t * 1.3;
    mainFlood.intensity = lerp(0.0, 28.0, surgeU) * flicker;
    coreHalo.material.opacity = surgeU * 0.58;

    // Power conduits race outward & ignite all 3 pressurized habitats in a thrilling 0.35s domino cascade!
    conduits.forEach((c, idx) => {
      const cProg = easeOutCubic(smooth(53.15 + idx * 0.08, 53.55 + idx * 0.08, t));
      c.geo.setDrawRange(0, Math.floor(c.total * cProg));
      c.mat.opacity = cProg * 0.88;

      const hLit = easeOutCubic(smooth(53.36 + idx * 0.12, 53.72 + idx * 0.12, t));
      habitats[idx].userData.winMat.emissiveIntensity = hLit * 3.4;
      habitats[idx].userData.poolMat.opacity = hLit * 0.52;
      habLights[idx].intensity = hLit * 7.2;
    });

    // Dramatic continuous finale camera:
    // 50.08 -> 52.75s: Hero tight glide on the cold solitary silver lunar flag!
    // 52.75 -> 55.93s: Sweeps center & cranes majestically UPWARD & BACK revealing the ENTIRE blazing golden lunar base!
    const u1 = easeInOutCubic(clamp01((t - 50.08) / 2.65));
    const u2 = easeInOutCubic(clamp01((t - 52.73) / 3.15));

    const p0 = [-2.05, 1.05, 5.95];
    const p1 = [-0.35, 2.35, 7.35];
    const p2 = [0.00, 4.45, 10.85];

    const l0 = [-1.52, 0.65, 3.65];
    const l1 = [0.0, 0.82, -0.25];
    const l2 = [0.0, 0.65, -0.35];

    let pos, look;
    if (t < 52.73) {
      pos = lerp3(p0, p1, u1);
      look = lerp3(l0, l1, u1);
    } else {
      pos = lerp3(p1, p2, u2);
      look = lerp3(l1, l2, u2);
    }

    return {
      pose: { pos, look, fov: lerp(41, 43, u2), roll: lerp(0.015, 0.0, u2) },
      callouts: [
        {
          worldPos: reactorAnchorW,
          fixedPos: [565, 290],
          label: 'LR-1 · ONLINE',
          sub: 'SOUTH POLE GRID ACTIVE',
          accent: '#f0b858',
          alpha: smooth(53.45, 53.95, t),
          align: 'left',
          pulse: (t * 1.2) % 1,
        },
      ],
    };
  }

  return { scene, update };
}
