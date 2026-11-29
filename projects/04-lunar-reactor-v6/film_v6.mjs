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

  // Ensure fonts load cleanly before first frame
  await document.fonts.ready;

  const timing = await fetch('/timing.json').then((r) => r.json());
  const capSegments = buildFastCaptionSegments(timing.words);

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
  renderer.toneMapping = T.NoToneMapping; // Handled in PostFXV6 ACES Filmic pass!
  renderer.autoClear = true;

  const post = new PostFXV6(renderer, W, H);
  const assets = await loadAllAssets(renderer);

  const scenes = [
    buildScene1Orbit(assets),
    buildScene2Desk(assets),
    buildScene3Studio(assets),
    buildScene4Launch(assets),
    buildScene5LunarSunset(assets),
  ];

  const camMain = new T.PerspectiveCamera(40, W / H, 0.08, 180);
  const camPrev = new T.PerspectiveCamera(40, W / H, 0.08, 180);

  // Seamless spatial bridge intervals:
  // [idxPrev, idxNext, tStart, tEnd, whipVec, zoomAmt, flashAmt]
  const BRIDGES = [
    { prev: 0, next: 1, t0: 5.34, t1: 5.64, whip: [0.048, -0.028], zoom: 0.015, flash: 0.0 },
    { prev: 1, next: 2, t0: 9.20, t1: 9.52, whip: [0.0, 0.0], zoom: 0.075, flash: 0.14 },
    { prev: 2, next: 3, t0: 13.38, t1: 13.66, whip: [0.0, 0.068], zoom: 0.015, flash: 0.06 },
    { prev: 3, next: 4, t0: 14.98, t1: 15.28, whip: [0.0, -0.064], zoom: 0.020, flash: 0.0 },
  ];

  // Key kinetic camera jolts synced to real Foley SFX impacts in Mix_v5_poc.wav
  const JOLT_TIMES = [2.00, 6.83, 13.52];

  function sceneIdxFor(t) {
    if (t < 5.49) return 0;
    if (t < 9.36) return 1;
    if (t < 13.52) return 2;
    if (t < 15.13) return 3;
    return 4;
  }

  function renderFrame(t) {
    // Check if inside a seamless whip-pan / zoom bridge
    const br = BRIDGES.find((b) => t >= b.t0 && t <= b.t1);

    let mix = 1.0;
    let whipVec = [0, 0];
    let zoomBlur = 0.0;
    let flash = 0.0;
    let activeRes = null;
    let activeIdx = sceneIdxFor(t);

    if (br) {
      const u = smooth(br.t0, br.t1, t);
      const bell = Math.sin(u * Math.PI); // Peaks sharply at transition midpoint!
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
        shake: activeIdx === 3 ? 0.95 : 0.48,
        joltTimes: JOLT_TIMES,
      });
      post.renderTo(post.rtMain, scenes[activeIdx].scene, camMain);
      // Slight subtle CA bump on jolts
      post.uniforms.uCA.value = 0.0012 + joltCA;
    }

    // Per-world exposure & bloom tuning for crisp cinema look
    const expMap = [1.14, 1.18, 1.16, 1.14, 1.18];
    const bloomMap = [0.34, 0.30, 0.40, 0.44, 0.36];

    post.composite({
      mix,
      time: t,
      exposure: expMap[activeIdx],
      bloom: bloomMap[activeIdx],
      ca: 0.0012 + Math.hypot(whipVec[0], whipVec[1]) * 0.06,
      grain: 0.019,
      zoomBlur,
      whipVec,
      flash,
      vignette: 0.26,
    });

    // 2D Overlay: Ultra-minimal 3D-tracked frameless editorial leaders + Locked Bottom Captions!
    hud.clearRect(0, 0, W, H);

    // Subtle top-left editorial chapter whisper (clean, non-intrusive)
    if (t >= 5.68 && t < 9.15) {
      const a = smooth(5.68, 6.02, t) * (1 - smooth(8.85, 9.15, t));
      drawChapterWhisper(hud, 'SOLICITATION · NOV 23, 2026', 'NASA LUNAR REACTOR-1 (LR-1)', a);
    } else if (t >= 15.35 && t < 20.80) {
      const a = smooth(15.35, 15.75, t);
      const isNight = t > 18.0;
      drawChapterWhisper(
        hud,
        'LUNAR SOUTH POLE · SHACKLETON RIM',
        isNight ? 'LUNAR NIGHT · 336 HOURS · -173°C' : 'SOLAR VS. NUCLEAR FISSION',
        a,
        isNight ? '#8ac2e8' : '#e8a848'
      );
    }

    // Draw 3D-projected editorial callouts (only outside whip transitions)
    if (!br && activeRes?.callouts) {
      for (const c of activeRes.callouts) {
        draw3DCallout(hud, camMain, c);
      }
    }

    // Locked bottom-anchored BratNarrow slight-halftone captions (y = 1365)
    drawBottomArtCaptions(hud, t, capSegments);
  }

  // Expose synchronous render entry point for Chrome CDP frame capture
  window.__renderAt = (t) => {
    renderFrame(t);
    return true;
  };

  // Render initial preview frame if opened interactively
  const params = new URLSearchParams(window.location.search);
  const previewT = parseFloat(params.get('t') || '0.8');
  renderFrame(previewT);
  window.__ready = true;
}

init().catch((err) => {
  console.error('V6 Init Error:', err);
  window.__error = String(err?.stack || err);
});
