#!/usr/bin/env node
/**
 * V6 True-3D Spatial Cinema Native 1080x1920 Chrome CDP Renderer
 * Modes:
 *   node render_v6.mjs stills        -> 16 QA stills for Part 1 (0 -> 20.8s)
 *   node render_v6.mjs stills_part2  -> 16 QA stills for Part 2 (20.8 -> 55.93s) + contact_sheet_part2.jpg
 *   node render_v6.mjs video         -> 20.80s POC MP4
 *   node render_v6.mjs video_full    -> FULL 55.93s (1,678 frames @ 30fps) + Mix_v6_full.wav!
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execSync } from 'node:child_process';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT_STILLS = path.join(ROOT, 'Stills_v6');
const OUT_STILLS_P2 = path.join(ROOT, 'Stills_v6_part2');
const OUT_MP4_POC = path.join(ROOT, 'Lunar-Reactor-True-3D-V6.1-POC.mp4');
const OUT_MP4_FULL = path.join(ROOT, 'Lunar-Reactor-True-3D-V6-Full-56s.mp4');
const OUT_MP4_EL = path.join(ROOT, 'Lunar-Reactor-True-3D-V6-ElevenLabs-Master.mp4');
const OUT_MP4_LIAM = path.join(ROOT, 'Lunar-Reactor-True-3D-V6-Liam-Master.mp4');
const AUDIO_POC = path.join(ROOT, 'audio/Mix_v5_poc.wav');
const AUDIO_FULL = path.join(ROOT, 'audio/Mix_v6_full.wav');
const AUDIO_EL = path.join(ROOT, 'audio/Mix_v6_el.wav');
const AUDIO_LIAM = path.join(ROOT, 'audio/Mix_v6_liam.wav');
const TIMING_EL = path.join(ROOT, 'audio/timing_el.json');
const TIMING_LIAM = path.join(ROOT, 'audio/timing_liam.json');

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MODE = process.argv[2] || 'stills_part2';
const USE_EL = MODE === 'video_el' || MODE === 'stills_el';
const USE_LIAM = MODE === 'video_liam' || MODE === 'stills_liam';
const FPS = 30;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.hdr': 'application/octet-stream',
  '.ttf': 'font/ttf',
};

function resolveRoute(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  if (clean === '/' || clean === '/index.html') return path.join(ROOT, 'index.html');
  if (clean === '/three.js') return path.join(ROOT, 'Assets/Lib/three.module.js');
  if (clean === '/three.core.js') return path.join(ROOT, 'Assets/Lib/three.core.js');
  if (clean === '/timing.json') return USE_LIAM ? TIMING_LIAM : USE_EL ? TIMING_EL : path.join(ROOT, 'audio/timing.json');
  if (clean.startsWith('/fonts/')) return path.join(ROOT, 'Assets/Fonts', clean.slice(7));
  if (clean.startsWith('/lib/')) return path.join(ROOT, 'Assets/Lib', clean.slice(5));
  if (clean.startsWith('/assets/')) return path.join(ROOT, 'Assets', clean.slice(8));
  return path.join(ROOT, clean.slice(1));
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const fp = resolveRoute(req.url);
      if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        if (!req.url.endsWith('favicon.ico')) {
          console.error(`[HTTP 404] ${req.url} -> ${fp}`);
        }
        res.writeHead(404);
        res.end(`Not found: ${req.url}`);
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        if (msg.params.type === 'error' || msg.params.type === 'warning') {
          console.error(`[Chrome ${msg.params.type}] ${txt}`);
        }
      } else if (msg.method === 'Runtime.exceptionThrown') {
        console.error('[Chrome Exception]', JSON.stringify(msg.params.exceptionDetails));
      }
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function launchChrome(port) {
  const dbgPort = 9300 + Math.floor(Math.random() * 500);
  const userDataDir = `/tmp/chrome-v6-${dbgPort}`;
  fs.rmSync(userDataDir, { recursive: true, force: true });

  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${dbgPort}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1080,1920',
    '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required',
    '--use-gl=angle',
    '--use-angle=metal',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling',
    `http://127.0.0.1:${port}/index.html`,
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 200));
    try {
      const pages = await fetch(`http://127.0.0.1:${dbgPort}/json`).then((r) => r.json());
      const page = pages.find((p) => p.type === 'page' && p.webSocketDebuggerUrl);
      if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
    } catch {}
  }
  if (!wsUrl) throw new Error('Chrome DevTools failed to start');

  const cdp = new CDPClient(wsUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1080,
    height: 1920,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const t0 = Date.now();
  let isReady = false;
  while (Date.now() - t0 < 45000) {
    const r = await cdp.send('Runtime.evaluate', {
      expression: 'JSON.stringify({ ready: !!window.__ready, err: window.__error || null })',
      returnByValue: true,
    });
    const st = JSON.parse(r.result.value);
    if (st.err) throw new Error(`Page error: ${st.err}`);
    if (st.ready) {
      isReady = true;
      console.log(`V6 3D Cinema loaded all 10 worlds + HD assets in ${((Date.now() - t0) / 1000).toFixed(2)}s`);
      break;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!isReady) throw new Error('Timed out waiting for window.__ready');

  return { proc, cdp, userDataDir };
}

async function captureFrame(cdp, t, format = 'jpeg', quality = 93) {
  await cdp.send('Runtime.evaluate', {
    expression: `window.__renderAt(${t.toFixed(5)})`,
    returnByValue: true,
  });
  const shot = await cdp.send('Page.captureScreenshot', {
    format,
    quality: format === 'jpeg' ? quality : undefined,
    fromSurface: true,
  });
  return Buffer.from(shot.data, 'base64');
}

function buildContactSheet16(files, sheetPath) {
  const inputs = files.map((f) => `-i "${f}"`).join(' ');
  execSync(
    `ffmpeg -y ${inputs} -filter_complex "xstack=inputs=16:layout=0_0|w0_0|w0+w1_0|w0+w1+w2_0|0_h0|w0_h0|w0+w1_h0|w0+w1+w2_h0|0_h0+h4|w0_h0+h4|w0+w1_h0+h4|w0+w1+w2_h0+h4|0_h0+h4+h8|w0_h0+h4+h8|w0+w1_h0+h4+h8|w0+w1+w2_h0+h4+h8,scale=1620:-1" -q:v 3 "${sheetPath}"`,
    { stdio: 'pipe' }
  );
  console.log(`Contact sheet saved: ${sheetPath}`);
}

async function main() {
  const { server, port } = await startServer();
  const { proc, cdp, userDataDir } = await launchChrome(port);

  try {
    if (MODE === 'stills' || MODE === 'stills_part2') {
      const isP2 = MODE === 'stills_part2';
      const outDir = isP2 ? OUT_STILLS_P2 : OUT_STILLS;
      fs.mkdirSync(outDir, { recursive: true });
      const times = isP2
        ? [
            21.85, 23.80, 25.45, 27.95, // Scene 6: Ice Crater -> Water/Fuel Tanks -> Dead Solar
            29.65, 31.85, 33.65, 36.45, // Scene 7->8A: Geopolitical US vs CN-RU -> 1967 Treaty Stamp
            38.95, 41.35, 43.85, 47.45, // Scene 8B->9: Mini LR-1 -> Massive Keep-Out Dome -> Mars SR-1 Freedom
            49.15, 51.35, 53.55, 55.25, // Scene 9->10: Mars 2028 -> Lonely Flag -> LIGHTS ON Surge -> Finale Oasis
          ]
        : [
            0.55, 1.75, 2.35, 3.85,
            4.75, 6.05, 7.05, 8.35,
            9.85, 10.75, 12.15, 13.05,
            14.15, 15.85, 17.85, 19.95,
          ];
      const files = [];
      for (let i = 0; i < times.length; i++) {
        const t = times[i];
        const buf = await captureFrame(cdp, t, 'jpeg', 92);
        const fp = path.join(outDir, `still_${String(i).padStart(2, '0')}_${t.toFixed(2)}s.jpg`);
        fs.writeFileSync(fp, buf);
        files.push(fp);
        console.log(`Saved ${path.basename(fp)} (${(buf.length / 1024).toFixed(0)} KB)`);
      }
      const sheetPath = path.join(outDir, isP2 ? 'contact_sheet_part2.jpg' : 'contact_sheet_v6.jpg');
      buildContactSheet16(files, sheetPath);
    } else if (MODE === 'video' || MODE === 'video_full' || MODE === 'video_el' || MODE === 'video_liam') {
      const isLiam = MODE === 'video_liam';
      const isEl = MODE === 'video_el';
      const isFull = MODE === 'video_full' || isEl || isLiam;
      const timingPath = isLiam ? TIMING_LIAM : isEl ? TIMING_EL : path.join(ROOT, 'audio/timing.json');
      const timing = JSON.parse(fs.readFileSync(timingPath, 'utf8'));
      const dur = isFull ? timing.duration : 20.80;
      const totalFrames = Math.ceil(dur * FPS);
      const outMp4 = isLiam ? OUT_MP4_LIAM : isEl ? OUT_MP4_EL : isFull ? OUT_MP4_FULL : OUT_MP4_POC;
      const audioWav = isLiam ? AUDIO_LIAM : isEl ? AUDIO_EL : isFull ? AUDIO_FULL : AUDIO_POC;

      const ff = spawn('ffmpeg', [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        '-framerate', String(FPS),
        '-i', '-',
        '-i', audioWav,
        '-map', '0:v:0',
        '-map', '1:a:0',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '16',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-movflags', '+faststart',
        '-shortest',
        outMp4,
      ], { stdio: ['pipe', 'ignore', 'pipe'] });

      let ffErr = '';
      ff.stderr.on('data', (d) => { ffErr += d.toString(); });

      const tStart = Date.now();
      for (let f = 0; f < totalFrames; f++) {
        const t = f / FPS;
        const buf = await captureFrame(cdp, t, 'jpeg', 94);
        if (!ff.stdin.write(buf)) {
          await new Promise((r) => ff.stdin.once('drain', r));
        }
        if (f % 120 === 0 || f === totalFrames - 1) {
          const pct = (((f + 1) / totalFrames) * 100).toFixed(1);
          const el = ((Date.now() - tStart) / 1000).toFixed(1);
          console.log(`Frame ${f + 1}/${totalFrames} (${pct}%) — ${el}s`);
        }
      }
      ff.stdin.end();
      await new Promise((resolve, reject) => {
        ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}: ${ffErr.slice(-400)}`))));
      });
      console.log(`RENDER COMPLETE: ${outMp4}`);
    }
  } finally {
    cdp.close();
    proc.kill('SIGKILL');
    server.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
