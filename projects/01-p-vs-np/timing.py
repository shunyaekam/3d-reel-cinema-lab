"""Tight, SFX-only + Radio-Filtered Audio Engine for P vs NP (v1).

- ZERO background music, ZERO synth pads, ZERO musical chords.
- Warm analog radio-filtered narration with sluggish pauses trimmed (>0.21s -> 0.11s) at 1.12x speed.
- Pure realistic spatialized sound effects & physical room tone:
  server room cooling hum, CRT whine, mechanical keyboard clacks, Lean verification chime,
  combination padlock dial ratchet clicks, heavy steel shackle UNLOCK CLACK,
  massive bank vault bolt grind + crystalline-metal SHATTER on RSA break,
  organic molecular fold snap, crisp global routing clicks, dark server-hall air fade.
"""
from pathlib import Path
import json
import re
import subprocess
import unicodedata
import wave

import numpy as np

ROOT = Path(__file__).resolve().parent
RATE = 48000
SPEED = 1.12
LEAD_IN = 0.12
TAIL = 1.15
MAX_PAUSE_S = 0.21
KEEP_PAUSE_S = 0.11

PHRASES = {
    "rumors": "rumors just blew up",
    "didnt": "did they",
    "lean": "seventy-three thousand",
    "dangerous": "most dangerous question",
    "padlock": "giant combination padlock",
    "billions": "billions of tries",
    "verify": "testing them takes",
    "terrifying": "asks a terrifying",
    "breaks": "if p ever equals np",
    "overnight": "breaks overnight",
    "protein": "fold any protein",
    "supply": "route every supply",
    "cousin": "our ai models",
    "morning": "what happens the morning",
}


def normalize(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).lower()
    return (
        value.replace("\u2019", "'")
        .replace("\u2018", "'")
        .replace("\u2013", "-")
        .replace("\u2014", "-")
    )


def _smooth_env(sig: np.ndarray, win_s: float) -> np.ndarray:
    half = max(1, round(RATE * win_s))
    padded = np.pad(sig * sig, (half, half))
    cs = np.concatenate(([0.0], np.cumsum(padded)))
    return np.sqrt(np.maximum(0.0, (cs[2 * half + 1:] - cs[:-2 * half - 1]) / (2 * half + 1)))


def _bandpass(x: np.ndarray, lo_hz: float, hi_hz: float) -> np.ndarray:
    n = len(x)
    freqs = np.fft.rfftfreq(n, d=1.0 / RATE)
    hp = 1.0 / np.sqrt(1.0 + (lo_hz / np.maximum(freqs, 1e-3)) ** 4)
    lp = 1.0 / np.sqrt(1.0 + (freqs / max(1.0, hi_hz)) ** 4)
    H = hp * lp
    H[0] = 0.0
    return np.fft.irfft(np.fft.rfft(x) * H, n=n)


