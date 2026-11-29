---
name: ps2-3d-reel-factory
description: >-
  End-to-end production pipeline for creating fast, high-retention 9:16 vertical
  3D explainer Instagram Reels in a physically principled PS2 / Y2K handheld cinema
  aesthetic with radio-filtered narration, SFX-only Foley (zero music), 3D world-space
  pointer annotations, and huge static rounded-corner slight-halftone warped negative-space
  lowercase captions. Use whenever the user asks to make a new video, reel, short,
  or 3D explainer using this established style or pipeline.
---

# PS2 / Y2K 3D Cinema Reel Factory

Produce a finished, visually verified `1080×1920` `30fps` vertical explainer Reel (~45–55 s) in minutes using a zero-dependency Three.js + Chrome CDP + FFmpeg pipeline.

Read [the full Production Bible](./references/production-bible.md) before designing a new topic's script, 3D worlds, or SFX choreography.

## Non-Negotiable Aesthetic & Technical Invariants

1. **Zero stick figures / ambiguous polygon blobs:** Build high-craft, immediately recognizable real-world 3D objects (`ExtrudeGeometry` rounded smartphones & airfoils, `TubeGeometry` streamlines, chalkboards, GitHub grids, labeled PCB circuits with normalized-UV front sticker planes, painted-continent Earth globes, brass instruments). Never use unlabeled dark cubes/toruses where viewers cannot tell what the object represents.
2. **~3-Second Continuous Beat Pacing (Coherent Third-Person Reality):** Never linger on a single shot for 8–12 seconds. Stage **14–18 distinct physical stations** (~2.8–3.8 seconds per beat) inside 4 connected worlds, linked by snappy `0.38s` lateral whip-pans and `0.48s` dual-RT scene bridges with kinetic radial zoom blur, fog veil, and impact jolts.
3. **Actual Numerals in Captions:** Always write real digits (`100`, `10,000`, `722`, `160-year-old`, `4`, `1`) in `Narration.txt` and merge multi-word spoken numbers back into exact digits in `timing.py` — never spell out numbers as words on screen.
4. **Medium-distance Instagram Safe-Center framing:** Frame every hero 3D object centered around `y ≈ 585` (not `640`) spanning `y ∈ [385, 785]` inside the `720×1280` internal canvas, leaving generous unobstructed negative space above (`y ∈ [204, 385]`) and below (`y ∈ [785, 980]`).
4. **Radio narration + SFX-ONLY audio:** Warm analog radio filter, pauses `>0.21s → 0.11s`, `1.12×` tempo, **ZERO background music/pads/chords** — strictly diegetic room tone and realistic spatialized Foley/SFX.
5. **Exact Typography & Zero-Occlusion UI (already baked into `ui.mjs`):**
   - **3D Pointer UI:** `SFMono` hairline leaders + surface pins tucked beside object corners/flanks; `drawWorldAnnotations()` returns exact `usedRects[]`.
   - **Captions:** Regular `400` lowercase `BratNarrow` (`ArialNarrow.ttf`), **rounded corners** (`lineJoin='round'`, `lineWidth=2.6`), **very slight halftone blur** (`0.95px` @ `0.76×` + 45° circular dot screen + Bayer micro-grain), **full punctuation preserved**, **STRICTLY STATIC snap-in** (zero bounce/fade/slide).
   - **Negative-Space Wrap:** Huge arc-warped text curves tightly around `'circle'` / `'arch'` 3D silhouettes; huge stretched editorial bands fill open space above/below `'box'` objects — guaranteed zero overlap with 3D hero objects, 3D pointers (`usedRects`), or Instagram Reels UI (`SAFE = [48, 562] × [204, 980]`).
6. **Three.js Color Pipeline:** Always keep `renderer.toneMapping = T.NoToneMapping` in `film.mjs`; `postfx.mjs` renders linear HDR to `HalfFloatType` targets and runs Narkowicz ACES Filmic + `toSRGB()` + PS2/Y2K split-tone + Bayer dither + 35mm/DV grain.
7. **Visual Verification Gate:** ALWAYS render 24 stills + contact sheet and visually inspect them with `read_file` BEFORE encoding the final 1080p MP4.

