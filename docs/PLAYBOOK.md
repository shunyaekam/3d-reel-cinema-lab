# PS2 / Y2K 3D Cinema Reel Factory — Quick Start & Full Playbook

Your exact video-making method (the gold-standard pipeline behind `P vs NP - Did AI Just Break Math.mp4`) is permanently stored in **two places**:

1. **Global Antigravity Skill (Auto-Loaded in Every Future Chat):**
   - Skill: `~/.gemini/config/skills/ps2-3d-reel-factory/SKILL.md`
   - Full Production Bible: `~/.gemini/config/skills/ps2-3d-reel-factory/references/production-bible.md`
   - One-Command Scaffolder: `~/.gemini/config/skills/ps2-3d-reel-factory/scripts/scaffold_reel.py`
   - Self-Contained Reusable Template (Engine + Fonts + PBR Textures + Foley SFX + Local Three.js): `~/.gemini/config/skills/ps2-3d-reel-factory/resources/template/`
2. **Workspace Reference (This Folder):**
   - `/Users/shunyaekam/Documents/Reel Factory/PLAYBOOK.md` (mirrors the full production bible below so you can browse or share it right from Finder).

### How to Spin Up Video #2, #3, ... #100 Instantly
In **any future chat**, just say:
> *"Make a new PS2 3D reel about [topic]"* (or *"Use the ps2-3d-reel-factory skill to make a reel on [topic]"*)

The agent will automatically load the `ps2-3d-reel-factory` skill, run `scaffold_reel.py` to stamp out a complete self-contained project in `<1s`, write only the 4 topic-specific files (`Narration.txt`, `timing.py`, `world.mjs`, `film.mjs`), verify 24 stills on a contact sheet, and render the finished `1080×1920` `30fps` MP4.

---

## Complete Production Specification

### 1. Script & Storytelling Formula (`Narration.txt`)
- **Length:** `145–175 words` (`~45–55s` after pause trimming `>0.21s → 0.11s` and `1.12×` speed).
- **Tone:** Genuinely curious storyteller; never state open rumors as settled fact (pose open questions like *"Did they? Publicly..."*).
- **Punctuation:** Full natural punctuation (`.`, `?`, `,`, `:`, `-`, apostrophes) — preserved verbatim in on-screen captions and used to split visual phrase chunks.
- **5-Beat Structure:**
  1. **Cold Hook (`0–4s`):** Viral/intriguing claim over establishing shot of Zone 1 hero artifact.
  2. **Reality Check & Stakes (`4–17s`):** Skeptical question + real concrete proof/numbers; artifact physically updates + 3D pointer calls out key fact.
  3. **Physical Analogy (`17–32s`):** Concrete, mechanically accurate 3D object demonstrating *how it actually works* for visual learners (Zone 2).
  4. **Real-World Consequences (`32–44s`):** 2–3 dramatic effects placed side-by-side (`x = 0, 7.6, 15.2`) in one continuous 3D hall (Zone 3) connected by `0.42s` whip-pans.
  5. **Haunting Pullback (`44–51s`):** Return to Zone 1 and pull back slowly down the corridor with a lingering open question.

### 2. Audio Chain (`narrate_edge.py` + `timing.py`)
- **TTS:** `edge-tts` (`en-GB-RyanNeural`, `rate="+4%"`, `WordBoundary` alignment) + automatic punctuation restoration from `Narration.txt`.
- **Radio Voice Filter:** `atempo=1.12`, `highpass=255Hz`, `lowpass=3800Hz`, EQ `-2.3dB @ 430Hz`, `+2.8dB @ 1200Hz`, `+3.4dB @ 2400Hz`, `3.2:1` compression, tube `tanh` warmth, voice-gated radio hiss & faint crackle, `12ms` early reflection.
- **SFX-Only Rule:** **ZERO background music, synth pads, or chords.** Strictly diegetic room tone (cooling fan / air / mains hum) + realistic stereo-panned Foley (`Steel`, `Blast`, `Gravel`, `Thunder`, synthesized clicks/ratchets/whooshes) ducked `-25%` under voice, normalized to `0.90` peak (`48 kHz` stereo `Mix.wav`).

