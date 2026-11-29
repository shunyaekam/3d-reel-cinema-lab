import { T, smooth, loadSurfaces } from './stage.mjs';
import { PostFX, applyCameraRig } from './postfx.mjs';
import { buildCaptionSegments, drawWorldAnnotations, drawWarpedNegativeSpaceCaptions } from './ui.mjs';
import { buildServerLabWorld, buildPadlockMazeWorld, buildEffectsWorld } from './world.mjs';

const timing = await (await fetch('/timing.json')).json();
await Promise.all([
  document.fonts.load('400 34px BratNarrow'),
  document.fonts.load('700 34px BratNarrow'),
  document.fonts.load('600 18px SFMono'),
  loadSurfaces(),
]);

const W = 720;
const H = 1280;
const camera = new T.PerspectiveCamera(38, W / H, 0.05, 120);
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.NoToneMapping; // Tone mapping & sRGB happen in PostFX
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

const postfx = new PostFX(renderer, W, H);

const film = document.createElement('canvas');
film.width = W;
film.height = H;
document.body.append(film);
const dc = film.getContext('2d', { alpha: false });

const c = timing.cues;
const captionSegments = buildCaptionSegments(timing.words);

const zoneLab = buildServerLabWorld();
const zoneLock = buildPadlockMazeWorld();
const zoneEffects = buildEffectsWorld();

const zones = [
  {
    id: 'lab_open',
    name: 'AI Server Lab -> Y2K CRT Terminal (VP != VNP & Lean 4)',
    at: 0,
    world: zoneLab,
    finale: false,
    bridge: 0.0,
    warmth: -0.25,
    shake: 1.05,
    bloom: 0.36,
    fogColor: 0x0e1519,
  },
  {
    id: 'padlock_maze',
    name: 'Heavy Steel Combination Padlock + 3D Exponential Maze',
    at: c.padlock - 0.28,
    world: zoneLock,
    finale: false,
    bridge: 0.50,
    warmth: 0.15,
    shake: 0.95,
    bloom: 0.34,
    fogColor: 0x11181e,
  },
  {
    id: 'effects',
    name: 'RSA Vault Shatter -> Live 3D Protein Folding -> Global Supply Grid',
    at: c.breaks - 0.22,
    world: zoneEffects,
    finale: false,
    bridge: 0.52,
    warmth: 0.10,
    shake: 1.08,
    bloom: 0.40,
    fogColor: 0x0e161b,
  },
  {
    id: 'lab_finale',
    name: 'Pull-Back Down Dark Humming AI Server Corridor',
    at: c.cousin - 0.22,
    world: zoneLab,
    finale: true,
    bridge: 0.58,
    warmth: -0.35,
    shake: 1.0,
    bloom: 0.36,
    fogColor: 0x0d1317,
  },
];

const starts = zones.map(z => z.at);

function renderWorldToTarget(target, zone, t, joltTimes) {
  const { pose, annotations, focusObject } = zone.world.pose(t, c, zone.finale);
  const rigInfo = applyCameraRig(camera, pose, t, {
    shake: zone.shake,
    joltTimes,
    joltStrength: 0.095,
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
  const joltTimes = [c.verify + 0.52, c.overnight - 0.05];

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
    fogVeil = peak * 0.28;
    warmth = prev.warmth + (cur.warmth - prev.warmth) * u;
    bloom = prev.bloom + (cur.bloom - prev.bloom) * u;
    renderWorldToTarget(postfx.rtPrev, prev, t, joltTimes);
  }

  const { rigInfo, annotations, focusObject } = renderWorldToTarget(postfx.rtMain, cur, t, joltTimes);

  // Kinetic zoom blur on rapid lateral sweeps between RSA Vault -> Protein -> Globe
  const sweepBlur =
    Math.exp(-12.0 * Math.pow(t - (c.protein - 0.25), 2)) * 0.036 +
    Math.exp(-12.0 * Math.pow(t - (c.supply - 0.15), 2)) * 0.036;

  // Brief bright flash right when the RSA crystal core shatters!
  const shatterFlash = Math.exp(-22.0 * Math.pow(t - (c.overnight - 0.03), 2)) * 0.55;

  postfx.composite({
    mix: mixVal,
    time: t,
    ca: 0.0028 + rigInfo.joltCA + (zoomBlur + sweepBlur) * 0.16,
    bloom: bloom + shatterFlash * 0.25,
    grain: 0.058,
    zoomBlur: zoomBlur + sweepBlur,
    flash: shatterFlash,
    fogVeil,
    fogColor: cur.fogColor,
    warmth,
  });

  // Composite GPU PS2/Y2K frame -> project 3D pointer annotations (returning occupied rects)
  // -> draw huge static warped negative-space brat halftone captions guaranteed NOT to overlap!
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
