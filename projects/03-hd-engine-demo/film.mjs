import { T, createStudioEnv } from './stage_hd.mjs';
import { PostFXHD, applyCameraRig } from './postfx_hd.mjs';
import { buildHDShowcaseWorld } from './demo_world.mjs';

await Promise.all([
  document.fonts.load('400 48px BratNarrow'),
  document.fonts.load('600 22px SFMono'),
]);

// TRUE NATIVE 1080x1920 WEBGL RENDERING (Zero 1.5x upscaling blur!)
const W = 1080;
const H = 1920;
const DURATION = 10.2;

const camera = new T.PerspectiveCamera(36, W / H, 0.05, 140);
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.NoToneMapping; // Tone mapping & sRGB happen in PostFXHD
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

const envMap = createStudioEnv(renderer);
const postfx = new PostFXHD(renderer, W, H);
const world = buildHDShowcaseWorld(envMap);

const film = document.createElement('canvas');
film.width = W;
film.height = H;
document.body.append(film);
const dc = film.getContext('2d', { alpha: false });

const SAFE = { left: 72, right: 843, top: 306, bottom: 1470 };

function drawHDAnnotations(annotations) {
  for (const ann of annotations) {
    if ((ann.alpha ?? 1) < 0.05) continue;
    const p = ann.worldPos.clone().project(camera);
    if (p.z > 1 || p.z < -1) continue;
    const sx = (p.x * 0.5 + 0.5) * W;
    const sy = (-p.y * 0.5 + 0.5) * H;
    const lx = Math.max(SAFE.left, Math.min(SAFE.right, sx + ann.dx));
    const ly = Math.max(SAFE.top + 30, Math.min(SAFE.bottom - 100, sy + ann.dy));
    const accent = ann.accent ?? '#c8f25a';
    const goRight = lx >= sx;

    dc.save();
    dc.globalAlpha = ann.alpha;
    dc.fillStyle = accent;
    dc.shadowColor = 'rgba(0,0,0,0.9)';
    dc.shadowBlur = 8;
    dc.beginPath(); dc.arc(sx, sy, 5, 0, Math.PI * 2); dc.fill();

    dc.strokeStyle = accent; dc.lineWidth = 1.6; dc.globalAlpha = ann.alpha * 0.55;
    dc.beginPath(); dc.arc(sx, sy, 11, 0, Math.PI * 2); dc.stroke();

    dc.globalAlpha = ann.alpha * 0.85;
    dc.strokeStyle = 'rgba(242,240,232,0.82)'; dc.lineWidth = 1.8;
    const ex = sx + (lx - sx) * 0.55;
    dc.beginPath(); dc.moveTo(sx, sy); dc.lineTo(ex, ly); dc.lineTo(lx, ly); dc.stroke();

    dc.font = '600 22px SFMono';
    const mainW = dc.measureText(ann.label).width;
    const subW = ann.sub ? dc.measureText(ann.sub).width * 0.85 : 0;
    const bw = Math.max(mainW, subW);
    let tx = goRight ? lx + 12 : lx - 12 - bw;
    tx = Math.max(SAFE.left, Math.min(SAFE.right - bw, tx));

    dc.globalAlpha = ann.alpha;
    dc.fillStyle = '#f4f2ea';
    dc.fillText(ann.label, tx, ly - 8);
    if (ann.sub) {
      dc.font = '500 18px SFMono';
      dc.fillStyle = accent;
      dc.fillText(ann.sub, tx, ly + 18);
    }
    dc.fillStyle = accent;
    dc.globalAlpha = ann.alpha * 0.75;
    dc.fillRect(tx, ly - 2, Math.min(bw, 190), 2);
    dc.restore();
  }
}

function renderFrame(t) {
  const { pose, annotations, sweepBlur } = world.pose(t);
  applyCameraRig(camera, pose, t, 0.65);
  camera.updateMatrixWorld();
  postfx.renderTo(world.s, camera);
  postfx.composite({
    time: t,
    ca: 0.0012 + sweepBlur * 0.12,
    zoomBlur: sweepBlur,
  });
  dc.drawImage(renderer.domElement, 0, 0);
  drawHDAnnotations(annotations);
}

window.captureFrame = (ts, quality = 0.94) => {
  renderFrame(ts);
  return film.toDataURL('image/jpeg', quality).slice(23);
};
window.captureBatch = (times, quality) => times.map(ts => window.captureFrame(ts, quality));
window.filmInfo = {
  duration: DURATION,
  width: W,
  height: H,
  renderer: renderer.getContext().getParameter(renderer.getContext().RENDERER),
};
window.filmReady = true;
renderFrame(1.4);
