import * as T from '/three.js';
import {
  normalizeModel,
  createLR1Reactor,
  createHologramLR1,
  createModernHouse,
  createRFPDocumentTexture,
  createStampTexture,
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
  let seed = 1337;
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
    const temp = rand();
    const b = 0.45 + rand() * 0.55;
    col[i * 3] = b * (temp > 0.7 ? 1.0 : 0.86);
    col[i * 3 + 1] = b * 0.92;
    col[i * 3 + 2] = b * (temp < 0.35 ? 1.0 : 0.88);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  const mat = new T.PointsMaterial({
    size: 0.16,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  return new T.Points(geo, mat);
}

/**
 * ============================================================================
 * SCENE 1 (0.00s -> 5.48s): REAL 3D NASA LRO MOON ORBIT -> LANDER DESCENT ->
 *                           SOUTH-POLE GEODESIC TERRITORY STANDOFF
 * Zero-occlusion layout: Earth upper-right, LRO high orbital arc upper-left,
 * trajectory trails cleanly BEHIND descending Apollo lander, domes centered
 * cleanly in upper-middle safe stage above bottom captions!
 * ============================================================================
 */
export function buildScene1Orbit(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x020408);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.22;

  const stars = makeStarfield(1900, 26, 65);
  scene.add(stars);

  const sun = new T.DirectionalLight(0xfff4e2, 2.85);
  sun.position.set(13.5, 4.2, 2.2);
  scene.add(sun);

  const earthFill = new T.DirectionalLight(0x4b78bc, 0.38);
  earthFill.position.set(-10, 4, 4);
  scene.add(earthFill);

  const amb = new T.AmbientLight(0x0b101a, 0.25);
  scene.add(amb);

  // 1. Displaced Real NASA LRO 3D Moon Sphere
  const MOON_R = 2.65;
  const moonGroup = new T.Group();
  const moonGeo = new T.SphereGeometry(MOON_R, 160, 120);
  const moonMat = new T.MeshStandardMaterial({
    map: assets.textures.moonColor,
    color: new T.Color(0x9098a4),
    bumpMap: assets.textures.moonDisp,
    bumpScale: 0.145,
    displacementMap: assets.textures.moonDisp,
    displacementScale: 0.055,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.06,
  });
  const moonMesh = new T.Mesh(moonGeo, moonMat);
  moonMesh.rotation.y = 1.65;
  moonGroup.add(moonMesh);

  const rimMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.FrontSide,
    uniforms: {
      uColor: { value: new T.Color(0x88b4e6) },
      uSunDir: { value: new T.Vector3(13.5, 4.2, 2.2).normalize() },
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
        float fres = pow(1.0 - max(dot(vNormW, vViewW), 0.0), 4.2);
        float sunSide = smoothstep(-0.15, 0.72, dot(vNormW, uSunDir));
        gl_FragColor = vec4(uColor, fres * (0.08 + 0.44 * sunSide));
      }
    `,
  });
  moonGroup.add(new T.Mesh(new T.SphereGeometry(MOON_R * 1.016, 64, 48), rimMat));
  scene.add(moonGroup);

  // 2. Distant Blue Marble Earth gracefully framed in UPPER-RIGHT deep space (zero overlap!)
  const earth = new T.Mesh(
    new T.SphereGeometry(0.92, 48, 36),
    new T.MeshStandardMaterial({
      map: assets.textures.earthColor,
      roughness: 0.72,
      metalness: 0.06,
      emissive: new T.Color(0x103060),
      emissiveIntensity: 0.48,
    })
  );
  earth.position.set(2.55, 4.65, -8.2);
  earth.rotation.y = -1.25;
  scene.add(earth);

  // 3. Real NASA CAD LRO Orbiter cruising in a CLEAN HIGH ORBITAL CORRIDOR well above the Moon!
  const lroModel = normalizeModel(assets.models.lro, 0.62, 'center', false);
  scene.add(lroModel);

  // 4. Real NASA CAD Apollo Lunar Module descending cleanly with a TRAILING golden ribbon!
  const landingSite = new T.Vector3(-0.32, 1.25, 2.30).normalize().multiplyScalar(MOON_R + 0.03);
  const trajPoints = [
    new T.Vector3(-2.75, 3.05, 3.20),
    new T.Vector3(-1.62, 2.28, 2.95),
    new T.Vector3(-0.82, 1.72, 2.64),
    landingSite.clone().multiplyScalar(1.01),
  ];
  const trajCurve = new T.CatmullRomCurve3(trajPoints);
  const trajGeo = new T.TubeGeometry(trajCurve, 72, 0.014, 8, false);
  const trajTotalIdx = trajGeo.index.count;
  const trajMat = new T.MeshBasicMaterial({
    color: 0xffbc4c,
    transparent: true,
    opacity: 0.90,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const trajTube = new T.Mesh(trajGeo, trajMat);
  scene.add(trajTube);

  const landerGroup = new T.Group();
  const apolloModel = normalizeModel(assets.models.apolloLM, 0.42, 'bottom', false);
  landerGroup.add(apolloModel);

  // Soft tapering additive glow sprite under the lander nozzle (zero flat hard cone bottom!)
  const plumeSprite = new T.Sprite(
    new T.SpriteMaterial({
      map: assets.textures.glowWarmTex,
      color: 0xffc462,
      transparent: true,
      opacity: 0.9,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  plumeSprite.position.y = -0.14;
  plumeSprite.scale.set(0.52, 0.68, 1);
  landerGroup.add(plumeSprite);

  const landerLight = new T.PointLight(0xffb448, 3.0, 3.4, 1.8);
  landerLight.position.y = -0.12;
  landerGroup.add(landerLight);
  scene.add(landerGroup);

  // 5. Touchdown shockwave rings anchored tangent to the lunar surface
  const surfaceNormal = landingSite.clone().normalize();
  const siteGroup = new T.Group();
  siteGroup.position.copy(landingSite);
  siteGroup.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), surfaceNormal);
  scene.add(siteGroup);

  const shockRings = [];
  for (let i = 0; i < 2; i++) {
    const rMat = new T.MeshBasicMaterial({
      color: 0xffbe52,
      transparent: true,
      opacity: 0,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const ring = new T.Mesh(new T.RingGeometry(0.84, 1.0, 64), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    siteGroup.add(ring);
    shockRings.push({ mesh: ring, mat: rMat });
  }

  // 6. TWO INTERSECTING 3D HOLOGRAPHIC GEODESIC TERRITORY DOMES
  // U.S. dome centered DIRECTLY over the landed Apollo module; CN-RU dome cleanly offset upper-right!
  function buildDome(colorHex, posLocal) {
    const dg = new T.Group();
    dg.position.copy(posLocal);

    const shellMat = new T.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.22,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const wireMat = new T.MeshBasicMaterial({
      color: colorHex,
      wireframe: true,
      transparent: true,
      opacity: 0.64,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const baseMat = new T.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.94,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    });

    const hemiGeo = new T.SphereGeometry(0.54, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const shell = new T.Mesh(hemiGeo, shellMat);
    const wire = new T.Mesh(hemiGeo, wireMat);
    const baseRing = new T.Mesh(new T.RingGeometry(0.50, 0.555, 64), baseMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.015;

    const spire = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.62, 10), baseMat);
    spire.position.y = 0.31;

    dg.add(shell, wire, baseRing, spire);
    dg.scale.setScalar(0.001);
    return dg;
  }

  const domeUS = buildDome(0xffb43b, new T.Vector3(0.0, 0.0, 0.0));
  const domeCN = buildDome(0xe63529, new T.Vector3(0.76, 0.0, -0.18));
  siteGroup.add(domeUS, domeCN);

  const usGlow = new T.PointLight(0xffb43b, 0, 3.0, 1.8);
  usGlow.position.set(0.0, 0.38, 0.0);
  const cnGlow = new T.PointLight(0xe63529, 0, 3.0, 1.8);
  cnGlow.position.set(0.76, 0.38, -0.18);
  siteGroup.add(usGlow, cnGlow);

  const usAnchorW = new T.Vector3();
  const cnAnchorW = new T.Vector3();
  const landerAnchorW = new T.Vector3();

  function update(t) {
    moonMesh.rotation.y = 1.65 + t * 0.032;
    earth.rotation.y = -1.25 + t * 0.04;
    stars.rotation.y = t * 0.006;

    // LRO orbiter sweeps cleanly across the UPPER SKY well clear of the Moon, Earth, and Apollo lander!
    const lroU = clamp01(t / 3.0);
    lroModel.position.set(
      lerp(-2.3, 1.6, lroU),
      lerp(3.85, 3.35, lroU) + Math.sin(t * 2.2) * 0.05,
      lerp(4.4, 2.8, lroU)
    );
    lroModel.rotation.set(0.22 + t * 0.14, 0.55 - t * 0.25, -0.14);
    lroModel.visible = t < 3.15;

    // Lander descends gracefully along golden curve; ribbon TRAILS strictly behind lander!
    const descU = easeOutCubic(clamp01(t / 2.08));
    const lp = trajCurve.getPoint(descU);
    landerGroup.position.copy(lp);
    const localUp = lp.clone().normalize();
    landerGroup.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), localUp);
    landerGroup.rotateY(t * 0.32);

    trajGeo.setDrawRange(0, Math.floor(trajTotalIdx * descU));
    trajMat.opacity = 0.88 * (1.0 - smooth(2.85, 3.45, t));
    trajTube.visible = trajMat.opacity > 0.01 && descU > 0.01;

    const burn = (1.0 - smooth(1.90, 2.38, t)) * (0.82 + 0.18 * Math.sin(t * 48));
    plumeSprite.visible = burn > 0.02;
    plumeSprite.scale.set(0.45 + 0.18 * burn, 0.58 + 0.28 * burn, 1);
    plumeSprite.material.opacity = 0.92 * burn;
    landerLight.intensity = 3.0 * burn + 0.8 * smooth(1.9, 2.5, t);

    shockRings.forEach((sr, idx) => {
      const dt = t - (2.00 + idx * 0.28);
      if (dt > 0 && dt < 1.45) {
        const u = dt / 1.45;
        sr.mesh.scale.setScalar(0.12 + easeOutCubic(u) * 1.38);
        sr.mat.opacity = (1 - u) * 0.88;
        sr.mesh.visible = true;
      } else {
        sr.mesh.visible = false;
      }
    });

    const usRise = easeOutCubic(smooth(3.15, 3.80, t));
    const cnRise = easeOutCubic(smooth(3.55, 4.20, t));
    domeUS.scale.setScalar(Math.max(0.001, usRise));
    domeCN.scale.setScalar(Math.max(0.001, cnRise));
    domeUS.rotation.y = t * 0.30;
    domeCN.rotation.y = -t * 0.26;
    usGlow.intensity = usRise * 3.8;
    cnGlow.intensity = cnRise * 4.4;

    // Camera cleanly frames Moon + Earth + LRO + Apollo, then swoops to place BOTH intersecting domes
    // gracefully in the middle-upper band (well above bottom captions at y=1365!)
    const u1 = easeInOutCubic(clamp01(t / 2.95));
    const u2 = easeInOutCubic(clamp01((t - 2.95) / 2.35));

    const posA = [-1.45, 2.35, 10.8];
    const posB = [-0.45, 2.05, 7.65];
    const posC = [0.22, 1.95, 5.75];

    const lookA = [-0.15, 0.65, 0.0];
    const lookB = [-0.08, 1.05, 1.75];
    const lookC = [0.18, 0.98, 2.15];

    let pos, look, fov;
    if (t < 2.95) {
      pos = lerp3(posA, posB, u1);
      look = lerp3(lookA, lookB, u1);
      fov = lerp(42, 39, u1);
    } else {
      pos = lerp3(posB, posC, u2);
      look = lerp3(lookB, lookC, u2);
      fov = lerp(39, 38, u2);
    }

    const whipOut = smooth(5.22, 5.55, t);
    pos[0] += whipOut * 1.4;
    pos[1] -= whipOut * 0.9;

    siteGroup.updateMatrixWorld(true);
    usAnchorW.set(0.0, 0.56, 0.0).applyMatrix4(siteGroup.matrixWorld);
    cnAnchorW.set(0.76, 0.56, -0.18).applyMatrix4(siteGroup.matrixWorld);
    landerAnchorW.copy(landerGroup.position).add(new T.Vector3(0, 0.36, 0));

    return {
      pose: { pos, look, fov, roll: lerp(-0.025, 0.025, u2) },
      callouts: [
        {
          worldPos: landerAnchorW,
          fixedPos: [640, 480],
          label: 'SOUTH POLE',
          sub: 'NASA FSP SITE',
          accent: '#f0b858',
          alpha: smooth(1.65, 2.15, t) * (1 - smooth(2.95, 3.30, t)),
          align: 'left',
          pulse: (t * 0.9) % 1,
        },
        {
          worldPos: usAnchorW,
          fixedPos: [84, 340],
          label: 'U.S. · LR-1',
          sub: '2030 KEEP-OUT ZONE',
          accent: '#f0b858',
          alpha: smooth(3.45, 3.85, t) * (1 - smooth(5.18, 5.42, t)),
          align: 'left',
          pulse: (t * 1.1) % 1,
        },
        {
          worldPos: cnAnchorW,
          fixedPos: [615, 395],
          label: 'CN–RU · ILRS',
          sub: '2036 RIVAL CLAIM',
          accent: '#e04a3d',
          alpha: smooth(3.85, 4.25, t) * (1 - smooth(5.18, 5.42, t)),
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
 * SCENE 2 (5.48s -> 9.35s): WARM-LIT 3D DARK WALNUT BRIEFING DESK
 * Gracefully composed tabletop: Poly Haven Desk Lamp fully framed upper-left,
 * Brass Magnifying Glass upper-right, crisp NASA RFP centered above dark walnut
 * caption band, ZERO fake cone triangle, clean rising wireframe hologram!
 * ============================================================================
 */
export function buildScene2Desk(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x060505);
  scene.fog = new T.FogExp2(0x060505, 0.082);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.48;

  // 1. Real 2K PBR Dark Walnut Mahogany Desk Surface
  const deskMat = new T.MeshStandardMaterial({
    map: assets.textures.woodDiff,
    normalMap: assets.textures.woodNor,
    normalScale: new T.Vector2(0.75, 0.75),
    roughnessMap: assets.textures.woodRough,
    roughness: 0.46,
    metalness: 0.08,
    color: new T.Color(0x6b4b35),
    envMapIntensity: 0.85,
  });
  const desk = new T.Mesh(new T.BoxGeometry(12, 0.25, 9), deskMat);
  desk.position.set(0, -0.125, 0);
  desk.receiveShadow = true;
  scene.add(desk);

  // 2. Real Poly Haven CC0 3D Articulated Desk Lamp — gracefully framed in upper-left!
  const lamp = normalizeModel(assets.models.deskLamp, 1.92, 'bottom', true);
  lamp.position.set(-1.02, 0, -0.82);
  lamp.rotation.y = 0.72;
  scene.add(lamp);

  // Soft warm tungsten SpotLight (penumbra 0.82 — ZERO fake geometric cone triangle!)
  const lampSpot = new T.SpotLight(0xffcb82, 9.2, 11.0, Math.PI * 0.40, 0.82, 1.32);
  lampSpot.position.set(-0.55, 2.05, -0.45);
  lampSpot.target.position.set(0.14, 0.0, 0.05);
  lampSpot.castShadow = true;
  lampSpot.shadow.mapSize.set(2048, 2048);
  lampSpot.shadow.bias = -0.0004;
  scene.add(lampSpot, lampSpot.target);

  // Subtle warm bulb glow sprite tucked under lamp shade for real tactile warmth
  const lampGlow = new T.Sprite(
    new T.SpriteMaterial({
      map: assets.textures.glowWarmTex,
      color: 0xffd288,
      transparent: true,
      opacity: 0.55,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  lampGlow.position.set(-0.58, 1.38, -0.45);
  lampGlow.scale.set(1.15, 1.15, 1);
  scene.add(lampGlow);

  const rimLight = new T.DirectionalLight(0x7ca2d6, 0.78);
  rimLight.position.set(3.8, 2.8, -3.0);
  scene.add(rimLight);

  const amb = new T.AmbientLight(0x261d16, 0.36);
  scene.add(amb);

  // Floating golden dust motes drifting softly in the tungsten warmth
  const dustN = 75;
  const dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    dustPos[i * 3] = (Math.sin(i * 19.3) * 0.5) * 2.8;
    dustPos[i * 3 + 1] = 0.25 + ((i * 0.618) % 1) * 1.85;
    dustPos[i * 3 + 2] = (Math.cos(i * 31.7) * 0.5) * 2.0;
  }
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute('position', new T.BufferAttribute(dustPos, 3));
  const dustPoints = new T.Points(
    dustGeo,
    new T.PointsMaterial({
      color: 0xffe0a6,
      size: 0.020,
      transparent: true,
      opacity: 0.48,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(dustPoints);

  // 3. Real Poly Haven CC0 3D Brass Magnifying Glass (resting naturally flat on walnut wood!) & Clipboard
  const magGlass = normalizeModel(assets.models.magGlass, 0.78, 'center', true);
  magGlass.position.set(1.04, 0.08, -0.62);
  magGlass.rotation.set(Math.PI / 2, 0.0, 0.58);
  scene.add(magGlass);

  const clip = normalizeModel(assets.models.clipboard, 1.18, 'bottom', true);
  clip.position.set(-1.38, 0.0, 0.52);
  clip.rotation.y = 0.24;
  scene.add(clip);

  // 4. Physical 3D Printed NASA Solicitation Dossier (centered cleanly above bottom caption band!)
  const dossierGroup = new T.Group();
  dossierGroup.position.set(0.08, 0.0, 0.02);
  dossierGroup.rotation.y = -0.04;
  scene.add(dossierGroup);

  const paperSubMat = new T.MeshStandardMaterial({
    color: 0xc8beaa,
    roughness: 0.88,
    metalness: 0.0,
  });
  for (let i = 0; i < 3; i++) {
    const sub = new T.Mesh(new T.BoxGeometry(2.04, 0.014, 1.38), paperSubMat);
    sub.position.y = 0.007 + i * 0.015;
    sub.rotation.y = (i - 1) * 0.028;
    sub.castShadow = true;
    sub.receiveShadow = true;
    dossierGroup.add(sub);
  }

  const rfpTex = createRFPDocumentTexture();
  const topPaper = new T.Mesh(
    new T.PlaneGeometry(2.02, 1.36),
    new T.MeshStandardMaterial({
      map: rfpTex,
      color: new T.Color(0xdad2c2),
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.20,
    })
  );
  topPaper.rotation.x = -Math.PI / 2;
  topPaper.position.y = 0.054;
  topPaper.receiveShadow = true;
  dossierGroup.add(topPaper);

  // Red Archival Stamp ("RFP · OPEN") slamming onto the left of the dossier at 6.83s
  const stampTex = createStampTexture();
  const stampMesh = new T.Mesh(
    new T.PlaneGeometry(0.60, 0.21),
    new T.MeshBasicMaterial({
      map: stampTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  stampMesh.rotation.x = -Math.PI / 2;
  stampMesh.rotation.z = 0.12;
  stampMesh.position.set(-0.46, 0.060, -0.14);
  dossierGroup.add(stampMesh);

  // 5. RISING 3D GOLDEN WIREFRAME HOLOGRAPHIC LR-1 REACTOR (rising cleanly out of FIG 1.4!)
  const holo = createHologramLR1();
  holo.position.set(0.32, 0.056, 0.10);
  dossierGroup.add(holo);

  const holoLight = new T.PointLight(0xf4a83c, 0, 3.6, 1.8);
  holoLight.position.set(0.32, 0.70, 0.10);
  dossierGroup.add(holoLight);

  const holoAnchorW = new T.Vector3();

  function update(t) {
    dustPoints.position.y = Math.sin(t * 0.65) * 0.05;
    dustPoints.rotation.y = t * 0.04;

    const stampU = smooth(6.78, 6.96, t);
    stampMesh.material.opacity = stampU * 0.94;
    stampMesh.scale.setScalar(lerp(1.52, 1.0, easeOutCubic(stampU)));

    const holoU = easeOutCubic(smooth(7.22, 8.08, t));
    holo.visible = holoU > 0.005;
    holo.scale.set(
      lerp(0.50, 0.96, holoU),
      Math.max(0.001, holoU * 0.96),
      lerp(0.50, 0.96, holoU)
    );
    holo.userData.body.rotation.y = (t - 7.22) * 0.92;
    holo.userData.ring1.rotation.z = t * 1.3;
    holo.userData.ring2.rotation.z = -t * 0.95;
    holoLight.intensity = holoU * 2.4 * (0.94 + 0.06 * Math.sin(t * 16));

    // Graceful wider desk camera framing Lamp (top-left) + Magnifying Glass (top-right) + Full Dossier
    // while leaving dark walnut wood cleanly below the paper for bottom captions!
    const uA = easeInOutCubic(clamp01((t - 5.45) / 1.80));
    const uB = easeInOutCubic(clamp01((t - 7.25) / 2.05));

    const pos1 = [-0.42, 3.25, 3.95];
    const pos2 = [-0.10, 2.55, 3.55];
    const pos3 = [0.42, 1.72, 2.85];

    const look1 = [-0.04, -0.05, 0.18];
    const look2 = [0.08, 0.02, 0.22];
    const look3 = [0.26, 0.34, 0.18];

    let pos, look, fov;
    if (t < 7.25) {
      pos = lerp3(pos1, pos2, uA);
      look = lerp3(look1, look2, uA);
      fov = lerp(42, 41, uA);
    } else {
      pos = lerp3(pos2, pos3, uB);
      look = lerp3(look2, look3, uB);
      fov = lerp(41, 39, uB);
    }

    const pushIn = smooth(9.08, 9.45, t);
    pos = lerp3(pos, [0.38, 0.62, 0.95], pushIn);

    dossierGroup.updateMatrixWorld(true);
    holoAnchorW.set(0.32, 0.92, 0.10).applyMatrix4(dossierGroup.matrixWorld);

    return {
      pose: { pos, look, fov, roll: lerp(0.015, -0.015, uB) },
      callouts: [
        {
          worldPos: holoAnchorW,
          fixedPos: [625, 290],
          label: 'LR-1 BLUEPRINT',
          sub: '20 kWe · FISSION CORE',
          accent: '#f0b858',
          alpha: smooth(7.65, 8.10, t) * (1 - smooth(8.98, 9.25, t)),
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
 * SCENE 3 (9.35s -> 13.52s): GLOSSY 3D OBSIDIAN PERSPECTIVE GRID STUDIO
 * Zero-occlusion composition: Reactor + 10 Houses framed cleanly ABOVE bottom
 * captions; LR-1 & YEAR 5 badges anchored cleanly in pure black studio sky!
 * ============================================================================
 */
export function buildScene3Studio(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x04060a);
  scene.fog = new T.FogExp2(0x04060a, 0.052);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.85;

  const key = new T.SpotLight(0xfff1dc, 24, 24, Math.PI * 0.38, 0.62, 1.25);
  key.position.set(3.4, 7.8, 5.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  scene.add(key);

  const coolRim = new T.DirectionalLight(0x7ca6dc, 1.35);
  coolRim.position.set(-5.5, 4.2, -4.5);
  scene.add(coolRim);

  const amb = new T.AmbientLight(0x141a26, 0.42);
  scene.add(amb);

  // 1. Glossy Dark Obsidian Architectural Perspective Grid Floor
  const gridTex = createObsidianGridTexture();
  const floor = new T.Mesh(
    new T.PlaneGeometry(42, 42),
    new T.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.22,
      metalness: 0.72,
      envMapIntensity: 1.35,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // 2. Beveled Obsidian Hero Pedestal + Glowing Amber Rim
  const ped = new T.Mesh(
    new T.CylinderGeometry(0.92, 1.06, 0.22, 48),
    new T.MeshStandardMaterial({
      color: 0x0f1218,
      roughness: 0.20,
      metalness: 0.82,
      envMapIntensity: 1.4,
    })
  );
  ped.position.y = 0.11;
  ped.castShadow = true;
  ped.receiveShadow = true;
  scene.add(ped);

  const pedRim = new T.Mesh(
    new T.TorusGeometry(0.93, 0.014, 10, 64),
    new T.MeshBasicMaterial({ color: 0xf0b24c })
  );
  pedRim.rotation.x = Math.PI / 2;
  pedRim.position.y = 0.22;
  scene.add(pedRim);

  // 3. Hero Machined 3D LR-1 Fission Reactor on the Pedestal
  const reactor = createLR1Reactor({ height: 2.35, emissiveInit: 1.9 });
  reactor.position.y = 0.22;
  scene.add(reactor);

  const coreLight = new T.PointLight(0xffa438, 6.4, 9.5, 1.55);
  coreLight.position.set(0, 1.25, 0);
  scene.add(coreLight);

  // 4. ALL 10 Sleek Modern Glass Houses arranged cleanly in a compact sculptural horseshoe!
  const houses = [];
  const arcs = [];
  const houseConfigs = [
    // Inner arc (4 houses)
    { x: -1.24, z: 1.48, ry: -0.48 },
    { x: -0.44, z: 1.76, ry: -0.16 },
    { x:  0.44, z: 1.76, ry:  0.16 },
    { x:  1.24, z: 1.48, ry:  0.48 },
    // Outer arc (6 houses)
    { x: -1.62, z: 2.22, ry: -0.54 },
    { x: -0.98, z: 2.58, ry: -0.28 },
    { x: -0.34, z: 2.74, ry: -0.08 },
    { x:  0.34, z: 2.74, ry:  0.08 },
    { x:  0.98, z: 2.58, ry:  0.28 },
    { x:  1.62, z: 2.22, ry:  0.54 },
  ];

  const arcMatBase = new T.MeshBasicMaterial({
    color: 0xf6bc5c,
    transparent: true,
    opacity: 0.88,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });

  houseConfigs.forEach((cfg, idx) => {
    const h = createModernHouse(assets.textures.glowWarmTex);
    h.scale.setScalar(0.80);
    h.position.set(cfg.x, -0.5, cfg.z);
    h.rotation.y = cfg.ry + Math.PI;
    scene.add(h);
    houses.push({ mesh: h, x: cfg.x, z: cfg.z, idx });

    const p0 = new T.Vector3(0, 1.18, 0);
    const p1 = new T.Vector3(cfg.x * 0.35, 1.48 + (idx % 2) * 0.20, cfg.z * 0.32);
    const p2 = new T.Vector3(cfg.x * 0.76, 0.74, cfg.z * 0.76);
    const p3 = new T.Vector3(cfg.x, 0.20, cfg.z);
    const curve = new T.CubicBezierCurve3(p0, p1, p2, p3);
    const tubeGeo = new T.TubeGeometry(curve, 36, 0.011, 6, false);
    const mat = arcMatBase.clone();
    const tube = new T.Mesh(tubeGeo, mat);
    tubeGeo.setDrawRange(0, 0);
    scene.add(tube);

    const bead = new T.Mesh(
      new T.SphereGeometry(0.040, 12, 12),
      new T.MeshBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0 })
    );
    scene.add(bead);
    arcs.push({ tube, geo: tubeGeo, mat, curve, bead, totalIdx: tubeGeo.index.count });
  });

  // Floor-etched architectural typography ("20 kW · 10 HOMES") cleanly visible below houses & clear of captions!
  const floorLabelTex = createTypoPlaneTexture('20 kW', 'CONTINUOUS · 10 HOMES', '#f0b858');
  const floorLabel = new T.Mesh(
    new T.PlaneGeometry(1.82, 0.68),
    new T.MeshBasicMaterial({
      map: floorLabelTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  floorLabel.rotation.x = -Math.PI / 2;
  floorLabel.position.set(0, 0.014, 3.65);
  scene.add(floorLabel);

  // 5. 5 CONCENTRIC GLOWING GOLDEN 3D ORBITAL RINGS + REAL NASA BLUE MARBLE EARTH
  const orbitGroup = new T.Group();
  orbitGroup.position.y = 1.28;
  scene.add(orbitGroup);

  const orbitRings = [];
  for (let i = 0; i < 5; i++) {
    const rad = 1.38 + i * 0.25;
    const mat = new T.MeshBasicMaterial({
      color: i === 4 ? 0xffe09c : 0xe8a43e,
      transparent: true,
      opacity: 0,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new T.Mesh(new T.TorusGeometry(rad, 0.012, 10, 96), mat);
    ring.rotation.x = Math.PI / 2;
    orbitGroup.add(ring);
    orbitRings.push({ ring, mat, rad });
  }

  const miniEarth = new T.Mesh(
    new T.SphereGeometry(0.24, 32, 24),
    new T.MeshStandardMaterial({
      map: assets.textures.earthColor,
      roughness: 0.55,
      metalness: 0.1,
      emissive: new T.Color(0x16447a),
      emissiveIntensity: 0.65,
    })
  );
  orbitGroup.add(miniEarth);

  const earthTrail = new T.PointLight(0x66aaff, 2.2, 3.5, 2);
  miniEarth.add(earthTrail);

  const reactorTopW = new T.Vector3(0, 2.52, 0);
  const orbitOuterW = new T.Vector3(1.68, 1.32, -0.85);

  function update(t) {
    reactor.rotation.y = (t - 9.35) * 0.28;
    reactor.userData.halo.rotation.z = t * 1.4;
    const pulse = 1.75 + 0.35 * Math.sin(t * 5.2);
    reactor.userData.coreGlowMat.emissiveIntensity = pulse;
    reactor.userData.pipeGlowMat.emissiveIntensity = pulse * 0.72;
    coreLight.intensity = 5.8 + 1.0 * Math.sin(t * 5.2);

    const housesOut = smooth(11.32, 11.75, t);
    houses.forEach((h, idx) => {
      const stagger = idx * 0.052;
      const rise = easeOutCubic(smooth(9.55 + stagger, 9.95 + stagger, t)) * (1 - housesOut);
      h.mesh.position.y = lerp(-0.46, 0.0, rise);
      h.mesh.visible = rise > 0.01;

      const arcStart = 9.68 + idx * 0.072;
      const arcProg = easeOutCubic(smooth(arcStart, arcStart + 0.32, t));
      const arcFade = 1 - smooth(11.22, 11.62, t);
      const a = arcs[idx];
      a.geo.setDrawRange(0, Math.floor(a.totalIdx * arcProg));
      a.mat.opacity = 0.85 * arcFade;
      a.tube.visible = arcProg > 0.01 && arcFade > 0.01;

      if (arcProg > 0.02 && arcProg < 0.98 && arcFade > 0.05) {
        a.bead.visible = true;
        a.bead.position.copy(a.curve.getPoint(arcProg));
        a.bead.material.opacity = arcFade;
      } else {
        a.bead.visible = false;
      }

      const lit = smooth(arcStart + 0.20, arcStart + 0.36, t) * (1 - housesOut);
      h.mesh.userData.winMat.emissiveIntensity = lit * 2.9;
      h.mesh.userData.poolMat.opacity = lit * 0.50;
    });

    floorLabel.material.opacity = smooth(9.92, 10.38, t) * (1 - smooth(11.25, 11.62, t)) * 0.92;

    const orbVis = smooth(11.45, 11.88, t);
    orbitGroup.visible = orbVis > 0.01;
    const revProg = clamp01((t - 11.55) / 1.75);
    const yearsDone = revProg * 5.0;

    orbitRings.forEach((or, i) => {
      const litRing = smooth(i * 0.85, i * 0.85 + 0.45, yearsDone);
      or.ring.scale.setScalar(lerp(0.65, 1.0, easeOutCubic(orbVis)));
      or.mat.opacity = orbVis * (0.14 + 0.72 * litRing);
    });

    const earthAngle = revProg * Math.PI * 2 * 3.0 - Math.PI * 0.35;
    const activeRad = lerp(1.38, 2.38, revProg);
    miniEarth.position.set(Math.cos(earthAngle) * activeRad, 0, Math.sin(earthAngle) * activeRad);
    miniEarth.rotation.y = t * 2.4;
    miniEarth.scale.setScalar(Math.max(0.001, orbVis));

    // Camera cleanly elevated & slightly lower lookY so reactor + 10 houses sit gracefully ABOVE bottom captions!
    const uA = easeInOutCubic(clamp01((t - 9.35) / 1.85));
    const uB = easeInOutCubic(clamp01((t - 11.35) / 1.90));

    const p0 = [0.22, 1.85, 4.45];
    const p1 = [-0.72, 3.85, 8.25];
    const p2 = [1.85, 4.75, 6.95];

    const l0 = [0, 0.95, 0.15];
    const l1 = [0, 0.48, 1.45];
    const l2 = [0, 0.88, 0.10];

    let pos, look, fov;
    if (t < 11.35) {
      pos = lerp3(p0, p1, uA);
      look = lerp3(l0, l1, uA);
      fov = lerp(40, 42, uA);
    } else {
      pos = lerp3(p1, p2, uB);
      look = lerp3(l1, l2, uB);
      fov = lerp(42, 41, uB);
    }

    const whipUp = smooth(13.30, 13.62, t);
    look[1] += whipUp * 4.5;

    const yrCount = Math.min(5, Math.max(1, Math.ceil(yearsDone + 0.05)));

    return {
      pose: { pos, look, fov, roll: lerp(-0.015, 0.015, uB) },
      callouts: [
        {
          worldPos: reactorTopW,
          fixedPos: [560, 148],
          allowTop: true,
          label: 'LR-1 FISSION',
          sub: '20 kWe · COMPACT CORE',
          accent: '#f0b858',
          alpha: smooth(9.65, 10.05, t) * (1 - smooth(11.20, 11.55, t)),
          align: 'left',
          pulse: (t * 1.1) % 1,
        },
        {
          worldPos: orbitOuterW,
          fixedPos: [555, 152],
          allowTop: true,
          label: `YEAR ${yrCount} / 5`,
          sub: 'AUTONOMOUS · ZERO REFUELING',
          accent: '#f0b858',
          alpha: smooth(11.65, 12.05, t) * (1 - smooth(13.22, 13.48, t)),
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
 * SCENE 4A (13.52s -> 15.12s): REAL NASA CAD SATURN V NIGHT LAUNCH PAST "2030"
 * Clean vertical sky separation: Saturn V nose NEVER pierces "2030" text!
 * ============================================================================
 */
export function buildScene4Launch(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x03050a);
  scene.fog = new T.FogExp2(0x04070e, 0.036);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.65;

  scene.add(makeStarfield(1600, 22, 60));

  const moonRim = new T.DirectionalLight(0x88b4ec, 1.75);
  moonRim.position.set(-6, 8, 5);
  scene.add(moonRim);

  const amb = new T.AmbientLight(0x141d2e, 0.45);
  scene.add(amb);

  // Real NASA CAD Saturn V Rocket
  const rocketGroup = new T.Group();
  const saturn = normalizeModel(assets.models.saturnV, 3.85, 'bottom', false);
  rocketGroup.add(saturn);

  const plumeOuter = new T.Mesh(
    new T.ConeGeometry(0.40, 3.6, 24, 1, true),
    new T.MeshBasicMaterial({
      color: 0xff8a22,
      transparent: true,
      opacity: 0.72,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  plumeOuter.position.y = -1.75;
  rocketGroup.add(plumeOuter);

  const plumeCore = new T.Mesh(
    new T.ConeGeometry(0.18, 2.4, 20, 1, true),
    new T.MeshBasicMaterial({
      color: 0xfff6dc,
      transparent: true,
      opacity: 0.94,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  plumeCore.position.y = -1.15;
  rocketGroup.add(plumeCore);

  const nozzleHalo = new T.Sprite(
    new T.SpriteMaterial({
      map: assets.textures.glowWarmTex,
      color: 0xffb858,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  nozzleHalo.position.y = -0.32;
  nozzleHalo.scale.set(2.2, 2.2, 1);
  rocketGroup.add(nozzleHalo);

  const engineGlow = new T.PointLight(0xffa038, 22.0, 14.0, 1.5);
  engineGlow.position.set(0, -0.8, 0.9);
  rocketGroup.add(engineGlow);
  scene.add(rocketGroup);

  const smokeSprites = [];
  for (let i = 0; i < 22; i++) {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: assets.textures.glowSmokeTex,
        color: i % 2 === 0 ? 0xffa64c : 0xd88848,
        transparent: true,
        opacity: 0.30,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(sp);
    smokeSprites.push({
      sprite: sp,
      ox: Math.sin(i * 2.7) * 0.40,
      oz: Math.cos(i * 2.1) * 0.40,
      phase: i / 22,
    });
  }

  const sparkN = 140;
  const sparkPos = new Float32Array(sparkN * 3);
  const sparkSeed = [];
  for (let i = 0; i < sparkN; i++) {
    sparkSeed.push({
      ang: (i * 2.39996) % (Math.PI * 2),
      rad: 0.15 + ((i * 0.37) % 1) * 0.72,
      ph: (i * 0.618) % 1,
    });
  }
  const sparkGeo = new T.BufferGeometry();
  sparkGeo.setAttribute('position', new T.BufferAttribute(sparkPos, 3));
  const sparks = new T.Points(
    sparkGeo,
    new T.PointsMaterial({
      color: 0xffd282,
      size: 0.062,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(sparks);

  // Architectural "2030" floating high in the upper sky — generously ABOVE the rocket nose!
  const tex2030 = createTypoPlaneTexture('2030', 'TARGET LAUNCH WINDOW', '#f0b858');
  const sign2030 = new T.Mesh(
    new T.PlaneGeometry(3.45, 1.28),
    new T.MeshBasicMaterial({
      map: tex2030,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    })
  );
  sign2030.position.set(0.0, 5.18, -3.6);
  scene.add(sign2030);

  function update(t) {
    const u = clamp01((t - 13.45) / 1.75);
    // Rocket climbs gracefully right up underneath 2030 without piercing a single letter!
    const rocketY = lerp(-1.75, 1.85, easeInOutCubic(u));
    rocketGroup.position.set(0.0, rocketY, 0.25);
    rocketGroup.rotation.y = t * 0.22;

    const flicker = 0.88 + 0.12 * Math.sin(t * 58);
    plumeOuter.scale.set(1, 0.92 + 0.24 * flicker, 1);
    plumeCore.scale.set(1, 0.94 + 0.18 * flicker, 1);
    nozzleHalo.scale.setScalar(2.0 + 0.40 * flicker);
    engineGlow.intensity = 22.0 * flicker;

    smokeSprites.forEach((pf) => {
      const age = (pf.phase + (t - 13.45) * 1.6) % 1;
      pf.sprite.position.set(
        pf.ox * (0.6 + age * 2.5),
        rocketY - 0.65 - age * 5.6,
        0.25 + pf.oz * (0.6 + age * 2.5)
      );
      const sz = 1.0 + age * 2.6;
      pf.sprite.scale.set(sz, sz, 1);
      pf.sprite.material.opacity = (1 - age) * 0.26;
    });

    const spAttr = sparkGeo.attributes.position;
    for (let i = 0; i < sparkN; i++) {
      const s = sparkSeed[i];
      const age = (s.ph + (t - 13.45) * 2.1) % 1;
      const spread = s.rad * (0.5 + age * 2.8);
      spAttr.setXYZ(
        i,
        Math.cos(s.ang) * spread,
        rocketY - 0.3 - age * 5.8,
        0.25 + Math.sin(s.ang) * spread
      );
    }
    spAttr.needsUpdate = true;

    const pos = [lerp(-0.95, 0.75, u), lerp(1.55, 4.15, u), lerp(8.4, 7.6, u)];
    const look = [0.0, rocketY + 2.55, -0.5];

    const whipDown = smooth(14.95, 15.25, t);
    look[1] -= whipDown * 4.2;

    return {
      pose: { pos, look, fov: 42, roll: lerp(-0.025, 0.02, u) },
      callouts: [],
    };
  }

  return { scene, update };
}

/**
 * ============================================================================
 * SCENE 4B (15.12s -> 20.80s): REAL 3D DISPLACED LUNAR SOUTH-POLE CRATER RIDGE
 * Zero-occlusion hero framing: BOTH InSight solar lander (left) & LR-1 (right)
 * fit 100% inside 9:16 margins AND cleanly ABOVE bottom captions; exact 3D
 * surface leader anchors; live physical 3D sunset into pitch-black darkness!
 * ============================================================================
 */
export function buildScene5LunarSunset(assets) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x020408);
  scene.fog = new T.FogExp2(0x020408, 0.030);
  scene.environment = assets.envMap;
  scene.environmentIntensity = 0.45;

  scene.add(makeStarfield(1800, 26, 65));

  // 1. Real 3D Displaced Lunar South-Pole Crater & Authentic Low Jagged Horizon Ridge
  const terrainGeo = new T.PlaneGeometry(36, 36, 160, 160);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;

  function terrainHeight(x, z) {
    let h = 0;
    h += Math.sin(x * 0.48) * Math.cos(z * 0.44) * 0.14;
    h += Math.sin(x * 1.35 + 1.1) * Math.sin(z * 1.25) * 0.035;
    if (z < -4.2) {
      const rz = clamp01((-4.2 - z) / 10.5);
      const ridgeProfile = 0.68 + 0.32 * Math.sin(x * 0.42 + 0.6) + 0.22 * Math.cos(x * 0.95);
      h += Math.pow(rz, 1.35) * 2.55 * ridgeProfile;
    }
    if (z > 3.8) {
      h -= (z - 3.8) * 0.10;
    }
    const d1 = Math.hypot(x - 0.05, z + 3.4);
    if (d1 < 2.4) {
      const u = d1 / 2.4;
      h += (u < 0.72 ? -0.34 * (1 - (u / 0.72) ** 2) : 0.16 * Math.sin(((u - 0.72) / 0.28) * Math.PI));
    }
    const padL = Math.hypot(x + 1.18, z - 0.35);
    const padR = Math.hypot(x - 1.18, z - 0.10);
    const flatL = smooth(0.82, 1.65, padL);
    const flatR = smooth(0.82, 1.65, padR);
    return h * flatL * flatR;
  }

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, terrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new T.MeshStandardMaterial({
    map: assets.textures.lunarRockDiff,
    normalMap: assets.textures.lunarRockNor,
    normalScale: new T.Vector2(1.15, 1.15),
    roughnessMap: assets.textures.lunarRockRough,
    color: new T.Color(0xa6aeb8),
    roughness: 0.95,
    metalness: 0.02,
    envMapIntensity: 0.18,
  });
  const terrain = new T.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Gracefully scattered low-profile Poly Haven CC0 Moon Rocks (removed distracting block between heroes!)
  const rockPlacements = [
    [-2.75, 1.45, 0.58, 0.4, 0],
    [-0.18, 2.35, 0.36, 1.8, 1],
    [2.65, 1.32, 0.65, 2.5, 0],
    [-2.85, -1.95, 0.88, 1.2, 0],
    [2.85, -2.05, 0.85, 3.1, 1],
    [-1.45, 2.65, 0.32, 0.2, 0],
    [1.55, 2.55, 0.36, 2.1, 1],
  ];
  rockPlacements.forEach(([rx, rz, sc, ry, which]) => {
    const raw = which === 0 ? assets.models.moonRock1 : assets.models.moonRock2;
    const rock = normalizeModel(raw, sc, 'bottom', true);
    rock.traverse((o) => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        m.color = new T.Color(0x88909c);
        m.envMapIntensity = 0.22;
        o.material = m;
      }
    });
    rock.position.set(rx, terrainHeight(rx, rz) - 0.04, rz);
    rock.rotation.y = ry;
    scene.add(rock);
  });

  // 3. LEFT HERO: Real NASA CAD InSight Solar Lander — 100% uncropped inside 9:16!
  const solarLander = normalizeModel(assets.models.insightSolar, 1.66, 'bottom', true);
  solarLander.position.set(-1.18, terrainHeight(-1.18, 0.35) - 0.01, 0.35);
  solarLander.rotation.y = 0.56;
  scene.add(solarLander);

  const frostLight = new T.PointLight(0x5292d8, 0, 3.4, 2.0);
  frostLight.position.set(-1.45, 1.35, 1.45);
  scene.add(frostLight);

  // 4. RIGHT HERO: Machined 3D LR-1 Fission Reactor — 100% uncropped inside 9:16!
  const reactor = createLR1Reactor({ height: 2.02, emissiveInit: 0.22 });
  reactor.position.set(1.18, terrainHeight(1.18, 0.10) - 0.01, 0.10);
  reactor.rotation.y = -0.45;
  scene.add(reactor);

  const reactorWarmLight = new T.PointLight(0xff9828, 0.35, 10.5, 1.65);
  reactorWarmLight.position.set(1.18, 1.18, 0.20);
  reactorWarmLight.castShadow = true;
  reactorWarmLight.shadow.mapSize.set(1024, 1024);
  reactorWarmLight.shadow.bias = -0.0005;
  scene.add(reactorWarmLight);

  const haloSprite = new T.Sprite(
    new T.SpriteMaterial({
      map: assets.textures.glowWarmTex,
      color: 0xffa83c,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  haloSprite.position.set(1.18, 0.96, 0.10);
  haloSprite.scale.set(2.3, 2.3, 1);
  scene.add(haloSprite);

  // 5. LIVE 3D MOVING SUN + REAL-TIME CAST SHADOWS!
  const sun = new T.DirectionalLight(0xfff6ea, 4.4);
  sun.position.set(-10, 7.8, -6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -8;
  sun.shadow.camera.right = 8;
  sun.shadow.camera.top = 8;
  sun.shadow.camera.bottom = -8;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 32;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const sunGroup = new T.Group();
  const sunDiscMat = new T.MeshBasicMaterial({ color: 0xfff8e6, transparent: true, opacity: 0.98 });
  const sunDisc = new T.Mesh(new T.SphereGeometry(0.62, 24, 24), sunDiscMat);
  const sunCoronaMat = new T.SpriteMaterial({
    map: assets.textures.glowWarmTex,
    color: 0xffdf9e,
    transparent: true,
    opacity: 0.65,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const sunCorona = new T.Sprite(sunCoronaMat);
  sunCorona.scale.set(4.6, 4.6, 1);
  sunGroup.add(sunDisc, sunCorona);
  scene.add(sunGroup);

  const nightAmb = new T.AmbientLight(0x0e192c, 0.28);
  scene.add(nightAmb);

  const earthShine = new T.DirectionalLight(0x3a6298, 0.25);
  earthShine.position.set(-6, 5, 7);
  scene.add(earthShine);

  // Snapped DIRECTLY to InSight's solar array surface (y=0.52) and LR-1's top titanium cap (y=2.04)!
  const solarAnchorW = new T.Vector3(-1.18, 0.52, 0.35);
  const reactorAnchorW = new T.Vector3(1.18, 2.04, 0.10);

  function update(t) {
    const sunsetU = easeInOutCubic(smooth(16.50, 19.20, t));

    const sunElev = lerp(7.8, -1.6, sunsetU);
    sun.position.set(lerp(-9.5, -13.5, sunsetU), Math.max(0.22, sunElev), lerp(-4.5, -11.0, sunsetU));
    sun.intensity = lerp(4.4, 0.0, smooth(0.45, 0.94, sunsetU));
    sun.color.setRGB(1.0, lerp(0.96, 0.76, sunsetU), lerp(0.92, 0.56, sunsetU));

    scene.environmentIntensity = lerp(0.48, 0.03, sunsetU);

    sunGroup.position.set(-3.2, lerp(5.4, 0.65, sunsetU), -19.5);
    sunGroup.visible = sunsetU < 0.96;
    const sunVis = 1.0 - smooth(0.72, 0.96, sunsetU);
    sunDiscMat.opacity = sunVis;
    sunCoronaMat.opacity = sunVis * 0.65;

    nightAmb.intensity = lerp(0.28, 0.10, sunsetU);
    earthShine.intensity = lerp(0.22, 0.36, sunsetU);
    frostLight.intensity = smooth(0.48, 0.95, sunsetU) * 1.45;

    const igniteU = easeOutCubic(smooth(17.35, 19.10, t));
    const flicker = 1.0 + 0.05 * Math.sin(t * 7.5);
    reactor.userData.coreGlowMat.emissiveIntensity = lerp(0.25, 3.3, igniteU) * flicker;
    reactor.userData.pipeGlowMat.emissiveIntensity = lerp(0.12, 2.2, igniteU) * flicker;
    reactor.userData.halo.rotation.z = t * 1.15;
    reactorWarmLight.intensity = lerp(0.35, 18.5, igniteU) * flicker;
    haloSprite.material.opacity = igniteU * 0.50;

    // Graceful wide 9:16 composition:
    // - Starts focused cleanly on InSight (NO awkward reactor wing poking in from right edge!)
    // - Pulls smoothly back to frame BOTH entire InSight lander & entire LR-1 cleanly ABOVE bottom captions!
    const u1 = easeInOutCubic(clamp01((t - 15.10) / 2.20));
    const u2 = easeInOutCubic(clamp01((t - 17.30) / 3.45));

    const p0 = [-2.05, 1.75, 5.15];
    const p1 = [-0.45, 2.12, 6.95];
    const p2 = [0.00, 2.35, 8.45];

    const l0 = [-1.25, 0.42, 0.35];
    const l1 = [-0.08, 0.56, 0.20];
    const l2 = [0.00, 0.62, 0.18];

    let pos, look, fov;
    if (t < 17.30) {
      pos = lerp3(p0, p1, u1);
      look = lerp3(l0, l1, u1);
      fov = lerp(41, 41, u1);
    } else {
      pos = lerp3(p1, p2, u2);
      look = lerp3(l1, l2, u2);
      fov = lerp(41, 42, u2);
    }

    const dayNum = Math.min(14, Math.max(1, Math.round(lerp(1, 14, smooth(17.45, 19.60, t)))));
    const tempC = Math.round(lerp(120, -173, sunsetU));
    const solarKw = (Math.max(0, 1 - sunsetU * 1.15) * 4.2).toFixed(1);

    return {
      pose: { pos, look, fov, roll: lerp(0.015, -0.008, u2) },
      callouts: [
        {
          worldPos: solarAnchorW,
          fixedPos: [76, 665],
          label: `SOLAR · ${solarKw} kW`,
          sub: sunsetU > 0.7 ? `OFFLINE · ${tempC}°C` : `DAYLIGHT · +${Math.max(0, tempC)}°C`,
          accent: sunsetU > 0.65 ? '#e04a3d' : '#8ac2e8',
          alpha: smooth(15.55, 16.05, t),
          align: 'left',
          pulse: sunsetU > 0.7 ? (t * 1.3) % 1 : 0,
        },
        {
          worldPos: reactorAnchorW,
          fixedPos: [625, 345],
          label: 'LR-1 · 20.0 kW',
          sub: `NIGHT DAY ${dayNum}/14 · ONLINE`,
          accent: '#f0b858',
          alpha: smooth(17.95, 18.55, t),
          align: 'left',
          pulse: (t * 1.1) % 1,
        },
      ],
    };
  }

  return { scene, update };
}
