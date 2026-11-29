"""Generate studio-quality neural narration (en-GB-RyanNeural) + exact word/character alignment JSON
matching the ElevenLabs Narration.json schema, as a seamless local fallback when .env is iCloud-evicted.
"""
import asyncio
import json
import sys
from pathlib import Path
import edge_tts

VOICE = "en-GB-RyanNeural"  # Warm, crisp British documentary voice (matches George!)


async def main():
    script_path = Path(sys.argv[1])
    out_prefix = Path(sys.argv[2])
    text = script_path.read_text(encoding="utf-8").strip()

    communicate = edge_tts.Communicate(text, VOICE, rate="+4%", boundary="WordBoundary")
    audio_chunks = bytearray()
    word_events = []

    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_chunks.extend(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            # offset & duration are in 100-nanosecond ticks (1e-7 s)
            start_s = chunk["offset"] / 1e7
            end_s = (chunk["offset"] + chunk["duration"]) / 1e7
            word_events.append((chunk["text"], start_s, end_s))

    if not audio_chunks:
        raise RuntimeError("No audio received from edge-tts")

    mp3_path = out_prefix.with_suffix(".mp3")
    mp3_path.write_bytes(bytes(audio_chunks))

    # Build character-level alignment array matching ElevenLabs schema so timing.py is 100% compatible!
    chars = []
    starts = []
    ends = []
    for idx, (w_text, ws, we) in enumerate(word_events):
        if idx > 0:
            chars.append(" ")
            starts.append(ends[-1])
            ends.append(ws)
        n = max(1, len(w_text))
        dt = max(0.01, we - ws) / n
        for k, ch in enumerate(w_text):
            chars.append(ch)
            starts.append(ws + k * dt)
            ends.append(ws + (k + 1) * dt)

    json_path = out_prefix.with_suffix(".json")
    json_path.write_text(
        json.dumps(
            {
                "modelId": "edge-tts",
                "voiceId": VOICE,
                "alignment": {
                    "characters": chars,
                    "characterStartTimesSeconds": starts,
                    "characterEndTimesSeconds": ends,
                },
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Saved {mp3_path.name} ({len(audio_chunks)} bytes, {len(word_events)} aligned words)")


if __name__ == "__main__":
    asyncio.run(main())
