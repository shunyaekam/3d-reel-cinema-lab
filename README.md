# 3D Reel Cinema Lab

An open-source creative engineering think tank & production studio for building high-retention **9:16 vertical (`1080×1920`, `30fps`) Three.js 3D explainer Reels**—evolving from retro PS2/Y2K handheld explainers to **True-3D Spatial Cinema** powered by free public-domain NASA CAD models, Poly Haven CC0 studio assets, real-time PBR HDR lighting, directional whip-pan motion blur, and sample-accurate (`0ms`-synced) SFX-only Foley audio.

![Lunar Reactor V6.1 True-3D Spatial Cinema Contact Sheet](projects/04-lunar-reactor-v6/contact_sheet_v6.jpg)

---

## Think-Tank Evolution & Projects

| # | Project | Visual Architecture | Highlights |
|---|---|---|---|
| **01** | [`projects/01-p-vs-np`](projects/01-p-vs-np) | PS2 / Y2K Handheld 3D (`r179`) | *"Did AI Just Break Math?"* — First end-to-end procedural 3D explainer, radio-filtered voice, Foley-only mix, and condensed lowercase slight-halftone captions. |
| **02** | [`projects/02-the-mathocalypse`](projects/02-the-mathocalypse) | PS2 3D Reel Factory | *"The Mathocalypse"* — Codified the repeatable multi-beat 3D world pipeline, world-space annotations, and visual QA contact-sheet gate. |
| **03** | [`projects/03-hd-engine-demo`](projects/03-hd-engine-demo) | Native `1080×1920` HDR Engine | Upgraded from retro low-res dither to `4× MSAA` `HalfFloatType` Linear HDR, `PMREM` studio environment reflections, specular halation, and ACES Filmic grading. |
| **04** | [`projects/04-lunar-reactor-v6`](projects/04-lunar-reactor-v6) | **True-3D Spatial Cinema (V6.1)** | *"NASA's Lunar Reactor-1 (LR-1)"* — Continuous Three.js 3D camera worlds using real NASA CAD `.glb` spacecraft, Poly Haven CC0 3D props/HDRI/2K PBR textures, live physical 3D lunar sunset shadows, seamless dual-RT directional whip-pan bridges, and luxury frosted 3D-tracked telemetry micro-badges. |

---

## Playbook & Reusable Agent Skill

- **Production Playbook:** [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md)
- **Reusable Agent Skill (`ps2-3d-reel-factory`):** [`skills/ps2-3d-reel-factory/SKILL.md`](skills/ps2-3d-reel-factory/SKILL.md) — includes [`production-bible.md`](skills/ps2-3d-reel-factory/references/production-bible.md) and [`scaffold_reel.py`](skills/ps2-3d-reel-factory/scripts/scaffold_reel.py).

---

## Flagship Architecture: Lunar Reactor V6.1 (`projects/04-lunar-reactor-v6`)

Zero external Node dependencies—runs natively on **Node 22+**, **Google Chrome (Headless Metal/ANGLE WebGL via CDP)**, and **FFmpeg**:

