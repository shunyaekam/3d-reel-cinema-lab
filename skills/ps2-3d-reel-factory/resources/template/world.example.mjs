import {
  T, clamp, smooth, smoother, mix, pulse, rng,
  surface, mat, painter, tex, group, mesh, box, cylinder, rod,
  makeScene, lightCone, motes,
} from './stage.mjs';

const PI = Math.PI;
const cam = (x, y, z, lx, ly, lz, fov = 39) => ({ x, y, z, lx, ly, lz, fov });
const interpCam = (a, b, u) => {
  const k = smoother(u);
  return {
    x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k),
    lx: mix(a.lx, b.lx, k), ly: mix(a.ly, b.ly, k), lz: mix(a.lz, b.lz, k),
    fov: mix(a.fov, b.fov, k),
  };
};

// Helper: True rounded-rectangle ExtrudeGeometry (for realistic smartphones, tablets, beveled tiles!)
function roundedBoxGeo(w, h, depth, r = 0.08, bevel = 0.018) {
  const hw = w / 2, hh = h / 2;
  const s = new T.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const geo = new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

// Helper: Realistic extruded NACA-style aerodynamic jet wing airfoil!
function airfoilGeo(chord = 1.65, span = 1.45, thick = 0.24) {
  const s = new T.Shape();
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const x = i / steps;
    const yt = 5 * thick * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
    const px = (x - 0.35) * chord;
    if (i === 0) s.moveTo(px, yt);
    else s.lineTo(px, yt);
  }
  for (let i = steps; i >= 0; i--) {
    const x = i / steps;
    const yt = 5 * thick * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
    const px = (x - 0.35) * chord;
    s.lineTo(px, -yt * 0.72);
  }
  const geo = new T.ExtrudeGeometry(s, { depth: span, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
  geo.center();
  return geo;
}

// Procedural high-contrast textures for unmistakably recognizable real-world props!
function makeScreenTex(kind) {
  const ctx = painter(1024, 680);
  ctx.fillStyle = '#07110d';
  ctx.fillRect(0, 0, 1024, 680);
  for (let y = 0; y < 680; y += 6) {
    ctx.fillStyle = 'rgba(130, 225, 165, 0.04)';
    ctx.fillRect(0, y, 1024, 2);
  }
  ctx.strokeStyle = 'rgba(145, 220, 160, 0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 988, 644);

  if (kind === 'cinna') {
    ctx.fillStyle = '#a4e898';
    ctx.font = '700 28px SFMono';
    ctx.fillText('> CINNA DAVIS // AI AGENT SWARM', 52, 92);
    ctx.fillStyle = '#f5d976';
    ctx.font = '700 68px SFMono';
    ctx.fillText('100+ PROBLEMS', 52, 200);
    ctx.fillStyle = '#d8e9dd';
    ctx.font = '600 27px SFMono';
    ctx.fillText('REPO: 1337isnot1337/solved-conjectures', 52, 268);
    ctx.fillStyle = '#c8f25a';
    ctx.font = '700 28px SFMono';
    ctx.fillText('[RUNNING] AGENT #01 -> ERDOS #607', 52, 358);
    ctx.fillText('[RUNNING] AGENT #02 -> ROWLAND-SISTOS', 52, 412);
    ctx.fillText('[RUNNING] AGENT #03 -> HARALAMBIS', 52, 466);
    ctx.fillStyle = '#7cd4b8';
    ctx.font = '500 25px SFMono';
    ctx.fillText('STATUS: VERIFYING IN LEAN 4 KERNEL...', 52, 578);
  } else if (kind === 'github') {
    ctx.fillStyle = '#d8e9dd';
    ctx.font = '700 32px SFMono';
    ctx.fillText('github.com/1337isnot1337/solved-conjectures', 48, 76);
    ctx.fillStyle = '#c8f25a';
    ctx.font = '700 54px SFMono';
    ctx.fillText('100+ CLAIMED PROOFS', 48, 152);
    // Unmistakable GitHub contribution green square heatmap!
    const q = rng(1337);
    const greens = ['#14281d', '#1c4f2e', '#2d8a47', '#56c462', '#c8f25a'];
    for (let c = 0; c < 30; c++) {
      for (let r = 0; r < 7; r++) {
        const lvl = c > 20 ? Math.min(4, 2 + Math.floor(q() * 3)) : Math.floor(q() * 4);
        ctx.fillStyle = greens[lvl];
        ctx.fillRect(48 + c * 31, 192 + r * 31, 24, 24);
      }
    }
    ctx.fillStyle = '#f5d976';
    ctx.font = '700 28px SFMono';
    ctx.fillText('✓ 104 CONJECTURES PUSHED · LEAN 4 FILES ATTACHED', 48, 472);
    ctx.fillStyle = '#8ee4ee';
    ctx.font = '600 26px SFMono';
    ctx.fillText('BRANCH: main   COMMITS: 418   TESTS: PASSING', 48, 530);
    ctx.fillStyle = '#c8f25a';
    ctx.fillText('> git push origin solved-conjectures [OK]', 48, 594);
  } else if (kind === 'breakthrough') {
    ctx.fillStyle = '#c8f25a';
    ctx.font = '700 28px SFMono';
    ctx.fillText('> AI + LEAN 4 VERIFIER // ACTIVE RUN', 52, 92);
    ctx.fillStyle = '#f5d976';
    ctx.font = '700 62px SFMono';
    ctx.fillText('THEOREM VERIFIED', 52, 200);
    ctx.fillStyle = '#c8f25a';
    ctx.font = '700 32px SFMono';
    ctx.fillText('✓ 0 ERRORS   ✓ 0 SORRY GAPS', 52, 286);
    ctx.fillStyle = '#d8e9dd';
    ctx.font = '600 27px SFMono';
    ctx.fillText('[MATH]    OPEN CONJECTURES', 52, 378);
    ctx.fillStyle = '#8ee4ee';
    ctx.fillText('[PHYSICS] FLUID & QUANTUM BOUNDS', 52, 434);
    ctx.fillStyle = '#f5d976';
    ctx.fillText('[CS]      ALGORITHMS & COMPLEXITY', 52, 490);
    ctx.fillStyle = '#c8f25a';
    ctx.font = '700 28px SFMono';
    ctx.fillText('> READY FOR BREAKTHROUGH TONIGHT_', 52, 596);
  }
  return tex(ctx.canvas);
}

function makeChalkboardTex() {
  const ctx = painter(1024, 680);
  // Dusty dark green-slate university blackboard
  ctx.fillStyle = '#14241e';
  ctx.fillRect(0, 0, 1024, 680);
  const q = rng(77);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = `rgba(220,232,224,${0.015 + q() * 0.03})`;
    ctx.fillRect(q() * 1024, q() * 680, 40 + q() * 120, 4 + q() * 16);
  }
  ctx.fillStyle = 'rgba(236, 240, 232, 0.86)';
  ctx.font = '600 36px SFMono';
  ctx.fillText('OPEN CONJECTURES (1974–2026)', 48, 86);
  ctx.font = '500 30px SFMono';
  ctx.fillText('Σ 1/n^s = Π (1 - p^-s)^-1   [?]', 54, 178);
  ctx.fillText('∂u/∂t + (u·∇)u = -∇p + ν∇²u', 54, 256);
  ctx.fillText('∀ ε > 0,  |S(n)| > c · n^(1-ε)  ???', 54, 336);
  ctx.fillText('lim sup  f(n) / log(n)  =  ∞   [STUCK]', 54, 418);
  ctx.fillText('DEAD END -> TRY INDUCTION -> FAILS', 54, 498);
  // Chalk strikethrough + bright chalk-red circle around UNSOLVED
  ctx.strokeStyle = 'rgba(235, 92, 74, 0.88)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(760, 560, 195, 58, -0.06, 0, PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f26a58';
  ctx.font = '700 44px SFMono';
  ctx.fillText('UNSOLVED · 50 YRS', 592, 574);
  return tex(ctx.canvas);
}

function makePaperPageTex(title, line2) {
  const ctx = painter(512, 640);
  ctx.fillStyle = '#ddd6c4';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#191d20';
  ctx.font = '700 28px SFMono';
  ctx.fillText(title, 34, 72);
  ctx.font = '600 20px SFMono';
  ctx.fillStyle = '#364048';
  ctx.fillText(line2, 34, 112);
  ctx.fillStyle = '#4c545a';
  for (let y = 156; y < 560; y += 22) {
    ctx.fillRect(34, y, (y % 88 === 0) ? 310 : 430, 6);
  }
  // Red ARXIV stamp
  ctx.strokeStyle = '#c83a2b';
  ctx.lineWidth = 5;
  ctx.strokeRect(272, 520, 200, 66);
  ctx.fillStyle = '#c83a2b';
  ctx.font = '700 26px SFMono';
  ctx.fillText('AI PROOF', 306, 563);
  return tex(ctx.canvas);
}

function makePrimePlaqueTex(numStr) {
  const ctx = painter(256, 256);
  ctx.fillStyle = '#111a20';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f5d976';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.fillStyle = '#f5d976';
  ctx.font = '700 124px SFMono';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 128, 134);
  return tex(ctx.canvas);
}