def build_tight_radio_voice():
    raw = json.loads((ROOT / "Narration.json").read_text())["alignment"]
    source = "".join(raw["characters"])
    c_start = raw.get("characterStartTimesSeconds", raw.get("character_start_times_seconds"))
    c_stop = raw.get("characterEndTimesSeconds", raw.get("character_end_times_seconds"))

    raw_words = []
    for m in re.finditer(r"\S+", source):
        raw_words.append({
            "text": m.group(),
            "start": c_start[m.start()] / SPEED,
            "end": c_stop[m.end() - 1] / SPEED,
        })

    radio_af = ",".join([
        f"atempo={SPEED}",
        "highpass=f=255:poles=2",
        "lowpass=f=3800:poles=2",
        "equalizer=f=430:t=q:w=1.1:g=-2.3",
        "equalizer=f=1200:t=q:w=1.15:g=2.8",
        "equalizer=f=2400:t=q:w=1.25:g=3.4",
        "acompressor=threshold=-20dB:ratio=3.2:attack=7:release=100:makeup=2.5",
    ])
    decoded = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-i", str(ROOT / "Narration.mp3"),
        "-af", radio_af, "-ar", str(RATE), "-ac", "1", "-f", "f32le", "pipe:1",
    ])
    src_audio = np.frombuffer(decoded, dtype="<f4").astype(np.float64)

    cuts = []
    for i in range(len(raw_words) - 1):
        gap = raw_words[i + 1]["start"] - raw_words[i]["end"]
        if gap > MAX_PAUSE_S:
            excess = gap - KEEP_PAUSE_S
            cut_start = raw_words[i]["end"] + KEEP_PAUSE_S * 0.55
            cuts.append((cut_start, cut_start + excess))

    xfade = round(0.010 * RATE)
    chunks = []
    prev_idx = 0
    for cs, ce in cuts:
        i0 = max(prev_idx, min(len(src_audio), round(cs * RATE)))
        i1 = max(i0, min(len(src_audio), round(ce * RATE)))
        chunks.append(src_audio[prev_idx:i0])
        prev_idx = i1
    chunks.append(src_audio[prev_idx:])

    voice_core = chunks[0]
    for nxt in chunks[1:]:
        if len(voice_core) >= xfade and len(nxt) >= xfade:
            fo = np.linspace(1.0, 0.0, xfade)
            fi = np.linspace(0.0, 1.0, xfade)
            overlap = voice_core[-xfade:] * fo + nxt[:xfade] * fi
            voice_core = np.concatenate([voice_core[:-xfade], overlap, nxt[xfade:]])
        else:
            voice_core = np.concatenate([voice_core, nxt])

    def remap(t_orig: float) -> float:
        removed = 0.0
        for cs, ce in cuts:
            if t_orig >= ce:
                removed += (ce - cs) - (xfade / RATE)
            elif t_orig > cs:
                removed += (t_orig - cs)
        return LEAD_IN + max(0.0, t_orig - removed)

    words = [{"text": w["text"], "start": remap(w["start"]), "end": remap(w["end"])} for w in raw_words]

    # Re-attach exact punctuation (., ?, :, ,, —, apostrophes) from Narration.txt onto WordBoundary tokens!
    script_tokens = re.findall(r"\S+", (ROOT / "Narration.txt").read_text(encoding="utf-8"))
    def strip_punct(s: str) -> str:
        return re.sub(r"[^a-z0-9]", "", normalize(s))

    si = 0
    for w in words:
        w_clean = strip_punct(w["text"])
        if not w_clean:
            continue
        # Look ahead up to 3 tokens in Narration.txt to align split hyphenated words cleanly
        matched = False
        for look in range(4):
            if si + look < len(script_tokens):
                st = script_tokens[si + look]
                st_clean = strip_punct(st)
                if st_clean == w_clean:
                    w["text"] = st
                    si = si + look + 1
                    matched = True
                    break
                # Handle hyphenated word like "seventy-three" split by edge-tts into "seventy", "three"
                if "-" in st:
                    parts = [p for p in st.split("-") if p]
                    if strip_punct(parts[0]) == w_clean:
                        w["text"] = parts[0] + "-"
                        script_tokens[si + look] = "-".join(parts[1:])
                        matched = True
                        break
        if not matched and si < len(script_tokens):
            st_clean = strip_punct(script_tokens[si])
            if w_clean in st_clean:
                si += 1

    norm_src = normalize(source)
    cues = {}
    for name, phrase in PHRASES.items():
        match = re.search(re.escape(phrase), norm_src)
        if match is None:
            raise RuntimeError(f"Missing cue: {phrase}")
        cues[name] = remap(c_start[match.start()] / SPEED)

    voice = np.pad(voice_core, (round(LEAD_IN * RATE), round(TAIL * RATE)))
    rms = max(0.02, float(np.sqrt(np.mean(voice ** 2))))
    voice = 0.88 * np.tanh((0.155 / rms) * voice * 1.24) / 1.24

    rng = np.random.default_rng(2026)
    hiss = _bandpass(rng.normal(size=len(voice)), 850.0, 4000.0)
    hiss /= max(1e-5, float(np.std(hiss)))
    env = _smooth_env(voice, 0.04)
    gate = 0.16 + 0.84 * np.clip((env - 0.008) / 0.05, 0.0, 1.0)
    crackle_mask = (rng.random(len(voice)) > 0.99975).astype(np.float64)
    crackle = _bandpass(crackle_mask * rng.normal(size=len(voice)), 1400.0, 4200.0) * 0.014
    voice = voice + hiss * gate * 0.006 + crackle * gate

    delay_n = round(0.012 * RATE)
    reflected = np.zeros_like(voice)
    reflected[delay_n:] = voice[:-delay_n] * 0.055
    voice = voice + _bandpass(reflected, 420.0, 2400.0)
    return voice, cues, words


