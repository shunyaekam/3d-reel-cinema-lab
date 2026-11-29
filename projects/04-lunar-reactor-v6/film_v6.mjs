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
} from './scenes_v6_act2.mjs';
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

  // ALL 10 CONNECTED 3D WORLDS (Full 55.93s True-3D Spatial Cinema Reel!)
  const scenes = [
    buildScene1Orbit(assets),          // 0: 0.00 -> 5.49s  Moon Orbit -> Apollo Descent -> Geodesic Standoff
    buildScene2Desk(assets),           // 1: 5.49 -> 9.36s  Walnut Briefing Desk + RFP + Rising Hologram LR-1
    buildScene3Studio(assets),         // 2: 9.36 -> 13.52s Glossy Obsidian Grid -> 10 Houses -> 5-Yr Rings
    buildScene4Launch(assets),         // 3: 13.52 -> 15.13s NASA Saturn V Night Launch past 2030
    buildScene5LunarSunset(assets),    // 4: 15.13 -> 20.65s Live 3D Physical Sunset: InSight Freezes vs LR-1 Ignites
    buildScene6IceCrater(assets),      // 5: 20.65 -> 28.75s Permanently Shadowed Water-Ice Crater + Dead Solar
    buildScene7Geopolitics(assets),    // 6: 28.75 -> 34.95s War-Room 3D Lunar Relief Table + CN-RU 2036 Pact
    buildScene8TreatyKeepout(assets),  // 7: 34.95 -> 45.95s 1967 Outer Space Treaty -> Massive Safety Keep-Out Dome
    buildScene9MarsFreedom(assets),    // 8: 45.95 -> 50.05s Deep Space 2K Mars + SR-1 Freedom Nuclear Ship 2028
    buildScene10LightsOnFinale(assets),// 9: 50.05 -> 55.93s Lone Shadowed Flag -> Lights-On Lunar City Finale!
  ];

  const camMain = new T.PerspectiveCamera(40, W / H, 0.08, 180);
  const camPrev = new T.PerspectiveCamera(40, W / H, 0.08, 180);

  // Seamless Dual-RT Spatial Whip-Pan & Zoom Bridges across all 10 worlds!
  const BRIDGES = [
    { prev: 0, next: 1, t0: 5.34, t1: 5.64, whip: [0.048, -0.028], zoom: 0.015, flash: 0.0 },
    { prev: 1, next: 2, t0: 9.20, t1: 9.52, whip: [0.0, 0.0], zoom: 0.075, flash: 0.14 },
    { prev: 2, next: 3, t0: 13.38, t1: 13.66, whip: [0.0, 0.068], zoom: 0.015, flash: 0.06 },
    { prev: 3, next: 4, t0: 14.98, t1: 15.28, whip: [0.0, -0.064], zoom: 0.020, flash: 0.0 },
    { prev: 4, next: 5, t0: 20.52, t1: 20.82, whip: [0.0, -0.058], zoom: 0.022, flash: 0.0 },
    { prev: 5, next: 6, t0: 28.60, t1: 28.90, whip: [0.055, 0.018], zoom: 0.015, flash: 0.0 },
    { prev: 6, next: 7, t0: 34.80, t1: 35.10, whip: [-0.052, -0.020], zoom: 0.015, flash: 0.0 },
    { prev: 7, next: 8, t0: 45.80, t1: 46.12, whip: [0.0, 0.042], zoom: 0.068, flash: 0.10 },
    { prev: 8, next: 9, t0: 49.90, t1: 50.22, whip: [0.0, -0.058], zoom: 0.020, flash: 0.0 },
  ];

  // Sample-accurate kinetic camera jolts synced to Foley SFX impacts in Mix_v6_full.wav
  const JOLT_TIMES = [2.00, 6.83, 13.52, 30.50, 38.45, 40.45, 53.18];

  function sceneIdxFor(t) {
    if (t < 5.49) return 0;
    if (t < 9.36) return 1;
    if (t < 13.52) return 2;
    if (t < 15.13) return 3;
    if (t < 20.67) return 4;
    if (t < 28.75) return 5;
    if (t < 34.95) return 6;
    if (t < 45.96) return 7;
    if (t < 50.06) return 8;
    return 9;
  }

  function renderFrame(t) {
    const br = BRIDGES.find((b) => t >= b.t0 && t <= b.t1);

    let mix = 1.0;
    let whipVec = [0, 0];
    let zoomBlur = 0.0;
    let flash = 0.0;
    let activeRes = null;
    let activeIdx = sceneIdxFor(t);

    if (br) {
      const u = smooth(br.t0, br.t1, t);
      const bell = Math.sin(u * Math.PI);
      mix = u;
      whipVec = [br.whip[0] * bell, br.whip[1] * bell];
      zoomBlur = br.zoom * bell;
      flash = br.flash * bell;

      const resPrev = scenes[br.prev].update(t);
      const resNext = scenes[br.next].update(t);
      applyCameraRig(camPrev, resPrev.pose, t, { shake: 0.42, joltTimes: JOLT_TIMES });
      applyCameraRig(camMain, resNext.pose, t, { shake: 0.42, joltTimes: JOLT_TIMES });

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

    // Subtle flash right on the 53.21s "turns the lights on first" breaker ignition!
    if (t >= 53.15 && t <= 53.65) {
      const uIgn = (t - 53.15) / 0.50;
      flash = Math.max(flash, Math.sin(uIgn * Math.PI) * 0.24);
    }

    // Gentle clean fade-out on the last 0.45s (55.48 -> 55.93s)
    const endFade = 1.0 - smooth(55.52, 55.93, t);

    const expMap = [1.14, 1.18, 1.16, 1.14, 1.18, 1.22, 1.16, 1.16, 1.16, 1.20];
    const bloomMap = [0.34, 0.30, 0.40, 0.44, 0.36, 0.38, 0.36, 0.38, 0.42, 0.46];

    post.composite({
      mix,
      time: t,
      exposure: expMap[activeIdx] * endFade,
      bloom: bloomMap[activeIdx],
      ca: 0.0012 + Math.hypot(whipVec[0], whipVec[1]) * 0.06,
      grain: 0.019,
      zoomBlur,
      whipVec,
      flash,
      vignette: 0.26,
    });

    hud.clearRect(0, 0, W, H);

    // Minimal frosted top-left chapter whispers (zero overlap with 3D badges!)
    if (t >= 5.68 && t < 9.15) {
      const a = smooth(5.68, 6.02, t) * (1 - smooth(8.85, 9.15, t));
      drawChapterWhisper(hud, 'SOLICITATION · NOV 23, 2026', 'NASA LUNAR REACTOR-1 (LR-1)', a);
    } else if (t >= 15.35 && t < 20.48) {
      const a = smooth(15.35, 15.75, t) * (1 - smooth(20.22, 20.48, t));
      const isNight = t > 18.0;
      drawChapterWhisper(
        hud,
        'LUNAR SOUTH POLE · SHACKLETON RIM',
        isNight ? 'LUNAR NIGHT · 336 HOURS · -173°C' : 'SOLAR VS. NUCLEAR FISSION',
        a,
        isNight ? '#8ac2e8' : '#e8a848'
      );
    } else if (t >= 20.92 && t < 28.55) {
      const a = smooth(20.92, 21.30, t) * (1 - smooth(28.25, 28.55, t));
      drawChapterWhisper(hud, 'PERMANENTLY SHADOWED CRATERS', 'LUNAR SOUTH POLE · 0% SUNLIGHT', a, '#68d0ff');
    } else if (t >= 29.02 && t < 34.72) {
      const a = smooth(29.02, 29.38, t) * (1 - smooth(34.42, 34.72, t));
      drawChapterWhisper(hud, 'GEOPOLITICAL STANDOFF', 'CHINA–RUSSIA ILRS PACT · 2036', a, '#e04a3d');
    } else if (t >= 35.18 && t < 45.72) {
      const a = smooth(35.18, 35.55, t) * (1 - smooth(45.42, 45.72, t));
      const isZone = t > 38.4;
      drawChapterWhisper(
        hud,
        isZone ? 'DE FACTO TERRITORIAL CONTROL' : '1967 OUTER SPACE TREATY',
        isZone ? 'ARTICLE IX · SAFETY KEEP-OUT ZONE' : 'ARTICLE II · NON-APPROPRIATION',
        a,
        '#f0b858'
      );
    } else if (t >= 46.20 && t < 49.82) {
      const a = smooth(46.20, 46.55, t) * (1 - smooth(49.55, 49.82, t));
      drawChapterWhisper(hud, 'DEEP SPACE PROPULSION', 'NASA SR-1 FREEDOM · MARS 2028', a, '#68d0ff');
    } else if (t >= 50.32 && t < 55.65) {
      const a = smooth(50.32, 50.70, t) * endFade;
      const isOn = t > 53.20;
      drawChapterWhisper(
        hud,
        'THE NEW SPACE RACE',
        isOn ? 'POWER GRID ONLINE · LUNAR SOUTH POLE' : 'BEYOND PLANTING FLAGS',
        a,
        isOn ? '#f0b858' : '#8ca8c8'
      );
    }

    if (!br && activeRes?.callouts) {
      for (const c of activeRes.callouts) {
        draw3DCallout(hud, camMain, { ...c, alpha: (c.alpha ?? 1) * endFade });
      }
    }

    // Locked bottom-anchored BratNarrow slight-halftone captions (y = 1365)
    if (endFade > 0.05) {
      drawBottomArtCaptions(hud, t, capSegments);
    }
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
  console.error('V6 Full Init Error:', err);
  window.__error = String(err?.stack || err);
});
