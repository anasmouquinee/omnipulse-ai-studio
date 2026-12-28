#!/usr/bin/env python3
"""
Free Edge-TTS Narrator for OmniPulse AI Studio.
Generates high-quality MP3 narration + word/phrase timing JSON using Microsoft Edge TTS (zero API key required).
"""

import argparse
import asyncio
import json
import sys
import edge_tts

DEFAULT_VOICES = {
    "fr": "fr-FR-HenriNeural",
    "en": "en-US-AndrewNeural",
    "ar": "ar-SA-HamedNeural",
}


async def generate_narration(text: str, lang: str, out_audio: str, out_timings: str, voice: str | None = None):
    selected_voice = voice or DEFAULT_VOICES.get(lang, DEFAULT_VOICES["fr"])
    communicate = edge_tts.Communicate(text, selected_voice, boundary="WordBoundary")

    timings = []
    with open(out_audio, "wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                # offset and duration are in 100-nanosecond ticks
                start_sec = chunk["offset"] / 10_000_000
                dur_sec = chunk["duration"] / 10_000_000
                timings.append({
                    "word": chunk["text"],
                    "start": round(start_sec, 3),
                    "end": round(start_sec + dur_sec, 3),
                })

    with open(out_timings, "w", encoding="utf-8") as f:
        json.dump({"voice": selected_voice, "lang": lang, "words": timings}, f, ensure_ascii=False, indent=2)

    print(f"OK: Generated {out_audio} ({len(timings)} word boundaries) using {selected_voice}")


def main():
    parser = argparse.ArgumentParser(description="Generate free Edge-TTS narration and word timings.")
    parser.add_argument("--text", required=True, help="Text to narrate")
    parser.add_argument("--lang", default="fr", choices=["fr", "en", "ar"], help="Language code")
    parser.add_argument("--out-audio", required=True, help="Output MP3 path")
    parser.add_argument("--out-timings", required=True, help="Output JSON timings path")
    parser.add_argument("--voice", default=None, help="Optional Edge-TTS voice override")
    args = parser.parse_args()

    try:
        asyncio.run(generate_narration(args.text, args.lang, args.out_audio, args.out_timings, args.voice))
    except Exception as exc:
        print(f"ERROR: Edge-TTS failed: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
