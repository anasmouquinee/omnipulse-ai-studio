#!/usr/bin/env node
/**
 * HyperFrames + FFmpeg Free Video Renderer for OmniPulse AI Studio.
 * Renders authentic Islamic 9:16 (1080x1920) HTML compositions to MP4
 * with synchronized Arabic/French/English captions and audio.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HYPERFRAMES_BIN = path.resolve(__dirname, '../hyperframes/node_modules/.bin/hyperframes');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a HyperFrames-compatible 9:16 HTML composition.
 */
export function buildHyperframesHtml({
  arabicText,
  translationText,
  sourceRef,
  durationSec = 15,
  timings = [],
}) {
  const safeArabic = escapeHtml(arabicText);
  const safeTranslation = escapeHtml(translationText);
  const safeSource = escapeHtml(sourceRef);
  const timingsJson = JSON.stringify(timings);

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1080, initial-scale=1.0" />
  <title>Kaelar Islamic Reel</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1080px;
      height: 1920px;
      overflow: hidden;
      background: radial-gradient(circle at 50% 25%, #064e3b 0%, #02120c 55%, #010705 100%);
      color: #f8fafc;
      font-family: 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 140px 84px 180px;
      position: relative;
    }
    .geom-bg {
      position: absolute;
      inset: 0;
      opacity: 0.14;
      background-image: radial-gradient(#f59e0b 1.5px, transparent 1.5px);
      background-size: 48px 48px;
      pointer-events: none;
    }
    .bismillah {
      font-family: 'Amiri', 'Scheherazade New', serif;
      font-size: 44px;
      color: #fef08a;
      text-shadow: 0 0 24px rgba(245, 158, 11, 0.55);
      z-index: 2;
    }
    .card {
      position: relative;
      z-index: 2;
      width: 100%;
      padding: 64px 52px;
      border-radius: 40px;
      background: rgba(4, 24, 16, 0.72);
      border: 2px solid rgba(245, 158, 11, 0.45);
      box-shadow: 0 30px 80px rgba(0, 0, 0, 0.75), inset 0 1px 0 rgba(254, 240, 138, 0.25);
      display: flex;
      flex-direction: column;
      gap: 44px;
      text-align: center;
    }
    .arabic {
      font-family: 'Amiri', 'Amiri Quran', 'Scheherazade New', serif;
      font-size: 62px;
      line-height: 1.75;
      direction: rtl;
      color: #fef08a;
      text-shadow: 0 4px 20px rgba(0, 0, 0, 0.8);
    }
    .translation {
      font-size: 38px;
      line-height: 1.5;
      color: #e2e8f0;
      font-weight: 500;
    }
    .caption-bar {
      min-height: 64px;
      font-size: 34px;
      font-weight: 700;
      color: #34d399;
      text-shadow: 0 2px 12px rgba(16, 185, 129, 0.4);
    }
    .footer {
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .source-pill {
      padding: 14px 32px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.16);
      border: 1.5px solid rgba(245, 158, 11, 0.55);
      color: #fde68a;
      font-size: 28px;
      font-weight: 700;
    }
    .brand {
      font-size: 24px;
      letter-spacing: 0.12em;
      color: #94a3b8;
      text-transform: uppercase;
    }
  </style>
</head>
<body style="margin:0;padding:0;overflow:hidden;">
  <div
    data-composition-id="islamic-reel"
    data-duration="${durationSec}"
    data-fps="24"
    data-width="1080"
    data-height="1920"
    style="width:1080px;height:1920px;position:relative;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:140px 84px 180px;background:radial-gradient(circle at 50% 25%, #064e3b 0%, #02120c 55%, #010705 100%);"
  >
  <div class="geom-bg"></div>
  <div class="bismillah">﷽</div>

  <main class="card">
    <div class="arabic">${safeArabic}</div>
    <div class="translation">${safeTranslation}</div>
    <div class="caption-bar" id="live-caption"></div>
  </main>

  <footer class="footer">
    <div class="source-pill">${safeSource}</div>
    <div class="brand">@kae.islamic • @kaelar.islamic</div>
  </footer>
  </div>

  <script>
    const TIMINGS = ${timingsJson};
    const captionEl = document.getElementById('live-caption');
    window.__hfSeek = function(timeSec) {
      if (!TIMINGS || TIMINGS.length === 0) return;
      const active = TIMINGS.filter(w => timeSec >= w.start - 0.15 && timeSec <= w.end + 0.6);
      if (active.length > 0) {
        captionEl.textContent = active.map(w => w.word).join(' ');
      }
    };
  </script>
</body>
</html>`;
}

/**
 * Renders HTML + optional audio into a final 1080x1920 MP4 using HyperFrames + FFmpeg.
 */
export function renderIslamicReel({
  workDir,
  arabicText,
  translationText,
  sourceRef,
  audioPath = null,
  timings = [],
  durationSec = 15,
  outMp4Path,
}) {
  fs.mkdirSync(workDir, { recursive: true });
  const htmlPath = path.join(workDir, 'index.html');
  const rawVideoPath = path.join(workDir, 'raw_hyperframes.mp4');

  const html = buildHyperframesHtml({
    arabicText,
    translationText,
    sourceRef,
    durationSec,
    timings,
  });
  fs.writeFileSync(htmlPath, html, 'utf8');

  const hfCmd = process.platform === 'win32' ? `${HYPERFRAMES_BIN}.cmd` : HYPERFRAMES_BIN;
  execFileSync(hfCmd, ['render', workDir, '--output', rawVideoPath], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' },
  });

  if (audioPath && fs.existsSync(audioPath)) {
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
  } else {
    fs.copyFileSync(rawVideoPath, outMp4Path);
  }

  return outMp4Path;
}