function makeLeanSplitTex(side) {
  const ctx = painter(640, 720);
  if (side === 'math') {
    ctx.fillStyle = '#13221c';
    ctx.fillRect(0, 0, 640, 720);
    ctx.strokeStyle = 'rgba(220,232,218,0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, 608, 688);
    ctx.fillStyle = '#f5d976';
    ctx.font = '700 32px SFMono';
    ctx.fillText('HUMAN MATH', 46, 86);
    ctx.fillStyle = '#ecefe8';
    ctx.font = '600 44px SFMono';
    ctx.fillText('∀ n > 2,', 46, 220);
    ctx.fillText('  aⁿ + bⁿ ≠ cⁿ', 46, 295);
    ctx.font = '500 28px SFMono';
    ctx.fillStyle = '#9bb5a8';
    ctx.fillText('Proof: Suppose there', 46, 420);
    ctx.fillText('exists a minimal', 46, 466);
    ctx.fillText('counterexample...', 46, 512);
    ctx.fillStyle = '#f0be5e';
    ctx.fillText('(takes years to audit)', 46, 622);
  } else {
    ctx.fillStyle = '#091116';
    ctx.fillRect(0, 0, 640, 720);
    ctx.strokeStyle = 'rgba(200,242,90,0.45)';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, 608, 688);
    ctx.fillStyle = '#c8f25a';
    ctx.font = '700 32px SFMono';
    ctx.fillText('LEAN 4 CODE', 46, 86);
    ctx.fillStyle = '#8ee4ee';
    ctx.font = '600 28px SFMono';
    ctx.fillText('theorem proof_ok', 46, 186);
    ctx.fillStyle = '#f2efe4';
    ctx.fillText('  (n : ℕ) (hn : n > 2) :', 46, 236);
    ctx.fillText('  a^n + b^n ≠ c^n := by', 46, 286);
    ctx.fillStyle = '#c8f25a';
    ctx.fillText('  intro h_contra', 46, 360);
    ctx.fillText('  apply modular_bound', 46, 410);
    ctx.fillText('  exact kernel_check', 46, 460);
    ctx.fillStyle = '#c8f25a';
    ctx.font = '700 30px SFMono';
    ctx.fillText('✓ COMPILED (0.04s)', 46, 622);
  }
  return tex(ctx.canvas);
}

function makeStepTileTex(label, sub, fg, bg) {
  const ctx = painter(256, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.fillStyle = fg;
  ctx.font = '700 54px SFMono';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 108);
  ctx.font = '600 30px SFMono';
  ctx.fillText(sub, 128, 174);
  return tex(ctx.canvas);
}

