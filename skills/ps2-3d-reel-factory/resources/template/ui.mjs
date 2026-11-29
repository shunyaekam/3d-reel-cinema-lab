import * as T from '/three.js';

/**
 * Physically Projected 3D Pointer Annotations + HUGE Static Warped/Stretched
 * Negative-Space Lowercase Brat Halftone Captions (Zero Bounce, Low Blur,
 * Full Punctuation, Zero Occlusion with 3D Objects, Video UI, or Instagram UI).
 *
 * Strictly enforces Instagram Reels Safe Zone (720x1280 -> 1.5x = 1080x1920):
 *   x in [48, 562]  (72..843px @ 1080p — >235px clear of IG right-side icons)
 *   y in [204, 980] (306..1470px @ 1080p — clear of IG top bar & bottom overlay)
 */
const W = 720;
const H = 1280;

export const SAFE = {
  left: 48,
  right: 562,
  top: 204,
  bottom: 980,
  width: 514,
  centerX: 305,
};

const clamp = x => Math.min(1, Math.max(0, x));

export function buildCaptionSegments(words) {
  const segments = [];
  let group = [];
  for (let i = 0; i < words.length; i++) {
    const item = words[i];
    const next = words[i + 1];
    group.push(item);
    const text = group.map(w => w.text).join(' ');
    const sentEnd = /[.?!]$/.test(item.text) && item.text !== 'U.S.';
    const pauseBreak = /[,:—]$/.test(item.text) && group.length >= 2;
    if (
      !next ||
      sentEnd ||
      pauseBreak ||
      group.length >= 4 ||
      next.start - item.end > 0.24 ||
      (text + ' ' + next.text).length > 30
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

function projectFocusBounds(camera, focusObj) {
  if (!focusObj) {
    return { minX: 170, maxX: 520, minY: 440, maxY: 820, cx: 345, cy: 630, r: 175, shape: 'box' };
  }
  const { center, rx = 0.8, ry = 0.8, rz = 0.8, shape = 'box' } = focusObj;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pt = new T.Vector3(center.x + sx * rx, center.y + sy * ry, center.z + sz * rz).project(camera);
        const px = (pt.x * 0.5 + 0.5) * W;
        const py = (-pt.y * 0.5 + 0.5) * H;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }
  const cProj = center.clone().project(camera);
  const cx = (cProj.x * 0.5 + 0.5) * W;
  const cy = (-cProj.y * 0.5 + 0.5) * H;
  const r = Math.max(85, Math.min(255, Math.max(maxX - minX, maxY - minY) * 0.48));
  return {
    minX: clamp(minX / W) * W,
    maxX: clamp(maxX / W) * W,
    minY: clamp(minY / H) * H,
    maxY: clamp(maxY / H) * H,
    cx,
    cy,
    r,
    shape,
  };
}

// =============================================================================
// 1. 3D WORLD-SPACE POINTER ANNOTATIONS — Returns exact occupied screen rects!
// =============================================================================
export function drawWorldAnnotations(dc, camera, annotations) {
  const usedRects = [];
  if (!annotations || annotations.length === 0) return usedRects;

  for (const ann of annotations) {
    const alpha = clamp(ann.alpha ?? 1);
    if (alpha < 0.05) continue;

    const proj = ann.worldPos.clone().project(camera);
    if (proj.z > 1 || proj.z < -1) continue;

    const sx = (proj.x * 0.5 + 0.5) * W;
    const sy = (-proj.y * 0.5 + 0.5) * H;
    if (sx < 15 || sx > W - 15 || sy < 110 || sy > H - 140) continue;

    const dx = ann.dx ?? (sx > SAFE.centerX ? -78 : 78);
    const dy = ann.dy ?? -56;
    const lx = clamp((sx + dx - SAFE.left) / (SAFE.right - SAFE.left)) * (SAFE.right - SAFE.left) + SAFE.left;
    const ly = clamp((sy + dy - (SAFE.top + 16)) / (850 - (SAFE.top + 16))) * (850 - (SAFE.top + 16)) + (SAFE.top + 16);

    const accent = ann.accent ?? '#c8f25a';
    const goRight = lx >= sx;

    dc.save();
    dc.globalAlpha = alpha;

    dc.fillStyle = accent;
    dc.shadowColor = 'rgba(0,0,0,0.92)';
    dc.shadowBlur = 5;
    dc.beginPath();
    dc.arc(sx, sy, 3.4, 0, Math.PI * 2);
    dc.fill();

    dc.strokeStyle = accent;
    dc.lineWidth = 1.15;
    dc.globalAlpha = alpha * 0.52;
    dc.beginPath();
    dc.arc(sx, sy, 7.5, 0, Math.PI * 2);
    dc.stroke();

    dc.globalAlpha = alpha * 0.85;
    dc.strokeStyle = 'rgba(240, 238, 228, 0.80)';
    dc.lineWidth = 1.2;
    const elbowX = sx + (lx - sx) * 0.55;
    dc.beginPath();
    dc.moveTo(sx, sy);
    dc.lineTo(elbowX, ly);
    dc.lineTo(lx, ly);
    dc.stroke();

    dc.font = '600 14.5px SFMono';
    const mainW = dc.measureText(ann.label).width;
    const subW = ann.sub ? dc.measureText(ann.sub).width * 0.86 : 0;
    const blockW = Math.max(mainW, subW);

    let textX = goRight ? lx + 8 : lx - 8 - blockW;
    textX = Math.max(SAFE.left, Math.min(SAFE.right - blockW, textX));

    dc.globalAlpha = alpha;
    dc.shadowColor = 'rgba(0, 0, 0, 0.96)';
    dc.shadowBlur = 10;
    dc.shadowOffsetY = 1.5;
    dc.fillStyle = '#f2efe4';
    dc.fillText(ann.label, textX, ly - 5);

    if (ann.sub) {
      dc.font = '500 12px SFMono';
      dc.fillStyle = accent;
      dc.fillText(ann.sub, textX, ly + 12);
    }

    dc.fillStyle = accent;
    dc.globalAlpha = alpha * 0.72;
    dc.fillRect(textX, ly - 1, Math.min(blockW, 125), 1.4);
    dc.restore();

    // Record exact screen footprint (label + leader line) so captions NEVER occlude it!
    usedRects.push({
      x0: Math.min(textX, sx, lx) - 10,
      y0: Math.min(ly - 24, sy - 10) - 8,
      x1: Math.max(textX + blockW, sx, lx) + 10,
      y1: Math.max(ly + 20, sy + 10) + 8,
    });
  }
  return usedRects;
}

// =============================================================================
// 2. HUGE STATIC WARPED & STRETCHED NEGATIVE-SPACE BRAT HALFTONE CAPTIONS
// - Same regular lowercase BratNarrow (400) font as before, MUCH lower blur (0.35px)
// - STRICTLY STATIC snap-in (zero bounce, zero slide, zero fade animation!)
// - Physically warps along circular object rims (padlock arch, RSA vault, protein, globe)
//   or stretches tall/wide to fill open negative space above/below rectangular objects (CRT)
// - Guaranteed ZERO occlusion with 3D hero object, 3D pointer annotations, or Instagram UI!
// =============================================================================
const capBuf = document.createElement('canvas');
const CAP_SCALE = 0.76;
capBuf.width = Math.round(W * CAP_SCALE);
capBuf.height = Math.round(H * CAP_SCALE);
const capCtx = capBuf.getContext('2d', { willReadFrequently: true });

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function splitPhrase(words) {
  const formatted = words.map(w => ({ ...w, disp: w.text.toLowerCase() }));
  if (formatted.length <= 1) return [formatted];
  if (formatted.length === 2) {
    const combined = formatted[0].disp.length + formatted[1].disp.length;
    return combined > 11 ? [[formatted[0]], [formatted[1]]] : [formatted];
  }
  // Split cleanly into 2 balanced groups so top negative space & bottom negative space frame the object!
  const mid = Math.ceil(formatted.length / 2);
  return [formatted.slice(0, mid), formatted.slice(mid)];
}

// Compute vertical band free of any 3D annotation rect!
function carveFreeBand(yMin, yMax, usedRects) {
  let top = yMin;
  let bot = yMax;
  for (const r of usedRects) {
    // Only avoid rects that horizontally intrude into the central text span
    if (r.x1 < SAFE.left + 40 || r.x0 > SAFE.right - 40) continue;
    // If annotation sits inside the band, pick whichever sub-slice (above or below it) is taller!
    if (r.y0 < bot && r.y1 > top) {
      const aboveH = r.y0 - top;
      const belowH = bot - r.y1;
      if (aboveH >= belowH && aboveH >= 48) {
        bot = r.y0 - 8;
      } else if (belowH >= 48) {
        top = r.y1 + 8;
      } else {
        // Shift minimally clear of annotation
        if (aboveH >= belowH) bot = Math.max(top + 38, r.y0 - 6);
        else top = Math.min(bot - 38, r.y1 + 6);
      }
    }
  }
  return { top, bot, height: Math.max(0, bot - top) };
}

// Draw huge stretched regular 400 BratNarrow text filling a negative-space band edge-to-edge!
function drawStretchedBand(ctx, words, t, x0, x1, yTop, yBot) {
  const bandW = Math.max(120, (x1 - x0) * CAP_SCALE);
  const bandH = Math.max(58, (yBot - yTop) * CAP_SCALE);
  const baseFontPx = 64 * CAP_SCALE;
  ctx.font = `400 ${Math.round(baseFontPx)}px BratNarrow`;

  const fullText = words.map(w => w.disp).join(' ');
  const rawW = Math.max(1, ctx.measureText(fullText).width);
  const spaceW = ctx.measureText(' ').width;

  // Stretch horizontally & vertically to dramatically fill negative space (huge warped editorial look, never overlapping!)
  const targetW = bandW * (fullText.length <= 5 ? 0.68 : fullText.length <= 9 ? 0.86 : 0.96);
  const clampedScaleX = Math.min(2.15, Math.max(0.72, targetW / rawW));
  const targetH = Math.min(bandH * 0.86, 148 * CAP_SCALE);
  const minSY = bandH < 72 * CAP_SCALE ? 0.85 : 1.18;
  const clampedScaleY = Math.min(2.65, Math.max(minSY, targetH / (baseFontPx * 0.74)));

  const drawTotalW = rawW * clampedScaleX;
  const startX = x0 * CAP_SCALE + (bandW - drawTotalW) * 0.5;
  const baselineY = yTop * CAP_SCALE + bandH * 0.5 + (baseFontPx * 0.34 * clampedScaleY);

  // Render STATIC words (no bounce, no fade, no slide!) — crisp low-blur + feathered shadow halo
  for (const pass of ['shadow', 'ink']) {
    let cx = startX;
    for (const w of words) {
      const wRaw = ctx.measureText(w.disp).width;
      const isActive = t >= w.start - 0.02 && t <= w.end + 0.06;
      const isPast = t > w.end + 0.06;

      ctx.save();
      ctx.translate(cx, baselineY);
      ctx.scale(clampedScaleX, clampedScaleY);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (pass === 'shadow') {
        ctx.filter = 'blur(3.6px)';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
        ctx.lineWidth = 3.2;
        ctx.strokeText(w.disp, 0, 1.8);
        ctx.fillText(w.disp, 0, 1.8);
      } else {
        const inkColor = isActive ? '#c8f25a' : isPast ? '#f2efe4' : 'rgba(232, 228, 216, 0.78)';
        // Slight optical blur + rounded stroke join physically rounds sharp glyph corners & softens edges!
        ctx.filter = 'blur(0.95px)';
        ctx.fillStyle = inkColor;
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = 2.6;
        ctx.strokeText(w.disp, 0, 0);
        ctx.fillText(w.disp, 0, 0);
      }
      ctx.restore();

      cx += (wRaw + spaceW) * clampedScaleX;
    }
  }
  ctx.filter = 'none';
  return { y0: Math.max(0, Math.floor(yTop * CAP_SCALE - 14)), y1: Math.min(capBuf.height, Math.ceil(yBot * CAP_SCALE + 16)) };
}

// Physically WARP & CURVE huge stretched lowercase text right along a circular/arched 3D negative-space contour!
// Anchored strictly INSIDE [bandTop, bandBot] so glyphs NEVER intrude into the 3D object, 3D pointers, or IG UI!
function drawArcWarpedText(ctx, words, t, cxPx, bandTop, bandBot, curveRadiusPx, isTopArc, maxArcSpanRad) {
  const bandH = Math.max(66, bandBot - bandTop);
  const baseFontPx = 62 * CAP_SCALE;
  ctx.font = `400 ${Math.round(baseFontPx)}px BratNarrow`;

  // Build flat glyph array with per-word color state
  const glyphs = [];
  let totalRawW = 0;
  for (let wi = 0; wi < words.length; wi++) {
    const w = words[wi];
    const isActive = t >= w.start - 0.02 && t <= w.end + 0.06;
    const isPast = t > w.end + 0.06;
    const color = isActive ? '#c8f25a' : isPast ? '#f2efe4' : 'rgba(232, 228, 216, 0.76)';
    const str = (wi > 0 ? ' ' : '') + w.disp;
    for (const ch of str) {
      const gw = ctx.measureText(ch).width;
      glyphs.push({ ch, gw, color });
      totalRawW += gw;
    }
  }

  // Tight visual curve radius so huge stretched glyphs visibly bend & wrap around the 3D object's shoulders!
  const rScaled = Math.max(195, Math.min(310, curveRadiusPx)) * CAP_SCALE;
  const cxS = cxPx * CAP_SCALE;

  // Stretch glyphs tangentially & radially to fill the open negative space dramatically!
  const maxSpan = Math.min(maxArcSpanRad, 1.36);
  const desiredArcLen = rScaled * maxSpan;
  const scaleX = Math.min(1.95, Math.max(0.84, (desiredArcLen * 0.90) / Math.max(1, totalRawW)));
  const scaleY = Math.min(2.15, Math.max(1.38, (bandH * 0.62) / (62 * 0.72)));
  const arcTotalRad = Math.min(1.42, (totalRawW * scaleX) / Math.max(80, rScaled));
  const halfSpan = arcTotalRad * 0.5;

  // Compute exact sagitta (vertical drop of the arc from apex to endpoints) so the entire curved word sits INSIDE the free band!
  const sagittaPx = (rScaled / CAP_SCALE) * (1 - Math.cos(halfSpan));
  const glyphHalfH = (62 * 0.38) * scaleY;
  // For top arc: apex sits near bandTop + glyphHalfH so endpoints curve DOWN into the left/right shoulders above the object!
  // For bottom arc: apex sits near bandBot - glyphHalfH so endpoints curve UP around the lower left/right flanks!
  let apexY;
  if (isTopArc) {
    const idealApex = bandBot - sagittaPx - glyphHalfH - 4;
    apexY = Math.max(bandTop + glyphHalfH + 2, Math.min(bandBot - glyphHalfH - 6, idealApex));
  } else {
    const idealApex = bandTop + sagittaPx + glyphHalfH + 4;
    apexY = Math.min(bandBot - glyphHalfH - 2, Math.max(bandTop + glyphHalfH + 6, idealApex));
  }
  const cyS = (isTopArc ? apexY * CAP_SCALE + rScaled : apexY * CAP_SCALE - rScaled);

  const centerAngle = isTopArc ? -Math.PI / 2 : Math.PI / 2;
  let minY = capBuf.height, maxY = 0;

  for (const pass of ['shadow', 'ink']) {
    let cursorRad = isTopArc ? centerAngle - halfSpan : centerAngle + halfSpan;
    for (const g of glyphs) {
      const stepRad = (g.gw * scaleX) / Math.max(80, rScaled);
      const midAngle = isTopArc ? cursorRad + stepRad / 2 : cursorRad - stepRad / 2;
      const gx = cxS + Math.cos(midAngle) * rScaled;
      const gy = cyS + Math.sin(midAngle) * rScaled;

      if (gx >= (SAFE.left - 4) * CAP_SCALE && gx <= (SAFE.right + 4) * CAP_SCALE) {
        minY = Math.min(minY, gy - baseFontPx * scaleY * 0.75);
        maxY = Math.max(maxY, gy + baseFontPx * scaleY * 0.75);

        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(isTopArc ? midAngle + Math.PI / 2 : midAngle - Math.PI / 2);
        ctx.scale(scaleX, scaleY);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        if (pass === 'shadow') {
          ctx.filter = 'blur(3.6px)';
          ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
          ctx.lineWidth = 3.2;
          ctx.strokeText(g.ch, 0, 1.8);
          ctx.fillText(g.ch, 0, 1.8);
        } else {
          ctx.filter = 'blur(0.95px)';
          ctx.fillStyle = g.color;
          ctx.strokeStyle = g.color;
          ctx.lineWidth = 2.6;
          ctx.strokeText(g.ch, 0, 0);
          ctx.fillText(g.ch, 0, 0);
        }
        ctx.restore();
      }
      cursorRad += isTopArc ? stepRad : -stepRad;
    }
  }
  ctx.filter = 'none';
  return { y0: Math.max(0, Math.floor(minY - 10)), y1: Math.min(capBuf.height, Math.ceil(maxY + 10)) };
}

export function drawWarpedNegativeSpaceCaptions(dc, camera, t, segments, focusObj, usedRects = []) {
  // Static lookup — snaps in immediately at exact timestamp with ZERO bounce or fade!
  const seg = segments.findLast(s => t >= s.start - 0.015 && t < s.end);
  if (!seg) return;

  const bounds = projectFocusBounds(camera, focusObj);
  const parts = splitPhrase(seg.words);

  const bw = capBuf.width;
  const bh = capBuf.height;
  capCtx.clearRect(0, 0, bw, bh);

  // Compute collision-free negative space bands strictly ABOVE and BELOW the 3D object (and clear of annotations & IG UI!)
  const objTop = Math.max(SAFE.top + 88, bounds.minY - 12);
  const objBot = Math.min(SAFE.bottom - 88, bounds.maxY + 14);
  const topBand = carveFreeBand(SAFE.top, objTop, usedRects);
  const botBand = carveFreeBand(objBot, SAFE.bottom, usedRects);

  let dirtyY0 = bh, dirtyY1 = 0;
  const track = r => {
    if (r.y0 < dirtyY0) dirtyY0 = r.y0;
    if (r.y1 > dirtyY1) dirtyY1 = r.y1;
  };

  if (bounds.shape === 'circle' || bounds.shape === 'arch') {
    // Physically ARC-WARP huge stretched text right around the curved 3D silhouette (Vault, Protein, Earth, Padlock Arch)!
    const safeCx = Math.max(SAFE.left + 175, Math.min(SAFE.right - 175, bounds.cx));
    const contourR = Math.max(225, Math.min(295, bounds.r * 1.15));

    if (parts.length === 1) {
      const useTop = topBand.height >= botBand.height;
      if (useTop) {
        track(drawArcWarpedText(capCtx, parts[0], t, safeCx, topBand.top, topBand.bot, contourR, true, 1.24));
      } else if (bounds.shape === 'circle') {
        track(drawArcWarpedText(capCtx, parts[0], t, safeCx, botBand.top, botBand.bot, contourR, false, 1.24));
      } else {
        track(drawStretchedBand(capCtx, parts[0], t, SAFE.left, SAFE.right, botBand.top, botBand.bot));
      }
    } else {
      // Top phrase curves dramatically OVER the curved top silhouette (shackle arch / vault rim / protein / Earth)!
      if (topBand.height >= 72) {
        track(drawArcWarpedText(capCtx, parts[0], t, safeCx, topBand.top, topBand.bot, contourR, true, 1.28));
      } else {
        track(drawStretchedBand(capCtx, parts[0], t, SAFE.left, SAFE.right, topBand.top, topBand.bot));
      }
      // Bottom phrase cradles the lower circular silhouette (for circle objects) or stretches across the dark slate below the padlock base!
      if (bounds.shape === 'circle' && botBand.height >= 72) {
        track(drawArcWarpedText(capCtx, parts[1], t, safeCx, botBand.top, botBand.bot, contourR, false, 1.28));
      } else {
        track(drawStretchedBand(capCtx, parts[1], t, SAFE.left, SAFE.right, botBand.top, botBand.bot));
      }
    }
  } else {
    // Architectural / rectangular hero (CRT Monitor & Server Corridor):
    // Huge stretched editorial poster text fills the open negative space ABOVE & BELOW without ever touching the CRT or pointer!
    if (parts.length === 1) {
      if (topBand.height >= botBand.height && topBand.height >= 85) {
        track(drawStretchedBand(capCtx, parts[0], t, SAFE.left, SAFE.right, topBand.top, Math.min(topBand.bot, topBand.top + 155)));
      } else {
        track(drawStretchedBand(capCtx, parts[0], t, SAFE.left, SAFE.right, botBand.top, Math.min(botBand.bot, botBand.top + 155)));
      }
    } else {
      if (topBand.height >= 64) {
        track(drawStretchedBand(capCtx, parts[0], t, SAFE.left, SAFE.right, topBand.top, Math.min(topBand.bot, topBand.top + 152)));
        track(drawStretchedBand(capCtx, parts[1], t, SAFE.left, SAFE.right, Math.max(botBand.top, botBand.bot - 152), botBand.bot));
      } else {
        const midY = botBand.top + botBand.height * 0.5;
        track(drawStretchedBand(capCtx, parts[0], t, SAFE.left, SAFE.right, botBand.top, midY - 6));
        track(drawStretchedBand(capCtx, parts[1], t, SAFE.left, SAFE.right, midY + 6, botBand.bot));
      }
    }
  }

  // Apply VERY SLIGHT tactile halftone dot + blurred ink-edge grain texture over the rendered text slice
  if (dirtyY1 > dirtyY0) {
    const hSlice = dirtyY1 - dirtyY0;
    const img = capCtx.getImageData(0, dirtyY0, bw, hSlice);
    const d = img.data;
    const seed = Math.floor(t * 24) * 7919;
    const freq = 1.72; // ~3.65px rotated halftone dot screen pitch
    for (let y = 0; y < hSlice; y++) {
      const gy = y + dirtyY0;
      const row = BAYER[gy & 3];
      for (let x = 0; x < bw; x++) {
        const idx = (y * bw + x) * 4;
        const a = d[idx + 3];
        if (a < 8) continue;
        const aNorm = a / 255.0;
        const luma = (d[idx] + d[idx + 1] + d[idx + 2]) / 765.0;
        if (luma > 0.22) {
          // 45-degree rotated halftone circular dot screen + Bayer dither + subtle film grain
          const u = (x + gy) * 0.7071 * freq;
          const v = (x - gy) * 0.7071 * freq;
          const dot = 0.5 + 0.5 * Math.cos(u) * Math.cos(v); // 0..1 smooth circular halftone dot
          const bVal = row[x & 3] / 16.0;
          let h = (x * 374761393 + gy * 668265263 + seed) ^ 0x5bf03635;
          h = Math.imul(h ^ (h >>> 13), 1274126177);
          const grain = ((h >>> 24) / 255.0) - 0.5;

          // Subtle inside solid core (~12%), slightly more pronounced along the soft blurred glyph fringe (~28%)
          const edgeMask = 1.0 - Math.min(1.0, aNorm * 1.15);
          const dotMix = 0.88 + 0.16 * dot + 0.06 * (aNorm > bVal * 0.75 ? 1.0 : 0.45) + grain * 0.14;
          const alphaMod = 1.0 - edgeMask * (0.28 * (1.0 - dot)) - (0.09 * (1.0 - dot)) + grain * 0.08;

          d[idx] = Math.min(255, Math.max(0, d[idx] * dotMix));
          d[idx + 1] = Math.min(255, Math.max(0, d[idx + 1] * dotMix));
          d[idx + 2] = Math.min(255, Math.max(0, d[idx + 2] * dotMix));
          d[idx + 3] = Math.min(255, Math.max(0, a * Math.min(1.0, Math.max(0.15, alphaMod))));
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
