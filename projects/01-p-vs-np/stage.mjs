import * as T from '/three.js';

export { T };
export const clamp = x => Math.min(1, Math.max(0, x));
export const smooth = x => {
  const q = clamp(x);
  return q * q * (3 - 2 * q);
};
export const smoother = x => {
  const q = clamp(x);
  return q * q * q * (q * (q * 6 - 15) + 10);
};
export const mix = (a, b, t) => a + (b - a) * t;
export const pulse = (t, s, len = 1) => smooth((t - s) / len);

export function rng(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

const surfaces = new Map();
const surfaceMats = new Map();
const solidMats = new Map();

export async function loadSurfaces() {
  const loader = new T.TextureLoader();
  const names = ['Concrete', 'Steel', 'Slate', 'Crystals', 'Wood'];
  await Promise.all(
    names.map(async name => {
      const colorMap = await loader.loadAsync('/textures/' + name + '.jpg');
      colorMap.colorSpace = T.SRGBColorSpace;
      colorMap.anisotropy = 8;
      colorMap.wrapS = colorMap.wrapT = T.MirroredRepeatWrapping;
      const bumpMap = colorMap.clone();
      bumpMap.colorSpace = T.NoColorSpace;
      bumpMap.needsUpdate = true;
      surfaces.set(name, { colorMap, bumpMap });
    }),
  );
}

export function surface(name, color = 0xffffff, opts = {}) {
  const {
    roughness = { Steel: 0.56, Slate: 0.68, Concrete: 0.86, Wood: 0.80, Crystals: 0.36 }[name] ?? 0.82,
    metalness = { Steel: 0.62, Slate: 0.38 }[name] ?? 0.06,
    bumpScale = { Concrete: 0.07, Steel: 0.042, Slate: 0.04, Crystals: 0.016, Wood: 0.05 }[name] ?? 0.04,
    repeatX = 1,
    repeatY = 1,
    side = T.FrontSide,
  } = opts;
  const key = [name, color, roughness, metalness, bumpScale, repeatX, repeatY, side].join(':');
  if (surfaceMats.has(key)) return surfaceMats.get(key);
  const p = surfaces.get(name);
  if (!p) throw new Error('Surface not loaded: ' + name);

  let map = p.colorMap;
  let bump = p.bumpMap;
  if (repeatX !== 1 || repeatY !== 1) {
    map = p.colorMap.clone();
    map.repeat.set(repeatX, repeatY);
    map.needsUpdate = true;
    bump = p.bumpMap.clone();
    bump.repeat.set(repeatX, repeatY);
    bump.needsUpdate = true;
  }
  const mat = new T.MeshStandardMaterial({ color, map, bumpMap: bump, bumpScale, roughness, metalness, side });
  surfaceMats.set(key, mat);
  return mat;
}

export function mat(color, roughness = 0.72, metalness = 0.14) {
  const key = `${color}:${roughness}:${metalness}`;
  if (!solidMats.has(key)) solidMats.set(key, new T.MeshStandardMaterial({ color, roughness, metalness }));
  return solidMats.get(key);
}

export function painter(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}

export function tex(canvas) {
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function mesh(parent, geometry, materialOrColor, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, typeof materialOrColor === 'number' ? mat(materialOrColor) : materialOrColor);
  m.position.set(x, y, z);
  if (m.material.isMeshStandardMaterial || m.material.isMeshPhysicalMaterial) {
    m.castShadow = geometry.type !== 'PlaneGeometry';
    m.receiveShadow = true;
  }
  parent.add(m);
  return m;
}

export function box(parent, w, h, d, m, x = 0, y = 0, z = 0) {
  return mesh(parent, new T.BoxGeometry(w, h, d), m, x, y, z);
}

export function cylinder(parent, r1, r2, h, m, x = 0, y = 0, z = 0, sides = 28) {
  return mesh(parent, new T.CylinderGeometry(r1, r2, h, sides), m, x, y, z);
}

export function rod(parent, aArr, bArr, r, m, sides = 10) {
  const a = new T.Vector3(...aArr);
  const b = new T.Vector3(...bArr);
  const len = a.distanceTo(b);
  if (len < 1e-5) return null;
  const item = cylinder(parent, r, r, len, m, 0, 0, 0, sides);
  item.position.copy(a).lerp(b, 0.5);
  item.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
  return item;
}

export function makeScene(skyHex, opts = {}) {
  const s = new T.Scene();
  s.background = new T.Color(skyHex);
  s.fog = new T.FogExp2(skyHex, opts.fogDensity ?? 0.036);

  s.add(new T.HemisphereLight(opts.hemi ?? 0x8eaeb8, opts.bounce ?? 0x20252b, opts.ambient ?? 0.95));

  const key = new T.DirectionalLight(opts.sun ?? 0xffd59c, opts.key ?? 2.4);
  key.position.set(...(opts.sunPos ?? [-7, 11, 8]));
  key.castShadow = opts.shadows !== false;
  key.shadow.mapSize.set(2048, 2048);
  const span = opts.shadowSpan ?? 14;
  key.shadow.camera.left = -span;
  key.shadow.camera.right = span;
  key.shadow.camera.top = span;
  key.shadow.camera.bottom = -span;
  key.shadow.camera.near = 0.4;
  key.shadow.camera.far = 42;
  key.shadow.normalBias = 0.05;
  key.shadow.bias = -0.00045;
  key.shadow.radius = 3.5;
  s.add(key);

  const rim = new T.DirectionalLight(opts.rim ?? 0x6ea8b8, opts.rimIntensity ?? 1.0);
  rim.position.set(8, 6, -7);
  s.add(rim);

  return { s, key, rim };
}

export function lightCone(parent, x, y, z, rTop, rBot, h, color = 0xffd292, opacity = 0.095) {
  const geo = new T.CylinderGeometry(rTop, rBot, h, 24, 1, true);
  const coneMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { uColor: { value: new T.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vNorm; varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNorm = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity;
      varying vec2 vUv; varying vec3 vNorm; varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(vNorm, vView)), 1.5);
        float vertical = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        gl_FragColor = vec4(uColor, uOpacity * edge * vertical);
      }
    `,
  });
  const m = new T.Mesh(geo, coneMat);
  m.position.set(x, y - h / 2, z);
  parent.add(m);
  return m;
}

export function motes(parent, color, count, spread, height = 4.2, seed = 83, size = 0.025) {
  const q = rng(seed);
  const initial = [];
  const array = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    initial.push([(q() - 0.5) * spread, q() * height + 0.15, (q() - 0.5) * spread, q() * Math.PI * 2, 0.4 + q() * 0.7]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(array, 3));
  const pts = new T.Points(geometry, new T.PointsMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false, size }));
  parent.add(pts);
  return (t, amp = 0.22) => {
    for (let i = 0; i < count; i++) {
      const [x, y, z, f, sp] = initial[i];
      array[3 * i] = x + amp * Math.sin(t * 0.45 * sp + f);
      array[3 * i + 1] = y + 0.10 * Math.sin(t * 0.52 * sp + f * 1.3);
      array[3 * i + 2] = z + 0.14 * Math.cos(t * 0.38 * sp + f);
    }
    geometry.attributes.position.needsUpdate = true;
  };
}
