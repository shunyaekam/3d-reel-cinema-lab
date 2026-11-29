import * as T from '/three.js';
import { PostFXV6, applyCameraRig } from './postfx_v6.mjs';
import { loadAllAssets } from './assets_v6.mjs';
import {
  buildScene1Orbit,
  buildScene2Desk,
  buildScene3Studio,
  buildScene4Launch,
  buildScene5LunarSunset,
} from './scenes_v6.mjs';
import {
  buildScene6IceCrater,
  buildScene7Geopolitics,
  buildScene8TreatyKeepout,
  buildScene9MarsFreedom,
  buildScene10LightsOnFinale,
} from './scenes_v6_part2.mjs';
import {
  buildFastCaptionSegments,
  draw3DCallout,
  drawChapterWhisper,
  drawBottomArtCaptions,
} from './hud_v6.mjs';

const W = 1080;
const H = 1920;

const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / Math.max(1e-5, b - a)));
  return u * u * (3 - 2 * u);
};

async function init() {
  const glCanvas = document.getElementById('gl');
  const hudCanvas = document.getElementById('hud');
  glCanvas.width = W;
  glCanvas.height = H;
  hudCanvas.width = W;
  hudCanvas.height = H;
  const hud = hudCanvas.getContext('2d');

  await document.fonts.ready;

  const timing = await fetch('/timing.json').then((r) => r.json());
  const capSegments = buildFastCaptionSegments(timing.words);

  // Piecewise linear cue time-mapper: locks ALL 10 3D worlds & 9 whip-pan bridges
  // to the EXACT millisecond of any narration track (ElevenLabs George OR fallback)!
  const DESIGN_CUES = {
    nasa: 0.206, nov23: 5.534, fission: 9.626, launch2030: 13.419,
    night: 15.093, solar: 18.290, ice: 21.840, fuel: 24.171,
    solar_die: 27.565, twist: 28.753, law: 35.007, keepout: 40.489,
    realestate: 42.050, freedom: 47.261, flags: 50.096, lights: 53.211,
  };
  const cueKeys = Object.keys(DESIGN_CUES);
  const timeAnchors = [[0, 0]];
  for (const k of cueKeys) {
    if (timing.cues && typeof timing.cues[k] === 'number') {
      timeAnchors.push([timing.cues[k], DESIGN_CUES[k]]);
    }
  }
  timeAnchors.push([timing.duration || 55.933, 55.933]);
  timeAnchors.sort((a, b) => a[0] - b[0]);

  function mapToDesignTime(t) {
    if (t <= 0) return 0;
    const last = timeAnchors[timeAnchors.length - 1];
    if (t >= last[0]) return last[1];
    for (let i = 0; i < timeAnchors.length - 1; i++) {
      const [a0, d0] = timeAnchors[i];
      const [a1, d1] = timeAnchors[i + 1];
      if (t >= a0 && t <= a1) {
        const u = (t - a0) / Math.max(1e-5, a1 - a0);
        return d0 + (d1 - d0) * u;
      }
    }
    return t;
  }

  const renderer = new T.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  renderer.autoClear = true;

  const post = new PostFXV6(renderer, W, H);
  const assets = await loadAllAssets(renderer);

  const scenes = [
    buildScene1Orbit(assets),        // 0: 0.00 -> 5.49s
    buildScene2Desk(assets),         // 1: 5.49 -> 9.36s
    buildScene3Studio(assets),       // 2: 9.36 -> 13.52s
    buildScene4Launch(assets),       // 3: 13.52 -> 15.13s
    buildScene5LunarSunset(assets),  // 4: 15.13 -> 20.67s
    buildScene6IceCrater(assets),    // 5: 20.67 -> 28.74s
    buildScene7Geopolitics(assets),  // 6: 28.74 -> 35.01s
    buildScene8TreatyKeepout(assets),// 7: 35.01 -> 46.03s
    buildScene9MarsFreedom(assets),  // 8: 46.03 -> 50.09s
    buildScene10LightsOnFinale(assets), // 9: 50.09 -> 55.93s
  ];

  const camMain = new T.PerspectiveCamera(40, W / H, 0.08, 180);
  const camPrev = new T.PerspectiveCamera(40, W / H, 0.08, 180);

  // 9 Seamless Directional Whip-Pan & Zoom Bridges across all 10 3D worlds!
  const BRIDGES = [
    { prev: 0, next: 1, t0: 5.34,  t1: 5.64,  whip: [0.048, -0.028], zoom: 0.015, flash: 0.0 },
    { prev: 1, next: 2, t0: 9.20,  t1: 9.52,  whip: [0.0, 0.0],      zoom: 0.075, flash: 0.14 },
    { prev: 2, next: 3, t0: 13.38, t1: 13.66, whip: [0.0, 0.068],    zoom: 0.015, flash: 0.06 },
    { prev: 3, next: 4, t0: 14.98, t1: 15.28, whip: [0.0, -0.064],   zoom: 0.020, flash: 0.0 },
    { prev: 4, next: 5, t0: 20.52, t1: 20.82, whip: [0.0, -0.062],   zoom: 0.024, flash: 0.0 },
    { prev: 5, next: 6, t0: 28.58, t1: 28.90, whip: [0.045, 0.032],  zoom: 0.018, flash: 0.0 },
    { prev: 6, next: 7, t0: 34.86, t1: 35.16, whip: [-0.050, -0.025],zoom: 0.015, flash: 0.0 },
    { prev: 7, next: 8, t0: 45.88, t1: 46.18, whip: [0.056, 0.018],  zoom: 0.032, flash: 0.08 },
    { prev: 8, next: 9, t0: 49.94, t1: 50.24, whip: [0.0, -0.058],   zoom: 0.018, flash: 0.0 },
  ];

  // Key kinetic camera jolts synced to real Foley SFX impacts in Mix_v6_full.wav!
  const JOLT_TIMES = [2.00, 6.83, 13.52, 31.50, 35.95, 40.49, 53.21];

  function sceneIdxFor(t) {
    if (t < 5.49) return 0;
    if (t < 9.36) return 1;
    if (t < 13.52) return 2;
    if (t < 15.13) return 3;
    if (t < 20.67) return 4;
    if (t < 28.74) return 5;
    if (t < 35.01) return 6;
    if (t < 46.03) return 7;
    if (t < 50.09) return 8;
    return 9;
  }

  function renderFrame(tReal) {
    // 3D scenes & whip-pan bridges use exact cue-locked design time `t`,
    // while captions use exact real wall-clock `tReal` for 0.00ms sync!
    const t = mapToDesignTime(tReal);
    const br = BRIDGES.find((b) => t >= b.t0 && t <= b.t1);

    let mix = 1.0;
    let whipVec = [0, 0];
    let zoomBlur = 0.0;
    let flash = 0.0;
    let activeRes = null;
    let activeIdx = sceneIdxFor(t);

    // Dramatic warm flash pulse right on "turns the lights on first" (53.21s)!
    const lightsFlash = Math.exp(-Math.pow((t - 53.28) / 0.14, 2)) * 0.22;

    if (br) {
      const u = smooth(br.t0, br.t1, t);
      const bell = Math.sin(u * Math.PI);
      mix = u;
      whipVec = [br.whip[0] * bell, br.whip[1] * bell];
      zoomBlur = br.zoom * bell;
      flash = br.flash * bell;

      const resPrev = scenes[br.prev].update(t);
      const resNext = scenes[br.next].update(t);
      applyCameraRig(camPrev, resPrev.pose, t, { shake: 0.45, joltTimes: JOLT_TIMES });
      applyCameraRig(camMain, resNext.pose, t, { shake: 0.45, joltTimes: JOLT_TIMES });

      post.renderTo(post.rtPrev, scenes[br.prev].scene, camPrev);
      post.renderTo(post.rtMain, scenes[br.next].scene, camMain);

      activeRes = u >= 0.5 ? resNext : resPrev;
      activeIdx = u >= 0.5 ? br.next : br.prev;
    } else {
      activeRes = scenes[activeIdx].update(t);
      const { joltCA } = applyCameraRig(camMain, activeRes.pose, t, {
        shake: activeIdx === 3 ? 0.92 : 0.45,
        joltTimes: JOLT_TIMES,
      });
      post.renderTo(post.rtMain, scenes[activeIdx].scene, camMain);
      post.uniforms.uCA.value = 0.0012 + joltCA;
    }

    const expMap   = [1.14, 1.18, 1.16, 1.14, 1.18, 1.18, 1.16, 1.18, 1.16, 1.20];
    const bloomMap = [0.34, 0.30, 0.40, 0.44, 0.36, 0.38, 0.38, 0.36, 0.40, 0.44];

    post.composite({
      mix,
      time: t,
      exposure: expMap[activeIdx],
      bloom: bloomMap[activeIdx],
      ca: 0.0012 + Math.hypot(whipVec[0], whipVec[1]) * 0.06,
      grain: 0.019,
      zoomBlur,
      whipVec,
      flash: flash + lightsFlash,
      vignette: 0.26,
    });

    hud.clearRect(0, 0, W, H);

    // Subtle luxury top-left chapter whispers on key documentary transitions
    if (t >= 5.68 && t < 9.15) {
      const a = smooth(5.68, 6.02, t) * (1 - smooth(8.85, 9.15, t));
      drawChapterWhisper(hud, 'SOLICITATION · NOV 23, 2026', 'NASA LUNAR REACTOR-1 (LR-1)', a);
    } else if (t >= 15.35 && t < 20.48) {
      const a = smooth(15.35, 15.75, t) * (1 - smooth(20.15, 20.48, t));
      const isNight = t > 18.0;
      drawChapterWhisper(
        hud,
        'LUNAR SOUTH POLE · SHACKLETON RIM',
        isNight ? 'LUNAR NIGHT · 336 HOURS · -173°C' : 'SOLAR VS. NUCLEAR FISSION',
        a,
        isNight ? '#8ac2e8' : '#e8a848'
      );
    } else if (t >= 20.90 && t < 28.50) {
      const a = smooth(20.90, 21.30, t) * (1 - smooth(28.18, 28.50, t));
      drawChapterWhisper(hud, 'PERMANENTLY SHADOWED CRATER', 'FROZEN H₂O BASIN · ZERO SUNLIGHT', a, '#6ed4ff');
    } else if (t >= 28.98 && t < 34.78) {
      const a = smooth(28.98, 29.38, t) * (1 - smooth(34.45, 34.78, t));
      drawChapterWhisper(hud, 'SOUTH POLE · GEOPOLITICAL RACE', 'ARTEMIS 2030 VS. CN–RU ILRS 2036', a, '#e04a3d');
    } else if (t >= 35.22 && t < 45.78) {
      const a = smooth(35.22, 35.60, t) * (1 - smooth(45.45, 45.78, t));
      drawChapterWhisper(
        hud,
        t < 40.2 ? '1967 OUTER SPACE TREATY · ART. II' : 'NUCLEAR SAFETY KEEP-OUT ZONE',
        t < 40.2 ? 'NO NATIONAL APPROPRIATION' : 'DE FACTO SOUTH POLE CONTROL',
        a,
        t < 40.2 ? '#e04a3d' : '#f0b858'
      );
    } else if (t >= 50.32 && t < 55.93) {
      const a = smooth(50.32, 50.72, t);
      const isOn = t >= 53.21;
      drawChapterWhisper(
        hud,
        'LUNAR SOUTH POLE · NEW SPACE RACE',
        isOn ? 'POWER GRID ONLINE · FIRST LIGHT' : 'BEYOND PLANTING FLAGS',
        a,
        isOn ? '#f0b858' : '#8ac2e8'
      );
    }

    if (!br && activeRes?.callouts) {
      for (const c of activeRes.callouts) {
        draw3DCallout(hud, camMain, c);
      }
    }

    drawBottomArtCaptions(hud, tReal, capSegments);
  }

  window.__renderAt = (t) => {
    renderFrame(t);
    return true;
  };

  const params = new URLSearchParams(window.location.search);
  const previewT = parseFloat(params.get('t') || '0.8');
  renderFrame(previewT);
  window.__ready = true;
}

init().catch((err) => {
  console.error('V6 Init Error:', err);
  window.__error = String(err?.stack || err);
});
