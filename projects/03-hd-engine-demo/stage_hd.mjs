import * as T from '/three.js';

export { T };
export const clamp = x => Math.min(1, Math.max(0, x));
export const smooth = x => { const q = clamp(x); return q * q * (3 - 2 * q); };
export const smoother = x => { const q = clamp(x); return q * q * q * (q * (q * 6 - 15) + 10); };
export const mix = (a, b, t) => a + (b - a) * t;
export const pulse = (t, s, len = 1) => smooth((t - s) / len);

export function rng(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

export function painter(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}

export function tex(canvas, isColor = true) {
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = isColor ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 16;
  return t;
}

/**
 * Bake a true HDR Photorealistic Studio Softbox Environment Map via PMREMGenerator!
 * Gives every brushed aluminum rail, copper fin, mirror silicon die, glass pane,
 * and chrome bolt crisp physical studio reflections instead of flat grey shading.
 */
export function createStudioEnv(renderer) {
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new T.Scene();
  envScene.background = new T.Color(0x0b0f14);

  const addSoftbox = (w, h, colorHex, intensity, pos, look = [0, 0, 0]) => {
    const col = new T.Color(colorHex).multiplyScalar(intensity);
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }),
    );
    m.position.set(...pos);
    m.lookAt(...look);
    envScene.add(m);
  };

  // Large warm overhead studio strip key light
  addSoftbox(14, 5, 0xfff0dc, 6.5, [-2, 10, 4]);
  // Crisp cool-blue technical rim light bank (left/back)
  addSoftbox(10, 12, 0x8cd2f0, 5.0, [-11, 4, -5]);
  // Warm amber accent strip (right)
  addSoftbox(8, 10, 0xffd296, 4.2, [11, 3, 2]);
  // Front specular catch-light strip (makes brushed metal & glass pop!)
  addSoftbox(12, 2.2, 0xeef6ff, 3.2, [0, 6, 12]);
  // Subtle cool floor bounce card so undersides aren't dead black
  addSoftbox(18, 18, 0x263542, 1.4, [0, -8, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

// High-craft beveled rounded box geometry with clean chamfers
export function roundedBox(w, h, d, r = 0.04, bevel = 0.012) {
  const hw = w / 2, hh = h / 2;
  const rr = Math.min(r, hw * 0.45, hh * 0.45);
  const s = new T.Shape();
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  const geo = new T.ExtrudeGeometry(s, {
    depth: Math.max(0.002, d - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

// Procedural anisotropic brushed metal bump & roughness map (512x512)
export function makeBrushedMetalMaps(seed = 11) {
  const ctx = painter(512, 512);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  const q = rng(seed);
  for (let y = 0; y < 512; y++) {
    const v = 105 + Math.floor(q() * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 650; i++) {
    const v = q() > 0.5 ? 175 : 75;
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.fillRect(q() * 512, q() * 512, 40 + q() * 180, 1);
  }
  const map = tex(ctx.canvas, false);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Procedural high-res Silicon Wafer Lithography Iridescent Die Map (1024x1024)
export function makeSiliconDieMaps() {
  const ctx = painter(1024, 1024);
  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0.0, '#101824');
  grad.addColorStop(0.28, '#1a2e42');
  grad.addColorStop(0.50, '#2a3c58');
  grad.addColorStop(0.74, '#1b2638');
  grad.addColorStop(1.0, '#0f1620');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle holographic wafer SM / Tensor Core cluster grid (8x8 streaming multiprocessor blocks!)
  const pad = 42;
  const cols = 8, rows = 8;
  const cw = (1024 - pad * 2) / cols;
  const ch = (1024 - pad * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cw + 5;
      const y = pad + r * ch + 5;
      const w = cw - 10;
      const h = ch - 10;
      const hue = 195 + ((c * 7 + r * 11) % 55);
      ctx.fillStyle = `hsla(${hue}, 42%, ${22 + ((c + r) % 3) * 5}%, 0.72)`;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(155, 220, 255, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);
      // Sub-cores inside each SM block
      for (let sy = 0; sy < 4; sy++) {
        ctx.fillStyle = 'rgba(205, 240, 255, 0.14)';
        ctx.fillRect(x + 8, y + 10 + sy * ((h - 20) / 4), w - 16, 4);
      }
    }
  }
  // Central L2 cache spine
  ctx.fillStyle = 'rgba(120, 195, 225, 0.28)';
  ctx.fillRect(496, pad, 32, 1024 - pad * 2);
  ctx.fillRect(pad, 496, 1024 - pad * 2, 32);

  // Laser-etched die border markings
  ctx.strokeStyle = 'rgba(215, 232, 245, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 984, 984);

  const colorMap = tex(ctx.canvas, true);
  return { colorMap };
}

// Procedural 2048x2048 realistic multi-layer matte-black GPU PCB silkscreen + gold copper traces!
export function makeGpuPcbTexture() {
  const ctx = painter(2048, 2048);
  ctx.fillStyle = '#0e1316';
  ctx.fillRect(0, 0, 2048, 2048);

  // Fine fiberglass weave texture
  ctx.strokeStyle = 'rgba(32, 48, 44, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 2048; i += 12) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 2048); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(2048, i); ctx.stroke();
  }

  // Dense copper differential-pair trace buses radiating outward from center GPU interposer
  const cx = 1024, cy = 1024;
  ctx.strokeStyle = 'rgba(138, 118, 62, 0.42)';
  ctx.lineWidth = 3;
  for (let i = -18; i <= 18; i++) {
    const off = i * 24;
    // Left/right trace buses
    ctx.beginPath(); ctx.moveTo(cx - 460, cy + off); ctx.lineTo(cx - 720, cy + off); ctx.lineTo(cx - 860, cy + off * 1.18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 460, cy + off); ctx.lineTo(cx + 720, cy + off); ctx.lineTo(cx + 860, cy + off * 1.18); ctx.stroke();
    // Top/bottom trace buses
    ctx.beginPath(); ctx.moveTo(cx + off, cy - 460); ctx.lineTo(cx + off, cy - 720); ctx.lineTo(cx + off * 1.18, cy - 860); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + off, cy + 460); ctx.lineTo(cx + off, cy + 720); ctx.lineTo(cx + off * 1.18, cy + 860); ctx.stroke();
  }

  // Gold micro-vias
  ctx.fillStyle = '#c8a654';
  const q = rng(88);
  for (let i = 0; i < 420; i++) {
    const vx = 120 + q() * 1808;
    const vy = 120 + q() * 1808;
    if (Math.abs(vx - cx) < 470 && Math.abs(vy - cy) < 470) continue;
    ctx.beginPath(); ctx.arc(vx, vy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a0e10';
    ctx.beginPath(); ctx.arc(vx, vy, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8a654';
  }

  // Crisp white engineering silkscreen markings
  ctx.strokeStyle = 'rgba(220, 228, 224, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(64, 64, 1920, 1920);
  ctx.fillStyle = 'rgba(232, 238, 234, 0.85)';
  ctx.font = '700 44px SFMono';
  ctx.fillText('SXM-5 // TENSOR ACCELERATOR MODULE', 110, 148);
  ctx.font = '600 32px SFMono';
  ctx.fillStyle = 'rgba(218, 186, 104, 0.90)';
  ctx.fillText('80B TRANSISTORS · 6x HBM3 STACKS · 700W TDP', 110, 1940);
  ctx.fillStyle = 'rgba(180, 200, 196, 0.65)';
  ctx.fillText('REV 4.2   FAB-4N   LOT 2026-W47', 1320, 148);

  return tex(ctx.canvas, true);
}

// Procedural realistic horizontal clapboard siding albedo + bump maps for the 2008 suburban house!
export function makeClapboardMaps() {
  const cCol = painter(512, 512);
  const cBmp = painter(512, 512);
  const planks = 14;
  const ph = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const gCol = cCol.createLinearGradient(0, y, 0, y + ph);
    gCol.addColorStop(0.0, '#d8d5cc');
    gCol.addColorStop(0.84, '#c5c1b6');
    gCol.addColorStop(0.92, '#7d7b74');
    gCol.addColorStop(1.0, '#a8a49a');
    cCol.fillStyle = gCol;
    cCol.fillRect(0, y, 512, ph);

    const gBmp = cBmp.createLinearGradient(0, y, 0, y + ph);
    gBmp.addColorStop(0.0, '#707070');
    gBmp.addColorStop(0.86, '#ececec');
    gBmp.addColorStop(0.92, '#181818');
    gBmp.addColorStop(1.0, '#555555');
    cBmp.fillStyle = gBmp;
    cBmp.fillRect(0, y, 512, ph);
  }
  const map = tex(cCol.canvas, true);
  const bump = tex(cBmp.canvas, false);
  map.wrapS = map.wrapT = bump.wrapS = bump.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 2);
  bump.repeat.set(3, 2);
  return { map, bump };
}

// Procedural asphalt roof shingle albedo + bump maps!
export function makeShingleMaps() {
  const cCol = painter(512, 512);
  const cBmp = painter(512, 512);
  const q = rng(2008);
  const rows = 16, cols = 8;
  const rh = 512 / rows, cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const xShift = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + xShift, y = r * rh;
      const shade = 44 + Math.floor(q() * 20);
      cCol.fillStyle = `rgb(${shade + 4},${shade + 2},${shade})`;
      cCol.fillRect(x, y, cw - 2, rh - 2);
      cCol.fillStyle = '#181a1c';
      cCol.fillRect(x, y + rh - 3, cw, 3);
      cCol.fillRect(x + cw - 2, y, 2, rh);

      const bv = 135 + Math.floor(q() * 55);
      cBmp.fillStyle = `rgb(${bv},${bv},${bv})`;
      cBmp.fillRect(x, y, cw - 2, rh - 2);
      cBmp.fillStyle = '#101010';
      cBmp.fillRect(x, y + rh - 4, cw, 4);
      cBmp.fillRect(x + cw - 3, y, 3, rh);
    }
  }
  const map = tex(cCol.canvas, true);
  const bump = tex(cBmp.canvas, false);
  map.wrapS = map.wrapT = bump.wrapS = bump.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 2.5);
  bump.repeat.set(3, 2.5);
  return { map, bump };
}

// Procedural architectural brick maps (for foundation skirt & chimney)
export function makeBrickMaps() {
  const cCol = painter(512, 512);
  const cBmp = painter(512, 512);
  cCol.fillStyle = '#8b867d'; cCol.fillRect(0, 0, 512, 512);
  cBmp.fillStyle = '#202020'; cBmp.fillRect(0, 0, 512, 512);
  const q = rng(515);
  const rows = 16, cols = 8;
  const rh = 512 / rows, cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off + 3, y = r * rh + 3;
      const rr = 122 + Math.floor(q() * 34), gg = 62 + Math.floor(q() * 18), bb = 48 + Math.floor(q() * 14);
      cCol.fillStyle = `rgb(${rr},${gg},${bb})`;
      cCol.fillRect(x, y, cw - 6, rh - 6);
      cBmp.fillStyle = '#d8d8d8';
      cBmp.fillRect(x, y, cw - 6, rh - 6);
    }
  }
  const map = tex(cCol.canvas, true);
  const bump = tex(cBmp.canvas, false);
  map.wrapS = map.wrapT = bump.wrapS = bump.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 1.5);
  bump.repeat.set(3, 1.5);
  return { map, bump };
}

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function mesh(parent, geo, mat, x = 0, y = 0, z = 0, cast = true, recv = true) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  return m;
}
