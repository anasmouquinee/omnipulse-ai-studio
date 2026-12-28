#!/usr/bin/env node
/**
 * Free Hugging Face FLUX.1-schnell Storyboard Generator for OmniPulse AI Studio.
 * Generates custom Islamic character/scene illustrations for each story scene
 * using HF_TOKEN (zero cost).
 */

import fs from 'node:fs';
import path from 'node:path';

const HF_MODEL_URL = 'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell';

export async function generateHfSceneImage(prompt, outPath, hfToken = process.env.HF_TOKEN) {
  if (!hfToken) {
    throw new Error('HF_TOKEN is not set');
  }

  const res = await fetch(HF_MODEL_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${hfToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      inputs: `${prompt}, cinematic Islamic storybook illustration, warm golden hour lighting, 9:16 vertical composition, high detail, no text`,
      parameters: {
        width: 576,
        height: 1024,
        num_inference_steps: 4,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`HF Inference error ${res.status}: ${errText}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
  return outPath;
}
