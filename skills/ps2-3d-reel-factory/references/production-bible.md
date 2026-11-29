# PS2 / Y2K 3D Cinema Reel Factory — Complete Production Bible

This document encodes **every creative, visual, typographic, acoustic, and engineering specification** behind our viral vertical explainer Reels (reference gold standard: `P vs NP - Did AI Just Break Math.mp4`). Follow this bible to generate hundreds of consistent, high-retention 9:16 Reels rapidly without drifting from the aesthetic.

---

## 1. Script & Storytelling Formula (`Narration.txt`)

### Core Voice & Pacing
- **Target length:** `145–175 words` → `~45–55 seconds` after pause trimming (`>0.21s → 0.11s`) and `1.12×` playback speed.
- **Narrator persona:** Genuinely fascinated insider telling a gripping story — zero corporate clickbait, zero lecturer monotone, zero smug certainty.
- **Epistemic honesty:** Never state rumors, open questions, or disputed theories as settled fact. Pose the hook as an intriguing question (*"Did they? Publicly..."*) rather than a flat dismissal (*"They didn't."*).
- **Sentence rhythm:** Short, punchy clauses (`5–14 words`) mixed with one vivid analogy sentence. Heavy use of natural punctuation (`.`, `?`, `,`, `:`, `—`, `-`, apostrophes) because **every punctuation mark is preserved verbatim in the on-screen captions** and drives visual phrase splitting.

### The 5-Beat Narrative Arc (Proven 50s Structure)
| Beat | Time Window | Purpose | Visual World Mapping |
| :--- | :--- | :--- | :--- |
| **1. Cold Hook** | `0–4s` | Drop the viral/shocking premise in one crisp sentence. | **Zone 1 (Establish):** Moody establishing move into hero artifact #1 (e.g., glowing CRT monitor in dark server hall). |
| **2. The Twist / Reality Check** | `4–17s` | Ask the skeptical question (*"Did they?"*), reveal the concrete real-world fact/numbers, and establish the emotional stakes (*"the most dangerous question..."*). | **Zone 1 (Reveal):** Artifact physically updates (screen flips to real theorem/data/numbers) + 3D pointer pins highlight exact proof/metrics. |
| **3. Physical Intuition / Analogy** | `17–32s` | Make the core mechanism **physically visible** to visual learners via one concrete real-world object (never abstract graphs). Show both sides of the tension (e.g., hard to guess vs. 1-second check). | **Zone 2 (Mechanism):** Tangible mechanical/physical apparatus in action (spinning padlock dials → shackle pops open → 3D branching maze lights up). |
| **4. High-Stakes Consequences** | `32–44s` | Show 2–3 dramatic real-world effects (threat + miracle) in rapid lateral succession inside one continuous space. | **Zone 3 (3 Connected Chambers):** Whip-pan laterally across 3 physical objects (`x = 0 → 7.6 → 15.2`): e.g., shattering vault → folding 3D protein → snapping 3D Earth supply web. |
| **5. Haunting Pullback Ending** | `44–51s` | Tie back to the opening motif and leave the viewer with an unforgettable open question. | **Zone 4 (Finale Reprise):** Slow, eerie reverse pullback down the opening corridor/room; final 3D pointer marks the open mystery. |

---

## 2. Audio Engineering Spec (`narrate_edge.py` & `timing.py`)

### Narration Synthesis
- **Engine:** `uv run --with edge-tts python narrate_edge.py Narration.txt Narration`
- **Voice:** `en-GB-RyanNeural`, `rate="+4%"`, `boundary="WordBoundary"` (warm, crisp British documentary timbre).
- **Output:** `Narration.mp3` + `Narration.json` (ElevenLabs-compatible `alignment` character array).

### Radio-Filtered Voice Chain (`timing.py`)
1. **Tempo & Analog Radio EQ (`ffmpeg`):**
   - `atempo=1.12`
   - `highpass=f=255:poles=2`, `lowpass=f=3800:poles=2` (classic warm narrow-band broadcast/radio curve)
   - `equalizer=f=430:t=q:w=1.1:g=-2.3` (de-muddy chest resonance)
   - `equalizer=f=1200:t=q:w=1.15:g=2.8` & `equalizer=f=2400:t=q:w=1.25:g=3.4` (crisp radio presence)
   - `acompressor=threshold=-20dB:ratio=3.2:attack=7:release=100:makeup=2.5`
