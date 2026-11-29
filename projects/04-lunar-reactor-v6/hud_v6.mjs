/**
 * V6.1 Last-Mile Luxury Aerospace 3D-Projected Hairline HUD + Locked Bottom Captions (y = 1365).
 * - Ultra-refined, razor-thin frosted dark-obsidian micro-badges (rgba(6,9,14,0.72) + 1px hairline)
 *   so 3D-tracked labels NEVER lose legibility over bright geometry.
 * - Automatic safe-zone clamping: NEVER clips screen edges, NEVER collides with top chapter whisper
 *   (y >= 225), and NEVER intrudes into the bottom caption safe zone (y <= 1190).
 * - Preserves the user's signature condensed BratNarrow slight-halftone lowercase captions at y = 1365.
 */
import * as T from '/three.js';

const W = 1080;
const H = 1920;

export const SAFE = {
  centerX: 506,
  anchorY: 1365,
  maxWidth: 748,
};

const capBuf = document.createElement('canvas');
const CAP_SCALE = 0.56;
capBuf.width = Math.round(W * CAP_SCALE);
capBuf.height = Math.round(H * CAP_SCALE);
const capCtx = capBuf.getContext('2d', { willReadFrequently: true });

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export function buildFastCaptionSegments(words) {
  const segments = [];
  let group = [];
  for (let i = 0; i < words.length; i++) {
    const item = words[i];
    const next = words[i + 1];
    group.push(item);
    const text = group.map(w => w.text).join(' ');
    const sentEnd = /[.?!—]$/.test(item.text) && item.text !== 'U.S.';
    const pauseBreak = /[,:]$/.test(item.text) && group.length >= 2;
    if (
      !next ||
      sentEnd ||
      pauseBreak ||
      group.length >= 3 ||
      next.start - item.end > 0.20 ||
      (text + ' ' + next.text).length > 20
    ) {
      segments.push({
        start: group[0].start,
        end: item.end + 0.08,
        words: group,
        text,
      });
      group = [];
    }
  }
  return segments;
}

const _proj = new T.Vector3();

