/**
 * Zero-dependency Chrome WebGL renderer using native Node 22 WebSocket + Chrome DevTools Protocol.
 * Self-contained: serves Three.js directly from ./Assets/Lib/ and dynamically serves any texture in ./Assets/Textures/.
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, extname, basename } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const LIB_DIR = join(root, 'Assets/Lib');

const staticRoutes = new Map([
  ['/', [join(root, 'index.html'), 'text/html']],
  ['/film.mjs', [join(root, 'film.mjs'), 'application/javascript']],
  ['/stage.mjs', [join(root, 'stage.mjs'), 'application/javascript']],
  ['/world.mjs', [join(root, 'world.mjs'), 'application/javascript']],
  ['/postfx.mjs', [join(root, 'postfx.mjs'), 'application/javascript']],
  ['/ui.mjs', [join(root, 'ui.mjs'), 'application/javascript']],
  ['/three.js', [join(LIB_DIR, 'three.module.js'), 'application/javascript']],
  ['/three.core.js', [join(LIB_DIR, 'three.core.js'), 'application/javascript']],
  ['/timing.json', [join(root, 'timing.json'), 'application/json']],
  ...['ArialNarrow', 'ArialNarrowBold', 'SFMono'].map(
    n => ['/fonts/' + n + '.ttf', [join(root, 'Assets/Fonts/' + n + '.ttf'), 'font/ttf']],
  ),
]);

const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

const serve = createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  let endpoint = staticRoutes.get(pathname);
  if (!endpoint && pathname.startsWith('/textures/')) {
    const file = join(root, 'Assets/Textures', basename(pathname));
    if (existsSync(file)) endpoint = [file, MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'];
  }
  if (!endpoint) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', endpoint[1]);
  const stream = createReadStream(endpoint[0]);
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  });
  stream.pipe(res);
});
serve.listen(0, '127.0.0.1');
await once(serve, 'listening');

const [mode, outPath] = process.argv.slice(2);
if (!['stills', 'video', 'preview'].includes(mode) || !outPath) {
  console.error('Usage: node render.mjs (stills|preview|video) /path/to/output');
  serve.close();
  process.exit(1);
}

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        console.error('PAGE EXCEPTION:', d.text, d.exception?.description ?? '');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        console.error('PAGE CONSOLE ERROR:', msg.params.args.map(a => a.value ?? a.description).join(' '));
      }
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalJson(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }
  close() {
    this.ws.close();
  }
}

const profileDir = await mkdtemp(join(tmpdir(), 'reel-cdp-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-background-networking',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
);

let cdp;
try {
  const wsBrowserUrl = await new Promise((resolveUrl, rejectUrl) => {
    let stderrBuf = '';
    const timer = setTimeout(() => rejectUrl(new Error('Chrome CDP launch timeout:\n' + stderrBuf)), 20000);
    chrome.stderr.on('data', chunk => {
      stderrBuf += chunk.toString();
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolveUrl(m[1]);
      }
    });
    chrome.once('exit', code => {
      clearTimeout(timer);
      rejectUrl(new Error(`Chrome exited early (${code}):\n${stderrBuf}`));
    });
  });

  const debugBase = wsBrowserUrl.replace(/^ws:\/\//, 'http://').replace(/\/devtools\/browser\/.*/, '');
  const targets = await (await fetch(`${debugBase}/json/list`)).json();
  const pageTarget = targets.find(t => t.type === 'page') ?? targets[0];
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });
  cdp = new CDPClient(ws);

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 1280, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${serve.address().port}/` });

  const t0 = Date.now();
  while (Date.now() - t0 < 25000) {
    if (await cdp.evalJson('Boolean(window.filmReady)')) break;
    await new Promise(r => setTimeout(r, 120));
  }
  if (!(await cdp.evalJson('Boolean(window.filmReady)'))) throw new Error('Timed out waiting for window.filmReady');

  const info = await cdp.evalJson('window.filmInfo');
  console.log('Film ready:', info);

  if (mode === 'stills') {
    await mkdir(outPath, { recursive: true });
    const count = 24;
    const times = Array.from({ length: count }, (_, i) => Number((0.35 + (i / (count - 1)) * (info.duration - 0.85)).toFixed(2)));
    for (let i = 0; i < times.length; i++) {
      const b64 = await cdp.evalJson(`window.captureFrame(${times[i]}, 0.93)`);
      await writeFile(join(outPath, String(i).padStart(2, '0') + '.jpg'), Buffer.from(b64, 'base64'));
    }
    await writeFile(join(outPath, 'times.json'), JSON.stringify(times));
    console.log(`Saved ${times.length} stills to ${outPath}`);
  } else {
    const preview = mode === 'preview';
    const rate = preview ? 10 : 30;
    const frames = Math.ceil(info.duration * rate);
    const aud = join(root, 'Mix.wav');
    const size = preview ? '360:640' : '1080:1920';
    const encoder = spawn(
      'ffmpeg',
      [
        '-nostdin', '-y', '-hide_banner', '-loglevel', 'error',
        '-framerate', String(rate), '-f', 'image2pipe', '-vcodec', 'mjpeg', '-i', 'pipe:0',
        '-i', aud, '-map', '0:v', '-map', '1:a',
        '-vf', `scale=${size}:flags=lanczos:out_color_matrix=bt709,format=yuv420p`,
        '-c:v', 'libx264', '-preset', preview ? 'veryfast' : 'medium', '-crf', preview ? '25' : '21',
        ...(preview ? [] : ['-maxrate', '14M', '-bufsize', '28M']), '-threads', '6',
        '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', resolve(outPath),
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
    const closed = once(encoder, 'close');
    for (let fr = 0; fr < frames; fr += 6) {
      const batchTimes = Array.from({ length: Math.min(6, frames - fr) }, (_, i) => (fr + i) / rate);
      const q = preview ? 0.72 : 0.94;
      const batch = await cdp.evalJson(`window.captureBatch(${JSON.stringify(batchTimes)}, ${q})`);
      for (const b64 of batch) {
        if (!encoder.stdin.write(Buffer.from(b64, 'base64'))) await once(encoder.stdin, 'drain');
      }
      if (fr % 180 === 0) console.log(`Frame ${fr} / ${frames}`);
    }
    encoder.stdin.end();
    const [status] = await closed;
    if (status !== 0) throw new Error(`FFmpeg exited with code ${status}`);
    console.log(`Rendered ${frames} frames -> ${resolve(outPath)}`);
  }
} finally {
  if (cdp) cdp.close();
  chrome.kill('SIGTERM');
  serve.close();
  await rm(profileDir, { recursive: true, force: true }).catch(() => {});
}