2. **Tight Dead-Air Compression:**
   - Detect inter-word gaps `> 0.21s` (`MAX_PAUSE_S`) and trim them to `0.11s` (`KEEP_PAUSE_S`) with `10ms` linear crossfades (`xfade = 0.010s`), remapping every word timestamp and cue timestamp mathematically.
   - `LEAD_IN = 0.12s`, `TAIL = 1.15s`.
3. **Warm Analog Radio Texture (Python/NumPy):**
   - Soft tube saturation: `0.88 * np.tanh((0.155 / rms) * voice * 1.24) / 1.24`
   - Voice-gated bandpass hiss (`850–4000 Hz`, `0.006`) + sparse analog crackle (`1400–4200 Hz`)
   - Subtle `12ms` early room reflection (`420–2400 Hz`, `0.055`)
4. **Punctuation Restoration (Critical!):**
   - `edge-tts` strips punctuation from `WordBoundary` tokens. `timing.py` aligns `words[]` back against `Narration.txt` tokens (including hyphenated splits like `seventy-three`) so every `?`, `,`, `.`, `:`, `-`, and apostrophe renders in `timing.json`.

### SFX-Only Sound Design (STRICT ZERO-MUSIC RULE)
- **NO background music, NO synth pads, NO drones, NO musical chords.**
- **Diegetic Room Tone:** Continuous ultra-subtle environment bed matching the space (e.g., server cooling fan bandpass `85–420 Hz @ 0.009` + faint `60/120 Hz` mains hum `@ 0.006`).
- **Physical Foley & Spatialized Hits (`put(at, data, pan)`):**
  - Library stems in `Assets/Sound/`: `Steel.mp3`, `Blast.mp3`, `Gravel.mp3`, `Thunder.mp3`.
  - Procedural Foley: filtered noise `air_whoosh()` on every camera sweep/zone bridge (`-0.30s` before transition), crisp metallic clicks/keystrokes/ratchets/relays synced to exact `cues[...]` word timestamps.
  - Stereo panning (`pan ∈ [-0.3, +0.3]`) following on-screen action.
- **Voice-Priority Ducking & Master Limiter:**
  - `sfx_duck = 1.0 - 0.25 * clip((rms_v - 0.022) / 0.16, 0, 1)`
  - Normalize combined stereo mix to peak `0.90`, export `48 kHz` 16-bit PCM `Mix.wav`.

---

## 3. 3D Visuals, Realism & Camera Grammar (`stage.mjs` & `world.mjs`)

### Visual Philosophy & 3-Second Retention Pacing
- **~3-Second Continuous Physical Beats (CRITICAL FOR RETENTION!):** Never hold one shot/computer screen for 10+ seconds! Build **14–18 distinct physical stations** (`~2.8–3.8s` per beat) arranged laterally inside 4 connected worlds (`x = 0, 5..10, 15..20, 25..36`), swept smoothly by `0.38s` lateral camera whip-pans with kinetic radial blur (`sweepTimes`) and matched `air_whoosh()` Foley.
- **High-Craft, Immediately Recognizable 3D Objects (Zero Ambiguous Polygon Blobs!):**
  - Every object must read unmistakably in `0.2s` to a non-technical viewer: use `ExtrudeGeometry` with true rounded corners & bevels (smartphones, NACA airfoil wings), `TubeGeometry` for smooth laminar→turbulent aerodynamic streamlines and trade arcs, high-res procedural `1024×680` `CanvasTexture` surfaces (chalkboards, GitHub heatmaps, printed manuscripts, painted-continent Earth maps, Instagram UI), and **dedicated normalized-UV `PlaneGeometry` front sticker plates** on beveled `ExtrudeGeometry` tiles (because `ExtrudeGeometry` uses world-space UVs!).
  - **ZERO stick figures, ZERO unlabeled dark polygon boxes.**
- **Actual Digits Only:** Always write real numerals (`100`, `10,000`, `722`, `160-year-old`, `4`, `1`) in `Narration.txt` and use `align_script_tokens()` in `timing.py` to merge multi-word spoken numbers back into exact digits so captions never show spelled-out words like `"seven hundred twenty-two"`.