def mix_sfx_only(voice: np.ndarray, cues: dict) -> float:
    total_n = len(voice)
    total_s = total_n / RATE
    sfx = np.zeros((total_n, 2), dtype=np.float64)
    rng = np.random.default_rng(4242)

    def put(at, data, pan=0.0):
        start = max(0, round(at * RATE))
        size = min(len(data), max(0, total_n - start))
        if size <= 0:
            return
        l = np.sqrt(0.5 * (1.0 - np.clip(pan, -0.95, 0.95)))
        r = np.sqrt(0.5 * (1.0 + np.clip(pan, -0.95, 0.95)))
        sfx[start:start + size, 0] += data[:size] * l
        sfx[start:start + size, 1] += data[:size] * r

    def recording(name, start, duration, filters, peak, tail=0.14):
        decoded = subprocess.check_output([
            "ffmpeg", "-nostdin", "-v", "error", "-ss", str(start), "-t", str(duration),
            "-i", str(ROOT / "Assets" / "Sound" / f"{name}.mp3"),
            "-af", filters, "-ar", str(RATE), "-ac", "1", "-f", "f32le", "pipe:1",
        ])
        samples = np.frombuffer(decoded, dtype="<f4").astype(np.float64)
        if len(samples) == 0:
            return samples
        t = np.arange(len(samples)) / RATE
        env = np.clip(t / 0.008, 0.0, 1.0) * np.clip((t[-1] - t) / max(0.02, tail), 0.0, 1.0)
        return samples * env * (peak / max(0.001, float(np.max(np.abs(samples)))))

    def air_whoosh(duration, lo, hi, peak, skew=0.5):
        n = max(16, round(RATE * duration))
        t = np.arange(n) / RATE
        noise = _bandpass(rng.normal(size=n), lo, hi)
        noise /= max(1e-5, float(np.max(np.abs(noise))))
        u = t / max(1e-5, t[-1])
        env = (u ** (1.2 / max(0.2, skew))) * ((1.0 - u) ** (1.2 / max(0.2, 1.0 - skew)))
        env /= max(1e-5, float(np.max(env)))
        return noise * env * peak

    # 1. Subtle physical server-room cooling fan & electrical room tone (strictly diegetic, zero music!)
    t_all = np.arange(total_n) / RATE
    fan = _bandpass(rng.normal(size=total_n), 85.0, 420.0)
    fan = fan / max(1e-5, float(np.std(fan))) * 0.009
    elec = (np.sin(2 * np.pi * 60.0 * t_all) * 0.45 + np.sin(2 * np.pi * 120.0 * t_all) * 0.28) * 0.006
    room_env = np.clip(t_all / 0.6, 0, 1) * np.clip((total_s - t_all) / 1.0, 0, 1)
    put(0.0, (fan + elec) * room_env, -0.08)

    # 2. Opening CRT power-on click & subtle mechanical keystroke cascade during Lean 4 verification
    t_crt = np.arange(round(RATE * 0.14)) / RATE
    crt_pop = _bandpass(rng.normal(size=len(t_crt)), 250, 2200) * np.exp(-32 * t_crt) * 0.08
    put(0.05, crt_pop, 0.0)
    for k in range(14):
        at = cues["didnt"] + 0.4 + k * 0.19 + rng.uniform(-0.03, 0.03)
        tk = np.arange(round(RATE * 0.035)) / RATE
        key = (_bandpass(rng.normal(size=len(tk)), 1400, 5200) * 0.7 + np.sin(2 * np.pi * 2800 * tk) * 0.3) * np.exp(-120 * tk)
        put(at, key * 0.042, rng.uniform(-0.28, 0.28))
    # Crisp 2-tone Lean 4 compiler check confirmation beep
    for bf, dt in [(1180.0, 0.0), (1580.0, 0.09)]:
        tb = np.arange(round(RATE * 0.08)) / RATE
        put(cues["lean"] + 1.2 + dt, np.sin(2 * np.pi * bf * tb) * np.exp(-30 * tb) * 0.042, 0.12)

    # 3. Camera sweep to padlock -> heavy metallic thud + rapid brass dial ratchet clicks!
    put(cues["padlock"] - 0.35, air_whoosh(1.0, 120, 680, 0.055, 0.45), 0.0)
    put(cues["padlock"] + 0.1, recording("Steel", 0.0, 0.85, "highpass=f=180,lowpass=f=3200", 0.095, 0.25), -0.15)
    # Rapid mechanical combination dial ratchet ticks on "Guessing the code takes billions of tries"
    dial_t = cues["billions"] - 1.1
    while dial_t < cues["verify"] - 0.35:
        td = np.arange(round(RATE * 0.025)) / RATE
        ratchet = (_bandpass(rng.normal(size=len(td)), 2200, 6800) * 0.55 + np.sin(2 * np.pi * 3400 * td) * 0.45) * np.exp(-160 * td)
        put(dial_t, ratchet * 0.055, rng.uniform(-0.22, 0.22))
        dial_t += 0.085

    # 4. Crisp heavy steel padlock SHACKLE UNLOCK CLACK on "testing them takes one second. Easy to verify"
    put(cues["verify"] + 0.55, recording("Steel", 0.02, 0.9, "highpass=f=320,lowpass=f=5200", 0.16, 0.22), 0.12)
    t_clack = np.arange(round(RATE * 0.12)) / RATE
    clack = (np.sin(2 * np.pi * 1650 * t_clack) + 0.7 * np.sin(2 * np.pi * 2950 * t_clack)) * np.exp(-55 * t_clack) * 0.09
    put(cues["verify"] + 0.56, clack, 0.08)

    # 5. Transition to RSA Bank Vault -> heavy locking bolt grind -> MASSIVE SHATTER on "breaks overnight"!
    put(cues["breaks"] - 0.30, air_whoosh(1.1, 100, 560, 0.062, 0.48), 0.0)
    put(cues["breaks"] + 0.5, recording("Steel", 0.05, 1.4, "highpass=f=90,lowpass=f=1800", 0.11, 0.32), -0.20)
    # Shatter + sub-shockwave on "breaks overnight"
    put(cues["overnight"] - 0.08, recording("Blast", 0.02, 1.9, "highpass=f=35,lowpass=f=2400", 0.28, 0.55), 0.0)
    put(cues["overnight"] - 0.04, recording("Gravel", 0.20, 1.15, "highpass=f=1400,lowpass=f=7600", 0.17, 0.35), 0.22)
    put(cues["overnight"] + 0.04, recording("Steel", 0.0, 1.1, "highpass=f=600,lowpass=f=6200", 0.15, 0.30), -0.25)

    # 6. Protein Folding organic crystalline micro-snaps
    put(cues["protein"] - 0.30, air_whoosh(1.1, 240, 1500, 0.052, 0.5), 0.10)
    for k in range(6):
        ts = np.arange(round(RATE * 0.06)) / RATE
        snap = np.sin(2 * np.pi * (920 + k * 140) * ts) * np.exp(-62 * ts) * 0.036
        put(cues["protein"] + 0.25 + k * 0.28, snap, -0.25 + k * 0.10)

    # 7. Global Supply Chain routing clicks
    put(cues["supply"] - 0.25, air_whoosh(1.0, 160, 920, 0.052, 0.48), -0.10)
    for k in range(7):
        tr = np.arange(round(RATE * 0.04)) / RATE
        relay = (_bandpass(rng.normal(size=len(tr)), 1800, 5600) * 0.6 + np.sin(2 * np.pi * 1750 * tr) * 0.4) * np.exp(-95 * tr)
        put(cues["supply"] + 0.15 + k * 0.22, relay * 0.045, -0.3 + k * 0.1)

    # 8. Final pullback down the dark AI server hall
    put(cues["cousin"] - 0.35, air_whoosh(1.6, 95, 520, 0.058, 0.5), 0.0)

    rms_v = _smooth_env(voice, 0.045)
    sfx_duck = 1.0 - 0.25 * np.clip((rms_v - 0.022) / 0.16, 0.0, 1.0)
    stereo = voice[:, None] + sfx * sfx_duck[:, None]
    peak = max(1e-5, float(np.max(np.abs(stereo))))
    stereo = stereo * min(1.0, 0.90 / peak)
    track = np.rint(np.clip(stereo, -1.0, 1.0) * 32767.0).astype("<i2")

    with wave.open(str(ROOT / "Mix.wav"), "wb") as wav:
        wav.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(track.tobytes())
    return len(track) / RATE


if __name__ == "__main__":
    voice, cues, words = build_tight_radio_voice()
    duration = mix_sfx_only(voice, cues)
    (ROOT / "timing.json").write_text(
        json.dumps({"duration": duration, "cues": cues, "words": words}, ensure_ascii=False)
    )
    print(f"{duration:.2f} s, {len(words)} words")
    print(", ".join(f"{name} {time:.2f}" for name, time in cues.items()))
