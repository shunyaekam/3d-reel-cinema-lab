import {
  T, clamp, smooth, smoother, mix, pulse, rng,
  surface, mat, painter, tex, group, mesh, box, cylinder, rod,
  makeScene, lightCone, motes,
} from './stage.mjs';

const PI = Math.PI;
const cam = (x, y, z, lx, ly, lz, fov = 38) => ({ x, y, z, lx, ly, lz, fov });

function interpCam(a, b, k) {
  const q = smoother(k);
  return {
    x: mix(a.x, b.x, q),
    y: mix(a.y, b.y, q),
    z: mix(a.z, b.z, q),
    lx: mix(a.lx, b.lx, q),
    ly: mix(a.ly, b.ly, q),
    lz: mix(a.lz, b.lz, q),
    fov: mix(a.fov, b.fov, q),
  };
}

// Helper: realistic matte-black PS2/Y2K GPU server rack with blinking LED arrays
function serverRack(parent, x, z, rotY = 0, seed = 10) {
  const g = group(parent, x, 0, z);
  g.rotation.y = rotY;
  const rackMat = surface('Steel', 0x262b30, { roughness: 0.62, metalness: 0.65 });
  box(g, 1.05, 3.6, 1.15, rackMat, 0, 1.8, 0);
  // Perforated ventilation blades
  const bladeMat = surface('Slate', 0x1a1e22, { roughness: 0.72, metalness: 0.5 });
  for (let i = 0; i < 8; i++) {
    box(g, 0.92, 0.34, 0.04, bladeMat, 0, 0.42 + i * 0.41, 0.57);
  }
  // Blinking status LEDs (amber & phosphor green)
  const q = rng(seed);
  const leds = [];
  for (let i = 0; i < 16; i++) {
    const isGreen = q() > 0.38;
    const ledMat = new T.MeshBasicMaterial({ color: isGreen ? 0x9fe06e : 0xeeb14a });
    const led = mesh(
      g,
      new T.BoxGeometry(0.032, 0.022, 0.02),
      ledMat,
      -0.36 + (i % 4) * 0.075 + (q() > 0.5 ? 0.42 : 0),
      0.42 + Math.floor(i / 2) * 0.41,
      0.595,
    );
    leds.push({ led, phase: q() * 12, rate: 2.0 + q() * 7.0 });
  }
  return {
    g,
    update(t) {
      for (const l of leds) l.led.visible = Math.sin(t * l.rate + l.phase) > -0.35;
    },
  };
}