### The Golden Instagram Safe-Center Camera Rule (CRITICAL!)
Internal render canvas is **`720 × 1280`** (upscaled `1.5×` via Lanczos to `1080 × 1920`).
- Instagram Reels UI occupies top `0..204px`, bottom `980..1280px`, and right `562..720px`.
- Therefore, the **visual center of the Instagram Safe Zone** is **`y = 592`** (`(204 + 980) / 2`), NOT `640`!
- **Framing Target for Every Hero 3D Object:**
  - Use comfortable **medium-distance** framing (`fov = 37–44°`), NEVER zoomed in so tight that the object clips or becomes unrecognizable.
  - Size and aim the camera (`lookAt.y` slightly below/above object center as needed) so the hero 3D object projects cleanly into **`y ∈ [385, 785]`** (`~400px` tall) and **`x ∈ [110, 560]`**.
  - This automatically guarantees **~175px of pure dark/clean negative space ABOVE (`y = 204..380`)** AND **~185px BELOW (`y = 790..980`)** for the huge warped/stretched captions!
- **Accurate `focusObject` Contract:** Every `world.pose(t, c)` must return:
  ```js
  focusObject: {
    center: new T.Vector3(cx, cy, cz),
    rx, ry, rz, // Half-extents covering the ENTIRE object (e.g., include padlock shackle + base!)
    shape: 'box' | 'arch' | 'circle',
  }
  ```
  - `'box'`: Rectangular/architectural hero (CRT monitor, building, desk, corridor) → triggers **huge stretched editorial bands** above & below.
  - `'arch'`: Curved top + flat bottom (padlock, doorway, bridge, dome) → triggers **arc-warped top wrap** + **stretched bottom band**.
  - `'circle'`: Spherical/ring/organic hero (vault wheel, planet, molecule, clock, eye) → triggers **top & bottom arc-warped text** hugging both curved rims.

### Handheld Y2K Camera Rig & Seamless Transitions (`postfx.mjs` & `film.mjs`)
- **Organic Handheld Motion (`applyCameraRig`):** Layered breathing (`2.25 rad/s`), body sway (`1.53 rad/s`), micro-hand tremor (`12–33 rad/s`), subtle horizon roll (`~0.01 rad`), scaled by camera distance (`shake ≈ 0.95–1.10`).
- **Physical Impact Jolts:** Pass key SFX timestamps in `joltTimes` (e.g., unlock clack, vault shatter) to trigger exponentially decaying camera recoil (`exp(-4.5 * dt)`) + transient chromatic aberration spike (`joltCA`).
- **Scene Bridges:** `0.48–0.58s` dual-render-target cross-dissolve (`rtPrev → rtMain`) modulated by `smooth(age / bridge)` with radial `zoomBlur = sin(u * PI) * 0.052`, `fogVeil = sin(u * PI) * 0.28`, and interpolated scene warmth/bloom.

---

## 4. PS2 / Y2K GPU Post-Processing Shader (`postfx.mjs`)

**Do NOT change this pipeline** unless intentionally designing a new color world:
1. Render 3D scene linear HDR into `HalfFloatType` `WebGLRenderTarget` (`samples: 2`) with `renderer.toneMapping = T.NoToneMapping`.
2. **Lens & Chromatic Aberration:** Subtle barrel distortion (`0.032 * dist2`) + radial RGB split (`uCA = 0.0028` base + motion/jolt spikes) + 7-tap radial motion `sampleWithMotion()`.
3. **8-Tap Warm Halation Bloom:** Two concentric rings (`5.0px` & `11.5px`) thresholding luminance `> 0.55`, tinted warm amber `(1.06, 1.02, 0.86)` at `uBloom ≈ 0.34–0.40`.
4. **Tone Map & Gamma:** Narkowicz **ACES Filmic** → `toSRGB()` (`pow(lin, 1/2.2)`).
5. **MGS2 / Silent Hill 2 Split-Tone Grade:** Desaturate slightly (`0.84`), cool olive-slate shadows `(0.028, 0.072, 0.074)` shifting warm via `uWarmth`, warm ivory-amber highlights, subtle S-curve contrast (`0.22`), slightly lifted matte blacks (`+0.015..0.022`).
6. **PS2 Hardware Texture:** 4×4 Bayer ordered dithering (`30%` blend at 44-step quantization) + ultra-subtle CRT micro-scanlines (`1.8%` modulation).
7. **Living 35mm / DV Film Grain:** Time-varying two-octave hash grain (`uGrain = 0.058`) weighted stronger in midtones/shadows, finished with an optical vignette (`0.66 → 1.0`).

---

## 5. Typography, 3D Pointer UI & Warped Captions (`ui.mjs`)

