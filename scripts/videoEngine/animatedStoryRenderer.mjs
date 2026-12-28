#!/usr/bin/env node
/**
 * Cinematic Multi-Scene Animated Story Renderer (HyperFrames + FFmpeg).
 * Features:
 * - Ken Burns 3D parallax zoom & pan per scene
 * - Volumetric golden light rays & floating dust particles
 * - Clean 4-word karaoke-style captions synced to Edge-TTS / Whisper timings
 * - Smooth cross-dissolve scene transitions
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HYPERFRAMES_BIN = path.resolve(__dirname, '../hyperframes/node_modules/.bin/hyperframes');

function buildCinematicStoryHtml({ title, sourceRef, scenes, timings, durationSec }) {
  const safeDuration = Math.max(1, durationSec);

  // Group words into 4-word karaoke chunks without overlapping
  const chunks = [];
  for (let i = 0; i < timings.length; i += 4) {
    const slice = timings.slice(i, i + 4);
    if (slice.length > 0) {
      const nextWord = timings[i + 4];
      const maxEnd = nextWord ? Math.min(slice[slice.length - 1].end + 0.15, nextWord.start - 0.02) : slice[slice.length - 1].end + 0.25;
      chunks.push({
        text: slice.map((w) => w.word).join(' '),
        start: slice[0].start,
        end: Math.max(slice[0].start + 0.1, maxEnd),
      });
    }
  }

  const captionHtml = chunks
    .map((c, idx) => {
      const sPct = ((c.start / safeDuration) * 100).toFixed(2);
      const ePct = ((Math.min(safeDuration, c.end) / safeDuration) * 100).toFixed(2);
      return `<style>
        @keyframes chunk${idx} {
          0%, ${Math.max(0, Number(sPct) - 0.5).toFixed(2)}% { opacity: 0; transform: translateY(14px) scale(0.95); }
          ${sPct}%, ${Math.max(Number(sPct), Number(ePct) - 0.5).toFixed(2)}% { opacity: 1; transform: translateY(0) scale(1); }
          ${ePct}%, 100% { opacity: 0; transform: translateY(-10px) scale(0.98); }
        }
        .chunk-${idx} {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          animation: chunk${idx} ${safeDuration}s ease-in-out forwards;
        }
      </style><div class="chunk-${idx}"><span class="karaoke-pill">${c.text}</span></div>`;
    })
    .join('\n');

  const sceneHtml = scenes
    .map((s, idx) => {
      const startPct = ((s.start / safeDuration) * 100).toFixed(2);
      const nextStart = scenes[idx + 1] ? scenes[idx + 1].start : safeDuration;
      const endPct = ((nextStart / safeDuration) * 100).toFixed(2);
      const bgGrad =
        idx === 0
          ? 'radial-gradient(circle at 30% 30%, #065f46 0%, #022c22 50%, #020617 100%)'
          : idx === 1
            ? 'radial-gradient(circle at 70% 25%, #92400e 0%, #064e3b 45%, #020705 100%)'
            : 'radial-gradient(circle at 50% 20%, #047857 0%, #064e3b 45%, #010504 100%)';

      return `
      <style>
        @keyframes sceneFade${idx} {
          0%, ${Math.max(0, Number(startPct) - 1).toFixed(2)}% { opacity: 0; }
          ${startPct}%, ${Math.max(Number(startPct), Number(endPct) - 1).toFixed(2)}% { opacity: 1; }
          ${endPct}%, 100% { opacity: ${idx === scenes.length - 1 ? 1 : 0}; }
        }
        @keyframes kenBurns${idx} {
          0% { transform: scale(1) translate(0px, 0px); }
          100% { transform: scale(1.14) translate(${idx % 2 === 0 ? '-18px' : '18px'}, -14px); }
        }
        .cinematic-scene-${idx} {
          position: absolute;
          inset: 0;
          opacity: 0;
          animation: sceneFade${idx} ${safeDuration}s ease-in-out forwards;
        }
        .ken-burns-${idx} {
          position: absolute;
          inset: -40px;
          background: ${bgGrad};
          animation: kenBurns${idx} ${safeDuration}s ease-out forwards;
        }
        .scene-img-${idx} {
          position: absolute;
          inset: -40px;
          width: calc(100% + 80px);
          height: calc(100% + 80px);
          object-fit: cover;
          opacity: 0.72;
          filter: ${idx === 1 ? 'sepia(0.25) saturate(1.3)' : idx === 2 ? 'hue-rotate(15deg) saturate(1.25)' : 'none'};
          animation: kenBurns${idx} ${safeDuration}s ease-out forwards;
        }
      </style>
      <div class="cinematic-scene-${idx}">
        <div class="ken-burns-${idx}"></div>
        ${s.videoFile
          ? `<video src="${s.videoFile}" class="scene-img-${idx}" autoplay loop muted playsinline></video>`
          : s.imageFile
            ? `<img src="${s.imageFile}" class="scene-img-${idx}" alt="" />`
            : ''}
        <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(2,7,5,0.35) 0%, rgba(2,7,5,0.15) 45%, rgba(2,7,5,0.88) 100%);"></div>
        <div class="scene-content">
          <div class="top-badge">${sourceRef}</div>
          <div class="center-card">
            <div class="scene-tag">SCÈNE ${idx + 1}</div>
            <h2 class="scene-title">${s.title}</h2>
            <p class="scene-text">${s.text}</p>
          </div>
        </div>
      </div>`;
    })
    .join('\n');

  // 18 floating golden dust particles
  const particlesHtml = Array.from({ length: 18 })
    .map((_, i) => {
      const left = ((i * 19 + 7) % 92) + 4;
      const size = 4 + (i % 5) * 2;
      const delay = ((i * 0.4) % 4).toFixed(1);
      const dur = 5 + (i % 4);
      return `<div class="dust" style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:-${delay}s;"></div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1080, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { margin: 0; padding: 0; overflow: hidden; background: #010504; }
    .stage {
      width: 1080px;
      height: 1920px;
      position: relative;
      overflow: hidden;
      font-family: 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif;
      color: #f8fafc;
    }
    @keyframes floatDust {
      0% { transform: translateY(1940px) scale(0.8); opacity: 0; }
      20% { opacity: 0.85; }
      80% { opacity: 0.85; }
      100% { transform: translateY(-60px) scale(1.2); opacity: 0; }
    }
    .dust {
      position: absolute;
      bottom: 0;
      border-radius: 50%;
      background: radial-gradient(circle, #fef08a 0%, #f59e0b 60%, transparent 100%);
      box-shadow: 0 0 14px #f59e0b;
      z-index: 4;
      animation: floatDust linear infinite;
    }
    @keyframes raySweep {
      0%, 100% { transform: rotate(-8deg) scale(1); opacity: 0.22; }
      50% { transform: rotate(8deg) scale(1.08); opacity: 0.36; }
    }
    .light-rays {
      position: absolute;
      top: -200px;
      left: 50%;
      width: 1400px;
      height: 1400px;
      margin-left: -700px;
      background: conic-gradient(from 160deg at 50% 0%, transparent 0deg, rgba(254, 240, 138, 0.25) 18deg, transparent 36deg, rgba(16, 185, 129, 0.2) 55deg, transparent 75deg);
      z-index: 3;
      pointer-events: none;
      animation: raySweep ${safeDuration}s ease-in-out forwards;
    }
    .scene-content {
      position: relative;
      z-index: 6;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 130px 76px 360px;
    }
    .top-badge {
      padding: 14px 32px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.18);
      border: 1.5px solid rgba(254, 240, 138, 0.5);
      color: #fef08a;
      font-size: 26px;
      font-weight: 700;
      backdrop-filter: blur(12px);
    }
    .center-card {
      width: 100%;
      padding: 58px 50px;
      border-radius: 40px;
      background: rgba(2, 16, 11, 0.72);
      border: 2px solid rgba(245, 158, 11, 0.45);
      box-shadow: 0 30px 90px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(254, 240, 138, 0.25);
      text-align: center;
    }
    .scene-tag {
      display: inline-block;
      padding: 8px 22px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.2);
      border: 1px solid #34d399;
      color: #34d399;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.12em;
      margin-bottom: 24px;
    }
    .scene-title { font-size: 46px; font-weight: 800; color: #fef08a; margin-bottom: 22px; line-height: 1.25; }
    .scene-text { font-size: 36px; line-height: 1.5; color: #f1f5f9; font-weight: 500; }
    .karaoke-stage {
      position: absolute;
      bottom: 180px;
      left: 64px;
      right: 64px;
      height: 110px;
      z-index: 10;
    }
    .karaoke-pill {
      display: inline-block;
      padding: 18px 36px;
      border-radius: 24px;
      background: rgba(2, 7, 5, 0.88);
      border: 2px solid #f59e0b;
      color: #fef08a;
      font-size: 38px;
      font-weight: 800;
      box-shadow: 0 12px 35px rgba(245, 158, 11, 0.35);
    }
    @keyframes progressFill {
      from { width: 0%; }
      to { width: 100%; }
    }
    .progress-track {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      height: 10px;
      background: rgba(255, 255, 255, 0.12);
      z-index: 12;
    }
    .progress-bar {
      height: 100%;
      background: linear-gradient(90deg, #10b981 0%, #f59e0b 100%);
      animation: progressFill ${safeDuration}s linear forwards;
    }
  </style>
</head>
<body>
  <div class="stage" data-composition-id="cinematic-story" data-duration="${safeDuration}" data-fps="24" data-width="1080" data-height="1920">
    ${sceneHtml}
    <div class="light-rays"></div>
    ${particlesHtml}
    <div class="karaoke-stage">${captionHtml}</div>
    <div class="progress-track"><div class="progress-bar"></div></div>
  </div>
</body>
</html>`;
}

export function renderAnimatedStory({ workDir, title, sourceRef, scenes, audioPath, timings, durationSec, outMp4Path }) {
  fs.mkdirSync(workDir, { recursive: true });
  const htmlPath = path.join(workDir, 'index.html');
  const rawVideoPath = path.join(workDir, 'raw_story.mp4');

  fs.writeFileSync(htmlPath, buildCinematicStoryHtml({ title, sourceRef, scenes, timings, durationSec }), 'utf8');

  const hfCmd = process.platform === 'win32' ? `${HYPERFRAMES_BIN}.cmd` : HYPERFRAMES_BIN;
  execFileSync(hfCmd, ['render', workDir, '--output', rawVideoPath], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' },
  });

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i', rawVideoPath,
      '-i', audioPath,
      '-c:v', 'copy',
      '-af', 'aresample=44100:async=1,aformat=channel_layouts=stereo',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      outMp4Path,
    ],
    { stdio: 'inherit' }
  );

  return outMp4Path;
}
