#!/usr/bin/env python3
"""
Free OpenAI Whisper Aligner for OmniPulse AI Studio.
Extracts word/segment-level timestamps from any audio file (Quran recitation or narration)
for synchronized captions in HyperFrames.
"""

import argparse
import json
import sys
import whisper


def align_audio(audio_path: str, out_json: str, model_name: str = "tiny", language: str | None = None):
    model = whisper.load_model(model_name)
    options = {"word_timestamps": True}
    if language:
        options["language"] = language

    result = model.transcribe(audio_path, **options)

    segments = []
    for seg in result.get("segments", []):
        words = []
        for w in seg.get("words", []):
            words.append({
                "word": w.get("word", "").strip(),
                "start": round(float(w.get("start", 0.0)), 3),
                "end": round(float(w.get("end", 0.0)), 3),
            })
        segments.append({
            "text": seg.get("text", "").strip(),
            "start": round(float(seg.get("start", 0.0)), 3),
            "end": round(float(seg.get("end", 0.0)), 3),
            "words": words,
        })

    payload = {
        "language": result.get("language", language or "auto"),
        "text": result.get("text", "").strip(),
        "segments": segments,
    }

    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"OK: Aligned {audio_path} -> {out_json} ({len(segments)} segments)")


def main():
    parser = argparse.ArgumentParser(description="Align audio using OpenAI Whisper for synchronized captions.")
    parser.add_argument("--audio", required=True, help="Input audio file path (MP3/WAV)")
    parser.add_argument("--out", required=True, help="Output JSON path")
    parser.add_argument("--model", default="tiny", help="Whisper model size (tiny, base, small)")
    parser.add_argument("--lang", default=None, help="Optional language hint (ar, fr, en)")
    args = parser.parse_args()

    try:
        align_audio(args.audio, args.out, args.model, args.lang)
    except Exception as exc:
        print(f"ERROR: Whisper alignment failed: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