### Strict Instagram Reels Safe Zone (`720 × 1280` → `1.5×` at `1080 × 1920`)
```js
export const SAFE = {
  left: 48,   // 72px @ 1080p
  right: 562, // 843px @ 1080p (>235px clear of IG Like/Comment/Share column!)
  top: 204,   // 306px @ 1080p (clear of IG top header)
  bottom: 980,// 1470px @ 1080p (clear of IG handle/caption/audio bar)
  width: 514,
  centerX: 305,
};
```

### Layer 1 — 3D World-Space Pointer Annotations (`drawWorldAnnotations`)
- **Purpose:** Point directly at physical 3D parts to teach visual learners (e.g., `VP ≠ VNP / algebraic twin proven`, `NP · hard to solve / billions of combinations`, `RSA-2048 lock / banks · wallets · passwords`).
- **Look:** Glowing surface pin (`r = 3.4px` + halo ring `7.5px`), hairline 2-segment elbow leader (`rgba(240,238,228,0.80)`, `1.2px`), crisp `600 14.5px SFMono` white title + `500 12px SFMono` accent subtitle + hairline accent underline.
- **Placement Discipline:**
  - Keep to **1 annotation at a time** (at most 2 during wide analytical comparisons).
  - Tuck pins onto the **top-right bezel corner** (`dx: 36, dy: -32`) or **mid-side flanks** of objects — NEVER across screen text, never inside the top/bottom caption bands.
  - `drawWorldAnnotations()` returns exact `usedRects[]` footprints (`±10px` padding) and feeds them straight into `drawWarpedNegativeSpaceCaptions()`.

### Layer 2 — Huge Static Warped/Stretched Rounded-Corner Halftone Captions (`drawWarpedNegativeSpaceCaptions`)
Every single parameter below is locked in `ui.mjs`:
- **Font:** Regular `400` lowercase `BratNarrow` (`ArialNarrow.ttf`) — NEVER bold, NEVER uppercase.
- **Full Punctuation:** Preserved verbatim (`?`, `,`, `.`, `:`, `-`, apostrophes).
- **Zero Animation (Strictly Static):** Phrases snap on immediately at `t >= s.start - 0.015` — NO bounce, NO slide, NO fade-in. Active spoken word switches cleanly to brat-lime `#c8f25a`, spoken past words stay warm off-white `#f2efe4`, upcoming words sit at `rgba(232,228,216,0.78)`.
- **Rounded Corners:** Every glyph is drawn with `lineJoin = 'round'`, `lineCap = 'round'`, and a matched-color `lineWidth = 2.6` fillet stroke directly underneath `fillText()`, physically rounding sharp vertices (`v`, `p`, `n`, `t`, `k`, `?`) while preserving the exact `BratNarrow` proportions.
- **Very Slight Halftone Blur Texture:**
  - Rendered onto an offscreen caption buffer at `CAP_SCALE = 0.76`.
  - Shadow pass: `blur(3.6px)`, `rgba(0,0,0,0.92)`, `lineWidth = 3.2`, offset `+1.8px Y`.
  - Ink pass: `blur(0.95px)` (very slight optical softness — crisp and readable, never fuzzy).
  - Pixel-level **45° rotated circular halftone dot screen** (`freq = 1.72`, ~3.65px pitch) + 4×4 Bayer dither + time-varying silver-halide micro-grain (`~12%` subtle weave inside glyph core, `~28%` along blurred glyph edge halo).
- **Zero-Occlusion Negative-Space Solver:**
  - `splitPhrase()` splits 2–4 word chunks cleanly into `[topPart, bottomPart]`.
  - `carveFreeBand()` clips `topBand` (`SAFE.top .. bounds.minY - 12`) and `botBand` (`bounds.maxY + 14 .. SAFE.bottom`) around every `usedRect` from 3D pointer UI so captions can **never touch** a 3D pointer or leader line.
  - **`'circle'` / `'arch'` objects (`drawArcWarpedText`):** Tight contour arc (`r = 225..295px`) with huge stretched glyphs (`scaleX` up to `1.95`, `scaleY` `1.38..2.15`) anchored mathematically by exact sagitta inside `[bandTop, bandBot]` so the curved words visibly bend around the object's shoulders without ever entering the object silhouette or leaving `SAFE`.
  - **`'box'` objects (`drawStretchedBand`):** Huge stretched editorial bands (`scaleX` up to `2.15`, `scaleY` `1.18..2.65` up to `148px` tall) filling the negative space above and below rectangular objects cleanly.

