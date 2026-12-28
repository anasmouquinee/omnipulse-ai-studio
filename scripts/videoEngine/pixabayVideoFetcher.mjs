#!/usr/bin/env node
/**
 * Free Pixabay Video Fetcher for OmniPulse AI Studio.
 * Searches Pixabay Video API for HD MP4 clips matching a story scene query
 * and downloads them locally for HyperFrames composition.
 */

import fs from 'node:fs';
import path from 'node:path';

export async function fetchPixabayVideo(query, outPath, apiKey = process.env.PIXABAY_API_KEY) {
  if (!apiKey) {
    throw new Error('PIXABAY_API_KEY is not set');
  }

  const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(query)}&per_page=5&safesearch=true`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Pixabay API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  const hits = data?.hits || [];
  if (hits.length === 0) {
    return null;
  }

  const hit = hits[0];
  const videoUrl = hit.videos?.medium?.url || hit.videos?.small?.url || hit.videos?.large?.url;
  if (!videoUrl) {
    return null;
  }

  const vidRes = await fetch(videoUrl);
  if (!vidRes.ok) {
    throw new Error(`Failed to download Pixabay video: ${vidRes.status}`);
  }

  const buf = Buffer.from(await vidRes.arrayBuffer());
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
  return outPath;
}