export function project3D(worldPos, camera) {
  _proj.copy(worldPos).project(camera);
  if (_proj.z > 1.0) return null;
  return {
    x: (_proj.x * 0.5 + 0.5) * W,
    y: (-_proj.y * 0.5 + 0.5) * H,
    z: _proj.z,
  };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Ultra-refined 3D-tracked frosted micro-badge with hairline 45-degree leader and
 * automatic safe-zone clamping (zero edge clipping, zero caption/header collision!).
 */
export function draw3DCallout(ctx, camera, opts) {
  const {
    worldPos,
    offset = [90, -110],
    fixedPos = null, // Optional [screenX, screenY] badge anchor for rock-solid zero-overlap placement!
    label,
    sub = '',
    accent = '#e8a848',
    alpha = 1.0,
    align = 'auto',
    pulse = 0,
  } = opts;
  if (alpha <= 0.01) return;
  const p = project3D(worldPos, camera);
  if (!p) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Measure crisp badge dimensions first so clamping is pixel-exact
  ctx.font = '700 22px SFMono, Menlo, monospace';
  const wMain = ctx.measureText(label).width;
  ctx.font = '500 16px SFMono, Menlo, monospace';
  const wSub = sub ? ctx.measureText(sub).width : 0;
  const padX = 18;
  const badgeW = Math.max(wMain, wSub) + padX * 2 + 12;
  const badgeH = sub ? 64 : 40;

  let rawX = fixedPos ? fixedPos[0] : p.x + offset[0];
  let rawY = fixedPos ? fixedPos[1] : p.y + offset[1];

  const goRight = align === 'right' ? false : align === 'left' ? true : (rawX >= p.x);

  // Convert anchor edge into box top-left (bx, by) & clamp strictly inside safe margins
  let bx = goRight ? rawX : rawX - badgeW;
  let by = rawY - badgeH * 0.5;
  const minY = opts.allowTop ? 120 : 222;
  bx = Math.max(66, Math.min(W - 92 - badgeW, bx));
  by = Math.max(minY, Math.min(1160 - badgeH, by));

  // Leader connects exact 3D vertex p -> nearest vertical edge midpoint of the badge
  const attachX = p.x < bx ? bx : p.x > bx + badgeW ? bx + badgeW : bx + badgeW * 0.5;
  const attachY = by + badgeH * 0.5;

  // 1. Crisp 3D surface anchor dot + delicate pulse ring
  if (pulse > 0.01) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5 + pulse * 14, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = alpha * (1 - pulse) * 0.52;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }

  ctx.beginPath();
  ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(p.x, p.y, 7.8, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = alpha * 0.58;
  ctx.stroke();
  ctx.globalAlpha = alpha;

  // 2. Clean 45-degree hairline elbow leader line
  const dy = attachY - p.y;
  const dx = attachX - p.x;
  const bendDist = Math.min(Math.abs(dx) * 0.45, Math.abs(dy) * 0.85);
  const elbowX = p.x + Math.sign(dx || 1) * bendDist;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(elbowX, attachY);
  ctx.lineTo(attachX, attachY);
  ctx.strokeStyle = 'rgba(244, 240, 232, 0.56)';
  ctx.lineWidth = 1.35;
  ctx.stroke();

  // 3. Sleek frosted dark-obsidian micro-badge (subtle luxury hardware aesthetic!)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, bx, by, badgeW, badgeH, 6);
  ctx.fillStyle = 'rgba(7, 10, 15, 0.74)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Left micro accent bar inside badge
  roundRectPath(ctx, bx + 8, by + 10, 3.5, badgeH - 20, 2);
  ctx.fillStyle = accent;
  ctx.fill();

  // Crisp telemetry text
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tx = bx + 22;
  ctx.font = '700 22px SFMono, Menlo, monospace';
  ctx.fillStyle = '#f5f2ea';
  ctx.fillText(label, tx, sub ? by + 22 : by + badgeH * 0.5 + 1);

  if (sub) {
    ctx.font = '500 16px SFMono, Menlo, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(sub, tx, by + 45);
  }

  ctx.restore();
}

/**
 * Refined top-left cinema chapter whisper (frosted hairline tag, strictly y in [126..188]).
 */
export function drawChapterWhisper(ctx, text, sub, alpha = 1.0, accent = '#e8a848') {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.font = '700 19px SFMono, Menlo, monospace';
  const w1 = ctx.measureText(text).width;
  ctx.font = '500 15px SFMono, Menlo, monospace';
  const w2 = sub ? ctx.measureText(sub).width : 0;
  const bw = Math.max(w1, w2) + 42;
  const bh = sub ? 58 : 36;

  roundRectPath(ctx, 66, 128, bw, bh, 6);
  ctx.fillStyle = 'rgba(6, 9, 14, 0.58)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  roundRectPath(ctx, 74, 137, 3.5, bh - 18, 2);
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 19px SFMono, Menlo, monospace';
  ctx.fillStyle = 'rgba(245, 242, 234, 0.94)';
  ctx.fillText(text, 88, 137);

  if (sub) {
    ctx.font = '500 15px SFMono, Menlo, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(sub, 88, 161);
  }
  ctx.restore();
}

/**
 * Locked bottom-anchored condensed BratNarrow slight-halftone captions (y = 1365).
 */
export function drawBottomArtCaptions(dc, t, segments) {
  const seg = segments.findLast(s => t >= s.start - 0.015 && t < s.end);
  if (!seg) return;

  const words = seg.words.map(w => ({ ...w, disp: w.text.toLowerCase() }));
  const bw = capBuf.width;
  const bh = capBuf.height;
  capCtx.clearRect(0, 0, bw, bh);

  const baseFontPx = 80 * CAP_SCALE;
  capCtx.font = `400 ${Math.round(baseFontPx)}px BratNarrow`;
  const spaceW = capCtx.measureText(' ').width;

  const fullText = words.map(w => w.disp).join(' ');
  const rawW = Math.max(1, capCtx.measureText(fullText).width);
  const maxLineW = SAFE.maxWidth * CAP_SCALE;

  const scaleY = 1.50;
  const naturalSX = fullText.length <= 7 ? 1.06 : fullText.length <= 13 ? 0.96 : 0.88;
  const scaleX = Math.min(naturalSX, (maxLineW * 0.94) / rawW);

  const drawW = rawW * scaleX;
  const startX = SAFE.centerX * CAP_SCALE - drawW * 0.5;
  const midY = SAFE.anchorY * CAP_SCALE;
  const baselineY = midY + baseFontPx * 0.34 * scaleY;

  const dirtyY0 = Math.max(0, Math.floor(midY - baseFontPx * scaleY * 0.82 - 18));
  const dirtyY1 = Math.min(bh, Math.ceil(midY + baseFontPx * scaleY * 0.82 + 20));

  for (const pass of ['shadow', 'ink']) {
    let cx = startX;
    for (const w of words) {
      const wRaw = capCtx.measureText(w.disp).width;
      const isActive = t >= w.start - 0.015 && t <= w.end + 0.05;
      const isPast = t > w.end + 0.05;

      capCtx.save();
      capCtx.translate(cx, baselineY);
      capCtx.scale(scaleX, scaleY);
      capCtx.textBaseline = 'alphabetic';
      capCtx.textAlign = 'left';
      capCtx.lineJoin = 'round';
      capCtx.lineCap = 'round';

      if (pass === 'shadow') {
        capCtx.filter = 'blur(5.0px)';
        capCtx.fillStyle = 'rgba(0, 0, 0, 0.94)';
        capCtx.strokeStyle = 'rgba(0, 0, 0, 0.94)';
        capCtx.lineWidth = 4.4;
        capCtx.strokeText(w.disp, 0, 2.2);
        capCtx.fillText(w.disp, 0, 2.2);
      } else {
        const ink = isActive ? '#f0b858' : isPast ? '#f2efe6' : 'rgba(242, 239, 230, 0.62)';
        capCtx.filter = 'blur(0.68px)';
        capCtx.fillStyle = ink;
        capCtx.strokeStyle = ink;
        capCtx.lineWidth = 2.3;
        capCtx.strokeText(w.disp, 0, 0);
        capCtx.fillText(w.disp, 0, 0);
      }
      capCtx.restore();

      cx += (wRaw + spaceW) * scaleX;
    }
  }
  capCtx.filter = 'none';

  if (dirtyY1 > dirtyY0) {
    const hSlice = dirtyY1 - dirtyY0;
    const img = capCtx.getImageData(0, dirtyY0, bw, hSlice);
    const d = img.data;
    const seed = Math.floor(t * 24) * 7919;
    const freq = 1.82;
    for (let y = 0; y < hSlice; y++) {
      const gy = y + dirtyY0;
      const row = BAYER[gy & 3];
      for (let x = 0; x < bw; x++) {
        const idx = (y * bw + x) * 4;
        const a = d[idx + 3];
        if (a < 10) continue;
        const aNorm = a / 255.0;
        const u = (x + gy) * 0.7071 * freq;
        const v = (x - gy) * 0.7071 * freq;
        const dot = 0.5 + 0.5 * Math.cos(u) * Math.cos(v);
        const bVal = row[x & 3] / 16.0;
        let h = (x * 374761393 + gy * 668265263 + seed) ^ 0x5bf03635;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        const grain = ((h >>> 24) / 255.0) - 0.5;
        const edgeMask = 1.0 - Math.min(1.0, aNorm * 1.18);
        const dotMix = 0.93 + 0.10 * dot + 0.04 * (aNorm > bVal * 0.75 ? 1.0 : 0.48) + grain * 0.09;
        const alphaMod = 1.0 - edgeMask * (0.20 * (1.0 - dot)) - (0.05 * (1.0 - dot));

        if (d[idx] + d[idx + 1] + d[idx + 2] > 180) {
          d[idx] = Math.min(255, Math.max(0, d[idx] * dotMix));
          d[idx + 1] = Math.min(255, Math.max(0, d[idx + 1] * dotMix));
          d[idx + 2] = Math.min(255, Math.max(0, d[idx + 2] * dotMix));
          d[idx + 3] = Math.min(255, Math.max(0, a * alphaMod));
        }
      }
    }
    capCtx.putImageData(img, 0, dirtyY0);
  }

  dc.save();
  dc.imageSmoothingEnabled = true;
  dc.imageSmoothingQuality = 'high';
  dc.drawImage(capBuf, 0, 0, bw, bh, 0, 0, W, H);
  dc.restore();
}