### 3. 3D Visuals, ~3-Second Pacing, Medium-Distance Framing & PS2/Y2K Shader (`stage.mjs`, `world.mjs`, `postfx.mjs`, `film.mjs`)
- **~3-Second Continuous Physical Beats:** Stage **14–18 distinct physical stations** (`~2.8–3.8s` per shot) inside 4 connected worlds linked by `0.38s` lateral whip-pans + kinetic zoom blur — never sit on one screen for 10+ seconds.
- **High-Craft Recognizable 3D Objects (Zero Ambiguous Polygon Blobs):** Use `ExtrudeGeometry` rounded phones & NACA airfoil wings, `TubeGeometry` streamlines & trade arcs, painted-continent 3D globes, university chalkboards, GitHub grids, and normalized-UV front sticker planes on beveled PCB tiles/plaques.
- **Actual Numerals in Captions:** Write real digits (`100`, `10,000`, `722`, `160-year-old`, `4`, `1`) in `Narration.txt` and merge spoken multi-word numerals back into digits in `timing.py`.
- **Instagram Safe-Center Rule:** Frame every 3D hero centered near **`y ≈ 585`** (middle of Instagram's safe vertical band `204..980` on the `720×1280` internal canvas), spanning `y ∈ [385, 785]`, guaranteeing ~175px unobstructed negative space above AND below.
- **Handheld Y2K Camera Rig:** Layered breathing + body sway + micro-tremor + horizon bank + impact recoil jolts synced to major SFX (`joltTimes`).
- **GPU PostFX (`postfx.mjs`):** Linear `HalfFloatType` render targets (`renderer.toneMapping = T.NoToneMapping`) → radial lens distortion & chromatic aberration → 7-tap radial motion/transition blur → 8-tap warm halation bloom → Narkowicz ACES Filmic → `toSRGB()` → MGS2/Silent Hill 2 olive-slate/amber split-tone grade → 4×4 Bayer PS2 dithering (`30%`) → micro-scanlines → living 35mm/DV grain (`0.058`) → optical vignette.

### 4. Typography, 3D Pointers & Warped Negative-Space Captions (`ui.mjs`)
- **Instagram Safe Zone (`720×1280` → `1.5×` at `1080×1920`):** `x ∈ [48, 562]` (`72..843px`), `y ∈ [204, 980]` (`306..1470px`).
- **3D Pointer Annotations:** `SFMono` hairline leaders + glowing surface pins tucked at outer object corners/flanks; `drawWorldAnnotations()` returns exact `usedRects[]` bounding boxes.
- **Captions:**
  - Regular `400` lowercase `BratNarrow` (`ArialNarrow.ttf`), **full punctuation preserved**, **strictly static snap-in** (zero bounce/fade/slide).
  - Active word `#c8f25a`, past words `#f2efe4`, upcoming words `rgba(232,228,216,0.78)`.
  - **Rounded corners:** Matched-color `lineJoin='round'`, `lineCap='round'`, `lineWidth=2.6` stroke fillet under every glyph.
  - **Very slight halftone blur texture:** `CAP_SCALE = 0.76`, `blur(0.95px)` ink pass + `blur(3.6px)` dark shadow halo + 45° rotated circular halftone dot screen (`freq = 1.72`) + Bayer micro-grain concentrated softly along glyph edges.
  - **Zero-Occlusion Wrap:** `carveFreeBand()` strictly avoids all `usedRects[]`, `focusObject` bounds, and IG UI; `'circle'`/`'arch'` objects trigger tight contour `drawArcWarpedText()` around curved rims; `'box'` objects trigger huge `drawStretchedBand()` editorial fills above/below.

### 5. Fast Zero-Dependency Render & Verification (`render.mjs` + `make_sheet.py`)
- Self-contained native Node 22 WebSocket + Chrome DevTools Protocol + local `Assets/Lib/three.module.js` (zero `npm install`, immune to iCloud `dataless` evictions).
- Always render **24 verification stills + contact sheet (`~5s`)** and inspect before running the final `1080×1920` `30fps` BT.709 H.264 (`-crf 21 -maxrate 14M`, ~88 MB) encode.