## Fast 5-Step Production Loop

### Step 1 — Scaffold Project (<1 second)
```bash
python3 ~/.gemini/config/skills/ps2-3d-reel-factory/scripts/scaffold_reel.py "/Users/shunyaekam/Documents/<Topic Name>" --title "<Topic Name>"
```
This copies all immutable engine files (`index.html`, `stage.mjs`, `postfx.mjs`, `ui.mjs`, `render.mjs`, `narrate_edge.py`, `make_sheet.py`, fonts, textures, Foley SFX, and local `three.module.js`/`three.core.js`) into `<Topic Name>/Production/`. You ONLY customize 4 files: `Narration.txt`, `timing.py`, `world.mjs`, and `film.mjs`.

### Step 2 — Write Script (`Narration.txt`) & Generate Aligned Voice
- Write `145–175 words` (~45–55 s at `1.12×`) following the 5-beat storytelling structure in [production-bible.md](./references/production-bible.md#1-script--storytelling-formula). Keep full punctuation (`.`, `?`, `,`, `:`, `-`, apostrophes). Never state unconfirmed rumors as settled fact — pose open questions honestly.
- Generate neural narration + word-level timestamps:
```bash
uv run --with edge-tts python "<PROD>/narrate_edge.py" "<PROD>/Narration.txt" "<PROD>/Narration"
```

### Step 3 — Choreograph Cues & SFX-Only Mix (`timing.py`)
- Update `PHRASES` in `timing.py` with 10–15 normalized lowercase anchor phrases from `Narration.txt` (strip punctuation from cue strings because `edge-tts` alignment normalizes punctuation, while `timing.py` automatically restores punctuation from `Narration.txt` onto `words[]`).
- Sync diegetic room tone + realistic Foley hits (`Steel`, `Blast`, `Gravel`, `Thunder`, synthesized clicks/ratchets/whooshes) to `cues[...]`. Zero musical tones.
- Run:
```bash
python3 "<PROD>/timing.py"
```
Verify printed duration (`45–55s`), word count, and that `timing.json` words retain full punctuation.

### Step 4 — Build 3D Worlds (`world.mjs`) & Timeline (`film.mjs`)
- Build 3–4 tactile 3D worlds using `stage.mjs` helpers (`makeScene`, `surface`, `box`, `cylinder`, `rod`, `lightCone`, `motes`, procedural `painter`/`tex` canvases).
- Every world's `pose(t, c)` MUST return `{ pose, annotations, focusObject }`:
  - `focusObject`: `{ center: Vector3, rx, ry, rz, shape: 'box' | 'arch' | 'circle' }`.
  - Tune camera distance & `lookAt.y` so the hero object sits centered near `y ≈ 585` with `~160–190px` clear negative space above and below.
  - Tuck 3D `annotations` pins at outer corners/shoulders so they never cover key 3D text/dials or push captions out of their negative-space band.
- Wire `zones[]`, `bridge` durations, `joltTimes`, `sweepBlur`, and flashes in `film.mjs`.

### Step 5 — Visual QA Gate → Final 1080p Render
1. Render 24 verification stills + contact sheet (~5 seconds):
```bash
node "<PROD>/render.mjs" stills "<PROD>/stills" && python3 "<PROD>/make_sheet.py" "<PROD>/stills" "<PROD>/Contact Sheet.jpg"
```
2. Visually inspect `Contact Sheet.jpg` + 5–8 representative full-res stills (`stills/01.jpg`, `04.jpg`, `09.jpg`, `15.jpg`, `18.jpg`, `22.jpg`) with `read_file`. Check every item in the [Visual QA Checklist](./references/production-bible.md#8-visual-qa-checklist). Fix any overlap or tight framing and re-check stills in 5 seconds until 24/24 frames pass.
3. Render final `1080×1920` `30fps` MP4 (~75–120 seconds) and verify with `ffprobe`:
```bash
node "<PROD>/render.mjs" video "<PROJECT>/<Final Title>.mp4" && ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,sample_rate -of default=noprint_wrappers=1 "<PROJECT>/<Final Title>.mp4" && ls -lh "<PROJECT>/<Final Title>.mp4"
```