// =============================================================================
// ZONE 1: LATE-NIGHT PS2 AI RESEARCH SERVER LAB + Y2K CRT WORKSTATION
// Also revisited cleanly at the end of the film for the final server-hall pullback!
// Medium-distance framing so server corridor + CRT terminal + whiteboard are 100% clear!
// =============================================================================
export function buildServerLabWorld() {
  const { s } = makeScene(0x0d1317, {
    fogDensity: 0.042,
    hemi: 0x6c8791,
    bounce: 0x161c20,
    sun: 0xffd194,
    key: 1.8,
    sunPos: [4, 9, 7],
    rim: 0x62a8b8,
    rimIntensity: 0.95,
  });

  // Concrete lab floor & industrial ceiling ribs
  const floor = mesh(s, new T.PlaneGeometry(24, 38), surface('Concrete', 0x545d62, { roughness: 0.72, metalness: 0.14, repeatX: 6, repeatY: 10 }), 0, 0, -6);
  floor.rotation.x = -PI / 2;
  const ceil = mesh(s, new T.PlaneGeometry(24, 38), surface('Concrete', 0x2e3438, { side: T.DoubleSide, repeatX: 6, repeatY: 10 }), 0, 5.4, -6);
  ceil.rotation.x = PI / 2;

  // Flanking rows of humming black GPU compute racks creating deep PS2 corridor perspective
  const racks = [];
  for (let i = 0; i < 10; i++) {
    const z = 1.5 - i * 1.95;
    racks.push(serverRack(s, -3.1, z, PI / 2, 100 + i * 7));
    racks.push(serverRack(s, 3.1, z, -PI / 2, 200 + i * 11));
  }

  // Overhead industrial cage lights & volumetric cones down the compute aisle
  for (const lz of [2.5, -3.0, -8.5, -14.0]) {
    box(s, 1.6, 0.12, 0.28, 0x22272c, 0, 5.15, lz);
    box(s, 1.4, 0.06, 0.18, new T.MeshBasicMaterial({ color: 0xffe4b8 }), 0, 5.08, lz);
    lightCone(s, 0, 5.08, lz, 0.35, 3.2, 4.9, 0xd8f0d8, 0.075);
    const pt = new T.PointLight(0xd9f0dc, 6.5, 13, 1.5);
    pt.position.set(0, 4.6, lz);
    s.add(pt);
  }

  // Central metal lab workbench holding chunky Y2K CRT Monitor + mechanical keyboard (x = 0, z = 0.2)
  const bench = group(s, 0, 0, 0.2);
  const steelMat = surface('Slate', 0x454e55, { roughness: 0.58, metalness: 0.56 });
  box(bench, 2.8, 0.10, 1.4, steelMat, 0, 0.96, 0);
  for (const bx of [-1.25, 1.25]) for (const bz of [-0.58, 0.58]) box(bench, 0.08, 0.96, 0.08, steelMat, bx, 0.48, bz);

  // Chunky Y2K CRT Monitor housing (classic beige-grey PS2-era terminal!)
  const crt = group(bench, -0.1, 1.01, -0.15);
  const crtShell = surface('Slate', 0x8d8b80, { roughness: 0.72, metalness: 0.15 });
  box(crt, 1.18, 0.92, 0.44, crtShell, 0, 0.54, 0);        // Front bezel shell
  box(crt, 0.86, 0.68, 0.48, crtShell, 0, 0.52, -0.40);    // Tapered CRT tube back
  cylinder(crt, 0.22, 0.32, 0.12, crtShell, 0, 0.06, -0.05, 18); // Swivel stand
  box(crt, 1.02, 0.74, 0.04, 0x14181a, 0, 0.55, 0.22);     // Recessed screen frame

  // Crisp glowing phosphor CRT screen texture (switches from P=NP? RUMOR -> VP != VNP LEAN 4 VERIFIED)
  function makeCrtMat(mode) {
    const ctx = painter(512, 384);
    ctx.fillStyle = '#0c1a14';
    ctx.fillRect(0, 0, 512, 384);
    // Subtle CRT phosphor scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < 384; y += 4) ctx.fillRect(0, y, 512, 2);

    ctx.fillStyle = '#b4f078';
    ctx.font = '700 20px SFMono';
    if (mode === 'rumor') {
      ctx.fillText('> VIRAL CLAIM // NOV 2026', 28, 52);
      ctx.fillStyle = '#f0c462';
      ctx.font = '700 72px SFMono';
      ctx.fillText('P = NP ?', 28, 154);
      ctx.fillStyle = '#8cc99a';
      ctx.font = '600 21px SFMono';
      ctx.fillText('STATUS: PUBLICLY OPEN', 28, 226);
      ctx.fillText('MILLENNIUM PRIZE: $1,000,000', 28, 264);
      ctx.fillStyle = '#b4f078';
      ctx.fillText('LOADING LEAN 4 PROOF...', 28, 324);
    } else {
      ctx.fillText('> AUTONOMOUS AI PROOF // NOV 2026', 24, 48);
      ctx.fillStyle = '#c8f570';
      ctx.font = '700 66px SFMono';
      ctx.fillText('VP ≠ VNP', 24, 140);
      ctx.fillStyle = '#eef2d8';
      ctx.font = '600 21px SFMono';
      ctx.fillText('ALGEBRAIC TWIN OF P vs NP', 24, 198);
      ctx.fillStyle = '#f0be5e';
      ctx.fillText('LEAN 4: 73,000 LINES [OK]', 24, 248);
      ctx.fillStyle = '#7ec99c';
      ctx.font = '500 17px SFMono';
      ctx.fillText('theorem vp_neq_vnp : ∀ (f : Poly),', 24, 302);
      ctx.fillText('  perm_circuit_size n > poly n := by', 24, 330);
    }
    return new T.MeshBasicMaterial({ map: tex(ctx.canvas) });
  }
  const scrRumor = mesh(crt, new T.PlaneGeometry(0.96, 0.68), makeCrtMat('rumor'), 0, 0.55, 0.244);
  const scrLean = mesh(crt, new T.PlaneGeometry(0.96, 0.68), makeCrtMat('lean'), 0, 0.55, 0.246);
  scrLean.visible = false;

  // Phosphor green glow cast from CRT onto workbench & mechanical keyboard
  const crtGlow = new T.PointLight(0x9ee878, 3.6, 4.5, 1.6);
  crtGlow.position.set(-0.1, 1.55, 0.65);
  bench.add(crtGlow);
  // Mechanical Y2K keyboard sitting in front of CRT
  box(bench, 0.92, 0.045, 0.34, crtShell, -0.05, 1.03, 0.38);
  box(bench, 0.84, 0.025, 0.26, 0x383c3e, -0.05, 1.06, 0.38);

  const dust = motes(s, 0xcbe8cc, 90, 10, 4.6, 701, 0.024);

  return {
    s,
    pose(t, c, isFinale = false) {
      dust(t, 0.14);
      for (const r of racks) r.update(t);

      if (isFinale) {
        // Grand continuous pullback down the humming dark AI server corridor!
        scrRumor.visible = true;
        scrLean.visible = false;
        const u = clamp((t - (c.cousin - 0.2)) / Math.max(1.0, c.morning + 3.2 - (c.cousin - 0.2)));
        const pose = interpCam(
          cam(-0.1, 1.72, 3.25, -0.1, 1.38, -2.5, 38),
          cam(0.0, 2.25, 7.85, 0.0, 1.55, -10.0, 44),
          u,
        );
        const annotations = [
          {
            worldPos: new T.Vector3(0.42, 1.98, 0.28),
            label: 'P vs NP',
            sub: 'still open · $1M prize',
            dx: 42,
            dy: -44,
            accent: '#f0be5e',
            alpha: pulse(t, c.morning - 0.1, 0.5),
          },
        ];
        const focusObject = {
          center: new T.Vector3(-0.1, 1.48, 0.05),
          rx: 0.72, ry: 0.56, rz: 0.35,
          shape: 'box',
        };
        return { pose, annotations, focusObject };
      }

      // Opening act: comfortable medium distance so CRT sits cleanly with massive open ceiling above AND desk floor below!
      const showLean = t >= c.didnt + 0.55;
      scrRumor.visible = !showLean;
      scrLean.visible = showLean;

      const P_HALL = cam(1.45, 2.15, 5.85, -0.1, 1.46, -0.4, 42);
      const P_CRT_MED = cam(0.55, 1.78, 4.55, -0.08, 1.48, 0.05, 38);
      const P_CRT_HOLD = cam(-0.48, 1.74, 4.35, -0.08, 1.48, 0.05, 37);

      let pose;
      if (t < c.didnt + 0.35) {
        pose = interpCam(P_HALL, P_CRT_MED, t / Math.max(0.5, c.didnt + 0.35));
      } else {
        pose = interpCam(P_CRT_MED, P_CRT_HOLD, (t - (c.didnt + 0.35)) / Math.max(0.5, c.padlock - 0.25 - (c.didnt + 0.35)));
      }

      // 3D-projected pointer annotations tucked tightly at the CRT top-right bezel so top/bottom negative space is WIDE OPEN!
      const annotations = [];
      if (!showLean) {
        annotations.push({
          worldPos: new T.Vector3(0.42, 1.98, 0.28),
          label: 'P = NP rumor',
          sub: 'viral claim · Nov 2026',
          dx: 36,
          dy: -32,
          accent: '#f0be5e',
          alpha: pulse(t, 0.35, 0.4) * (1 - pulse(t, c.didnt + 0.2, 0.35)),
        });
      } else {
        annotations.push({
          worldPos: new T.Vector3(0.42, 1.98, 0.28),
          label: 'VP ≠ VNP',
          sub: 'algebraic twin proven',
          dx: 36,
          dy: -32,
          accent: '#c8ee5e',
          alpha: pulse(t, c.didnt + 0.7, 0.35) * (1 - pulse(t, c.dangerous - 0.1, 0.35)),
        });
        annotations.push({
          worldPos: new T.Vector3(2.45, 1.85, -0.5),
          label: '73,000 lines',
          sub: 'Lean 4 verified',
          dx: -95,
          dy: -36,
          accent: '#9bd8e6',
          alpha: pulse(t, c.lean - 0.15, 0.35) * (1 - pulse(t, c.padlock - 0.4, 0.3)),
        });
      }
      const focusObject = {
        center: new T.Vector3(-0.1, 1.52, 0.05),
        rx: 0.75, ry: 0.58, rz: 0.35,
        shape: 'box',
      };
      return { pose, annotations, focusObject };
    },
  };
}