- **`assets_v6.mjs`** — Loads Draco-compressed NASA CAD `.glb` models, Poly Haven CC0 `.gltf` props + 2K PBR maps, and `studio_1k.hdr` via `RGBELoader` + `PMREMGenerator`; builds the machined multi-part `LR-1` fission core, golden wireframe hologram, modern glass houses, and `2048×1400` printed NASA RFP solicitation texture.
- **`scenes_v6.mjs`** — 5 connected 3D worlds with continuous camera choreography:
  1. **Lunar Orbit & Territory Standoff (`0.00–5.48s`):** Displaced NASA LRO 3D Moon, `lro.glb` orbital flyby, `apollo_lm.glb` golden descent ribbon, shockwaves, and intersecting `U.S. · LR-1` / `CN–RU · ILRS` geodesic domes.
  2. **Walnut Briefing Desk (`5.48–9.35s`):** 2K PBR dark walnut wood, Poly Haven articulated desk lamp + flat brass magnifying glass + clipboard, crisp `NOV 23, 2026` NASA RFP dossier with red `RFP · OPEN` stamp slam, and rising 3D golden wireframe `LR-1` hologram.
  3. **Glossy Obsidian Studio Grid (`9.35–13.52s`):** Machined titanium & gold-Kapton `LR-1` on an obsidian pedestal → 10 golden cubic-bezier energy arcs igniting 10 modern glass houses (`20 kW · 10 HOMES`) → 5 concentric golden orbital rings with NASA Blue Marble Earth (`5 YRS · AUTONOMOUS`).
  4. **2030 Night Launch (`13.52–15.12s`):** Real NASA CAD `saturn_v.glb` ascending on a volumetric exhaust plume & rising ember sparks beneath architectural `2030`.
  5. **Live 3D Physical Lunar Sunset (`15.12–20.80s`):** Displaced monochrome Apollo south-pole crater ridge + Poly Haven photoscanned moon rocks + `insight_solar.glb` plunging from daylight into pitch-black `-173°C` shadow as the 3D Sun sinks behind the mountains and `LR-1` ignites warm amber survival light & real-time shadows.
- **`postfx_v6.mjs`** — Dual-RT `4× MSAA` `HalfFloatType` Linear HDR pipeline with directional whip-pan motion blur (`uWhipVec`), radial zoom blur, multi-ring specular bloom, Narkowicz ACES Filmic tone mapping, and fine 35mm cinema grain.
- **`hud_v6.mjs`** — 3D-projected frosted obsidian telemetry micro-badges with `45°` hairline leaders + safe-zone clamping, paired with bottom-locked (`y = 1365`) condensed lowercase slight-halftone captions.
- **`render_v6.mjs`** — Zero-dependency HTTP server + native Chrome DevTools Protocol (`CDP`) renderer piping native `1080×1920` frames directly into `ffmpeg` and muxing with the `0ms`-synced SFX-only Foley mix (`audio/Mix_v5_poc.wav`).

---

## Quickstart (Render Lunar Reactor V6.1 Locally)

### Prerequisites
- **Node.js 22+** (native WebSocket & Fetch)
- **Google Chrome** (set `CHROME_PATH` env var if not on macOS default path)
- **FFmpeg** (`brew install ffmpeg`)

### 1. Render 16 Visual QA Stills + 4×4 Contact Sheet (~5 seconds)
```bash
node projects/04-lunar-reactor-v6/render_v6.mjs stills
```

### 2. Render Full 20.8s Native 1080×1920 V6.1 MP4 (~48 seconds)
```bash
node projects/04-lunar-reactor-v6/render_v6.mjs video
```

Outputs `projects/04-lunar-reactor-v6/Lunar-Reactor-True-3D-V6.1-POC.mp4` (`1080×1920`, `30fps`, `H.264 CRF 16`, `48kHz` stereo AAC).

---

## Free Public-Domain & CC0 Asset Credits

- **3D Spacecraft & Planetary Data (Public Domain):** [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) (`Apollo Lunar Module`, `Lunar Reconnaissance Orbiter`, `InSight Lander`, `Saturn V`), [NASA Goddard SVS CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) (`ldem_4` laser altimetry), and NASA Blue Marble / LRO global maps.
- **3D Studio Props, PBR Textures & HDRI (CC0):** [Poly Haven](https://polyhaven.com/) (`desk_lamp_arm_01`, `magnifying_glass_01`, `clipboard`, `moon_rock_01`, `moon_rock_02`, `wood` 2K PBR, `rocks_ground_02` 2K PBR, `studio_small_09` 1K HDRI).
- **3D Engine (MIT):** [Three.js `r179`](https://threejs.org/) (`three.module.js`, `GLTFLoader`, `DRACOLoader`, `RGBELoader`).