---

## 6. Zero-Dependency Rendering & Encoding Spec (`render.mjs`)

- **Why native Node 22 WebSocket + Chrome CDP?** Zero `npm install`, immune to iCloud `dataless` `node_modules` evictions, launches headless Chrome in `<1s`, renders 24 verification stills in `~5s` and full 51s `1080p 30fps` video in `~90–140s`.
- **Self-Contained Assets:** `three.module.js` and `three.core.js` live right inside `Production/Assets/Lib/`. Any custom texture dropped into `Production/Assets/Textures/` is served automatically at `/textures/<Name>.jpg`.
- **FFmpeg Final Encode Settings:**
  - Upscale `720×1280 → 1080×1920` via `lanczos`, BT.709 color tags (`-colorspace bt709 -color_primaries bt709 -color_trc bt709`), `yuv420p`.
  - `libx264`, `-preset medium`, `-crf 21`, `-maxrate 14M -bufsize 28M` (keeps grain-heavy 50s 1080p videos crisp at `~85–95 MB` instead of bloated `400 MB+`).
  - Audio: `aac -b:a 192k` (`48 kHz`), `-movflags +faststart`.

---

## 7. Quick-Start Commands for Making a New Video

```bash
# 1. Stamp out a brand-new self-contained project
python3 ~/.gemini/config/skills/ps2-3d-reel-factory/scripts/scaffold_reel.py "/Users/shunyaekam/Documents/<Topic>" --title "<Topic>"

# 2. Edit Narration.txt, then generate neural narration + word timestamps
uv run --with edge-tts python "/Users/shunyaekam/Documents/<Topic>/Production/narrate_edge.py" \
  "/Users/shunyaekam/Documents/<Topic>/Production/Narration.txt" \
  "/Users/shunyaekam/Documents/<Topic>/Production/Narration"

# 3. Edit timing.py (PHRASES + Foley cues), then build Mix.wav + timing.json
python3 "/Users/shunyaekam/Documents/<Topic>/Production/timing.py"

# 4. Edit world.mjs + film.mjs, then render 24 verification stills + contact sheet (~5s)
node "/Users/shunyaekam/Documents/<Topic>/Production/render.mjs" stills "/Users/shunyaekam/Documents/<Topic>/Production/stills" && \
python3 "/Users/shunyaekam/Documents/<Topic>/Production/make_sheet.py" \
  "/Users/shunyaekam/Documents/<Topic>/Production/stills" \
  "/Users/shunyaekam/Documents/<Topic>/Production/Contact Sheet.jpg"

# 5. Visually inspect Contact Sheet.jpg + key stills; once 24/24 pass, render final 1080p MP4
node "/Users/shunyaekam/Documents/<Topic>/Production/render.mjs" video "/Users/shunyaekam/Documents/<Topic>/<Final Title>.mp4" && \
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,sample_rate -of default=noprint_wrappers=1 \
  "/Users/shunyaekam/Documents/<Topic>/<Final Title>.mp4"
```

---

## 8. Visual QA Checklist (Run Before Every Final Render!)

Inspect `Contact Sheet.jpg` and 5–8 full-resolution stills across every zone:
- [ ] **Zero Caption ↔ 3D Pointer Overlap:** No huge caption touches any `SFMono` pointer title, subtitle, or leader line.
- [ ] **Zero Caption ↔ 3D Object Overlap:** No caption covers CRT screen text, dials, labels, or hero object silhouettes (check especially arched objects — top curve wraps cleanly *outside* the top rim, bottom sits cleanly *below* the base).
- [ ] **Zero Instagram UI Overlap:** All captions and 3D pointers stay strictly inside `x ∈ [48, 562]`, `y ∈ [204, 980]` (visible clear margin on top, bottom, and right edge).
- [ ] **Medium-Distance Clarity:** Every 3D object is immediately recognizable at a glance (not zoomed too close, never abstract stick figures).
- [ ] **Text Texture & Punctuation:** Lowercase `400 BratNarrow`, rounded corners, subtle halftone blur, crisp punctuation (`?`, `,`, `.`, `:`, `-`), zero stacked-line collisions.
- [ ] **Audio Sanity:** Radio voice clear and punchy, zero background music, SFX hits aligned to physical on-screen motion.