// =============================================================================
// ZONE 2: HEAVY STEEL COMBINATION PADLOCK + 3D EXPONENTIAL BRANCHING MAZE
// Crystal-clear visual intuition for P vs NP at clean medium camera distance!
//  - Brushed steel heavy padlock with 4 rotating knurled brass number wheels & U-shackle
//  - Behind it: 3D exponential branching search tree (2^n dead ends vs 1 glowing shortcut!)
// =============================================================================
export function buildPadlockMazeWorld() {
  const { s } = makeScene(0x10161b, {
    fogDensity: 0.032,
    hemi: 0x7b98a3,
    bounce: 0x1c1f24,
    sun: 0xffd699,
    key: 2.5,
    sunPos: [-5, 10, 8],
    rim: 0x72b6c9,
    rimIntensity: 1.25,
  });

  // Scratched industrial steel lab surface
  const benchFloor = mesh(s, new T.PlaneGeometry(26, 26), surface('Slate', 0x3b444b, { roughness: 0.65, metalness: 0.42, repeatX: 6, repeatY: 6 }), 0, 0, -2);
  benchFloor.rotation.x = -PI / 2;

  // -------------------------------------------------------------------------
  // HEAVY STEEL COMBINATION PADLOCK (Centered cleanly at x = 0, z = 0.8)
  // -------------------------------------------------------------------------
  const lockGroup = group(s, 0, 0, 0.8);
  const bodySteel = surface('Steel', 0x626b73, { roughness: 0.46, metalness: 0.78, bumpScale: 0.035 });
  const darkSteel = surface('Steel', 0x2c3238, { roughness: 0.54, metalness: 0.72 });

  // Solid beveled padlock body
  box(lockGroup, 1.56, 1.48, 0.54, bodySteel, 0, 0.76, 0);
  // Corner steel rivets
  for (const rx of [-0.64, 0.64]) for (const ry of [0.18, 1.34]) {
    const riv = cylinder(lockGroup, 0.045, 0.045, 0.58, darkSteel, rx, ry, 0, 12);
    riv.rotation.x = PI / 2;
  }
  // Recessed dark dial window across the front face
  box(lockGroup, 1.22, 0.52, 0.14, 0x161a1e, 0, 0.76, 0.24);

  // Hardened chrome-steel U-shackle (pops cleanly UP when unlocked!)
  const shackleGroup = group(lockGroup, 0, 1.46, 0);
  const shackleMat = surface('Steel', 0xb6c0c6, { roughness: 0.26, metalness: 0.88 });
  const arcGeo = new T.TorusGeometry(0.46, 0.115, 18, 36, PI);
  mesh(shackleGroup, arcGeo, shackleMat, 0, 0.52, 0);
  cylinder(shackleGroup, 0.115, 0.115, 0.62, shackleMat, -0.46, 0.22, 0, 20);
  cylinder(shackleGroup, 0.115, 0.115, 0.62, shackleMat, 0.46, 0.22, 0, 20);

  // 4 Knurled Brass Number Dials (0-9 digits wrapped cleanly around each rotating wheel!)
  function makeDialTex() {
    const ctx = painter(512, 128);
    ctx.fillStyle = '#c99c4e';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(30,22,10,0.22)';
    for (let x = 0; x < 512; x += 6) ctx.fillRect(x, 0, 2, 128);
    ctx.fillStyle = '#141210';
    ctx.font = '700 68px SFMono';
    ctx.textAlign = 'center';
    for (let d = 0; d < 10; d++) {
      ctx.fillText(String(d), (d + 0.5) * (512 / 10), 88);
    }
    return new T.MeshStandardMaterial({ map: tex(ctx.canvas), roughness: 0.36, metalness: 0.72 });
  }
  const dialMat = makeDialTex();
  const dials = [];
  for (let i = 0; i < 4; i++) {
    const wheel = mesh(lockGroup, new T.CylinderGeometry(0.24, 0.24, 0.22, 32), dialMat, -0.42 + i * 0.28, 0.76, 0.25);
    wheel.rotation.z = PI / 2;
    dials.push(wheel);
  }
  // Red/amber alignment hairline across the dial window
  box(lockGroup, 1.28, 0.018, 0.02, new T.MeshBasicMaterial({ color: 0xe66844 }), 0, 0.76, 0.50);

  // -------------------------------------------------------------------------
  // 3D EXPONENTIAL BRANCHING SEARCH TREE (Behind padlock at z = -1.8..-9.0!)
  // Shows 2^n branching explosion visually + 1 luminous golden verified solution path!
  // -------------------------------------------------------------------------
  const mazeGroup = group(s, 0, 0.12, -1.6);
  const deadBranchMat = new T.MeshStandardMaterial({ color: 0x3b5868, roughness: 0.45, metalness: 0.5, emissive: 0x122632, emissiveIntensity: 0.55 });
  const deadNodeMat = new T.MeshStandardMaterial({ color: 0x567b8e, roughness: 0.4, metalness: 0.4, emissive: 0x1a3848, emissiveIntensity: 0.65 });
  const winMat = new T.MeshBasicMaterial({ color: 0xd8f566 }); // Glowing acid-amber verified shortcut!

  const solutionPath = [];
  const winSegments = [];
  const winNodes = [];

  // Build 5-level 3D binary exponential tree spreading upward & backward behind the padlock
  const winningChoices = [0, 1, 0, 1, 0];
  function buildTree(origin, level, spanX, isWinPath) {
    if (level >= 5) return;
    const nextZ = origin.z - 1.35;
    const nextY = origin.y + 0.56;
    for (const side of [0, 1]) {
      const childX = origin.x + (side === 0 ? -spanX : spanX);
      const child = new T.Vector3(childX, nextY, nextZ);
      const onWin = isWinPath && side === winningChoices[level];
      const seg = rod(mazeGroup, origin.toArray(), child.toArray(), onWin ? 0.045 : 0.026, onWin ? deadBranchMat.clone() : deadBranchMat, 8);
      const node = mesh(mazeGroup, new T.OctahedronGeometry(onWin ? 0.11 : 0.068, 0), onWin ? deadNodeMat.clone() : deadNodeMat, child.x, child.y, child.z);
      if (onWin) {
        winSegments.push(seg);
        winNodes.push(node);
        solutionPath.push(child.clone());
      }
      buildTree(child, level + 1, spanX * 0.52, onWin);
    }
  }
  const treeRoot = new T.Vector3(0, 0.25, 0);
  mesh(mazeGroup, new T.OctahedronGeometry(0.12, 0), deadNodeMat, treeRoot.x, treeRoot.y, treeRoot.z);
  buildTree(treeRoot, 0, 2.35, true);

  // Dedicated dramatic warm rim/key spot on padlock
  const lockSpot = new T.PointLight(0xffd496, 8.5, 10, 1.4);
  lockSpot.position.set(1.6, 3.2, 3.6);
  s.add(lockSpot);
  const mazeGlow = new T.PointLight(0x64b5d6, 7.5, 16, 1.3);
  mazeGlow.position.set(0, 3.8, -5.2);
  s.add(mazeGlow);

  const dust = motes(s, 0xd8e8d6, 85, 12, 5.2, 333, 0.024);

  return {
    s,
    pose(t, c) {
      dust(t, 0.15);

      // 1. Spin brass wheels furiously during "billions of tries", snap cleanly into alignment at "testing them takes one second"!
      const unlocked = pulse(t, c.verify + 0.45, 0.45);
      for (let i = 0; i < 4; i++) {
        if (unlocked < 0.02) {
          dials[i].rotation.x = t * (9.5 + i * 4.2) + i * 1.4;
        } else {
          const targetRot = [0.4, 1.6, 2.8, 0.9][i];
          dials[i].rotation.x = mix(dials[i].rotation.x % (PI * 2), targetRot, unlocked);
        }
      }
      // Hardened steel U-shackle visibly pops UP & twists slightly open!
      shackleGroup.position.y = mix(1.46, 1.94, unlocked);
      shackleGroup.rotation.y = mix(0, 0.38, unlocked);

      // 2. Illuminate the single verified shortcut path through the entire exponential 3D maze!
      const pathGlow = pulse(t, c.verify + 0.25, 0.65);
      for (let i = 0; i < winSegments.length; i++) {
        const segK = smooth((pathGlow * 5 - i) / 1.0);
        winSegments[i].material.color.setHex(segK > 0.4 ? 0xd8f566 : 0x3b5868);
        winSegments[i].material.emissive.setHex(segK > 0.4 ? 0x94c930 : 0x122632);
        winSegments[i].material.emissiveIntensity = mix(0.55, 2.2, segK);
        winNodes[i].material.color.setHex(segK > 0.4 ? 0xf2ff8a : 0x567b8e);
        winNodes[i].material.emissive.setHex(segK > 0.4 ? 0xb4e042 : 0x1a3848);
        winNodes[i].material.emissiveIntensity = mix(0.65, 2.6, segK);
      }

      // Clean MEDIUM-DISTANCE camera poses — full padlock (shackle + body) centered at IG Safe Center (y ~ 585) with generous top & bottom negative space!
      const P_LOCK_MED = cam(1.75, 2.05, 8.15, 0.0, 1.15, 0.4, 40);
      const P_LOCK_SPIN = cam(-0.85, 1.85, 7.65, 0.0, 1.12, 0.4, 39);
      const P_LOCK_OPEN = cam(0.75, 2.15, 8.05, 0.0, 1.28, 0.2, 40);
      const P_MAZE_WIDE = cam(0.35, 3.65, 9.25, 0.0, 1.55, -3.2, 44);

      let pose;
      if (t < c.billions + 0.6) {
        pose = interpCam(P_LOCK_MED, P_LOCK_SPIN, (t - (c.padlock - 0.25)) / Math.max(0.5, c.billions + 0.6 - (c.padlock - 0.25)));
      } else if (t < c.terrifying - 0.3) {
        pose = interpCam(P_LOCK_SPIN, P_LOCK_OPEN, (t - (c.billions + 0.6)) / Math.max(0.5, c.terrifying - 0.3 - (c.billions + 0.6)));
      } else {
        pose = interpCam(P_LOCK_OPEN, P_MAZE_WIDE, (t - (c.terrifying - 0.3)) / Math.max(0.6, c.breaks - 0.25 - (c.terrifying - 0.3)));
      }

      const annotations = [];
      if (t < c.verify + 0.1) {
        annotations.push({
          worldPos: new T.Vector3(0.58, 0.72, 1.15),
          label: 'NP · hard to solve',
          sub: 'billions of combinations',
          dx: 48,
          dy: -55,
          accent: '#f0be5e',
          alpha: pulse(t, c.billions - 0.6, 0.35) * (1 - pulse(t, c.verify - 0.1, 0.25)),
        });
      } else if (t < c.terrifying + 0.2) {
        annotations.push({
          worldPos: new T.Vector3(0.76, 1.48, 0.90),
          label: 'P · easy to verify',
          sub: '1 second check',
          dx: 52,
          dy: -24,
          accent: '#c8ee5e',
          alpha: pulse(t, c.verify + 0.2, 0.35) * (1 - pulse(t, c.terrifying, 0.3)),
        });
      } else {
        annotations.push({
          worldPos: new T.Vector3(-1.35, 1.45, -3.2),
          label: 'O(2ⁿ) search tree',
          sub: 'brute force paths',
          dx: -24,
          dy: 10,
          accent: '#8dcce0',
          alpha: pulse(t, c.terrifying + 0.2, 0.4) * (1 - pulse(t, c.breaks - 0.45, 0.3)),
        });
        annotations.push({
          worldPos: new T.Vector3(0.85, 1.72, -3.6),
          label: 'if P = NP',
          sub: 'direct shortcut exists',
          dx: 45,
          dy: 12,
          accent: '#c8ee5e',
          alpha: pulse(t, c.terrifying + 0.7, 0.4) * (1 - pulse(t, c.breaks - 0.45, 0.3)),
        });
      }
      const focusObject = t < c.terrifying - 0.2
        ? {
            center: new T.Vector3(0.0, 1.32, 0.78),
            rx: 0.96, ry: 1.56, rz: 0.38,
            shape: 'arch',
          }
        : {
            center: new T.Vector3(0.0, 1.46, 0.45),
            rx: 1.05, ry: 1.58, rz: 0.65,
            shape: 'arch',
          };
      return { pose, annotations, focusObject };
    },
  };
}