function makeRedInkPageTex() {
  const ctx = painter(512, 640);
  ctx.fillStyle = '#dfd8c6';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#1b1f22';
  ctx.font = '700 24px SFMono';
  ctx.fillText('PEER REVIEW // PAGE 148', 32, 62);
  ctx.fillStyle = '#484f55';
  for (let y = 110; y < 580; y += 26) ctx.fillRect(32, y, 440, 7);
  // Vivid red ink circle around "FLAW?"
  ctx.strokeStyle = '#d42c20';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(260, 345, 115, 58, -0.1, 0, PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#d42c20';
  ctx.font = '700 40px SFMono';
  ctx.fillText('1 FLAW?', 180, 358);
  return tex(ctx.canvas);
}

function makePhoneTex(mode) {
  const ctx = painter(512, 960);
  if (mode === 'reels') {
    ctx.fillStyle = '#101419';
    ctx.fillRect(0, 0, 512, 960);
    // Unmistakable vertical Reels feed cards + right-side like/comment/share icons
    const cols = ['#24333d', '#342638', '#22382f'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      ctx.fillRect(24, 52 + i * 300, 464, 276);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(228, 155 + i * 300);
      ctx.lineTo(228, 225 + i * 300);
      ctx.lineTo(295, 190 + i * 300);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '700 24px SFMono';
      ctx.fillText('ENDLESS FEED #' + (i + 104), 48, 294 + i * 300);
    }
    // Right-side Reels UI dots (heart, comment, share)
    for (const yy of [580, 665, 750]) {
      ctx.fillStyle = yy === 580 ? '#ef4d58' : '#e6e8ec';
      ctx.beginPath();
      ctx.arc(448, yy, 22, 0, PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f26252';
    ctx.font = '700 34px SFMono';
    ctx.fillText('SCROLLING... 2h 41m', 42, 906);
  } else {
    // Dark-mode Instagram Groupchat DM screen!
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(0, 0, 512, 960);
    ctx.fillStyle = '#181e27';
    ctx.fillRect(0, 0, 512, 134);
    ctx.fillStyle = '#c8f25a';
    ctx.beginPath();
    ctx.arc(62, 74, 26, 0, PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2efe4';
    ctx.font = '700 28px SFMono';
    ctx.fillText('MACRO & POLITICS GC', 106, 68);
    ctx.fillStyle = '#8ee4ee';
    ctx.font = '500 20px SFMono';
    ctx.fillText('LIVE WORLD UPDATES · ACTIVE NOW', 106, 102);

    const msgs = [
      { y: 205, me: false, t1: 'Fed liquidity + global', t2: 'tariff shift breaking now' },
      { y: 345, me: true, t1: 'AI labs just dropped', t2: 'another verified proof' },
      { y: 485, me: false, t1: 'How does this impact', t2: 'energy + chip geopolitics?' },
      { y: 635, me: true, t1: 'DM ME TO JOIN', t2: 'THE GROUPCHAT ->' },
    ];
    for (const m of msgs) {
      ctx.fillStyle = m.me ? '#2a4526' : '#1c242e';
      const bx = m.me ? 96 : 28;
      ctx.fillRect(bx, m.y, 386, 108);
      ctx.strokeStyle = m.me ? '#c8f25a' : '#3d4f60';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, m.y, 386, 108);
      ctx.fillStyle = m.me ? '#e8f8b8' : '#e4e8ec';
      ctx.font = '600 23px SFMono';
      ctx.fillText(m.t1, bx + 20, m.y + 44);
      ctx.fillText(m.t2, bx + 20, m.y + 82);
    }
    // Message input pill
    ctx.fillStyle = '#182028';
    ctx.fillRect(28, 845, 456, 72);
    ctx.strokeStyle = '#c8f25a';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 845, 456, 72);
    ctx.fillStyle = '#c8f25a';
    ctx.font = '700 26px SFMono';
    ctx.fillText('Message... "add me"', 54, 890);
  }
  return tex(ctx.canvas);
}

// Procedural stylized tactical Earth map texture with clear recognizable continents!
function makeEarthMapTex() {
  const ctx = painter(1024, 512);
  ctx.fillStyle = '#0e1b24';
  ctx.fillRect(0, 0, 1024, 512);
  // Subtle tactical lat/lon grid
  ctx.strokeStyle = 'rgba(92, 162, 184, 0.22)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= 1024; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke(); }
  for (let y = 0; y <= 512; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke(); }

  const drawLand = pts => {
    ctx.fillStyle = '#25434c';
    ctx.strokeStyle = '#6ec6d4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  // Stylized clear silhouettes: N. America, S. America, Europe, Africa, Asia, Australia
  drawLand([[95, 92], [235, 82], [305, 130], [272, 205], [220, 232], [178, 224], [132, 168]]);
  drawLand([[236, 252], [306, 266], [336, 336], [292, 434], [254, 424], [238, 330]]);
  drawLand([[458, 90], [568, 86], [588, 152], [532, 174], [462, 162]]);
  drawLand([[460, 190], [556, 196], [602, 274], [562, 396], [514, 398], [466, 294]]);
  drawLand([[578, 82], [818, 92], [872, 172], [810, 264], [708, 278], [634, 244], [584, 176]]);
  drawLand([[790, 326], [892, 334], [902, 408], [802, 412]]);

  // Glowing golden economic/political hubs
  const hubs = [[242, 165], [162, 178], [486, 132], [528, 130], [608, 212], [722, 220], [806, 186], [848, 172], [292, 340], [855, 385]];
  for (const [hx, hy] of hubs) {
    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.arc(hx, hy, 5.5, 0, PI * 2);
    ctx.fill();
  }
  return tex(ctx.canvas);
}

// =============================================================================
// ZONE 1 (0.0 -> 11.0s): BEDROOM -> CHALKBOARD -> GITHUB MATRIX -> NIGHT CITY!
// 4 distinct physical stations in ONE continuous lateral room-to-city journey (~2.8s/shot!)
// =============================================================================
export function buildBedroomAndCityWorld() {
  const { s } = makeScene(0x0b1115, {
    fogDensity: 0.028,
    hemi: 0x76949e,
    bounce: 0x181c20,
    sun: 0xffd7a0,
    key: 2.1,
    sunPos: [-4, 10, 8],
    rim: 0x62acc0,
    rimIntensity: 1.0,
    shadows: false,
  });

  // 1A (x = 0): Late-Night Bedroom Desk & Chunky Y2K ThinkPad
  const desk = group(s, 0, 0, 0);
  box(desk, 13.5, 6.2, 0.25, surface('Concrete', 0x263035, { repeatX: 5, repeatY: 2 }), 4.6, 2.8, -1.35);
  box(desk, 3.2, 0.10, 1.4, surface('Wood', 0x483b31, { roughness: 0.84 }), 0, 0.95, 0.05);
  lightCone(desk, 0, 3.9, 0.1, 0.30, 2.2, 3.4, 0xc8e4cc, 0.09);

  const laptop = group(desk, 0, 1.0, 0.12);
  const chassis = surface('Slate', 0x242c32, { roughness: 0.52, metalness: 0.40 });
  box(laptop, 1.56, 0.08, 1.02, chassis, 0, 0.04, 0.14);
  box(laptop, 1.38, 0.015, 0.54, mat(0x161b1e, 0.65, 0.18), 0, 0.085, 0.06);
  mesh(laptop, new T.CylinderGeometry(0.028, 0.028, 0.03, 12), mat(0xd23426, 0.45, 0.1), 0.02, 0.10, 0.08);
  const lid = group(laptop, 0, 0.08, -0.34);
  lid.rotation.x = -0.14;
  box(lid, 1.58, 1.06, 0.075, chassis, 0, 0.53, 0);
  mesh(lid, new T.PlaneGeometry(1.36, 0.86), new T.MeshBasicMaterial({ map: makeScreenTex('cinna') }), 0, 0.53, 0.044);
  cylinder(desk, 0.10, 0.09, 0.24, mat(0x3a4a48, 0.42, 0.15), -1.12, 1.12, 0.24, 18);

  // 1B (x = 4.8): University Chalkboard of Unsolved Math (same bedroom/study wall!)
  const board = group(s, 4.8, 1.65, -1.12);
  const frameWood = surface('Wood', 0x5c4430, { roughness: 0.78 });
  box(board, 2.38, 1.58, 0.08, frameWood, 0, 0, 0);
  mesh(board, new T.PlaneGeometry(2.18, 1.38), new T.MeshBasicMaterial({ map: makeChalkboardTex() }), 0, 0, 0.046);
  // Chalk ledge + 3 white chalk sticks + felt eraser
  box(board, 2.28, 0.06, 0.18, frameWood, 0, -0.78, 0.09);
  for (let i = 0; i < 3; i++) {
    const ch = cylinder(board, 0.018, 0.018, 0.16, mat(0xe8eae4, 0.92, 0.0), -0.6 + i * 0.22, -0.73, 0.11, 10);
    ch.rotation.z = PI / 2 + (i - 1) * 0.12;
  }
  box(board, 0.24, 0.07, 0.10, mat(0x353b40, 0.9, 0.05), 0.65, -0.72, 0.11);

  // 1C (x = 9.4): Glowing GitHub Contribution Wall Monitor
  const gh = group(s, 9.4, 1.65, -0.85);
  box(gh, 2.22, 1.48, 0.12, chassis, 0, 0, 0);
  mesh(gh, new T.PlaneGeometry(2.04, 1.30), new T.MeshBasicMaterial({ map: makeScreenTex('github') }), 0, 0, 0.066);
  box(gh, 0.24, 0.48, 0.14, surface('Steel', 0x3b444a, { roughness: 0.45, metalness: 0.75 }), 0, -0.92, -0.05);
  box(gh, 0.95, 0.06, 0.42, surface('Steel', 0x3b444a, { roughness: 0.45, metalness: 0.75 }), 0, -1.16, 0.05);

  // 1D (x = 15.6): Nighttime City Apartment Skyline of Glowing Overnight Coding Windows!
  const city = group(s, 15.6, 0.1, -1.2);
  const bldgMat = surface('Concrete', 0x1c252b, { roughness: 0.88, metalness: 0.15 });
  const winOff = mat(0x11181d, 0.4, 0.2);
  const winGreen = new T.MeshBasicMaterial({ color: 0xbaf268 });
  const winAmber = new T.MeshBasicMaterial({ color: 0xf5cc76 });
  const winCyan = new T.MeshBasicMaterial({ color: 0x76d4e4 });
  const cityWins = [];
  const qc = rng(2026);
  const specs = [
    [-1.45, 2.35, 0.82, 0.75, -0.2], [-0.52, 2.95, 0.88, 0.85, 0.15],
    [0.45, 2.65, 0.86, 0.80, -0.1], [1.38, 2.20, 0.82, 0.75, 0.2],
    [-0.95, 3.35, 0.92, 0.82, -1.25], [0.85, 3.25, 0.95, 0.85, -1.2],
  ];
  for (const [bx, bh, bw, bd, bz] of specs) {
    box(city, bw, bh, bd, bldgMat, bx, bh / 2, bz);
    const rows = Math.floor(bh / 0.34);
    for (let r = 0; r < rows - 1; r++) {
      for (let col = -1; col <= 1; col++) {
        const lit = qc() > 0.48;
        const m = lit ? (qc() > 0.62 ? winGreen : qc() > 0.4 ? winAmber : winCyan) : winOff;
        const wm = box(city, 0.17, 0.20, 0.03, m, bx + col * 0.25, 0.36 + r * 0.32, bz + bd / 2 + 0.01);
        if (lit) cityWins.push({ wm, phase: qc() * 12, speed: 1.1 + qc() * 2.5, m });
      }
    }
  }

  const ptDesk = new T.PointLight(0x98e6a8, 5.5, 7, 1.5); ptDesk.position.set(0, 1.8, 1.0); s.add(ptDesk);
  const ptBoard = new T.PointLight(0xffe0aa, 5.8, 7, 1.5); ptBoard.position.set(4.8, 2.2, 1.2); s.add(ptBoard);
  const ptGh = new T.PointLight(0xa4f090, 5.5, 7, 1.5); ptGh.position.set(9.4, 2.0, 1.2); s.add(ptGh);
  const ptCity = new T.PointLight(0x7cc8d8, 6.2, 10, 1.4); ptCity.position.set(15.6, 2.8, 2.5); s.add(ptCity);

  const dust = motes(s, 0xcbe8cc, 110, 22, 4.6, 701, 0.025);

  return {
    s,
    pose(t, c) {
      dust(t, 0.14);
      for (const w of cityWins) {
        w.wm.material = Math.sin(t * w.speed + w.phase) > -0.45 ? w.m : winOff;
      }

      const P1A = cam(0.85, 1.76, 4.35, 0.0, 1.46, -0.12, 38);
      const P1B = cam(0.15, 1.66, 4.05, 0.0, 1.46, -0.12, 37);
      const P2A = cam(4.45, 1.74, 4.95, 4.8, 1.56, -1.12, 39);
      const P2B = cam(5.15, 1.68, 4.65, 4.8, 1.56, -1.12, 38);
      const P3A = cam(9.05, 1.72, 4.85, 9.4, 1.56, -0.85, 39);
      const P3B = cam(9.75, 1.68, 4.55, 9.4, 1.56, -0.85, 38);
      const P4A = cam(15.05, 2.25, 5.25, 15.6, 1.55, -1.2, 41);
      const P4B = cam(16.15, 2.45, 5.65, 15.6, 1.55, -1.2, 42);

      let pose, annotations = [], focusObject;
      if (t < c.puzzles - 0.36) {
        pose = interpCam(P1A, P1B, t / Math.max(0.4, c.puzzles - 0.36));
        annotations.push({ worldPos: new T.Vector3(0.70, 2.04, -0.14), label: 'Cinna Davis', sub: 'high school senior · AI agent', dx: 36, dy: -30, accent: '#c8f25a', alpha: pulse(t, 0.25, 0.3) });
        focusObject = { center: new T.Vector3(0, 1.48, -0.08), rx: 0.85, ry: 0.62, rz: 0.52, shape: 'box' };
      } else if (t < c.puzzles + 0.02) {
        pose = interpCam(P1B, P2A, (t - (c.puzzles - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(4.8, 1.65, -1.12), rx: 1.2, ry: 0.82, rz: 0.15, shape: 'box' };
      } else if (t < c.github - 0.36) {
        pose = interpCam(P2A, P2B, (t - (c.puzzles + 0.02)) / Math.max(0.4, c.github - 0.36 - (c.puzzles + 0.02)));
        annotations.push({ worldPos: new T.Vector3(5.88, 2.38, -1.06), label: 'open conjectures', sub: 'unsolved for 50+ years', dx: 32, dy: -26, accent: '#f26a58', alpha: pulse(t, c.puzzles + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(4.8, 1.65, -1.12), rx: 1.2, ry: 0.82, rz: 0.15, shape: 'box' };
      } else if (t < c.github + 0.02) {
        pose = interpCam(P2B, P3A, (t - (c.github - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(9.4, 1.65, -0.85), rx: 1.15, ry: 0.78, rz: 0.15, shape: 'box' };
      } else if (t < c.overnight - 0.36) {
        pose = interpCam(P3A, P3B, (t - (c.github + 0.02)) / Math.max(0.4, c.overnight - 0.36 - (c.github + 0.02)));
        annotations.push({ worldPos: new T.Vector3(10.42, 2.34, -0.78), label: '100+ proofs', sub: 'pushed to GitHub', dx: 32, dy: -26, accent: '#c8f25a', alpha: pulse(t, c.github + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(9.4, 1.65, -0.85), rx: 1.15, ry: 0.78, rz: 0.15, shape: 'box' };
      } else if (t < c.overnight + 0.02) {
        pose = interpCam(P3B, P4A, (t - (c.overnight - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(15.6, 1.72, -1.2), rx: 1.85, ry: 1.25, rz: 0.9, shape: 'box' };
      } else {
        pose = interpCam(P4A, P4B, (t - (c.overnight + 0.02)) / Math.max(0.4, c.backlog - 0.2 - (c.overnight + 0.02)));
        annotations.push({ worldPos: new T.Vector3(16.65, 2.45, -0.9), label: 'solo coders on X', sub: 'running agents overnight', dx: 34, dy: -24, accent: '#8ee4ee', alpha: pulse(t, c.overnight + 0.08, 0.25) });
        focusObject = { center: new T.Vector3(15.6, 1.72, -1.2), rx: 1.85, ry: 1.25, rz: 0.9, shape: 'box' };
      }
      return { pose, annotations, focusObject };
    },
  };
}

// =============================================================================
// ZONE 2 (11.0 -> 26.8s): SERVER HALL -> JET-WING WIND TUNNEL -> 722 PAPERS -> PRIME LANDSCAPE!
// Every 3D object is immediately recognizable & physically animated!
// =============================================================================
export function buildFrontierLabWorld() {
  const { s } = makeScene(0x0b1217, {
    fogDensity: 0.022,
    hemi: 0x7b9ca8,
    bounce: 0x161c22,
    sun: 0xffd59c,
    key: 2.35,
    sunPos: [-6, 12, 10],
    rim: 0x6cb8d4,
    rimIntensity: 1.3,
    shadows: false,
  });

  // 2A (x = 0): Frontier AI Server Megahall Aisle
  const hall = group(s, 0, 0, 0);
  const rackMat = surface('Steel', 0x202a30, { roughness: 0.52, metalness: 0.65 });
  const ledG = new T.MeshBasicMaterial({ color: 0xc8f25a });
  const ledA = new T.MeshBasicMaterial({ color: 0xf5be58 });
  const ledC = new T.MeshBasicMaterial({ color: 0x76dce8 });
  const ledOff = new T.MeshBasicMaterial({ color: 0x1a262c });
  const srvLeds = [];
  const qs = rng(900);
  for (let i = 0; i < 7; i++) {
    const z = 1.5 - i * 1.75;
    for (const side of [-1, 1]) {
      box(hall, 0.95, 3.6, 1.05, rackMat, side * 1.85, 1.8, z);
      for (let b = 0; b < 6; b++) {
        const m = b % 3 === 0 ? ledG : b % 3 === 1 ? ledC : ledA;
        const lm = box(hall, 0.05, 0.05, 0.04, m, side * 1.36, 0.55 + b * 0.50, z + (b % 2 ? 0.2 : -0.2));
        srvLeds.push({ lm, m, phase: qs() * 14, speed: 2.0 + qs() * 4.0 });
      }
    }
    box(hall, 2.2, 0.07, 0.20, new T.MeshBasicMaterial({ color: 0xdcf0e0 }), 0, 3.55, z);
  }
  lightCone(hall, 0, 3.5, -1.5, 0.4, 2.4, 3.4, 0x9cd8c8, 0.085);

  // 2B (x = 10.0): NAVIER-STOKES JET-WING WIND TUNNEL WITH SMOOTH LAMINAR -> TURBULENT VORTEX STREAMLINES!
  const tunnel = group(s, 10.0, 1.95, 0);
  const wingMat = surface('Steel', 0xc8d6de, { roughness: 0.28, metalness: 0.72 }).clone();
  wingMat.emissive = new T.Color(0x22343e);
  wingMat.emissiveIntensity = 0.55;
  // Realistic extruded NACA Airfoil Wing mounted inside a brushed-steel wind-tunnel frame!
  const wing = mesh(tunnel, airfoilGeo(1.48, 1.32, 0.24), wingMat, -0.25, 0, 0);
  wing.rotation.z = 0.14; // Realistic angle of attack!
  cylinder(tunnel, 0.055, 0.055, 1.25, surface('Steel', 0x4a555e, { roughness: 0.45, metalness: 0.8 }), -0.35, -0.78, 0, 14);
  mesh(tunnel, new T.TorusGeometry(1.52, 0.10, 14, 48), surface('Steel', 0x48545c, { roughness: 0.44, metalness: 0.78 }), 0, 0, 0);

  // 10 crisp glowing aerodynamic smoke ribbons: smooth laminar blue ahead -> violently curling turbulent eddies behind!
  const streamRibbons = [];
  const lamMat = new T.MeshStandardMaterial({ color: 0x76e0f0, emissive: 0x2692a8, emissiveIntensity: 1.1, roughness: 0.25 });
  const turbMat = new T.MeshStandardMaterial({ color: 0xf5be58, emissive: 0xd4781e, emissiveIntensity: 1.2, roughness: 0.25 });
  for (let i = 0; i < 10; i++) {
    const y0 = -0.62 + (i / 9) * 1.24;
    const z0 = ((i % 3) - 1) * 0.32;
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      const px = -1.45 + u * 2.95;
      const bend = Math.exp(-Math.pow((px + 0.25) / 0.55, 2)) * (y0 >= 0 ? 0.28 : -0.18);
      const turbK = smooth((px - 0.18) / 0.9);
      const swirlY = turbK * Math.sin(u * 22 + i * 1.3) * 0.34;
      const swirlZ = turbK * Math.cos(u * 19 + i * 1.7) * 0.28;
      pts.push(new T.Vector3(px, y0 + bend + swirlY, z0 + swirlZ));
    }
    const curve = new T.CatmullRomCurve3(pts);
    const tube = mesh(tunnel, new T.TubeGeometry(curve, 36, 0.024, 7, false), i % 3 === 0 ? turbMat : lamMat);
    streamRibbons.push({ tube, i });
  }
  const tPt = new T.PointLight(0x88dce8, 7.5, 10, 1.3); tPt.position.set(0.5, 1.5, 3.0); tunnel.add(tPt);

  // 2C (x = 20.0): 722 PRINTED RESEARCH PAPERS AVALANCHE + FLUTTERING PAGES!
  const papers = group(s, 20.0, 1.92, 0);
  papers.scale.setScalar(0.84);
  box(papers, 2.9, 0.16, 1.8, surface('Steel', 0x262e34, { roughness: 0.5, metalness: 0.72 }), 0, -1.06, 0);
  const pLight = mat(0xd8d1be, 0.90, 0.03), pMid = mat(0xbfb7a4, 0.92, 0.03), pSeam = mat(0x282c30, 0.95, 0.02);
  const topA = new T.MeshStandardMaterial({ map: makePaperPageTex('THEOREM 419 // AI', 'OPENAI MATH · 2026'), roughness: 0.84 });
  const topB = new T.MeshStandardMaterial({ map: makePaperPageTex('722 MANUSCRIPTS', '372 OPEN CONJECTURES'), roughness: 0.84 });
  const stacks = [];
  const stSpecs = [[-0.88, 0.36, 1.05, 0.10], [0.0, 0.32, 1.56, -0.04], [0.88, 0.34, 1.22, -0.11], [-0.56, -0.38, 1.42, 0.06], [0.54, -0.38, 1.32, -0.07]];
  for (let i = 0; i < stSpecs.length; i++) {
    const [sx, sz, h, rotY] = stSpecs[i];
    const st = group(papers, sx, -0.98, sz);
    st.rotation.y = rotY;
    const layers = Math.round(h / 0.15);
    for (let j = 0; j < layers; j++) {
      const jx = (j % 2 ? 0.022 : -0.020);
      box(st, 0.70, 0.115, 0.88, j % 2 === 0 ? pLight : pMid, jx, 0.06 + j * 0.142, 0);
      box(st, 0.68, 0.02, 0.86, pSeam, jx, 0.128 + j * 0.142, 0);
    }
    const pg = mesh(st, new T.PlaneGeometry(0.68, 0.86), i === 1 ? topB : topA, 0, layers * 0.142 + 0.008, 0);
    pg.rotation.x = -PI / 2;
    stacks.push({ st, delay: i * 0.14 });
  }
  // 8 individual printed sheets fluttering down into the stacks!
  const flyPages = [];
  const qf = rng(722);
  for (let i = 0; i < 8; i++) {
    const fp = mesh(papers, new T.PlaneGeometry(0.42, 0.54), topA, (qf() - 0.5) * 2.2, 1.4 + qf() * 1.4, (qf() - 0.5) * 1.2);
    fp.material.side = T.DoubleSide;
    flyPages.push({ fp, x0: fp.position.x, z0: fp.position.z, phase: qf() * 6 });
  }
  const pPt = new T.PointLight(0xffdca0, 7.2, 11, 1.3); pPt.position.set(1.2, 2.8, 3.0); papers.add(pPt);

  // 2D (x = 30.0): RIEMANN HYPOTHESIS SCULPTED 3D PRIME-NUMBER CRITICAL-LINE LANDSCAPE!
  const riemann = group(s, 30.0, 1.95, 0);
  const brass = surface('Steel', 0xb28a46, { roughness: 0.34, metalness: 0.84 });
  const outerRing = mesh(riemann, new T.TorusGeometry(1.50, 0.08, 14, 48), brass, 0, 0, 0);
  // Gleaming vertical Critical Line rail Re(s) = 1/2
  cylinder(riemann, 0.028, 0.028, 2.85, new T.MeshStandardMaterial({ color: 0xe6f87a, emissive: 0x9cd828, emissiveIntensity: 1.4 }), 0, 0, 0.02, 12);
  // 8 unmistakably readable sculpted 3D Prime Numeral Plaques (2, 3, 5, 7, 11, 13, 17, 19) aligning onto the critical line!
  const primeNums = ['2', '3', '5', '7', '11', '13', '17', '19'];
  const plaques = [];
  for (let i = 0; i < primeNums.length; i++) {
    const yy = -1.08 + (i / (primeNums.length - 1)) * 2.16;
    const xOff = (i % 2 === 0 ? 1 : -1) * (0.48 + (i % 3) * 0.16);
    const pMat = new T.MeshBasicMaterial({ map: makePrimePlaqueTex(primeNums[i]) });
    const tile = mesh(riemann, new T.BoxGeometry(0.26, 0.26, 0.05), pMat, xOff, yy, 0.08);
    plaques.push({ tile, xOff, yy });
  }
  const rPt = new T.PointLight(0xffe098, 7.5, 11, 1.3); rPt.position.set(-1.0, 1.5, 3.2); riemann.add(rPt);

  const dust = motes(s, 0xc8dce0, 140, 40, 5.5, 555, 0.025);

  return {
    s,
    pose(t, c) {
      dust(t, 0.14);
      for (const l of srvLeds) l.lm.material = Math.sin(t * l.speed + l.phase) > 0.15 ? l.m : ledOff;

      // Animate Navier-Stokes vortex oscillation
      wing.rotation.z = 0.14 + Math.sin(t * 3.0) * 0.03;
      for (const r of streamRibbons) {
        r.tube.rotation.x = Math.sin(t * 4.5 + r.i * 0.7) * 0.14;
      }
      // Animate 722 papers drop + fluttering sheets
      for (const st of stacks) {
        const dk = smoother((t - (c.papers - 0.35 + st.delay)) / 0.45);
        st.st.position.y = mix(2.2, -0.98, dk);
      }
      for (const f of flyPages) {
        const u = ((t - c.papers + f.phase) % 2.4 + 2.4) % 2.4 / 2.4;
        f.fp.position.set(f.x0 + Math.sin(t * 3 + f.phase) * 0.25, mix(1.9, -0.5, u), f.z0);
        f.fp.rotation.set(t * 2.2 + f.phase, t * 1.4, Math.sin(t * 2 + f.phase) * 0.5);
      }
      // Animate prime plaques snapping cleanly onto Re(s) = 1/2!
      outerRing.rotation.z = t * 0.18;
      const alignK = smoother((t - (c.riemann - 0.15)) / 1.15);
      for (const p of plaques) {
        p.tile.position.x = mix(p.xOff, 0.0, alignK);
        p.tile.rotation.y = Math.sin(t * 1.8 + p.yy) * 0.14;
      }

      const P1A = cam(0.0, 1.92, 4.65, 0.0, 1.68, -6.0, 42);
      const P1B = cam(0.0, 1.86, 1.65, 0.0, 1.68, -8.5, 42);
      const P2A = cam(9.35, 2.08, 7.25, 10.0, 1.72, 0.0, 40);
      const P2B = cam(10.65, 1.98, 6.85, 10.0, 1.72, 0.0, 39);
      const P3A = cam(19.15, 3.80, 6.20, 20.0, 1.65, 0.0, 40);
      const P3B = cam(20.75, 3.52, 5.85, 20.0, 1.65, 0.0, 39);
      const P4A = cam(29.35, 2.08, 7.35, 30.0, 1.72, 0.0, 40);
      const P4B = cam(30.65, 1.98, 6.95, 30.0, 1.72, 0.0, 39);

      let pose, annotations = [], focusObject;
      if (t < c.navier - 0.38) {
        pose = interpCam(P1A, P1B, (t - (c.backlog - 0.25)) / Math.max(0.5, c.navier - 0.38 - (c.backlog - 0.25)));
        annotations.push({ worldPos: new T.Vector3(1.15, 2.15, -1.6), label: 'AI frontier labs', sub: 'OpenAI · Anthropic clusters', dx: 26, dy: -24, accent: '#8ee4ee', alpha: pulse(t, c.backlog + 0.05, 0.3) });
        focusObject = { center: new T.Vector3(0, 1.75, -1.5), rx: 1.5, ry: 1.0, rz: 1.5, shape: 'box' };
      } else if (t < c.navier + 0.02) {
        pose = interpCam(P1B, P2A, (t - (c.navier - 0.38)) / 0.40);
        focusObject = { center: new T.Vector3(10.0, 1.95, 0), rx: 1.6, ry: 1.6, rz: 0.6, shape: 'circle' };
      } else if (t < c.papers - 0.38) {
        pose = interpCam(P2A, P2B, (t - (c.navier + 0.02)) / Math.max(0.4, c.papers - 0.38 - (c.navier + 0.02)));
        annotations.push({ worldPos: new T.Vector3(11.15, 2.48, 0.12), label: 'Navier–Stokes', sub: '$1M fluid turbulence', dx: -36, dy: -22, accent: '#8ee4ee', alpha: pulse(t, c.navier + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(10.0, 1.95, 0), rx: 1.6, ry: 1.6, rz: 0.6, shape: 'circle' };
      } else if (t < c.papers + 0.02) {
        pose = interpCam(P2B, P3A, (t - (c.papers - 0.38)) / 0.40);
        focusObject = { center: new T.Vector3(20.0, 1.92, 0), rx: 1.38, ry: 1.05, rz: 0.85, shape: 'box' };
      } else if (t < c.riemann - 0.38) {
        pose = interpCam(P3A, P3B, (t - (c.papers + 0.02)) / Math.max(0.4, c.riemann - 0.38 - (c.papers + 0.02)));
        annotations.push({ worldPos: new T.Vector3(20.88, 2.55, 0.2), label: '722 papers', sub: 'dumped in 1 week', dx: 34, dy: -26, accent: '#f5d976', alpha: pulse(t, c.papers + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(20.0, 1.92, 0), rx: 1.38, ry: 1.05, rz: 0.85, shape: 'box' };
      } else if (t < c.riemann + 0.02) {
        pose = interpCam(P3B, P4A, (t - (c.riemann - 0.38)) / 0.40);
        focusObject = { center: new T.Vector3(30.0, 1.95, 0), rx: 1.56, ry: 1.56, rz: 0.35, shape: 'circle' };
      } else {
        pose = interpCam(P4A, P4B, (t - (c.riemann + 0.02)) / Math.max(0.4, c.laptop - 0.2 - (c.riemann + 0.02)));
        annotations.push({ worldPos: new T.Vector3(31.18, 2.48, 0.12), label: 'Riemann Hypothesis', sub: '160-yr prime mystery', dx: -38, dy: -24, accent: '#c8f25a', alpha: pulse(t, c.riemann + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(30.0, 1.95, 0), rx: 1.56, ry: 1.56, rz: 0.35, shape: 'circle' };
      }
      return { pose, annotations, focusObject };
    },
  };
}

// =============================================================================
// ZONE 3 (26.8 -> 43.5s): SPOTLIGHT LAPTOP -> MATH-TO-LEAN GLASS SLAB ->
//   RED-INK PEER REVIEW MAGNIFYING GLASS -> HIGH-CRAFT LABELED PCB VERIFIER!
// =============================================================================
export function buildLeanVerifierWorld() {
  const { s } = makeScene(0x0b1216, {
    fogDensity: 0.024,
    hemi: 0x7fa0ac,
    bounce: 0x182026,
    sun: 0xffd7a0,
    key: 2.3,
    sunPos: [-5, 11, 9],
    rim: 0x6ec0d6,
    rimIntensity: 1.25,
    shadows: false,
  });

  // 3A (x = 0): Sleek Open Laptop in Dark Spotlight ("How can someone with a laptop...")
  const solo = group(s, 0, 1.45, 0);
  const alu = surface('Steel', 0x66727a, { roughness: 0.34, metalness: 0.78 });
  box(solo, 1.62, 0.06, 1.06, alu, 0, -0.35, 0.20);
  box(solo, 1.42, 0.015, 0.56, mat(0x181e22, 0.6, 0.2), 0, -0.31, 0.14);
  const sLid = group(solo, 0, -0.32, -0.32);
  box(sLid, 1.62, 1.08, 0.055, alu, 0, 0.54, 0);
  mesh(sLid, new T.PlaneGeometry(1.44, 0.92), new T.MeshBasicMaterial({ map: makeScreenTex('cinna') }), 0, 0.54, 0.034);
  lightCone(solo, 0, 2.4, 0.1, 0.28, 1.8, 3.2, 0x9ce0e8, 0.10);

  // 3B (x = 9.0): Lean 4 Dual Glass Slab (Handwritten Math -> Executable Lean 4 Code!)
  const split = group(s, 9.0, 1.85, 0);
  const frameM = surface('Steel', 0x526068, { roughness: 0.42, metalness: 0.78 });
  // Left panel (Human Math)
  box(split, 1.38, 1.56, 0.08, frameM, -0.82, 0, 0);
  mesh(split, new T.PlaneGeometry(1.28, 1.46), new T.MeshBasicMaterial({ map: makeLeanSplitTex('math') }), -0.82, 0, 0.046);
  // Right panel (Lean 4 Code)
  box(split, 1.38, 1.56, 0.08, frameM, 0.82, 0, 0);
  mesh(split, new T.PlaneGeometry(1.28, 1.46), new T.MeshBasicMaterial({ map: makeLeanSplitTex('lean') }), 0.82, 0, 0.046);
  // Glowing conversion bridge arrows between them
  const arrowMat = new T.MeshStandardMaterial({ color: 0xc8f25a, emissive: 0x94d228, emissiveIntensity: 1.4 });
  for (const ay of [-0.35, 0, 0.35]) {
    const ar = cylinder(split, 0.03, 0.03, 0.32, arrowMat, 0, ay, 0.06, 10);
    ar.rotation.z = PI / 2;
  }

  // 3C (x = 18.0): Peer-Review Archive Desk + Red-Ink Page + Realistic Brass Magnifying Glass!
  const review = group(s, 18.0, 1.80, 0);
  box(review, 2.7, 0.12, 1.7, surface('Wood', 0x45372d, { roughness: 0.82 }), 0, -0.78, 0);
  // Thick stack of manuscripts with red-ink marked "1 FLAW?" page on top
  box(review, 1.35, 0.42, 1.62, mat(0xcbc4b2, 0.88, 0.03), 0, -0.52, 0);
  const redPage = mesh(review, new T.PlaneGeometry(1.30, 1.58), new T.MeshBasicMaterial({ map: makeRedInkPageTex() }), 0, -0.30, 0);
  redPage.rotation.x = -PI / 2;
  // Realistic 3D Brass Magnifying Glass scanning above the page!
  const mag = group(review, 0.15, 0.28, 0.25);
  const brassM = surface('Steel', 0xc4984a, { roughness: 0.30, metalness: 0.86 });
  const rimRing = mesh(mag, new T.TorusGeometry(0.42, 0.042, 14, 36), brassM, 0, 0, 0);
  rimRing.rotation.x = PI / 2 - 0.22;
  const lensMesh = mesh(mag, new T.CylinderGeometry(0.40, 0.40, 0.025, 28), new T.MeshStandardMaterial({ color: 0xb8eef8, transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.1 }), 0, 0, 0);
  lensMesh.rotation.x = -0.22;
  const handle = cylinder(mag, 0.04, 0.052, 0.72, surface('Wood', 0x4a2e20, { roughness: 0.7 }), 0.56, -0.10, 0.45, 14);
  handle.rotation.set(0.45, 0, -0.95);

  // 3D (x = 27.0): HIGH-CRAFT LABELED PCB CIRCUIT-BOARD LOGIC VERIFIER!
  // Zero ambiguous dark polygons: unmistakable green-slate PCB, gold traces, labeled STEP 1..4/FAKE/QED tiles!
  const pcb = group(s, 27.0, 1.85, 0);
  pcb.rotation.x = 0.26; // Tilted smoothly toward camera so every label & gold copper trace reads 100% clearly!
  const pcbMat = surface('Slate', 0x16322a, { roughness: 0.52, metalness: 0.28 });
  const goldMat = surface('Steel', 0xd6ae4a, { roughness: 0.28, metalness: 0.88 });
  const traceOff = new T.MeshStandardMaterial({ color: 0x5c7268, emissive: 0x182824, emissiveIntensity: 0.4, roughness: 0.35, metalness: 0.7 });
  const traceLit = new T.MeshStandardMaterial({ color: 0xc8f25a, emissive: 0x9ce228, emissiveIntensity: 1.6, roughness: 0.2 });

  // Main beveled PCB board + metallic frame
  mesh(pcb, roundedBoxGeo(3.25, 2.05, 0.14, 0.12, 0.02), pcbMat, 0, 0, 0);
  // Corner brass mounting screws
  for (const sx of [-1.45, 1.45]) for (const sy of [-0.85, 0.85]) cylinder(pcb, 0.06, 0.06, 0.18, goldMat, sx, sy, 0.03, 12).rotation.x = PI / 2;

  // Gold copper bus traces connecting the 4 step sockets!
  const traces = [];
  for (let i = 0; i < 3; i++) {
    const tr = box(pcb, 0.42, 0.065, 0.04, traceOff, -0.78 + i * 0.78, 0.10, 0.09);
    traces.push(tr);
  }
  // 4 Unmistakable Labeled 3D Logic Tiles (`STEP 1`, `STEP 2`, `STEP 3`, `FAKE` -> `QED`)!
  const tileSpecs = [
    { x: -1.17, ok: makeStepTileTex('STEP 1', 'AXIOM', '#c8f25a', '#102418'), idle: makeStepTileTex('STEP 1', 'AXIOM', '#8ee4ee', '#101d24') },
    { x: -0.39, ok: makeStepTileTex('STEP 2', 'LEMMA', '#c8f25a', '#102418'), idle: makeStepTileTex('STEP 2', 'LEMMA', '#8ee4ee', '#101d24') },
    { x: 0.39, ok: makeStepTileTex('STEP 3', 'BOUND', '#c8f25a', '#102418'), idle: makeStepTileTex('STEP 3', 'BOUND', '#8ee4ee', '#101d24') },
    { x: 1.17, ok: makeStepTileTex('QED', '0 GAPS', '#c8f25a', '#102418'), idle: makeStepTileTex('STEP 4', 'CHECK', '#f5d976', '#1e1b12'), bad: makeStepTileTex('FAKE!', 'FAIL', '#ff5a4a', '#2c0c0a') },
  ];
  const pcbTileBodyMat = surface('Slate', 0x162228, { roughness: 0.44, metalness: 0.52 });
  const pcbTiles = tileSpecs.map(sp => {
    // Gold socket base
    box(pcb, 0.64, 0.64, 0.06, goldMat, sp.x, 0.10, 0.09);
    const tileGrp = group(pcb, sp.x, 0.10, 0.17);
    // Beveled dark tile chassis + crisp normalized-UV front sticker plane so STEP 1/2/3/FAKE!/QED read razor-sharp!
    mesh(tileGrp, roundedBoxGeo(0.56, 0.56, 0.12, 0.05, 0.014), pcbTileBodyMat, 0, 0, 0);
    const matTile = new T.MeshBasicMaterial({ map: sp.idle });
    mesh(tileGrp, new T.PlaneGeometry(0.50, 0.50), matTile, 0, 0, 0.082);
    return { tm: tileGrp, matTile, sp };
  });

  // Glowing LED PCB status readout banner along bottom of board (`LEAN 4 KERNEL`)
  const statusIdleTex = makeStepTileTex('LEAN 4', 'VERIFY', '#8ee4ee', '#0d1a20');
  const statusFailTex = makeStepTileTex('FAILED', 'REJECT', '#ff5a4a', '#280a08');
  const statusOkTex = makeStepTileTex('PASSED', '0 GAPS', '#c8f25a', '#102414');
  const statusBannerMat = new T.MeshBasicMaterial({ map: statusIdleTex });
  box(pcb, 1.55, 0.44, 0.08, statusBannerMat, 0, -0.62, 0.11);

  const ptPcb = new T.PointLight(0xd8f0dc, 6.8, 10, 1.4); ptPcb.position.set(27.0, 2.6, 3.2); s.add(ptPcb);
  const ptRev = new T.PointLight(0xffdaa0, 7.2, 10, 1.4); ptRev.position.set(18.0, 3.6, 2.2); s.add(ptRev);
  const ptSplit = new T.PointLight(0xa8e8d8, 6.2, 10, 1.4); ptSplit.position.set(9.0, 2.4, 3.0); s.add(ptSplit);

  const dust = motes(s, 0xc8dce0, 120, 36, 5.2, 909, 0.024);

  return {
    s,
    pose(t, c) {
      dust(t, 0.14);

      // 3A: Laptop lid smoothly opens into view
      const openK = smoother((t - (c.laptop - 0.4)) / 1.0);
      sLid.rotation.x = mix(-1.2, -0.15, openK);

      // 3C: Magnifying glass physically orbits over "1 FLAW?"
      mag.position.x = 0.05 + Math.sin(t * 2.4) * 0.28;
      mag.position.z = 0.18 + Math.cos(t * 1.9) * 0.18;

      // 3D: PCB Logic Verifier — tile 4 turns red "FAKE! / FAIL" & ejects on `fails`, then locks green "QED / 0 GAPS" on `compiles`!
      const isFail = t >= c.fails + 0.16 && t < c.compiles - 0.05;
      const isCompiled = t >= c.compiles - 0.05;
      const failK = pulse(t, c.fails + 0.18, 0.28) * (1 - pulse(t, c.compiles - 0.12, 0.14));
      const compK = pulse(t, c.compiles, 0.32);

      statusBannerMat.map = isFail ? statusFailTex : isCompiled ? statusOkTex : statusIdleTex;
      for (let i = 0; i < traces.length; i++) {
        traces[i].material = isCompiled ? traceLit : traceOff;
      }
      pcbTiles.forEach((pt, idx) => {
        if (idx === 3 && isFail) {
          pt.matTile.map = pt.sp.bad;
          pt.tm.position.set(pt.sp.x + failK * 0.16, 0.10 + failK * 0.48, 0.18 + failK * 0.65);
          pt.tm.rotation.set(failK * 0.65, failK * 0.55, failK * 0.4);
        } else if (isCompiled) {
          pt.matTile.map = pt.sp.ok;
          pt.tm.position.set(pt.sp.x, 0.10, 0.18);
          pt.tm.rotation.set(0, 0, 0);
        } else {
          pt.matTile.map = idx < 2 && t > c.fakes + 0.5 ? pt.sp.ok : pt.sp.idle;
          pt.tm.position.set(pt.sp.x, 0.10, 0.18);
          pt.tm.rotation.set(0, 0, 0);
        }
      });

      const P1A = cam(0.55, 1.85, 4.45, 0.0, 1.52, 0.0, 39);
      const P1B = cam(-0.35, 1.72, 4.05, 0.0, 1.52, 0.0, 38);
      const P2A = cam(8.65, 1.92, 7.35, 9.0, 1.72, 0.0, 40);
      const P2B = cam(9.35, 1.88, 6.95, 9.0, 1.72, 0.0, 39);
      const P3A = cam(17.55, 3.85, 3.65, 18.0, 1.55, 0.05, 40);
      const P3B = cam(18.45, 3.55, 3.35, 18.0, 1.55, 0.05, 39);
      const P4A = cam(26.55, 2.08, 7.45, 27.0, 1.72, 0.0, 40);
      const P4B = cam(27.45, 1.98, 7.05, 27.0, 1.72, 0.0, 39);

      let pose, annotations = [], focusObject;
      if (t < c.lean - 0.36) {
        pose = interpCam(P1A, P1B, (t - (c.laptop - 0.25)) / Math.max(0.4, c.lean - 0.36 - (c.laptop - 0.25)));
        focusObject = { center: new T.Vector3(0, 1.55, 0), rx: 0.88, ry: 0.62, rz: 0.52, shape: 'box' };
      } else if (t < c.lean + 0.02) {
        pose = interpCam(P1B, P2A, (t - (c.lean - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(9.0, 1.85, 0), rx: 1.55, ry: 0.82, rz: 0.12, shape: 'box' };
      } else if (t < c.flaw - 0.36) {
        pose = interpCam(P2A, P2B, (t - (c.lean + 0.02)) / Math.max(0.4, c.flaw - 0.36 - (c.lean + 0.02)));
        annotations.push({ worldPos: new T.Vector3(10.32, 2.55, 0.05), label: 'Lean 4', sub: 'math -> strict code', dx: 30, dy: -26, accent: '#c8f25a', alpha: pulse(t, c.lean + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(9.0, 1.85, 0), rx: 1.55, ry: 0.82, rz: 0.12, shape: 'box' };
      } else if (t < c.flaw + 0.02) {
        pose = interpCam(P2B, P3A, (t - (c.flaw - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(18.0, 1.65, 0), rx: 1.0, ry: 0.72, rz: 0.9, shape: 'box' };
      } else if (t < c.fakes - 0.36) {
        pose = interpCam(P3A, P3B, (t - (c.flaw + 0.02)) / Math.max(0.4, c.fakes - 0.36 - (c.flaw + 0.02)));
        annotations.push({ worldPos: new T.Vector3(18.78, 2.02, 0.25), label: 'manual peer review', sub: 'years to find 1 flaw', dx: 34, dy: -26, accent: '#f26a58', alpha: pulse(t, c.flaw + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(18.0, 1.65, 0), rx: 1.0, ry: 0.72, rz: 0.9, shape: 'box' };
      } else if (t < c.fakes + 0.02) {
        pose = interpCam(P3B, P4A, (t - (c.fakes - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(27.0, 1.85, 0), rx: 1.65, ry: 1.08, rz: 0.25, shape: 'box' };
      } else {
        pose = interpCam(P4A, P4B, (t - (c.fakes + 0.02)) / Math.max(0.4, c.scrolling - 0.2 - (c.fakes + 0.02)));
        annotations.push({
          worldPos: new T.Vector3(28.38, 2.75, 0.12),
          label: isFail ? 'build failed' : isCompiled ? 'compiled clean' : 'Lean 4 verifier',
          sub: isFail ? 'faked step rejected' : isCompiled ? '0 gaps · airtight logic' : 'checks every step',
          dx: 28,
          dy: -24,
          accent: isFail ? '#ff5a4a' : isCompiled ? '#c8f25a' : '#8ee4ee',
          alpha: pulse(t, c.fakes + 0.06, 0.25),
        });
        focusObject = { center: new T.Vector3(27.0, 1.85, 0), rx: 1.65, ry: 1.08, rz: 0.25, shape: 'box' };
      }
      return { pose, annotations, focusObject };
    },
  };
}

// =============================================================================
// ZONE 4 (43.5 -> 61.0s): SCROLLING REELS PHONE -> 3-DISCIPLINE WORKBENCH ->
//   BREAKTHROUGH TERMINAL -> PAINTED-CONTINENT 3D EARTH -> INSTAGRAM DM PHONE!
// =============================================================================
export function buildCtaAndGlobeWorld() {
  const { s } = makeScene(0x0b1116, {
    fogDensity: 0.022,
    hemi: 0x7b9ca8,
    bounce: 0x161c22,
    sun: 0xffd7a0,
    key: 2.3,
    sunPos: [-6, 12, 10],
    rim: 0x6cb8d4,
    rimIntensity: 1.25,
    shadows: false,
  });

  const titanium = surface('Steel', 0x3b444c, { roughness: 0.34, metalness: 0.85 });

  // 4A (x = 0): Hyper-Realistic Rounded-Corner 3D Smartphone Scrolling Reels!
  const phoneReels = group(s, 0, 1.82, 0);
  phoneReels.scale.setScalar(0.84);
  mesh(phoneReels, roundedBoxGeo(1.12, 2.12, 0.10, 0.14, 0.022), titanium, 0, 0, 0);
  mesh(phoneReels, new T.PlaneGeometry(0.98, 1.92), new T.MeshBasicMaterial({ map: makePhoneTex('reels') }), 0, 0, 0.075);

  // 4B (x = 9.0): Tri-Discipline 3D Artifact Workbench (Math Polyhedron + Physics Atom + Gold-Pinned CPU Microchip!)
  const bench = group(s, 9.0, 1.85, 0);
  box(bench, 3.8, 0.10, 1.35, surface('Steel', 0x2a353e, { roughness: 0.48, metalness: 0.70 }), 0, -0.78, 0);
  const goldM = surface('Steel', 0xf0c65c, { roughness: 0.26, metalness: 0.78 }).clone();
  goldM.emissive = new T.Color(0x4a3208);
  goldM.emissiveIntensity = 0.55;
  // Left: MATH — Gleaming Brass Polyhedron (Dodecahedron)
  const mathObj = mesh(bench, new T.DodecahedronGeometry(0.42, 0), goldM, -1.12, -0.04, 0);
  // Center: PHYSICS — Spinning 3D Quantum Atom (3 tilted orbital rings + glowing core & electrons!)
  const atomObj = group(bench, 0, 0.02, 0);
  mesh(atomObj, new T.SphereGeometry(0.16, 16, 14), new T.MeshStandardMaterial({ color: 0x8ee4ee, emissive: 0x2ca8c0, emissiveIntensity: 1.4 }), 0, 0, 0);
  const orbMat = new T.MeshStandardMaterial({ color: 0xa8ecfa, emissive: 0x3298b0, emissiveIntensity: 0.9, roughness: 0.2 });
  for (let i = 0; i < 3; i++) {
    const ring = mesh(atomObj, new T.TorusGeometry(0.46, 0.022, 10, 36), orbMat, 0, 0, 0);
    ring.rotation.set(PI / 3, i * (PI / 3), 0);
  }
  // Right: CS — Detailed Gold-Pinned Silicon CPU Microchip!
  const cpuObj = group(bench, 1.12, -0.02, 0);
  cpuObj.rotation.x = 0.35;
  mesh(cpuObj, roundedBoxGeo(0.76, 0.76, 0.08, 0.05, 0.01), surface('Slate', 0x1c3d32, { roughness: 0.42, metalness: 0.4 }), 0, 0, 0);
  const dieMat = surface('Steel', 0xa6b4be, { roughness: 0.24, metalness: 0.85 }).clone();
  dieMat.emissive = new T.Color(0x1c2c34);
  dieMat.emissiveIntensity = 0.45;
  mesh(cpuObj, roundedBoxGeo(0.44, 0.44, 0.11, 0.03, 0.01), dieMat, 0, 0, 0.03);
  for (let p = -3; p <= 3; p++) {
    box(cpuObj, 0.04, 0.10, 0.03, goldM, p * 0.095, 0.42, 0);
    box(cpuObj, 0.04, 0.10, 0.03, goldM, p * 0.095, -0.42, 0);
    box(cpuObj, 0.10, 0.04, 0.03, goldM, 0.42, p * 0.095, 0);
    box(cpuObj, 0.10, 0.04, 0.03, goldM, -0.42, p * 0.095, 0);
  }

  // 4C (x = 18.0): Glowing Breakthrough Terminal (`THEOREM VERIFIED · 0 GAPS`)
  const term = group(s, 18.0, 1.85, 0);
  box(term, 2.24, 1.48, 0.14, surface('Slate', 0x222a30, { roughness: 0.5, metalness: 0.45 }), 0, 0, 0);
  mesh(term, new T.PlaneGeometry(2.06, 1.30), new T.MeshBasicMaterial({ map: makeScreenTex('breakthrough') }), 0, 0, 0.078);

  // 4D (x = 27.0): Detailed Painted-Continent 3D Tactical World Globe + Economic/Geopolitical Arcs!
  const globe = group(s, 27.0, 1.92, 0);
  const R = 1.42;
  mesh(globe, new T.SphereGeometry(R, 40, 30), new T.MeshStandardMaterial({ map: makeEarthMapTex(), roughness: 0.58, metalness: 0.22 }), 0, 0, 0);
  // Glowing golden geopolitical & trade arcs linking continents!
  const arcMat = new T.MeshBasicMaterial({ color: 0xc8f25a });
  const arcPairs = [
    [[40, -74], [51, 0]], [[51, 0], [25, 55]], [[25, 55], [35, 139]],
    [[35, 139], [34, -118]], [[40, -74], [-23, -46]], [[51, 0], [31, 121]],
  ];
  const ll = (la, lo, r = R + 0.02) => {
    const phi = (90 - la) * (PI / 180), th = (lo + 180) * (PI / 180);
    return new T.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
  };
  for (const [a, b] of arcPairs) {
    const va = ll(a[0], a[1]), vb = ll(b[0], b[1]);
    const mid = va.clone().add(vb).multiplyScalar(0.5).normalize().multiplyScalar(R + 0.36);
    const curve = new T.QuadraticBezierCurve3(va, mid, vb);
    mesh(globe, new T.TubeGeometry(curve, 24, 0.016, 6, false), arcMat);
  }

  // 4E (x = 36.0): Hyper-Realistic Rounded-Corner 3D Smartphone — Instagram DM Groupchat!
  const phoneDm = group(s, 36.0, 1.82, 0);
  phoneDm.scale.setScalar(0.84);
  mesh(phoneDm, roundedBoxGeo(1.12, 2.12, 0.10, 0.14, 0.022), titanium, 0, 0, 0);
  mesh(phoneDm, new T.PlaneGeometry(0.98, 1.92), new T.MeshBasicMaterial({ map: makePhoneTex('dm') }), 0, 0, 0.075);

  const ptGlobe = new T.PointLight(0xa4dce8, 8.2, 12, 1.3); ptGlobe.position.set(25.5, 3.2, 4.0); s.add(ptGlobe);
  const ptBench = new T.PointLight(0xffdaa0, 7.6, 10, 1.4); ptBench.position.set(9.0, 3.2, 3.2); s.add(ptBench);

  const dust = motes(s, 0xc8dce0, 130, 44, 5.2, 111, 0.024);

  return {
    s,
    pose(t, c) {
      dust(t, 0.14);

      // 4A: Phone tilts & sweeps aside on "Stop wasting your time scrolling reels"
      const toss = smoother((t - (c.scrolling + 1.0)) / 1.1);
      phoneReels.rotation.set(mix(0.06, -0.35, toss), mix(-0.18, 0.72, toss), mix(0.03, -0.28, toss));

      // 4B: Artifacts spin gracefully
      mathObj.rotation.set(t * 0.65, t * 0.9, 0);
      atomObj.rotation.set(t * 0.5, t * 1.1, t * 0.3);
      cpuObj.rotation.y = Math.sin(t * 1.2) * 0.35;

      // 4D: Earth rotates steadily with Europe/Africa/Americas continents + trade arcs facing front!
      globe.rotation.y = 2.85 + (t - (c.world - 1.5)) * 0.45;
      // 4E: DM Phone subtle floating angle
      phoneDm.rotation.set(0.04, Math.sin(t * 1.2) * 0.10 - 0.05, 0);

      const P1A = cam(0.45, 1.92, 6.75, 0.0, 1.86, 0.0, 40);
      const P1B = cam(-0.35, 1.86, 6.35, 0.0, 1.86, 0.0, 39);
      const P2A = cam(8.55, 2.25, 7.65, 9.0, 1.68, 0.0, 40);
      const P2B = cam(9.45, 2.18, 7.25, 9.0, 1.68, 0.0, 39);
      const P3A = cam(17.55, 1.92, 6.25, 18.0, 1.72, 0.0, 40);
      const P3B = cam(18.45, 1.88, 5.85, 18.0, 1.72, 0.0, 39);
      const P4A = cam(26.35, 2.15, 7.45, 27.0, 1.72, 0.0, 40);
      const P4B = cam(27.65, 2.05, 7.05, 27.0, 1.72, 0.0, 39);
      const P5A = cam(35.55, 1.92, 6.75, 36.0, 1.86, 0.0, 40);
      const P5B = cam(36.35, 1.88, 6.35, 36.0, 1.86, 0.0, 39);

      const tWorldStart = c.world - 1.45; // Start globe sweep right on "exciting conversations and get live updates"!
      let pose, annotations = [], focusObject;

      if (t < c.disciplines - 0.36) {
        pose = interpCam(P1A, P1B, (t - (c.scrolling - 0.25)) / Math.max(0.4, c.disciplines - 0.36 - (c.scrolling - 0.25)));
        annotations.push({ worldPos: new T.Vector3(0.42, 2.66, 0.08), label: 'doomscrolling', sub: 'hours burned on feed', dx: 26, dy: -26, accent: '#f26a58', alpha: pulse(t, c.scrolling + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(0, 1.82, 0), rx: 0.54, ry: 0.92, rz: 0.14, shape: 'box' };
      } else if (t < c.disciplines + 0.02) {
        pose = interpCam(P1B, P2A, (t - (c.disciplines - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(9.0, 1.85, 0), rx: 1.75, ry: 0.72, rz: 0.65, shape: 'box' };
      } else if (t < c.breakthrough - 0.36) {
        pose = interpCam(P2A, P2B, (t - (c.disciplines + 0.02)) / Math.max(0.4, c.breakthrough - 0.36 - (c.disciplines + 0.02)));
        annotations.push({ worldPos: new T.Vector3(10.18, 2.38, 0.05), label: 'math · physics · CS', sub: 'AI + strict verifier', dx: 32, dy: -24, accent: '#c8f25a', alpha: pulse(t, c.disciplines + 0.08, 0.25) });
        focusObject = { center: new T.Vector3(9.0, 1.85, 0), rx: 1.75, ry: 0.72, rz: 0.65, shape: 'box' };
      } else if (t < c.breakthrough + 0.02) {
        pose = interpCam(P2B, P3A, (t - (c.breakthrough - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(18.0, 1.85, 0), rx: 1.15, ry: 0.78, rz: 0.15, shape: 'box' };
      } else if (t < tWorldStart - 0.36) {
        pose = interpCam(P3A, P3B, (t - (c.breakthrough + 0.02)) / Math.max(0.4, tWorldStart - 0.36 - (c.breakthrough + 0.02)));
        annotations.push({ worldPos: new T.Vector3(19.04, 2.55, 0.08), label: '0 gaps verified', sub: 'hunt a real theorem', dx: 30, dy: -24, accent: '#c8f25a', alpha: pulse(t, c.breakthrough + 0.06, 0.25) });
        focusObject = { center: new T.Vector3(18.0, 1.85, 0), rx: 1.15, ry: 0.78, rz: 0.15, shape: 'box' };
      } else if (t < tWorldStart + 0.02) {
        pose = interpCam(P3B, P4A, (t - (tWorldStart - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(27.0, 1.92, 0), rx: 1.50, ry: 1.50, rz: 1.50, shape: 'circle' };
      } else if (t < c.dm - 0.36) {
        pose = interpCam(P4A, P4B, (t - (tWorldStart + 0.02)) / Math.max(0.4, c.dm - 0.36 - (tWorldStart + 0.02)));
        annotations.push({ worldPos: new T.Vector3(28.05, 2.48, 0.45), label: 'macro & geopolitics', sub: 'live world updates', dx: -36, dy: -24, accent: '#8ee4ee', alpha: pulse(t, tWorldStart + 0.08, 0.25) });
        focusObject = { center: new T.Vector3(27.0, 1.92, 0), rx: 1.50, ry: 1.50, rz: 1.50, shape: 'circle' };
      } else if (t < c.dm + 0.02) {
        pose = interpCam(P4B, P5A, (t - (c.dm - 0.36)) / 0.38);
        focusObject = { center: new T.Vector3(36.0, 1.82, 0), rx: 0.54, ry: 0.92, rz: 0.14, shape: 'box' };
      } else {
        pose = interpCam(P5A, P5B, (t - (c.dm + 0.02)) / Math.max(0.4, 61.5 - (c.dm + 0.02)));
        annotations.push({ worldPos: new T.Vector3(36.42, 2.66, 0.08), label: 'DM to join', sub: 'Instagram groupchat', dx: 26, dy: -26, accent: '#c8f25a', alpha: pulse(t, c.dm + 0.05, 0.25) });
        focusObject = { center: new T.Vector3(36.0, 1.82, 0), rx: 0.54, ry: 0.92, rz: 0.14, shape: 'box' };
      }
      return { pose, annotations, focusObject };
    },
  };
}
