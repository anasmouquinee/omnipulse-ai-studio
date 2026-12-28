#!/usr/bin/env python3
"""
Free Hugging Face ZeroGPU Video Generator via gradio_client.
Calls public Wan2.1 / LTX-Video Spaces using HF_TOKEN (zero cost).
"""

import argparse
import os
import shutil
import sys
from gradio_client import Client


def generate_clip(prompt: str, out_path: str, space_id: str = "Wan-AI/Wan2.1", hf_token: str | None = None):
    token = hf_token or os.environ.get("HF_TOKEN")
    client = Client(space_id, hf_token=token)

    # Inspect endpoints and call the primary video generation endpoint
    result = client.predict(
        prompt=prompt,
        api_name="/predict",
    )

    video_file = result[0] if isinstance(result, (list, tuple)) else result
    if isinstance(video_file, dict) and "video" in video_file:
        video_file = video_file["video"]

    if not video_file or not os.path.exists(str(video_file)):
        raise RuntimeError(f"Unexpected Gradio output: {result}")

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    shutil.copyfile(str(video_file), out_path)
    print(f"OK: Generated {out_path} via {space_id}")


def main():
    parser = argparse.ArgumentParser(description="Generate free AI video clip via Hugging Face ZeroGPU Space.")
    parser.add_argument("--prompt", required=True, help="Scene prompt")
    parser.add_argument("--out", required=True, help="Output MP4 path")
    parser.add_argument("--space", default="Wan-AI/Wan2.1", help="Hugging Face Space ID")
    args = parser.parse_args()

    try:
        generate_clip(args.prompt, args.out, args.space)
    except Exception as exc:
        print(f"ERROR: ZeroGPU video generation failed: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
