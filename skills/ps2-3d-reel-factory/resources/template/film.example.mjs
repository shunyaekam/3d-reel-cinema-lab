import { T, smooth, loadSurfaces } from './stage.mjs';
import { PostFX, applyCameraRig } from './postfx.mjs';
import { buildCaptionSegments, drawWorldAnnotations, drawWarpedNegativeSpaceCaptions } from './ui.mjs';
import {
  buildBedroomAndCityWorld,
  buildFrontierLabWorld,
  buildLeanVerifierWorld,
  buildCtaAndGlobeWorld,
} from './world.mjs';

const timing = await (await fetch('/timing.json')).json();
await Promise.all([
  document.fonts.load('400 34px BratNarrow'),
  document.fonts.load('700 34px BratNarrow'),
  document.fonts.load('600 18px SFMono'),
  loadSurfaces(),
]);

const W = 720;
const H = 1280;
const camera = new T.PerspectiveCamera(39, W / H, 0.05, 120);
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.NoToneMapping; // Tone mapping & sRGB happen in PostFX
renderer.shadowMap.enabled = false;

const postfx = new PostFX(renderer, W, H);

const film = document.createElement('canvas');
film.width = W;
film.height = H;
document.body.append(film);
const dc = film.getContext('2d', { alpha: false });

const c = timing.cues;
const captionSegments = buildCaptionSegments(timing.words);

const zone1 = buildBedroomAndCityWorld();
const zone2 = buildFrontierLabWorld();
const zone3 = buildLeanVerifierWorld();
const zone4 = buildCtaAndGlobeWorld();

const zones = [
  {
    id: 'bedroom_city',
    name: 'ThinkPad -> Chalkboard -> GitHub Matrix -> Night City Skyline',
    at: 0,
    world: zone1,
    bridge: 0.0,
    warmth: -0.20,
    shake: 1.05,
    bloom: 0.34,
    fogColor: 0x0b1115,
  },
  {
    id: 'frontier_lab',
    name: 'Server Hall -> Jet-Wing Wind Tunnel -> 722 Papers -> Prime Landscape',
    at: c.backlog - 0.25,
    world: zone2,
    bridge: 0.48,
    warmth: 0.10,
    shake: 1.04,
    bloom: 0.36,
    fogColor: 0x0b1217,
  },
  {
    id: 'lean_verifier',
    name: 'Spotlight Laptop -> Math/Lean Glass Slab -> Magnifying Glass -> Labeled PCB Verifier',
    at: c.laptop - 0.25,
    world: zone3,
    bridge: 0.48,
    warmth: 0.05,
    shake: 0.98,
    bloom: 0.34,
    fogColor: 0x0b1216,
  },
  {
    id: 'cta_globe',
    name: 'Reels Phone -> 3-Discipline Workbench -> Terminal -> 3D Earth -> Instagram DM Phone',
    at: c.scrolling - 0.25,
    world: zone4,
    bridge: 0.48,
    warmth: -0.18,
    shake: 1.0,
    bloom: 0.34,
    fogColor: 0x0b1116,
  },
];

const starts = zones.map(z => z.at);
const sweepTimes = [
  c.puzzles - 0.17, c.github - 0.17, c.overnight - 0.17,
  c.navier - 0.18, c.papers - 0.18, c.riemann - 0.18,
  c.lean - 0.17, c.flaw - 0.17, c.fakes - 0.17,
  c.disciplines - 0.17, c.breakthrough - 0.17, c.world - 1.62, c.dm - 0.17,
];

function renderWorldToTarget(target, zone, t, joltTimes) {
  const { pose, annotations, focusObject } = zone.world.pose(t, c);
  const rigInfo = applyCameraRig(camera, pose, t, {
    shake: zone.shake,
    joltTimes,
    joltStrength: 0.09,
  });
  camera.updateMatrixWorld();
  postfx.renderTo(target, zone.world.s, camera);
  return { rigInfo, annotations, focusObject };
}

function renderFrame(t) {
  let idx = starts.findLastIndex(s => s <= t);
  if (idx < 0) idx = 0;
  const cur = zones[idx];
  const age = t - cur.at;
  const bridge = cur.bridge;
  const joltTimes = [c.navier + 1.05, c.fails + 0.22, c.compiles + 0.06];

  let mixVal = 1.0;
  let zoomBlur = 0.0;
  let fogVeil = 0.0;
  let warmth = cur.warmth;
  let bloom = cur.bloom;

  if (idx > 0 && age < bridge) {
    const prev = zones[idx - 1];
    const u = smooth(age / bridge);
    const peak = Math.sin(u * Math.PI);
    mixVal = u;
    zoomBlur = peak * 0.052;
    fogVeil = peak * 0.26;
    warmth = prev.warmth + (cur.warmth - prev.warmth) * u;
    bloom = prev.bloom + (cur.bloom - prev.bloom) * u;
    renderWorldToTarget(postfx.rtPrev, prev, t, joltTimes);
  }

  const { rigInfo, annotations, focusObject } = renderWorldToTarget(postfx.rtMain, cur, t, joltTimes);

  // Kinetic radial blur on every ~3-second continuous physical whip-pan!
  let sweepBlur = 0.0;
  for (const st of sweepTimes) {
    sweepBlur += Math.exp(-26.0 * Math.pow(t - st, 2)) * 0.036;
  }

  const impactFlash = Math.exp(-36.0 * Math.pow(t - (c.compiles + 0.06), 2)) * 0.18;

  postfx.composite({
    mix: mixVal,
    time: t,
    ca: 0.0028 + rigInfo.joltCA + (zoomBlur + sweepBlur) * 0.16,
    bloom: bloom + impactFlash * 0.18,
    grain: 0.058,
    zoomBlur: zoomBlur + sweepBlur,
    flash: impactFlash,
    fogVeil,
    fogColor: cur.fogColor,
    warmth,
  });

  dc.drawImage(renderer.domElement, 0, 0);
  const usedRects = drawWorldAnnotations(dc, camera, annotations);
  drawWarpedNegativeSpaceCaptions(dc, camera, t, captionSegments, focusObject, usedRects);
}

window.captureFrame = (ts, quality = 0.92) => {
  renderFrame(ts);
  return film.toDataURL('image/jpeg', quality).slice(23);
};
window.captureBatch = (times, quality) => times.map(ts => window.captureFrame(ts, quality));
window.filmInfo = {
  duration: timing.duration,
  renderer: renderer.getContext().getParameter(renderer.getContext().RENDERER),
  zoneNames: zones.map(z => z.name),
  starts,
};
window.filmReady = true;
renderFrame(0.35);
