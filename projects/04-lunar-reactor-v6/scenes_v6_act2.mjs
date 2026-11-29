import * as T from '/three.js';
import {
  normalizeModel,
  createLR1Reactor,
  createHologramLR1,
  createPactDocumentTexture,
  createTreatyDocumentTexture,
  createLunarHabitatDome,
  createObsidianGridTexture,
  createTypoPlaneTexture,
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

function makeStarfield(count = 1600, radiusMin = 28, radiusMax = 75) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1;
    const theta = rand() * Math.PI * 2;
    const r = radiusMin + rand() * (radiusMax - radiusMin);
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = r * s * Math.cos(theta);
    pos[i * 3 + 1] = r * u;
    pos[i * 3 + 2] = r * s * Math.sin(theta);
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
 * WORLD 6 (20.65s -> 28.75s): PERMANENTLY SHADOWED SHACKLETON ICE CRATER
 * Words: "Even worse, the Moon's frozen water ice—used for drinking water and
 * rocket fuel—sits inside south-pole craters that never see sunlight. Solar panels die there."
 * ============================================================================
 */
export function buildScene6IceCrater(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x02040a);
  scene.fog = new T.FogExp2(0x030711, 0.036);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.10;

  scene.add(makeStarfield(1600, 26, 65));

  // Sculpted deep circular permanently shadowed crater amphitheater!
  const terrainGeo = new T.PlaneGeometry(34, 34, 150, 150);
  terrainGeo.rotateX(-Math.PI / 2);
  const pa = terrainGeo.attributes.position;

  function craterH(x, z) {
    const r = Math.hypot(x, z + 0.8);
    let h = 0;
    if (r > 2.4) {
      const u = clamp01((r - 2.4) / 8.5);
      h += Math.pow(u, 1.55) * 4.4 * (0.86 + 0.14 * Math.sin(Math.atan2(z, x) * 5.0));
    }
    h += Math.sin(x * 0.72) * Math.cos(z * 0.68) * 0.10 * smooth(1.6, 4.0, r);
    return h;
  }
  for (let i = 0; i < pa.count; i++) {
    pa.setY(i, craterH(pa.getX(i), pa.getZ(i)));
  }
  terrainGeo.computeVertexNormals();

  const craterMat = new T.MeshStandardMaterial({
    map: assets.textures.lunarRockDiff,
    normalMap: assets.textures.lunarRockNor,
    normalScale: new T.Vector2(1.2, 1.2),
    roughnessMap: assets.textures.lunarRockRough,
    color: new T.Color(0x6e8098), // Deep freezing blue-slate lunar regolith in permanent shadow
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0.14,
  });
  const crater = new T.Mesh(terrainGeo, craterMat);
  crater.receiveShadow = true;
  scene.add(crater);

  // Harsh grazing sunlight slicing ONLY the far upper mountain crest (never reaches the crater floor!)
  const rimSun = new T.SpotLight(0xfff5e4, 48, 28, Math.PI * 0.24, 0.35, 1.1);
  rimSun.position.set(-8.5, 8.2, -10.5);
  rimSun.target.position.set(1.5, 3.8, -8.2);
  scene.add(rimSun, rimSun.target);

  const deepAmb = new T.AmbientLight(0x0c1a30, 0.36);
  scene.add(deepAmb);

  // 1. Glistening Frozen Water-Ice Deposit Floor + Crystalline Ice Clusters (center-left!)
  const iceMat = new T.MeshPhysicalMaterial({
    color: 0x9ce2ff,
    emissive: new T.Color(0x1b6d9c),
    emissiveIntensity: 0.72,
    roughness: 0.14,
    metalness: 0.05,
    transmission: 0.45,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 1.5,
  });

  const iceGroup = new T.Group();
  iceGroup.position.set(-0.35, 0.0, -0.35);
  scene.add(iceGroup);

  // Subtle frozen ice sheet glowing across the shadowed crater floor
  const icePool = new T.Mesh(
    new T.PlaneGeometry(4.4, 4.4),
    new T.MeshBasicMaterial({
      map: assets.textures.glowCyanTex,
      color: 0x62cbff,
      transparent: true,
      opacity: 0.46,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  icePool.rotation.x = -Math.PI / 2;
  icePool.position.y = 0.03;
  iceGroup.add(icePool);

  // Sharp, natural jagged translucent crystalline ice shards & frozen lunar ice boulders!
  const shards = [
    [0.0, 0.0, 0.28, 0.88, 0.08, 0.06],
    [-0.42, 0.22, 0.22, 0.64, -0.26, 0.22],
    [0.40, -0.18, 0.24, 0.72, 0.22, -0.28],
    [-0.22, -0.44, 0.20, 0.56, -0.18, -0.22],
    [0.54, 0.30, 0.18, 0.48, 0.30, 0.16],
    [-0.68, -0.12, 0.21, 0.58, -0.32, 0.14],
    [0.14, 0.44, 0.17, 0.44, 0.12, 0.28],
    [-0.14, 0.24, 0.15, 0.38, -0.14, 0.32],
    [0.26, 0.10, 0.16, 0.52, 0.20, -0.12],
  ];
  shards.forEach(([cx, cz, rad, h, rx, rz], i) => {
    const geo = i % 3 === 0
      ? new T.ConeGeometry(rad, h, 5)
      : new T.OctahedronGeometry(rad * 1.15, 0);
    const cr = new T.Mesh(geo, iceMat);
    if (i % 3 !== 0) cr.scale.set(0.85, h / (rad * 1.5), 0.75);
    cr.position.set(cx, h * 0.36, cz);
    cr.rotation.set(rx, cx * 4.2 + i, rz);
    cr.castShadow = true;
    iceGroup.add(cr);
  });

  const iceLight = new T.PointLight(0x52c8ff, 6.2, 7.5, 1.5);
  iceLight.position.set(-0.35, 0.95, -0.35);
  scene.add(iceLight);

  // 2. Holographic Resource Extraction Projections rising off the ice (22.8s -> 26.2s):
  //    Left: H2O Water Molecular Lattice  |  Right: Rocket Fuel Propellant Tank + Rising Cyan/Amber Streams!
  const holoCyanMat = new T.MeshBasicMaterial({
    color: 0x7ee0ff,
    wireframe: true,
    transparent: true,
    opacity: 0.65,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const holoSolidCyan = new T.MeshBasicMaterial({
    color: 0x7ee0ff,
    transparent: true,
    opacity: 0.32,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const holoAmberMat = new T.MeshBasicMaterial({
    color: 0xf4b654,
    wireframe: true,
    transparent: true,
    opacity: 0.68,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });

  // Left: H2O Molecule (cleanly inside 9:16 safe margin!)
  const h2oGroup = new T.Group();
  h2oGroup.position.set(-0.78, 1.36, -0.35);
  const ox = new T.Mesh(new T.IcosahedronGeometry(0.22, 1), holoCyanMat);
  const oxCore = new T.Mesh(new T.SphereGeometry(0.14, 16, 12), holoSolidCyan);
  const hy1 = new T.Mesh(new T.IcosahedronGeometry(0.13, 1), holoCyanMat);
  hy1.position.set(-0.28, -0.20, 0.08);
  const hy2 = new T.Mesh(new T.IcosahedronGeometry(0.13, 1), holoCyanMat);
  hy2.position.set(0.28, -0.20, -0.06);
  const h2oRing = new T.Mesh(new T.TorusGeometry(0.46, 0.008, 8, 48), holoSolidCyan);
  h2oRing.rotation.x = Math.PI * 0.42;
  h2oGroup.add(ox, oxCore, hy1, hy2, h2oRing);
  scene.add(h2oGroup);

  // Right: Rocket Propellant Cryo-Tank (LH2 / LOX)
  const fuelGroup = new T.Group();
  fuelGroup.position.set(0.75, 1.42, -0.45);
  const tankBody = new T.Mesh(new T.CapsuleGeometry(0.19, 0.46, 8, 16), holoAmberMat);
  const tankInner = new T.Mesh(new T.CapsuleGeometry(0.13, 0.36, 6, 12), holoSolidCyan);
  const fuelRing = new T.Mesh(new T.TorusGeometry(0.42, 0.008, 8, 48), holoAmberMat);
  fuelRing.rotation.x = Math.PI * 0.48;
  fuelGroup.add(tankBody, tankInner, fuelRing);
  scene.add(fuelGroup);

  // 3. DEAD SHADOWED INSIGHT SOLAR LANDER on the right crater floor ("Solar panels die there" 27.3s -> 28.75s)
  const deadSolar = normalizeModel(assets.models.insightSolar, 1.65, 'bottom', true);
  deadSolar.position.set(1.58, craterH(1.58, 0.65) - 0.02, 0.65);
  deadSolar.rotation.y = -0.78;
  scene.add(deadSolar);

  const deadRim = new T.PointLight(0x4678b5, 1.6, 3.8, 1.8);
  deadRim.position.set(1.85, 1.35, 1.75);
  scene.add(deadRim);

  // Scattered photoscanned moon rocks framing the crater floor
  [[-2.2, 1.1, 0.65, 0], [2.4, -0.8, 0.72, 1], [-1.8, -1.9, 0.88, 0]].forEach(([rx, rz, sc, w]) => {
    const r = normalizeModel(w === 0 ? assets.models.moonRock1 : assets.models.moonRock2, sc, 'bottom', true);
    r.traverse((o) => { if (o.isMesh && o.material) { const m = o.material.clone(); m.color = new T.Color(0x6c7c92); o.material = m; } });
    r.position.set(rx, craterH(rx, rz) - 0.04, rz);
    scene.add(r);
  });

  const iceAnchorW = new T.Vector3(-0.35, 0.52, -0.35);
  const h2oAnchorW = new T.Vector3(-1.12, 1.72, -0.35);
  const fuelAnchorW = new T.Vector3(0.75, 1.85, -0.45);
  const deadSolarAnchorW = new T.Vector3(1.58, 0.56, 0.65);

  function update(t) {
    // Ice crystals gently shimmer
    iceLight.intensity = 5.6 + 0.9 * Math.sin(t * 3.4);

    // H2O & Fuel holograms materialize cleanly on "drinking water and rocket fuel" (22.90s -> 26.20s)
    const h2oU = easeOutCubic(smooth(22.85, 23.45, t)) * (1 - smooth(26.15, 26.75, t));
    const fuelU = easeOutCubic(smooth(23.95, 24.55, t)) * (1 - smooth(26.15, 26.75, t));
    h2oGroup.visible = h2oU > 0.01;
    h2oGroup.scale.setScalar(Math.max(0.001, h2oU));
    h2oGroup.rotation.y = t * 0.95;
    h2oGroup.position.y = 1.38 + Math.sin(t * 2.4) * 0.06;

    fuelGroup.visible = fuelU > 0.01;
    fuelGroup.scale.setScalar(Math.max(0.001, fuelU));
    fuelGroup.rotation.y = -t * 0.85;
    fuelGroup.position.y = 1.42 + Math.cos(t * 2.2) * 0.06;

    // Continuous 3D crater descent & sweep:
    // 20.65 -> 25.80s: Sweeps down into the glowing cyan ice floor + H2O & Fuel holograms
    // 25.80 -> 28.75s: Glides smoothly right toward the dead, frozen InSight solar lander in pitch shadow!
    const u1 = easeInOutCubic(clamp01((t - 20.65) / 4.85));
    const u2 = easeInOutCubic(clamp01((t - 25.50) / 3.15));

    const p0 = [-1.45, 3.15, 5.45];
    const p1 = [-0.25, 1.95, 5.15];
    const p2 = [1.45, 1.68, 4.45];

    const l0 = [-0.35, 0.45, -0.35];
    const l1 = [-0.15, 0.72, -0.25];
    const l2 = [1.28, 0.48, 0.42];

    let pos, look, fov;
    if (t < 25.50) {
      pos = lerp3(p0, p1, u1);
      look = lerp3(l0, l1, u1);
      fov = lerp(42, 41, u1);
    } else {
      pos = lerp3(p1, p2, u2);
      look = lerp3(l1, l2, u2);
      fov = lerp(41, 40, u2);
    }

    const whipOut = smooth(28.52, 28.85, t);
    pos[0] += whipOut * 1.8;

    return {
      pose: { pos, look, fov, roll: lerp(-0.02, 0.015, u2) },
      callouts: [
        {
          worldPos: iceAnchorW,
          fixedPos: [76, 365],
          label: 'FROZEN H₂O ICE',
          sub: 'PERMANENT SHADOW · -240°C',
          accent: '#68d0ff',
          alpha: smooth(21.65, 22.10, t) * (1 - smooth(26.10, 26.60, t)),
          align: 'left',
          pulse: (t * 0.9) % 1,
        },
        {
          worldPos: fuelAnchorW,
          fixedPos: [600, 445],
          label: 'LH₂ + LOX FUEL',
          sub: 'WATER + PROPELLANT',
          accent: '#f0b858',
          alpha: smooth(24.05, 24.45, t) * (1 - smooth(26.10, 26.60, t)),
          align: 'left',
          pulse: (t * 1.1) % 1,
        },
        {
          worldPos: deadSolarAnchorW,
          fixedPos: [545, 420],
          label: 'SOLAR · 0.0 kW',
          sub: '0% SUNLIGHT · DEAD ZONE',
          accent: '#e04a3d',
          alpha: smooth(27.15, 27.60, t) * (1 - smooth(28.55, 28.78, t)),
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
 * WORLD 7 (28.75s -> 34.95s): GEOPOLITICAL WAR-ROOM BRIEFING TABLE
 * Words: "Now here's the geopolitical twist: China and Russia already signed a pact
 * to put their own nuclear reactor on the Moon by 2036."
 * Real 3D Topographic Lunar Relief Pedestal + Printed CN-RU ILRS Pact + Rising Crimson 2036 Dome!
 * ============================================================================
 */
export function buildScene7Geopolitics(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x050609);
  scene.fog = new T.FogExp2(0x050609, 0.068);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.65;

  const key = new T.SpotLight(0xfff0dc, 18, 18, Math.PI * 0.38, 0.68, 1.3);
  key.position.set(-2.2, 6.2, 3.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  scene.add(key);

  const redRim = new T.DirectionalLight(0xe0483a, 1.15);
  redRim.position.set(5.5, 3.2, -3.5);
  scene.add(redRim);

  const amb = new T.AmbientLight(0x181b24, 0.40);
  scene.add(amb);

  // 1. Glossy Dark Obsidian War-Room Tabletop
  const gridTex = createObsidianGridTexture();
  const table = new T.Mesh(
    new T.PlaneGeometry(24, 24),
    new T.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.28,
      metalness: 0.65,
      envMapIntensity: 1.2,
    })
  );
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  // 2. Sculpted 3D Illuminated Lunar South Pole Relief Table Pedestal (center-back!)
  const mapGroup = new T.Group();
  mapGroup.position.set(0.12, 0.0, -0.65);
  scene.add(mapGroup);

  const plinth = new T.Mesh(
    new T.CylinderGeometry(1.72, 1.84, 0.24, 64),
    new T.MeshStandardMaterial({ color: 0x0e1118, roughness: 0.24, metalness: 0.80 })
  );
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  mapGroup.add(plinth);

  const plinthRing = new T.Mesh(
    new T.TorusGeometry(1.74, 0.015, 10, 80),
    new T.MeshBasicMaterial({ color: 0x6ea6d8 })
  );
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = 0.24;
  mapGroup.add(plinthRing);

  // Sculpted 3D circular Shackleton crater relief mesh sitting on top of the plinth!
  const reliefGeo = new T.CircleGeometry(1.64, 96);
  reliefGeo.rotateX(-Math.PI / 2);
  // Use a subdivided plane masked into a circle for crisp topographic elevation!
  const topoGeo = new T.PlaneGeometry(3.2, 3.2, 96, 96);
  topoGeo.rotateX(-Math.PI / 2);
  const tpa = topoGeo.attributes.position;
  for (let i = 0; i < tpa.count; i++) {
    let x = tpa.getX(i), z = tpa.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 1.62) {
      x = (x / r) * 1.62;
      z = (z / r) * 1.62;
      tpa.setX(i, x);
      tpa.setZ(i, z);
    }
    const edgeFade = 1 - smooth(1.38, 1.62, r);
    // Central Shackleton crater depression + raised sunlit rim ridge!
    const cr = Math.hypot(x + 0.05, z + 0.05);
    let h = 0.04;
    if (cr < 0.72) {
      h += -0.14 * (1 - (cr / 0.72) ** 2);
    } else if (cr < 1.15) {
      h += 0.28 * Math.sin(((cr - 0.72) / 0.43) * Math.PI);
    }
    h += (Math.sin(x * 3.8) * Math.cos(z * 3.5) * 0.045);
    tpa.setY(i, 0.25 + Math.max(0, h) * edgeFade);
  }
  topoGeo.computeVertexNormals();

  const topoMesh = new T.Mesh(
    topoGeo,
    new T.MeshStandardMaterial({
      map: assets.textures.lunarRockDiff,
      normalMap: assets.textures.lunarRockNor,
      color: new T.Color(0x949ea8),
      roughness: 0.88,
      metalness: 0.08,
    })
  );
  topoMesh.castShadow = true;
  topoMesh.receiveShadow = true;
  mapGroup.add(topoMesh);

  // Subtle glowing U.S. 2030 golden marker on the left rim of the relief map
  const usPin = new T.Group();
  usPin.position.set(-0.78, 0.44, 0.15);
  const usBeam = new T.Mesh(
    new T.CylinderGeometry(0.014, 0.014, 0.65, 10),
    new T.MeshBasicMaterial({ color: 0xf4b652, transparent: true, opacity: 0.90 })
  );
  usBeam.position.y = 0.32;
  const usHalo = new T.Mesh(
    new T.RingGeometry(0.28, 0.32, 48),
    new T.MeshBasicMaterial({ color: 0xf4b652, transparent: true, opacity: 0.85, side: T.DoubleSide })
  );
  usHalo.rotation.x = -Math.PI / 2;
  usPin.add(usBeam, usHalo);
  mapGroup.add(usPin);

  // RISING CRIMSON CHINA-RUSSIA 2036 REACTOR HOLOGRAM + GEODESIC DOME on the right rim!
  const cnGroup = new T.Group();
  cnGroup.position.set(0.66, 0.42, -0.08);
  const cnDomeGeo = new T.SphereGeometry(0.56, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const cnShell = new T.Mesh(
    cnDomeGeo,
    new T.MeshBasicMaterial({ color: 0xe63529, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false })
  );
  const cnWire = new T.Mesh(
    cnDomeGeo,
    new T.MeshBasicMaterial({ color: 0xff4638, wireframe: true, transparent: true, opacity: 0.68, blending: T.AdditiveBlending, depthWrite: false })
  );
  const cnRing = new T.Mesh(
    new T.RingGeometry(0.52, 0.58, 64),
    new T.MeshBasicMaterial({ color: 0xff4638, transparent: true, opacity: 0.94, side: T.DoubleSide, blending: T.AdditiveBlending })
  );
  cnRing.rotation.x = -Math.PI / 2;
  const cnCore = new T.Mesh(
    new T.CylinderGeometry(0.09, 0.12, 0.52, 12),
    new T.MeshBasicMaterial({ color: 0xff6254, wireframe: true, transparent: true, opacity: 0.90, blending: T.AdditiveBlending })
  );
  cnCore.position.y = 0.26;
  cnGroup.add(cnShell, cnWire, cnRing, cnCore);
  cnGroup.scale.setScalar(0.001);
  mapGroup.add(cnGroup);

  const cnLight = new T.PointLight(0xe63529, 0, 4.5, 1.8);
  cnLight.position.set(0.66, 0.88, -0.08);
  mapGroup.add(cnLight);

  // 3. Printed 3D CN-RU ILRS Pact Dossier resting cleanly in foreground-left on the table!
  const pactGroup = new T.Group();
  pactGroup.position.set(-0.62, 0.02, 1.48);
  pactGroup.rotation.y = 0.16;
  scene.add(pactGroup);

  const pactPaper = new T.Mesh(
    new T.BoxGeometry(1.72, 0.022, 1.18),
    [
      new T.MeshStandardMaterial({ color: 0xd0c6b2 }),
      new T.MeshStandardMaterial({ color: 0xd0c6b2 }),
      new T.MeshStandardMaterial({ map: createPactDocumentTexture(), color: 0xdcd4c4, roughness: 0.78 }),
      new T.MeshStandardMaterial({ color: 0xd0c6b2 }),
      new T.MeshStandardMaterial({ color: 0xd0c6b2 }),
      new T.MeshStandardMaterial({ color: 0xd0c6b2 }),
    ]
  );
  pactPaper.castShadow = true;
  pactPaper.receiveShadow = true;
  pactGroup.add(pactPaper);

  // Real Poly Haven Brass Magnifying Glass resting flat on the pact corner
  const mag = normalizeModel(assets.models.magGlass, 0.65, 'center', true);
  mag.position.set(0.55, 0.06, 0.25);
  mag.rotation.set(Math.PI / 2, 0, -0.65);
  pactGroup.add(mag);

  const usAnchorW = new T.Vector3();
  const cnAnchorW = new T.Vector3();

  function update(t) {
    // Crimson CN-RU 2036 reactor & dome rise physically off the 3D relief map on "put their own nuclear reactor... 2036"
    const cnU = easeOutCubic(smooth(32.15, 33.15, t));
    cnGroup.scale.setScalar(Math.max(0.001, cnU));
    cnGroup.rotation.y = -t * 0.45;
    cnCore.rotation.y = t * 1.3;
    cnLight.intensity = cnU * 6.5 * (0.92 + 0.08 * Math.sin(t * 10));

    usHalo.scale.setScalar(0.95 + 0.08 * Math.sin(t * 4.2));

    // Camera swoops from the signed CN-RU ILRS Pact dossier UP onto the 3D Lunar South Pole standoff table!
    const u1 = easeInOutCubic(clamp01((t - 28.75) / 2.65));
    const u2 = easeInOutCubic(clamp01((t - 31.40) / 3.45));

    const p0 = [-0.72, 2.65, 3.85];
    const p1 = [-0.35, 2.75, 3.65];
    const p2 = [0.22, 3.05, 3.95];

    const l0 = [-0.45, 0.12, 1.15];
    const l1 = [0.05, 0.35, 0.18];
    const l2 = [0.08, 0.38, -0.62];

    let pos, look, fov;
    if (t < 31.40) {
      pos = lerp3(p0, p1, u1);
      look = lerp3(l0, l1, u1);
      fov = lerp(41, 41, u1);
    } else {
      pos = lerp3(p1, p2, u2);
      look = lerp3(l1, l2, u2);
      fov = lerp(41, 39, u2);
    }

    mapGroup.updateMatrixWorld(true);
    usAnchorW.set(-0.78, 1.05, 0.15).applyMatrix4(mapGroup.matrixWorld);
    cnAnchorW.set(0.66, 0.96, -0.08).applyMatrix4(mapGroup.matrixWorld);

    return {
      pose: { pos, look, fov, roll: lerp(0.015, -0.015, u2) },
      callouts: [
        {
          worldPos: usAnchorW,
          fixedPos: [76, 305],
          label: 'U.S. · LR-1',
          sub: 'TARGET LAUNCH · 2030',
          accent: '#f0b858',
          alpha: smooth(32.55, 33.05, t) * (1 - smooth(34.65, 34.90, t)),
          align: 'left',
          pulse: (t * 1.0) % 1,
        },
        {
          worldPos: cnAnchorW,
          fixedPos: [585, 265],
          label: 'CN–RU · ILRS',
          sub: 'SIGNED PACT · 2036',
          accent: '#e04a3d',
          alpha: smooth(32.35, 32.85, t) * (1 - smooth(34.65, 34.90, t)),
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
 * WORLD 8 (34.95s -> 45.95s): 1967 OUTER SPACE TREATY DESK -> EXPANDING
 *                             3D SAFETY KEEP-OUT ZONE LOCKING DOWN REAL ESTATE!
 * Words: "Under space law, no country can legally own the Moon. But if you land an
 * active nuclear reactor, you can declare a massive safety keep-out zone around it.
 * Whoever powers the lunar south pole first quietly locks down the Moon's best real estate—"
 * ============================================================================
 */
export function buildScene8TreatyKeepout(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x050507);
  scene.fog = new T.FogExp2(0x050507, 0.062);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.45;

  // 1. Dark Walnut Desk + Poly Haven Articulated Desk Lamp (34.95s -> 38.20s)
  const desk = new T.Mesh(
    new T.BoxGeometry(14, 0.25, 11),
    new T.MeshStandardMaterial({
      map: assets.textures.woodDiff,
      normalMap: assets.textures.woodNor,
      roughnessMap: assets.textures.woodRough,
      color: new T.Color(0x644530),
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  desk.position.set(0, -0.125, 0);
  desk.receiveShadow = true;
  scene.add(desk);

  const lamp = normalizeModel(assets.models.deskLamp, 1.92, 'bottom', true);
  lamp.position.set(-1.35, 0, -0.92);
  lamp.rotation.y = 0.72;
  scene.add(lamp);

  const lampSpot = new T.SpotLight(0xffcb82, 9.0, 12.0, Math.PI * 0.42, 0.80, 1.28);
  lampSpot.position.set(-0.65, 2.25, -0.45);
  lampSpot.target.position.set(0.05, 0.0, 0.05);
  lampSpot.castShadow = true;
  lampSpot.shadow.mapSize.set(2048, 2048);
  lampSpot.shadow.bias = -0.0004;
  scene.add(lampSpot, lampSpot.target);

  const amb = new T.AmbientLight(0x201a16, 0.38);
  scene.add(amb);

  // 2. Physical 3D Printed 1967 OUTER SPACE TREATY Parchment Dossier
  const treatyGroup = new T.Group();
  treatyGroup.position.set(0.0, 0.0, 0.0);
  scene.add(treatyGroup);

  const treatyTop = new T.Mesh(
    new T.PlaneGeometry(2.26, 1.54),
    new T.MeshStandardMaterial({
      map: createTreatyDocumentTexture(),
      color: new T.Color(0xdad2c0),
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.18,
    })
  );
  treatyTop.rotation.x = -Math.PI / 2;
  treatyTop.position.y = 0.032;
  treatyTop.receiveShadow = true;
  treatyGroup.add(treatyTop);

  // Animated translucent warm highlighter bar sweeping across "NOT SUBJECT TO NATIONAL APPROPRIATION"!
  const hlMesh = new T.Mesh(
    new T.PlaneGeometry(1.52, 0.088),
    new T.MeshBasicMaterial({
      color: 0xf4b644,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  hlMesh.rotation.x = -Math.PI / 2;
  hlMesh.position.set(0.18, 0.038, -0.065);
  hlMesh.scale.x = 0.001;
  treatyGroup.add(hlMesh);

  // 3. PART 8B (38.05s -> 45.95s): RISING 3D HOLOGRAPHIC LUNAR SOUTH POLE REAL-ESTATE BASIN
  //    + DROPPING ACTIVE LR-1 REACTOR + MASSIVE EXPANDING SAFETY KEEP-OUT ZONE DOME!
  const zoneGroup = new T.Group();
  zoneGroup.position.set(0.0, 0.04, 0.0);
  scene.add(zoneGroup);

  // Sculpted glowing holographic south-pole crater terrain disc rising right above the treaty!
  const holoTerrainGeo = new T.PlaneGeometry(5.6, 5.6, 96, 96);
  holoTerrainGeo.rotateX(-Math.PI / 2);
  const hpa = holoTerrainGeo.attributes.position;
  for (let i = 0; i < hpa.count; i++) {
    let x = hpa.getX(i), z = hpa.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 2.75) { x = (x / r) * 2.75; z = (z / r) * 2.75; hpa.setX(i, x); hpa.setZ(i, z); }
    const fade = 1 - smooth(2.3, 2.75, r);
    const cr1 = Math.hypot(x + 0.85, z - 0.55);
    const cr2 = Math.hypot(x - 0.95, z + 0.45);
    let h = 0.04;
    if (cr1 < 0.72) h -= 0.14 * (1 - (cr1 / 0.72) ** 2);
    if (cr2 < 0.65) h -= 0.12 * (1 - (cr2 / 0.65) ** 2);
    h += Math.sin(x * 2.2) * Math.cos(z * 2.1) * 0.08;
    hpa.setY(i, Math.max(0.01, h + 0.16) * fade);
  }
  holoTerrainGeo.computeVertexNormals();

  const holoTerrain = new T.Mesh(
    holoTerrainGeo,
    new T.MeshStandardMaterial({
      map: assets.textures.lunarRockDiff,
      normalMap: assets.textures.lunarRockNor,
      color: new T.Color(0x788494),
      roughness: 0.90,
      metalness: 0.08,
      transparent: true,
      opacity: 0,
    })
  );
  holoTerrain.receiveShadow = true;
  zoneGroup.add(holoTerrain);

  // Glowing cyan water-ice pockets tucked inside the two prime south-pole craters!
  const icePockets = [[-0.85, 0.55], [0.95, -0.45]].map(([ix, iz]) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(1.15, 1.15),
      new T.MeshBasicMaterial({
        map: assets.textures.glowCyanTex,
        color: 0x62ccff,
        transparent: true,
        opacity: 0,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(ix, 0.11, iz);
    zoneGroup.add(m);
    return m;
  });

  // Active 3D LR-1 Fission Reactor dropping onto the prime central South Pole ridge!
  const lr1 = createLR1Reactor({ height: 1.05, emissiveInit: 2.2 });
  lr1.position.set(0, 3.5, 0);
  lr1.visible = false;
  zoneGroup.add(lr1);

  const lr1Light = new T.PointLight(0xffa438, 0, 8.0, 1.5);
  lr1Light.position.set(0, 0.85, 0);
  zoneGroup.add(lr1Light);

  // MASSIVE EXPANDING SAFETY KEEP-OUT ZONE HEMISPHERE + 3 CONCENTRIC PERIMETER RINGS!
  const keepoutDomeGroup = new T.Group();
  keepoutDomeGroup.position.set(0, 0.14, 0);
  const kGeo = new T.SphereGeometry(2.05, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const kShell = new T.Mesh(
    kGeo,
    new T.MeshBasicMaterial({
      color: 0xf4ae3c,
      transparent: true,
      opacity: 0.16,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );
  const kWire = new T.Mesh(
    kGeo,
    new T.MeshBasicMaterial({
      color: 0xffc052,
      wireframe: true,
      transparent: true,
      opacity: 0.52,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  const kBase = new T.Mesh(
    new T.RingGeometry(1.98, 2.08, 96),
    new T.MeshBasicMaterial({
      color: 0xffc65c,
      transparent: true,
      opacity: 0.96,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  kBase.rotation.x = -Math.PI / 2;
  keepoutDomeGroup.add(kShell, kWire, kBase);
  keepoutDomeGroup.scale.setScalar(0.001);
  zoneGroup.add(keepoutDomeGroup);

  // Rival crimson marker pushed cleanly OUTSIDE the golden keep-out zone!
  const rivalMarker = new T.Group();
  rivalMarker.position.set(2.38, 0.16, -0.55);
  const rivalPin = new T.Mesh(
    new T.CylinderGeometry(0.025, 0.025, 0.48, 10),
    new T.MeshBasicMaterial({ color: 0xe63a2e, transparent: true, opacity: 0 })
  );
  rivalPin.position.y = 0.24;
  const rivalRing = new T.Mesh(
    new T.RingGeometry(0.18, 0.24, 32),
    new T.MeshBasicMaterial({ color: 0xe63a2e, transparent: true, opacity: 0, side: T.DoubleSide })
  );
  rivalRing.rotation.x = -Math.PI / 2;
  rivalMarker.add(rivalPin, rivalRing);
  zoneGroup.add(rivalMarker);

  const domeTopW = new T.Vector3(0, 1.85, 0);
  const iceClaimW = new T.Vector3(-0.85, 0.28, 0.55);

  function update(t) {
    // 35.95s -> 37.35s: Golden highlighter sweeps across "NOT SUBJECT TO NATIONAL APPROPRIATION"
    const hlU = easeOutCubic(smooth(35.95, 37.35, t));
    hlMesh.scale.x = Math.max(0.001, hlU);
    hlMesh.position.x = -0.58 + hlU * 0.76;

    // 37.90s -> 38.65s: Lunar South Pole basin materializes cleanly; desk lamp & paper gracefully vanish!
    const basinU = easeOutCubic(smooth(37.90, 38.65, t));
    holoTerrain.material.opacity = basinU;
    holoTerrain.visible = basinU > 0.01;
    icePockets.forEach((p) => { p.material.opacity = basinU * 0.65; });

    lamp.visible = basinU < 0.15;
    treatyGroup.visible = basinU < 0.72;
    lampSpot.intensity = lerp(9.0, 2.8, basinU);

    // 38.10s -> 38.80s: Active LR-1 drops straight onto the prime South Pole peak!
    const dropU = easeOutCubic(smooth(38.05, 38.75, t));
    lr1.visible = dropU > 0.01;
    lr1.position.y = lerp(3.2, 0.15, dropU);
    lr1.rotation.y = t * 0.35;
    lr1Light.intensity = dropU * 6.5;

    // 40.35s -> 42.45s: MASSIVE SAFETY KEEP-OUT ZONE DOME EXPANDS ACROSS PRIME LUNAR REAL ESTATE!
    const domeU = easeOutCubic(smooth(40.35, 42.25, t));
    keepoutDomeGroup.scale.setScalar(Math.max(0.001, domeU));
    keepoutDomeGroup.rotation.y = t * 0.22;

    const rivalU = smooth(42.10, 42.75, t);
    rivalPin.material.opacity = rivalU * 0.92;
    rivalRing.material.opacity = rivalU * 0.85;

    // Continuous 3D camera journey:
    // 34.95 -> 37.90s: Wider framing on 1967 Outer Space Treaty so full parchment margins & dark walnut caption band shine
    // 37.90 -> 45.95s: Pulls smoothly UP & BACK watching the MASSIVE golden keep-out dome lock down the entire South Pole!
    const u1 = easeInOutCubic(clamp01((t - 34.95) / 2.85));
    const u2 = easeInOutCubic(clamp01((t - 37.80) / 3.80));
    const u3 = easeInOutCubic(clamp01((t - 41.60) / 4.25));

    const p0 = [-0.22, 3.25, 3.75];
    const p1 = [0.00, 2.85, 3.35];
    const p2 = [-0.85, 3.75, 5.75];
    const p3 = [1.15, 4.45, 6.45];

    const l0 = [0.0, 0.00, 0.28];
    const l1 = [0.0, 0.02, 0.24];
    const l2 = [0.0, 0.52, 0.0];
    const l3 = [0.05, 0.50, 0.05];

    let pos, look, fov;
    if (t < 37.80) {
      pos = lerp3(p0, p1, u1);
      look = lerp3(l0, l1, u1);
      fov = lerp(41, 39, u1);
    } else if (t < 41.60) {
      pos = lerp3(p1, p2, u2);
      look = lerp3(l1, l2, u2);
      fov = lerp(39, 41, u2);
    } else {
      pos = lerp3(p2, p3, u3);
      look = lerp3(l2, l3, u3);
      fov = lerp(41, 42, u3);
    }

    return {
      pose: { pos, look, fov, roll: lerp(0.01, -0.015, u3) },
      callouts: [
        {
          worldPos: domeTopW,
          fixedPos: [545, 265],
          label: 'KEEP-OUT ZONE',
          sub: 'ACTIVE NUCLEAR PERIMETER',
          accent: '#f0b858',
          alpha: smooth(40.65, 41.15, t) * (1 - smooth(45.65, 45.90, t)),
          align: 'left',
          pulse: (t * 1.1) % 1,
        },
        {
          worldPos: iceClaimW,
          fixedPos: [76, 365],
          label: 'PRIME WATER ICE',
          sub: 'DE FACTO CLAIM · LOCKED',
          accent: '#68d0ff',
          alpha: smooth(42.35, 42.85, t) * (1 - smooth(45.65, 45.90, t)),
          align: 'left',
          pulse: ((t + 0.5) * 1.1) % 1,
        },
      ],
    };
  }

  return { scene, update };
}

/**
 * ============================================================================
 * WORLD 9 (45.95s -> 50.05s): DEEP SPACE CINEMA — NUCLEAR MARS SHIP "FREEDOM"
 * Words: "and NASA's already testing a nuclear-powered Mars ship called Freedom for 2028."
 * Real 2K NASA Mars Sphere + Real NASA CAD Deep Space 1 + Blazing Cyan Cherenkov Plume + "2028"!
 * ============================================================================
 */
export function buildScene9MarsFreedom(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x020307);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.35;

  scene.add(makeStarfield(2000, 26, 70));

  const sun = new T.DirectionalLight(0xfff2de, 3.1);
  sun.position.set(-12, 6.5, 8);
  scene.add(sun);

  const marsBounce = new T.DirectionalLight(0xd96838, 0.72);
  marsBounce.position.set(6, -6, 2);
  scene.add(marsBounce);

  const amb = new T.AmbientLight(0x141824, 0.25);
  scene.add(amb);

  // 1. Massive 2K NASA Mars Sphere curving majestically across the lower-right horizon!
  const MARS_R = 4.6;
  const marsGroup = new T.Group();
  marsGroup.position.set(1.85, -3.55, -5.2);
  const marsMesh = new T.Mesh(
    new T.SphereGeometry(MARS_R, 128, 96),
    new T.MeshStandardMaterial({
      map: assets.textures.marsColor,
      roughness: 0.90,
      metalness: 0.02,
      envMapIntensity: 0.12,
    })
  );
  marsGroup.add(marsMesh);

  // Dusty burnt-orange Martian atmospheric Fresnel rim!
  const marsRimMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uColor: { value: new T.Color(0xf0783c) },
      uSunDir: { value: new T.Vector3(-12, 6.5, 8).normalize() },
    },
    vertexShader: `
      varying vec3 vNormW; varying vec3 vViewW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormW = normalize(mat3(modelMatrix) * normal);
        vViewW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform vec3 uSunDir;
      varying vec3 vNormW; varying vec3 vViewW;
      void main() {
        float fres = pow(1.0 - max(dot(vNormW, vViewW), 0.0), 3.6);
        float sunSide = smoothstep(-0.25, 0.68, dot(vNormW, uSunDir));
        gl_FragColor = vec4(uColor, fres * (0.14 + 0.58 * sunSide));
      }
    `,
  });
  marsGroup.add(new T.Mesh(new T.SphereGeometry(MARS_R * 1.024, 64, 48), marsRimMat));
  scene.add(marsGroup);

  // 2. Real NASA CAD Deep Space 1 Spacecraft ("SR-1 FREEDOM") + Blazing Cyan Nuclear-Thermal Plume!
  const shipGroup = new T.Group();
  const ds1 = normalizeModel(assets.models.deepSpace1, 2.35, 'center', false);
  ds1.rotation.y = Math.PI * 0.42;
  shipGroup.add(ds1);

  // Glowing Cherenkov cyan-white nuclear-thermal plasma exhaust cone trailing cleanly aft (-X)
  const plasmaOuter = new T.Mesh(
    new T.ConeGeometry(0.28, 3.2, 24, 1, true),
    new T.MeshBasicMaterial({
      color: 0x3eb8ff,
      transparent: true,
      opacity: 0.65,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  plasmaOuter.rotation.z = -Math.PI / 2;
  plasmaOuter.position.set(-2.05, 0, 0);
  shipGroup.add(plasmaOuter);

  const plasmaCore = new T.Mesh(
    new T.ConeGeometry(0.11, 2.1, 18, 1, true),
    new T.MeshBasicMaterial({
      color: 0xe6f8ff,
      transparent: true,
      opacity: 0.94,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  plasmaCore.rotation.z = -Math.PI / 2;
  plasmaCore.position.set(-1.52, 0, 0);
  shipGroup.add(plasmaCore);

  const thrusterSprite = new T.Sprite(
    new T.SpriteMaterial({
      map: assets.textures.glowCyanTex,
      color: 0x6cd2ff,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  thrusterSprite.position.set(-0.62, 0, 0);
  thrusterSprite.scale.set(1.85, 1.85, 1);
  shipGroup.add(thrusterSprite);

  const shipLight = new T.PointLight(0x52c8ff, 8.5, 8.0, 1.6);
  shipLight.position.set(-0.85, 0.2, 0.5);
  shipGroup.add(shipLight);

  scene.add(shipGroup);

  // Clean architectural "2028" floating below top-left chapter whisper and well above Mars/Ship!
  const sign2028 = new T.Mesh(
    new T.PlaneGeometry(3.25, 1.20),
    new T.MeshBasicMaterial({
      map: createTypoPlaneTexture('2028', 'NUCLEAR-THERMAL · MARS', '#68d0ff'),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    })
  );
  sign2028.position.set(0.18, 2.62, -3.5);
  scene.add(sign2028);

  const shipAnchorW = new T.Vector3();

  function update(t) {
    const u = clamp01((t - 45.95) / 4.10);
    marsMesh.rotation.y = 0.85 + u * 0.22;

    // Ship sweeps dynamically across Martian orbit!
    shipGroup.position.set(lerp(-1.15, 0.72, easeInOutCubic(u)), lerp(0.55, 0.92, u), lerp(0.85, 0.15, u));
    shipGroup.rotation.set(0.12, lerp(-0.18, 0.12, u), 0.14);

    const flick = 0.90 + 0.10 * Math.sin(t * 52);
    plasmaOuter.scale.set(1, 0.92 + 0.22 * flick, 1);
    plasmaCore.scale.set(1, 0.94 + 0.16 * flick, 1);
    thrusterSprite.scale.setScalar(1.65 + 0.35 * flick);

    const pos = [lerp(-0.95, 0.65, u), lerp(1.15, 1.48, u), lerp(6.85, 6.25, u)];
    const look = [lerp(-0.15, 0.15, u), 0.72, -0.85];

    shipAnchorW.copy(shipGroup.position).add(new T.Vector3(0.25, 0.45, 0));

    return {
      pose: { pos, look, fov: 41, roll: lerp(-0.025, 0.02, u) },
      callouts: [
        {
          worldPos: shipAnchorW,
          fixedPos: [585, 655],
          label: 'SR-1 FREEDOM',
          sub: 'NUCLEAR MARS SHIP · 2028',
          accent: '#68d0ff',
          alpha: smooth(47.15, 47.65, t) * (1 - smooth(49.75, 50.00, t)),
          align: 'left',
          pulse: (t * 1.15) % 1,
        },
      ],
    };
  }

  return { scene, update };
}

/**
 * ============================================================================
 * WORLD 10 (50.05s -> 55.93s): FINALE — LONE SHADOWED FLAG -> THE LIGHTS TURN ON!
 * Words: "The new space race isn't about planting flags anymore.
 *         It's about who turns the lights on first."
 * Dramatic pull-back past a lone pale lunar flag in darkness -> AT 53.21s THE LR-1
 * REACTOR + GOLDEN POWER CONDUITS + 3 ARTEMIS HABITAT DOMES + APOLLO LANDER BLAZE TO LIFE!
 * ============================================================================
 */
export function buildScene10LightsOnFinale(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x020308);
  scene.fog = new T.FogExp2(0x020308, 0.026);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.05; // Pitch-black lunar night!

  scene.add(makeStarfield(2000, 28, 75));

  // Distant Blue Marble Earth hanging serenely high in the black lunar sky!
  const earth = new T.Mesh(
    new T.SphereGeometry(0.85, 48, 36),
    new T.MeshStandardMaterial({
      map: assets.textures.earthColor,
      roughness: 0.72,
      emissive: new T.Color(0x103264),
      emissiveIntensity: 0.55,
    })
  );
  earth.position.set(-2.35, 5.25, -15.5);
  scene.add(earth);

  // Charcoal Apollo Lunar South Pole Crater Rim Terrain
  const terrainGeo = new T.PlaneGeometry(42, 42, 160, 160);
  terrainGeo.rotateX(-Math.PI / 2);
  const pa = terrainGeo.attributes.position;
  function terrH(x, z) {
    let h = Math.sin(x * 0.42) * Math.cos(z * 0.40) * 0.14;
    if (z < -5.5) {
      const rz = clamp01((-5.5 - z) / 11.5);
      h += Math.pow(rz, 1.35) * 2.85 * (0.7 + 0.3 * Math.sin(x * 0.42 + 0.4));
    }
    // Flatten central outpost basin cleanly
    const dist = Math.hypot(x, z + 0.5);
    return h * smooth(2.6, 5.2, dist);
  }
  for (let i = 0; i < pa.count; i++) pa.setY(i, terrH(pa.getX(i), pa.getZ(i)));
  terrainGeo.computeVertexNormals();

  const terrain = new T.Mesh(
    terrainGeo,
    new T.MeshStandardMaterial({
      map: assets.textures.lunarRockDiff,
      normalMap: assets.textures.lunarRockNor,
      normalScale: new T.Vector2(1.15, 1.15),
      roughnessMap: assets.textures.lunarRockRough,
      color: new T.Color(0x98a2ae),
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.14,
    })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Subtle cold silver Earthshine rim so the lone flag & dark habitats read cleanly before ignition
  const earthShine = new T.DirectionalLight(0x527eb8, 0.55);
  earthShine.position.set(-8, 7, 9);
  scene.add(earthShine);

  const amb = new T.AmbientLight(0x0c1424, 0.18);
  scene.add(amb);

  // 1. LONE PALE METALLIC 3D LUNAR FLAG in far-left foreground (drifts cleanly out of the way for the Lights-On Finale!)
  const flagGroup = new T.Group();
  flagGroup.position.set(-2.35, 0.0, 3.25);
  flagGroup.scale.setScalar(0.82);
  flagGroup.rotation.y = 0.42;
  const poleMat = new T.MeshStandardMaterial({ color: 0xbac4d0, metalness: 0.85, roughness: 0.32 });
  const poleV = new T.Mesh(new T.CylinderGeometry(0.018, 0.022, 1.35, 10), poleMat);
  poleV.position.y = 0.675;
  poleV.castShadow = true;
  const poleH = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.72, 10), poleMat);
  poleH.rotation.z = Math.PI / 2;
  poleH.position.set(0.36, 1.32, 0);
  // Subtle rippled monochrome/silver archival fabric cloth
  const clothGeo = new T.PlaneGeometry(0.70, 0.44, 14, 6);
  const cpa = clothGeo.attributes.position;
  for (let i = 0; i < cpa.count; i++) {
    cpa.setZ(i, Math.sin(cpa.getX(i) * 9.5) * 0.025);
  }
  clothGeo.computeVertexNormals();
  const cloth = new T.Mesh(
    clothGeo,
    new T.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.75, metalness: 0.12, side: T.DoubleSide })
  );
  cloth.position.set(0.36, 1.09, 0);
  cloth.castShadow = true;
  flagGroup.add(poleV, poleH, cloth);
  scene.add(flagGroup);

  const flagRimLight = new T.PointLight(0x7ca6dc, 1.8, 3.2, 1.8);
  flagRimLight.position.set(-1.0, 1.35, 3.2);
  scene.add(flagRimLight);

  // 2. CENTER HERO: 3D LR-1 FISSION REACTOR (starts dormant -> IGNITES AT 53.21s!)
  const reactor = createLR1Reactor({ height: 2.25, emissiveInit: 0.06 });
  reactor.position.set(0.0, 0.0, -0.65);
  scene.add(reactor);

  const reactorLight = new T.PointLight(0xff9c30, 0.15, 18.0, 1.35);
  reactorLight.position.set(0.0, 1.55, -0.55);
  reactorLight.castShadow = true;
  reactorLight.shadow.mapSize.set(2048, 2048);
  reactorLight.shadow.bias = -0.0005;
  scene.add(reactorLight);

  const reactorHalo = new T.Sprite(
    new T.SpriteMaterial({
      map: assets.textures.glowWarmTex,
      color: 0xffb24c,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  reactorHalo.position.set(0.0, 1.10, -0.65);
  reactorHalo.scale.set(3.2, 3.2, 1);
  scene.add(reactorHalo);

  // 3. 3 SLEEK 3D ARTEMIS PRESSURIZED HABITAT DOMES + REAL NASA APOLLO LANDER + LUMINOUS POWER CONDUITS!
  const habPositions = [
    { x: -1.78, z: -0.95, ry: 0.55, sc: 1.02 },
    { x:  1.78, z: -0.82, ry: -0.52, sc: 1.05 },
    { x:  0.88, z:  0.85, ry: -0.35, sc: 0.88 },
  ];
  const habitats = [];
  const conduits = [];

  habPositions.forEach((hp, idx) => {
    const hab = createLunarHabitatDome(assets.textures.glowWarmTex);
    hab.position.set(hp.x, 0.0, hp.z);
    hab.rotation.y = hp.ry;
    hab.scale.setScalar(hp.sc);
    scene.add(hab);

    const hLight = new T.PointLight(0xffae44, 0, 5.2, 1.6);
    hLight.position.set(hp.x, 0.72, hp.z + 0.4);
    scene.add(hLight);
    habitats.push({ mesh: hab, light: hLight, delay: 0.18 + idx * 0.14 });

    // Glowing surface power conduit running from LR-1 base to each habitat!
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(0, 0.06, -0.65),
      new T.Vector3(hp.x * 0.5, 0.06, (hp.z - 0.65) * 0.5 + 0.25),
      new T.Vector3(hp.x, 0.06, hp.z)
    );
    const cGeo = new T.TubeGeometry(curve, 32, 0.022, 8, false);
    const cMat = new T.MeshBasicMaterial({
      color: 0xffc054,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const cTube = new T.Mesh(cGeo, cMat);
    cGeo.setDrawRange(0, 0);
    scene.add(cTube);
    conduits.push({ geo: cGeo, mat: cMat, total: cGeo.index.count, delay: 0.06 + idx * 0.10 });
  });

  // Real NASA CAD Apollo Lander resting near the outpost landing pad (illuminated when lights turn on!)
  const padLander = normalizeModel(assets.models.apolloLM, 1.15, 'bottom', true);
  padLander.position.set(-0.98, 0.0, 0.92);
  padLander.rotation.y = 0.65;
  scene.add(padLander);

  // Scattered photoscanned moon rocks framing the dark lunar ground
  [[-2.8, 1.6, 0.72, 0], [2.7, 1.4, 0.68, 1], [0.2, 2.5, 0.42, 0]].forEach(([rx, rz, sc, w]) => {
    const r = normalizeModel(w === 0 ? assets.models.moonRock1 : assets.models.moonRock2, sc, 'bottom', true);
    r.traverse((o) => { if (o.isMesh && o.material) { const m = o.material.clone(); m.color = new T.Color(0x88929e); o.material = m; } });
    r.position.set(rx, terrH(rx, rz) - 0.04, rz);
    scene.add(r);
  });

  const flagAnchorW = new T.Vector3(-2.05, 1.05, 3.25);
  const outpostAnchorW = new T.Vector3(0.0, 2.28, -0.65);

  function update(t) {
    // 53.18s: THE LIGHTS TURN ON!! Cascading reactor ignition -> power conduits -> all 3 Artemis habitats blaze golden!
    const igniteU = easeOutCubic(smooth(53.15, 53.65, t));
    const flick = 1.0 + 0.04 * Math.sin(t * 7.2);

    reactor.userData.coreGlowMat.emissiveIntensity = lerp(0.08, 3.6, igniteU) * flick;
    reactor.userData.pipeGlowMat.emissiveIntensity = lerp(0.04, 2.4, igniteU) * flick;
    reactor.userData.halo.rotation.z = t * 1.25;
    reactorLight.intensity = lerp(0.15, 28.0, igniteU) * flick;
    reactorHalo.material.opacity = igniteU * 0.56;

    conduits.forEach((c) => {
      const cu = easeOutCubic(smooth(53.18 + c.delay, 53.55 + c.delay, t));
      c.geo.setDrawRange(0, Math.floor(c.total * cu));
      c.mat.opacity = cu * 0.92;
    });

    habitats.forEach((h) => {
      const hu = easeOutCubic(smooth(53.25 + h.delay, 53.65 + h.delay, t));
      h.mesh.userData.winMat.emissiveIntensity = hu * 3.1;
      h.mesh.userData.beaconMat.opacity = hu * 0.95;
      h.mesh.userData.poolMat.opacity = hu * 0.52;
      h.light.intensity = hu * 5.2;
    });

    // Dramatic continuous IMAX finale camera:
    // 50.05 -> 52.80s: Tight moody dolly on the lone pale flag in cold silver darkness
    // 52.80 -> 55.93s: Sweeps cleanly RIGHT & UP so the flag clears left and the ENTIRE golden lunar city blazes unobstructed!
    const u1 = easeInOutCubic(clamp01((t - 50.05) / 2.75));
    const u2 = easeInOutCubic(clamp01((t - 52.80) / 3.05));

    const p0 = [-2.55, 1.25, 5.15];
    const p1 = [-0.55, 1.82, 5.85];
    const p2 = [0.55, 3.45, 8.95];

    const l0 = [-2.05, 0.78, 3.15];
    const l1 = [-0.15, 0.82, 0.35];
    const l2 = [0.05, 0.68, -0.35];

    let pos, look, fov;
    if (t < 52.80) {
      pos = lerp3(p0, p1, u1);
      look = lerp3(l0, l1, u1);
      fov = lerp(38, 41, u1);
    } else {
      pos = lerp3(p1, p2, u2);
      look = lerp3(l1, l2, u2);
      fov = lerp(41, 43, u2);
    }

    return {
      pose: { pos, look, fov, roll: lerp(-0.015, 0.006, u2) },
      callouts: [
        {
          worldPos: flagAnchorW,
          fixedPos: [540, 390],
          label: 'FLAGS · 1969',
          sub: 'SYMBOLIC VISIT',
          accent: '#8ca8c8',
          alpha: smooth(50.35, 50.75, t) * (1 - smooth(52.35, 52.75, t)),
          align: 'left',
          pulse: 0,
        },
        {
          worldPos: outpostAnchorW,
          fixedPos: [565, 295],
          label: 'LR-1 GRID · ONLINE',
          sub: 'PERMANENT LUNAR BASE',
          accent: '#f0b858',
          alpha: smooth(53.45, 53.95, t),
          align: 'left',
          pulse: (t * 1.1) % 1,
        },
      ],
    };
  }

  return { scene, update };
}
