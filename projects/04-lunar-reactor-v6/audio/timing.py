"""Tight, SFX-only + Radio-Filtered Audio Engine for NASA's Nuclear Moon Reactor (LR-1).

- ZERO background music, ZERO synth pads, ZERO musical chords.
- Warm analog radio-filtered narration at 1.16x speed (~53s).
- Automatically merges multi-word spoken numbers back into exact digits from Narration.txt
  (23, 1, 20, 5, 2030, 14, 2036, 2028) with full punctuation preserved.
- Rich 15-beat spatialized realistic space/industrial Foley choreography matching every ~3s shot.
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
SPEED = 1.16
LEAD_IN = 0.12
TAIL = 1.05
MAX_PAUSE_S = 0.21
KEEP_PAUSE_S = 0.11

PHRASES = {
    "nasa": "nasa just officially",
    "nov23": "on november 23",
    "fission": "20-kilowatt nuclear fission",
    "launch2030": "targeting launch by 2030",
    "night": "why nuclear instead",
    "solar": "14 earth days",
    "ice": "frozen water ice",
    "fuel": "rocket fuel",
    "solar_die": "solar panels die",
    "twist": "now here's the geopolitical",
    "law": "under space law",
    "keepout": "safety keep-out zone",
    "realestate": "whoever powers the lunar",
    "freedom": "nuclear-powered mars ship",
    "flags": "the new space race",
    "lights": "turns the lights on",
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


ALT_NUM_WORDS = {
    "23": [["twenty", "three"], ["twenty", "third"]],
    "1": [["one"]],
    "20": [["twenty"]],
    "5": [["five"]],
    "14": [["fourteen"]],
    "2030": [["twenty", "thirty"], ["two", "thousand", "thirty"], ["two", "thousand", "and", "thirty"]],
    "2036": [["twenty", "thirty", "six"], ["two", "thousand", "thirty", "six"], ["two", "thousand", "and", "thirty", "six"]],
    "2028": [["twenty", "twenty", "eight"], ["two", "thousand", "twenty", "eight"], ["two", "thousand", "and", "twenty", "eight"]],
}


def align_script_tokens(raw_words, script_text):
    s = re.sub(r"(\w)—(\w)", r"\1— \2", script_text)
    script_tokens = re.findall(r"\S+", s)

    def clean(x: str) -> str:
        return re.sub(r"[^a-z0-9]", "", normalize(x))

    merged = []
    wi = 0
    n_w = len(raw_words)

    for st in script_tokens:
        if wi >= n_w:
            break
        st_c = clean(st)
        if clean(raw_words[wi]["text"]) == st_c:
            merged.append({"text": st, "start": raw_words[wi]["start"], "end": raw_words[wi]["end"]})
            wi += 1
            continue

        if st_c in ALT_NUM_WORDS:
            matched_len = 0
            for pat in ALT_NUM_WORDS[st_c]:
                if wi + len(pat) <= n_w and [clean(raw_words[wi + k]["text"]) for k in range(len(pat))] == pat:
                    matched_len = len(pat)
                    break
            if matched_len > 0:
                merged.append({"text": st, "start": raw_words[wi]["start"], "end": raw_words[wi + matched_len - 1]["end"]})
                wi += matched_len
                continue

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
                merged.append({"text": st, "start": raw_words[wi]["start"], "end": raw_words[cur_wi - 1]["end"]})
                wi = cur_wi
                continue

        synced = False
        for span in (2, 3, 4):
            if wi + span <= n_w:
                joined = "".join(clean(raw_words[wi + k]["text"]) for k in range(span))
                if joined == st_c:
                    merged.append({"text": st, "start": raw_words[wi]["start"], "end": raw_words[wi + span - 1]["end"]})
                    wi += span
                    synced = True
                    break
        if synced:
            continue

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
        cues[name] = words[char_to_word[match.start()]]["start"]

    voice = np.pad(voice_core, (round(LEAD_IN * RATE), round(TAIL * RATE)))
    rms = max(0.02, float(np.sqrt(np.mean(voice ** 2))))
    voice = 0.88 * np.tanh((0.155 / rms) * voice * 1.24) / 1.24

    rng = np.random.default_rng(2030)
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
    rng = np.random.default_rng(2036)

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

    # 1. Diegetic spacecraft/reactor hull telemetry air & quiet coolant circulation hum (zero music!)
    t_all = np.arange(total_n) / RATE
    hull = _bandpass(rng.normal(size=total_n), 75.0, 340.0)
    hull = hull / max(1e-5, float(np.std(hull))) * 0.008
    pump = (np.sin(2 * np.pi * 55.0 * t_all) * 0.45 + np.sin(2 * np.pi * 110.0 * t_all) * 0.25) * 0.006
    room_env = np.clip(t_all / 0.6, 0, 1) * np.clip((total_s - t_all) / 1.0, 0, 1)
    put(0.0, (hull + pump) * room_env, 0.0)

    # 2. Continuous ~3-second physical whip-pan air rushes across every station!
    for ck, lo, hi, pk in [
        ("nov23", 120, 680, 0.052),
        ("fission", 140, 820, 0.050),
        ("night", 100, 560, 0.058),
        ("solar", 160, 920, 0.050),
        ("ice", 180, 1080, 0.050),
        ("fuel", 140, 840, 0.050),
        ("twist", 100, 600, 0.060),
        ("law", 150, 820, 0.050),
        ("keepout", 120, 720, 0.058),
        ("freedom", 130, 860, 0.058),
        ("flags", 120, 660, 0.054),
        ("lights", 140, 780, 0.054),
    ]:
        put(cues[ck] - 0.24, air_whoosh(0.56, lo, hi, pk, 0.48), rng.uniform(-0.14, 0.14))

    # 3. Lander metallic touchdown thud + LR-1 reactor radiator unfolding clicks + turbine spin-up
    put(0.35, recording("Steel", 0.02, 0.9, "highpass=f=90,lowpass=f=1800", 0.14, 0.28), -0.10)
    for k in range(6):
        tk = np.arange(round(RATE * 0.032)) / RATE
        cl = (_bandpass(rng.normal(size=len(tk)), 1600, 5400) * 0.6 + np.sin(2 * np.pi * (1900 + k * 150) * tk) * 0.4) * np.exp(-120 * tk)
        put(cues["fission"] + k * 0.24, cl * 0.048, -0.22 + k * 0.08)

    # 4. Solar panel freeze-crack & power-down relay drop on "Solar panels die there"
    put(cues["ice"] + 0.1, recording("Gravel", 0.15, 0.85, "highpass=f=2200,lowpass=f=7800", 0.085, 0.25), 0.15)
    t_dn = np.arange(round(RATE * 0.35)) / RATE
    freq_dn = 920.0 * np.exp(-3.2 * t_dn)
    put(cues["solar_die"] + 0.12, np.sin(2 * np.pi * np.cumsum(freq_dn) / RATE) * np.exp(-4.5 * t_dn) * 0.055, -0.10)

    # 5. Geopolitical pact heavy metallic clank + Keep-Out Zone perimeter shield lock-on!
    put(cues["twist"] + 0.25, recording("Steel", 0.04, 1.1, "highpass=f=140,lowpass=f=2400", 0.13, 0.28), 0.15)
    put(cues["keepout"] - 0.05, recording("Blast", 0.04, 1.25, "highpass=f=45,lowpass=f=950", 0.17, 0.40), 0.0)
    for k in range(3):
        tb = np.arange(round(RATE * 0.07)) / RATE
        put(cues["keepout"] + 0.08 + k * 0.16, np.sin(2 * np.pi * 1380 * tb) * np.exp(-32 * tb) * 0.048, -0.15 + k * 0.15)

    # 6. SR-1 Freedom Hall-effect ion thruster electric hum + Final reactor floodlights CLUNK-ON!
    put(cues["freedom"] + 0.1, air_whoosh(2.8, 320, 2600, 0.068, 0.52), 0.08)
    put(cues["lights"] + 0.12, recording("Steel", 0.01, 0.85, "highpass=f=280,lowpass=f=4800", 0.16, 0.24), 0.0)
    t_on = np.arange(round(RATE * 0.18)) / RATE
    put(cues["lights"] + 0.14, (np.sin(2 * np.pi * 1240 * t_on) + 0.55 * np.sin(2 * np.pi * 1860 * t_on)) * np.exp(-24 * t_on) * 0.065, 0.0)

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