// =============================================================================
// ZONE 3: UNIFIED REAL-WORLD CONSEQUENCES HALL (3 Connected Physical Chambers!)
//   3A (x = 0)  : Heavy Circular Steel RSA Bank Vault Lock -> Shatters on "breaks overnight"!
//   3B (x = 14) : Live 3D Protein Folding Helix + Drug Ligand Binding Pocket!
//   3C (x = 28) : Dark PS2 Tactical 3D Earth Globe + Global Supply Chain Route Snap!
// Camera glides continuously laterally from 3A -> 3B -> 3C in ONE seamless third-person world!
// =============================================================================
export function buildEffectsWorld() {
  const { s } = makeScene(0x0d1419, {
    fogDensity: 0.022,
    hemi: 0x7b9ca8,
    bounce: 0x161c22,
    sun: 0xffd59c,
    key: 2.3,
    sunPos: [-6, 12, 10],
    rim: 0x6cb8d4,
    rimIntensity: 1.2,
    shadows: false,
  });

  // -------------------------------------------------------------------------
  // 3A. RSA BANK VAULT DOOR & CRYSTALLINE PRIME-FACTOR CORE (x = 0, y = 2.0, z = 0)
  // -------------------------------------------------------------------------
  const vault = group(s, 0, 2.0, 0);
  const vaultSteel = surface('Steel', 0x5c666e, { roughness: 0.44, metalness: 0.80 });
  const vaultRing = mesh(vault, new T.TorusGeometry(1.75, 0.22, 18, 48), vaultSteel, 0, 0, 0);
  const innerRing = mesh(vault, new T.TorusGeometry(1.22, 0.10, 14, 40), surface('Slate', 0x3b444c, { roughness: 0.5, metalness: 0.72 }), 0, 0, 0.08);
  // 8 Radial steel locking bolts that physically retract when RSA shatters!
  const bolts = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * PI * 2;
    const b = cylinder(vault, 0.085, 0.085, 0.85, surface('Steel', 0x9ea8b0, { roughness: 0.3, metalness: 0.86 }), Math.cos(ang) * 1.48, Math.sin(ang) * 1.48, 0.10, 14);
    b.rotation.z = ang - PI / 2;
    bolts.push({ b, ang });
  }
  // Central glowing prime-factor crystalline core that physically SHATTERS into 28 shards!
  const coreIntact = mesh(
    vault,
    new T.IcosahedronGeometry(0.76, 1),
    surface('Crystals', 0xe8b662, { roughness: 0.24, metalness: 0.35 }),
    0, 0, 0.06,
  );
  const shards = [];
  const sq = rng(2048);
  const shardMat = surface('Crystals', 0xf2c872, { roughness: 0.28, metalness: 0.45 });
  for (let i = 0; i < 28; i++) {
    const m = mesh(vault, new T.TetrahedronGeometry(0.14 + sq() * 0.18, 0), shardMat);
    const dir = new T.Vector3((sq() - 0.5) * 2, (sq() - 0.4) * 2, 0.3 + sq() * 1.6).normalize();
    shards.push({
      m,
      vel: dir.multiplyScalar(2.4 + sq() * 3.8),
      rot: new T.Vector3(sq() * 6, sq() * 6, sq() * 6),
    });
    m.visible = false;
  }
  const vaultPt = new T.PointLight(0xffb85c, 9.0, 12, 1.4);
  vaultPt.position.set(0, 0.4, 2.8);
  vault.add(vaultPt);

  // -------------------------------------------------------------------------
  // 3B. LIVE 3D PROTEIN FOLDING + THERAPEUTIC DRUG BINDING (x = 7.6, y = 2.0, z = 0)
  // Physically morphs 56 amino-acid residues from unfolded chain -> compact 3D alpha-helix fold!
  // -------------------------------------------------------------------------
  const protein = group(s, 7.6, 2.0, 0);
  const residueCount = 56;
  const residueMeshes = [];
  const bondMeshes = [];
  const resMatA = surface('Crystals', 0x6ec9d4, { roughness: 0.28, metalness: 0.22 }).clone();
  resMatA.emissive = new T.Color(0x143e48);
  resMatA.emissiveIntensity = 0.45;
  const resMatB = surface('Crystals', 0xa8e0c4, { roughness: 0.30, metalness: 0.20 }).clone();
  resMatB.emissive = new T.Color(0x1a4838);
  resMatB.emissiveIntensity = 0.40;
  const linkMat = mat(0x7fb4bd, 0.42, 0.3);
  const resGeo = new T.SphereGeometry(0.105, 16, 12);

  const unfoldedPts = [];
  const foldedPts = [];
  for (let i = 0; i < residueCount; i++) {
    const u = i / (residueCount - 1);
    const tAng = u * PI * 6.5;
    // Unfolded chaotic open polypeptide ribbon
    unfoldedPts.push(new T.Vector3(
      (u - 0.5) * 4.4 + Math.sin(u * 11) * 0.45,
      Math.cos(u * 7.5) * 0.95,
      Math.sin(u * 5.2) * 0.85,
    ));
    // Compact folded alpha-helix + tertiary loop forming a clear central binding pocket!
    const rad = 0.62 + 0.38 * Math.sin(u * PI * 2.0);
    foldedPts.push(new T.Vector3(
      Math.cos(tAng) * rad,
      (u - 0.5) * 2.15 + Math.sin(tAng * 0.5) * 0.28,
      Math.sin(tAng) * rad,
    ));
    const m = mesh(protein, resGeo, i % 3 === 0 ? resMatB : resMatA);
    residueMeshes.push(m);
    if (i > 0) {
      const link = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 1.0, 8), linkMat);
      protein.add(link);
      bondMeshes.push(link);
    }
  }
  // Glowing golden therapeutic drug ligand clicking cleanly into the folded protein binding pocket!
  const ligand = group(protein, 0, 0, 0);
  const ligMat = new T.MeshStandardMaterial({ color: 0xf0c95c, roughness: 0.22, metalness: 0.45, emissive: 0xd49622, emissiveIntensity: 0.85 });
  mesh(ligand, new T.OctahedronGeometry(0.19, 1), ligMat, 0, 0, 0);
  mesh(ligand, new T.SphereGeometry(0.10, 14, 10), ligMat, 0.24, 0.11, 0);
  mesh(ligand, new T.SphereGeometry(0.10, 14, 10), ligMat, -0.22, -0.10, 0.08);
  const protPt = new T.PointLight(0x88dce8, 8.5, 12, 1.3);
  protPt.position.set(1.5, 2.2, 3.2);
  protein.add(protPt);

  // -------------------------------------------------------------------------
  // 3C. DARK PS2 TACTICAL 3D EARTH GLOBE & SUPPLY CHAIN SNAP (x = 15.2, y = 2.0, z = 0)
  // Tangled inefficient red logistics web snaps instantaneously into optimal luminous routes!
  // -------------------------------------------------------------------------
  const globeGroup = group(s, 15.2, 2.0, 0);
  const R_EARTH = 1.55;
  mesh(globeGroup, new T.SphereGeometry(R_EARTH, 36, 28), surface('Slate', 0x1e2c36, { roughness: 0.65, metalness: 0.35 }), 0, 0, 0);
  // Subtle PS2 tactical lat/lon wireframe cage
  const wire = new T.Mesh(
    new T.SphereGeometry(R_EARTH + 0.015, 24, 16),
    new T.MeshBasicMaterial({ color: 0x456b7d, wireframe: true, transparent: true, opacity: 0.28 }),
  );
  globeGroup.add(wire);

  // 12 Global port/city hubs on sphere surface
  const cityCoords = [
    [40.7, -74.0], [51.5, -0.1], [35.7, 139.7], [31.2, 121.5],
    [1.3, 103.8], [25.2, 55.3], [-23.5, -46.6], [34.0, -118.2],
    [52.5, 13.4], [19.1, 72.8], [-33.9, 151.2], [41.9, -87.6],
  ];
  const latLon = (lat, lon, r = R_EARTH + 0.03) => {
    const phi = (90 - lat) * (PI / 180);
    const theta = (lon + 180) * (PI / 180);
    return new T.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
  };
  const hubPts = cityCoords.map(([la, lo]) => latLon(la, lo));
  const hubMat = new T.MeshBasicMaterial({ color: 0xffe49e });
  for (const hp of hubPts) mesh(globeGroup, new T.SphereGeometry(0.055, 10, 8), hubMat, hp.x, hp.y, hp.z);

  // Chaotic tangled crimson routes (pre-snap) vs crisp optimal luminous lime-amber TSP tour (post-snap!)
  const chaosLines = group(globeGroup);
  const optLines = group(globeGroup);
  const chaosMat = new T.LineBasicMaterial({ color: 0xc94a38, transparent: true, opacity: 0.62 });
  const optMat = new T.LineBasicMaterial({ color: 0xd4f268, transparent: true, opacity: 0.92 });

  function addGlobeArc(parent, a, b, arcMat, lift = 0.34) {
    const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(R_EARTH + lift);
    const pts = new T.QuadraticBezierCurve3(a, mid, b).getPoints(24);
    parent.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), arcMat));
  }
  const cq = rng(9001);
  for (let i = 0; i < 24; i++) {
    const a = hubPts[Math.floor(cq() * hubPts.length)];
    const b = hubPts[Math.floor(cq() * hubPts.length)];
    if (a !== b) addGlobeArc(chaosLines, a, b, chaosMat, 0.28 + cq() * 0.35);
  }
  // Clean optimal shortest-path backbone connecting nearest sequential hubs
  const optOrder = [7, 11, 0, 1, 8, 5, 9, 4, 3, 2, 10, 6, 7];
  for (let i = 0; i < optOrder.length - 1; i++) {
    addGlobeArc(optLines, hubPts[optOrder[i]], hubPts[optOrder[i + 1]], optMat, 0.25);
  }

  const globePt = new T.PointLight(0x88c8d8, 8.5, 12, 1.3);
  globePt.position.set(-1.8, 2.5, 3.8);
  globeGroup.add(globePt);

  const dust = motes(s, 0xc8dce0, 120, 34, 5.5, 555, 0.025);
  const tmpA = new T.Vector3();
  const tmpB = new T.Vector3();
  const upVec = new T.Vector3(0, 1, 0);

  return {
    s,
    pose(t, c) {
      dust(t, 0.14);

      // 3A: Vault rotation & physical shatter right on "breaks overnight"!
      const shatterT = Math.max(0, t - (c.overnight - 0.06));
      const didShatter = shatterT > 0.01;
      vaultRing.rotation.z = t * 0.18;
      innerRing.rotation.z = -t * 0.28;
      const retract = pulse(t, c.overnight - 0.35, 0.35);
      for (const { b, ang } of bolts) {
        const rad = mix(1.48, 1.98, retract);
        b.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, 0.10);
      }
      coreIntact.visible = !didShatter;
      coreIntact.rotation.set(t * 0.7, t * 0.9, 0);
      for (const sh of shards) {
        sh.m.visible = didShatter;
        if (didShatter) {
          sh.m.position.set(
            sh.vel.x * shatterT,
            sh.vel.y * shatterT - 2.4 * shatterT * shatterT,
            0.06 + sh.vel.z * shatterT,
          );
          sh.m.rotation.set(sh.rot.x * shatterT, sh.rot.y * shatterT, sh.rot.z * shatterT);
        }
      }

      // 3B: Live continuous 3D protein folding + drug ligand locking into pocket!
      const foldK = smoother((t - (c.protein - 0.85)) / 1.35);
      protein.rotation.y = (t - c.protein) * 0.48;
      for (let i = 0; i < residueCount; i++) {
        tmpA.lerpVectors(unfoldedPts[i], foldedPts[i], foldK);
        residueMeshes[i].position.copy(tmpA);
        if (i > 0) {
          tmpB.copy(residueMeshes[i - 1].position);
          const dist = tmpA.distanceTo(tmpB);
          const bm = bondMeshes[i - 1];
          bm.position.copy(tmpA).lerp(tmpB, 0.5);
          bm.scale.set(1, dist, 1);
          bm.quaternion.setFromUnitVectors(upVec, tmpA.clone().sub(tmpB).normalize());
        }
      }
      const ligK = smoother((t - (c.protein + 0.15)) / 0.95);
      ligand.position.set(mix(1.75, 0.0, ligK), mix(0.85, 0.0, ligK), mix(1.15, 0.0, ligK));
      ligand.rotation.set(t * 1.1, t * 0.8, 0);

      // 3C: Tactical 3D Earth rotation (Atlantic/Americas/Europe hubs facing front-center!) + route snap!
      globeGroup.rotation.y = 2.05 + (t - c.supply) * 0.42;
      const snap = t >= c.supply + 0.35;
      chaosLines.visible = !snap;
      optLines.visible = snap;

      // Clean MEDIUM-DISTANCE camera poses centered at IG Safe Center (y ~ 585) with generous top & bottom negative space for warped wrap-around text!
      const P_VAULT_A = cam(0.85, 2.05, 8.95, 0.0, 1.72, 0.0, 40);
      const P_VAULT_B = cam(-0.55, 1.92, 8.45, 0.0, 1.72, 0.0, 39);
      const P_PROT_A = cam(7.05, 2.12, 7.65, 7.6, 1.78, 0.0, 40);
      const P_PROT_B = cam(8.15, 2.02, 7.15, 7.6, 1.78, 0.0, 39);
      const P_GLOBE_A = cam(14.55, 2.35, 8.45, 15.2, 1.76, 0.0, 40);
      const P_GLOBE_B = cam(15.85, 2.12, 7.95, 15.2, 1.76, 0.0, 39);

      let pose;
      if (t < c.protein - 0.52) {
        pose = interpCam(P_VAULT_A, P_VAULT_B, (t - (c.breaks - 0.2)) / Math.max(0.5, c.protein - 0.52 - (c.breaks - 0.2)));
      } else if (t < c.protein - 0.10) {
        pose = interpCam(P_VAULT_B, P_PROT_A, (t - (c.protein - 0.52)) / 0.42);
      } else if (t < c.supply - 0.52) {
        pose = interpCam(P_PROT_A, P_PROT_B, (t - (c.protein - 0.10)) / Math.max(0.4, c.supply - 0.52 - (c.protein - 0.10)));
      } else if (t < c.supply - 0.10) {
        pose = interpCam(P_PROT_B, P_GLOBE_A, (t - (c.supply - 0.52)) / 0.42);
      } else {
        pose = interpCam(P_GLOBE_A, P_GLOBE_B, (t - (c.supply - 0.10)) / Math.max(0.5, c.cousin - 0.2 - (c.supply - 0.10)));
      }

      const annotations = [];
      if (t < c.protein - 0.45) {
        annotations.push({
          worldPos: new T.Vector3(1.52, 2.52, 0.15),
          label: didShatter ? 'RSA broken' : 'RSA-2048 lock',
          sub: didShatter ? 'prime factor cracked' : 'banks · wallets · passwords',
          dx: -36,
          dy: -28,
          accent: didShatter ? '#f06a52' : '#f0be5e',
          alpha: pulse(t, c.breaks + 0.1, 0.35) * (1 - pulse(t, c.protein - 0.65, 0.25)),
        });
      } else if (t < c.supply - 0.45) {
        annotations.push({
          worldPos: new T.Vector3(8.18, 2.58, 0.25),
          label: 'protein folding',
          sub: 'NP-hard · cure design',
          dx: 38,
          dy: -24,
          accent: '#8ee4ee',
          alpha: pulse(t, c.protein - 0.05, 0.30) * (1 - pulse(t, c.supply - 0.60, 0.25)),
        });
      } else {
        annotations.push({
          worldPos: new T.Vector3(16.15, 2.65, 0.45),
          label: snap ? 'optimal route' : 'supply web',
          sub: snap ? 'solved in seconds' : 'exponential paths',
          dx: 36,
          dy: -24,
          accent: snap ? '#c8ee5e' : '#e87860',
          alpha: pulse(t, c.supply - 0.05, 0.30) * (1 - pulse(t, c.cousin - 0.35, 0.25)),
        });
      }
      const focusObject = t < c.protein - 0.45
        ? { center: new T.Vector3(0.0, 2.0, 0.0), rx: 1.92, ry: 1.92, rz: 0.35, shape: 'circle' }
        : t < c.supply - 0.45
          ? { center: new T.Vector3(7.6, 2.0, 0.0), rx: 1.25, ry: 1.25, rz: 0.95, shape: 'circle' }
          : { center: new T.Vector3(15.2, 2.0, 0.0), rx: 1.62, ry: 1.62, rz: 1.62, shape: 'circle' };
      return { pose, annotations, focusObject };
    },
  };
}
