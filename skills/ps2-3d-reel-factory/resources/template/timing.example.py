"""Tight, SFX-only + Radio-Filtered Audio Engine for The Mathocalypse (V2 — 3-Second Pacing + Real Numerals).

- ZERO background music, ZERO synth pads, ZERO musical chords.
- Warm analog radio-filtered narration at 1.17x speed (<60s).
- Automatically merges multi-word spoken numbers back into exact digits from Narration.txt
  (e.g. "ten thousand" -> "10,000", "seven hundred twenty two" -> "722", "160-year-old", "100", "1").
- Rich 18-beat spatialized realistic Foley choreography matching every ~3-second physical transition.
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
SPEED = 1.17
LEAD_IN = 0.12
TAIL = 0.85
MAX_PAUSE_S = 0.21
KEEP_PAUSE_S = 0.11

# Normalized cue anchors matched against the aligned caption word list (exact digits supported!)
PHRASES = {
    "cinna": "cinna davis",
    "puzzles": "math puzzles",
    "github": "100 claimed solutions",
    "overnight": "on x right now",
    "backlog": "meanwhile, the ai labs",
    "navier": "10,000 agents",
    "papers": "722 papers",
    "riemann": "riemann hypothesis",
    "laptop": "how can someone",
    "lean": "tool called lean 4",
    "flaw": "normally, verifying",
    "fakes": "lean checks every",
    "fails": "fakes a step",
    "compiles": "compiles clean",
    "scrolling": "stop wasting your time",
    "disciplines": "unsolved problem in math",
    "breakthrough": "hunt for a real",
    "world": "economic and political",
    "dm": "dm me",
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


# Helper: expand a numeric token into the spoken words edge-tts emits so we can cleanly merge them back into real digits!
NUM_WORDS = {
    "100": ["one", "hundred"],
    "10000": ["ten", "thousand"],
    "722": ["seven", "hundred", "twenty", "two"],
    "160": ["one", "hundred", "sixty"],
    "1": ["one"],
    "4": ["four"],
}
ALT_NUM_WORDS = {
    "100": [["hundred"], ["one", "hundred"]],
    "160": [["one", "hundred", "and", "sixty"], ["one", "hundred", "sixty"], ["hundred", "sixty"]],
    "722": [["seven", "hundred", "and", "twenty", "two"], ["seven", "hundred", "twenty", "two"]],
    "10000": [["ten", "thousand"]],
    "1": [["one"]],
    "4": [["four"]],
}


def align_script_tokens(raw_words, script_text):
    """Map edge-tts WordBoundary tokens onto exact Narration.txt tokens, preserving
    real numerals (100, 10,000, 722, 160-year-old, 1, 4) and full punctuation."""
    s = re.sub(r"(\w)—(\w)", r"\1— \2", script_text)
    script_tokens = re.findall(r"\S+", s)

    def clean(x: str) -> str:
        return re.sub(r"[^a-z0-9]", "", normalize(x))

    # Build expected spoken word sequence(s) for each script token
    merged = []
    wi = 0
    n_w = len(raw_words)

    for st in script_tokens:
        if wi >= n_w:
            break
        st_c = clean(st)
        # 1. Exact direct match (edge-tts already emitted "100", "722", "10,000", "4", etc. or normal word)
        if clean(raw_words[wi]["text"]) == st_c:
            merged.append({"text": st, "start": raw_words[wi]["start"], "end": raw_words[wi]["end"]})
            wi += 1
            continue

        # 2. Numeric expansion match (e.g. script "10,000" vs edge-tts ["ten", "thousand"])
        if st_c in ALT_NUM_WORDS:
            matched_len = 0
            for pat in ALT_NUM_WORDS[st_c]:
                if wi + len(pat) <= n_w and [clean(raw_words[wi + k]["text"]) for k in range(len(pat))] == pat:
                    matched_len = len(pat)
                    break
            if matched_len > 0:
                merged.append({
                    "text": st,
                    "start": raw_words[wi]["start"],
                    "end": raw_words[wi + matched_len - 1]["end"],
                })
                wi += matched_len
                continue

        # 3. Compound hyphenated token (e.g. "160-year-old", "Navier-Stokes", "million-dollar")
        if "-" in st:
            parts = [p for p in st.split("-") if p]
            cur_wi = wi
            ok = True
            for p in parts:
                pc = clean(p)
                if cur_wi < n_w and clean(raw_words[cur_wi]["text"]) == pc:
                    cur_wi += 1
                elif pc in ALT_NUM_WORDS:
                    found = False
                    for pat in ALT_NUM_WORDS[pc]:
                        if cur_wi + len(pat) <= n_w and [clean(raw_words[cur_wi + k]["text"]) for k in range(len(pat))] == pat:
                            cur_wi += len(pat)
                            found = True
                            break
                    if not found:
                        ok = False
                        break
                else:
                    ok = False
                    break
            if ok and cur_wi > wi:
                merged.append({
                    "text": st,
                    "start": raw_words[wi]["start"],
                    "end": raw_words[cur_wi - 1]["end"],
                })
                wi = cur_wi
                continue

        # 4. Lookahead sync (handles minor edge-tts contractions / splits like "I'll" or "history's")
        synced = False
        for span in (2, 3):
            if wi + span <= n_w:
                joined = "".join(clean(raw_words[wi + k]["text"]) for k in range(span))
                if joined == st_c:
                    merged.append({
                        "text": st,
                        "start": raw_words[wi]["start"],
                        "end": raw_words[wi + span - 1]["end"],
                    })
                    wi += span
                    synced = True
                    break
        if synced:
            continue

        # Fallback: consume 1 raw word with script token text
        merged.append({"text": st, "start": raw_words[wi]["start"], "end": raw_words[wi]["end"]})
        wi += 1

    return merged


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

    remapped_raw = [{"text": w["text"], "start": remap(w["start"]), "end": remap(w["end"])} for w in raw_words]
    script_text = (ROOT / "Narration.txt").read_text(encoding="utf-8")
    words = align_script_tokens(remapped_raw, script_text)

    # Match PHRASES directly against aligned words (so digits like "10,000", "722", "100" match cleanly!)
    norm_joined = ""
    char_to_word = []
    for idx, w in enumerate(words):
        if idx > 0:
            norm_joined += " "
            char_to_word.append(idx)
        nw = normalize(w["text"])
        norm_joined += nw
        char_to_word.extend([idx] * len(nw))

    cues = {}
    for name, phrase in PHRASES.items():
        match = re.search(re.escape(normalize(phrase)), norm_joined)
        if match is None:
            raise RuntimeError(f"Missing cue: {phrase!r} in:\n{norm_joined}")
        w_idx = char_to_word[match.start()]
        cues[name] = words[w_idx]["start"]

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
    rng = np.random.default_rng(7777)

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

    def keystroke(at, pan=0.0, vol=0.044):
        tk = np.arange(round(RATE * 0.030)) / RATE
        k = (_bandpass(rng.normal(size=len(tk)), 1500, 5400) * 0.72 + np.sin(2 * np.pi * 2650 * tk) * 0.28) * np.exp(-125 * tk)
        put(at, k * vol, pan)

    # 1. Diegetic quiet room air & laptop cooling fan bed (strictly zero music!)
    t_all = np.arange(total_n) / RATE
    fan = _bandpass(rng.normal(size=total_n), 90.0, 400.0)
    fan = fan / max(1e-5, float(np.std(fan))) * 0.0085
    elec = (np.sin(2 * np.pi * 60.0 * t_all) * 0.40 + np.sin(2 * np.pi * 120.0 * t_all) * 0.25) * 0.0055
    room_env = np.clip(t_all / 0.5, 0, 1) * np.clip((total_s - t_all) / 1.0, 0, 1)
    put(0.0, (fan + elec) * room_env, -0.06)

    # 2. ~3-second continuous whip-pan whooshes across every physical station transition!
    for cue_key, lo, hi, pk in [
        ("puzzles", 160, 880, 0.048),
        ("github", 180, 960, 0.050),
        ("overnight", 120, 720, 0.052),
        ("backlog", 100, 580, 0.062),
        ("navier", 140, 920, 0.056),
        ("papers", 160, 960, 0.054),
        ("riemann", 170, 1080, 0.054),
        ("laptop", 130, 760, 0.055),
        ("lean", 120, 680, 0.058),
        ("flaw", 150, 820, 0.048),
        ("fakes", 140, 780, 0.054),
        ("scrolling", 110, 620, 0.058),
        ("disciplines", 160, 900, 0.052),
        ("breakthrough", 150, 850, 0.050),
        ("world", 120, 700, 0.056),
        ("dm", 180, 1020, 0.050),
    ]:
        put(cues[cue_key] - 0.26, air_whoosh(0.56, lo, hi, pk, 0.48), rng.uniform(-0.14, 0.14))

    # 3. Bedroom laptop keystrokes, chalk scratch on chalkboard, GitHub push chime
    for i in range(9):
        keystroke(0.25 + i * 0.28, rng.uniform(-0.25, 0.25))
    put(cues["puzzles"] + 0.15, recording("Gravel", 0.3, 0.9, "highpass=f=1800,lowpass=f=6800", 0.042, 0.2), -0.15)
    for bf, dt in [(1240.0, 0.0), (1680.0, 0.08)]:
        tb = np.arange(round(RATE * 0.075)) / RATE
        put(cues["github"] + 0.18 + dt, np.sin(2 * np.pi * bf * tb) * np.exp(-32 * tb) * 0.046, 0.14)

    # 4. Wind-tunnel jet air roar (Navier-Stokes), heavy paper slams (722), metallic prime clicks (Riemann)
    put(cues["navier"] + 0.05, air_whoosh(2.6, 150, 1400, 0.082, 0.55), -0.12)
    put(cues["navier"] + 1.05, recording("Blast", 0.03, 1.15, "highpass=f=45,lowpass=f=1100", 0.14, 0.38), 0.0)
    for k in range(5):
        put(cues["papers"] - 0.05 + k * 0.20, recording("Gravel", 0.10 + k * 0.07, 0.28, "highpass=f=200,lowpass=f=2800", 0.095 + k * 0.01, 0.10), -0.22 + k * 0.11)
    for k in range(7):
        tr = np.arange(round(RATE * 0.052)) / RATE
        tick = (_bandpass(rng.normal(size=len(tr)), 2000, 6400) * 0.45 + np.sin(2 * np.pi * (1120 + k * 165) * tr) * 0.55) * np.exp(-72 * tr)
        put(cues["riemann"] + 0.10 + k * 0.24, tick * 0.042, -0.26 + k * 0.09)

    # 5. Filing cabinet metal slide (flaw), PCB circuit relay ticks -> RED REJECT clank -> GREEN LOCK clack!
    put(cues["flaw"] + 0.15, recording("Steel", 0.05, 0.85, "highpass=f=240,lowpass=f=3200", 0.095, 0.22), -0.15)
    t_s = cues["fakes"]
    while t_s < cues["fails"] - 0.10:
        ts = np.arange(round(RATE * 0.025)) / RATE
        r = (_bandpass(rng.normal(size=len(ts)), 2000, 6200) * 0.58 + np.sin(2 * np.pi * 3150 * ts) * 0.42) * np.exp(-150 * ts)
        put(t_s, r * 0.048, rng.uniform(-0.20, 0.20))
        t_s += 0.16
    put(cues["fails"] + 0.22, recording("Steel", 0.08, 0.72, "highpass=f=120,lowpass=f=1800", 0.18, 0.18), -0.18)
    t_rej = np.arange(round(RATE * 0.18)) / RATE
    put(cues["fails"] + 0.23, (np.sin(2 * np.pi * 195 * t_rej) + 0.65 * np.sin(2 * np.pi * 278 * t_rej)) * np.exp(-18 * t_rej) * 0.075, -0.12)
    put(cues["compiles"] + 0.06, recording("Steel", 0.02, 0.90, "highpass=f=320,lowpass=f=5400", 0.17, 0.22), 0.12)
    t_ok = np.arange(round(RATE * 0.12)) / RATE
    put(cues["compiles"] + 0.08, (np.sin(2 * np.pi * 1480 * t_ok) + 0.6 * np.sin(2 * np.pi * 2420 * t_ok)) * np.exp(-48 * t_ok) * 0.085, 0.10)

    # 6. Phone scroll flicks -> discipline workbench clicks -> terminal confirm -> DM notification ping!
    for k in range(4):
        put(cues["scrolling"] + 0.25 + k * 0.38, air_whoosh(0.14, 900, 4200, 0.036, 0.35), 0.0)
    for k in range(6):
        keystroke(cues["disciplines"] + 0.35 + k * 0.35, -0.25 + k * 0.10, 0.042)
    for bf, dt in [(1320.0, 0.0), (1980.0, 0.075)]:
        tdm = np.arange(round(RATE * 0.085)) / RATE
        put(cues["dm"] + 0.05 + dt, np.sin(2 * np.pi * bf * tdm) * np.exp(-30 * tdm) * 0.056, 0.14)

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
