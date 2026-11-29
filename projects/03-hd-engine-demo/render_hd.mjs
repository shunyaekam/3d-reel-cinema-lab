/**
 * Native 1080x1920 Zero-Dependency Chrome WebGL Renderer (Node 22 WebSocket + CDP).
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const LIB_DIR = join(root, 'Assets/Lib');

const routes = new Map([
  ['/', [join(root, 'index.html'), 'text/html']],
  ['/film.mjs', [join(root, 'film.mjs'), 'application/javascript']],
  ['/stage_hd.mjs', [join(root, 'stage_hd.mjs'), 'application/javascript']],
  ['/postfx_hd.mjs', [join(root, 'postfx_hd.mjs'), 'application/javascript']],
  ['/demo_world.mjs', [join(root, 'demo_world.mjs'), 'application/javascript']],
  ['/three.js', [join(LIB_DIR, 'three.module.js'), 'application/javascript']],
  ['/three.core.js', [join(LIB_DIR, 'three.core.js'), 'application/javascript']],
  ['/fonts/ArialNarrow.ttf', [join(root, 'Assets/Fonts/ArialNarrow.ttf'), 'font/ttf']],
  ['/fonts/SFMono.ttf', [join(root, 'Assets/Fonts/SFMono.ttf'), 'font/ttf']],
]);

const serve = createServer((req, res) => {
  const endpoint = routes.get(new URL(req.url, 'http://127.0.0.1').pathname);
  if (!endpoint || !existsSync(endpoint[0])) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', endpoint[1]);
  createReadStream(endpoint[0]).pipe(res);
});
serve.listen(0, '127.0.0.1');
await once(serve, 'listening');

const [mode, outPath] = process.argv.slice(2);
if (!['stills', 'video'].includes(mode) || !outPath) {
  console.error('Usage: node render_hd.mjs (stills|video) /path/to/output');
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
        console.error('PAGE EXCEPTION:', msg.params.exceptionDetails.text, msg.params.exceptionDetails.exception?.description ?? '');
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
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    return res.result?.value;
  }
  close() { this.ws.close(); }
}

const profileDir = await mkdtemp(join(tmpdir(), 'hd-cdp-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--enable-webgl', '--ignore-gpu-blocklist', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

let cdp;
try {
  const wsBrowserUrl = await new Promise((resolveUrl, rejectUrl) => {
    let buf = '';
    const timer = setTimeout(() => rejectUrl(new Error('Chrome timeout:\n' + buf)), 20000);
    chrome.stderr.on('data', ch => {
      buf += ch.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolveUrl(m[1]); }
    });
  });
  const base = wsBrowserUrl.replace(/^ws:\/\//, 'http://').replace(/\/devtools\/browser\/.*/, '');
  const targets = await (await fetch(`${base}/json/list`)).json();
  const ws = new WebSocket((targets.find(t => t.type === 'page') ?? targets[0]).webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  cdp = new CDPClient(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${serve.address().port}/` });

  const t0 = Date.now();
  while (Date.now() - t0 < 25000) {
    if (await cdp.evalJson('Boolean(window.filmReady)')) break;
    await new Promise(r => setTimeout(r, 120));
  }
  const info = await cdp.evalJson('window.filmInfo');
  console.log('HD Demo ready:', info);

  if (mode === 'stills') {
    await mkdir(outPath, { recursive: true });
    const times = [1.2, 2.5, 4.4, 5.8, 7.8, 9.4];
    for (let i = 0; i < times.length; i++) {
      const b64 = await cdp.evalJson(`window.captureFrame(${times[i]}, 0.95)`);
      await writeFile(join(outPath, `hd_${i}.jpg`), Buffer.from(b64, 'base64'));
    }
    console.log(`Saved ${times.length} native 1080x1920 HD stills to ${outPath}`);
  } else {
    const rate = 30;
    const frames = Math.ceil(info.duration * rate);
    const encoder = spawn('ffmpeg', [
      '-nostdin', '-y', '-hide_banner', '-loglevel', 'error',
      '-framerate', String(rate), '-f', 'image2pipe', '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-vf', 'format=yuv420p',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '16M', '-bufsize', '32M',
      '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-movflags', '+faststart', resolve(outPath),
    ], { stdio: ['pipe', 'ignore', 'inherit'] });
    const closed = once(encoder, 'close');
    for (let fr = 0; fr < frames; fr += 4) {
      const batchTimes = Array.from({ length: Math.min(4, frames - fr) }, (_, i) => (fr + i) / rate);
      const batch = await cdp.evalJson(`window.captureBatch(${JSON.stringify(batchTimes)}, 0.95)`);
      for (const b64 of batch) {
        if (!encoder.stdin.write(Buffer.from(b64, 'base64'))) await once(encoder.stdin, 'drain');
      }
      if (fr % 60 === 0) console.log(`Frame ${fr} / ${frames}`);
    }
    encoder.stdin.end();
    const [status] = await closed;
    if (status !== 0) throw new Error(`FFmpeg exited ${status}`);
    console.log(`Rendered ${frames} native 1080p HD frames -> ${resolve(outPath)}`);
  }
} finally {
  if (cdp) cdp.close();
  chrome.kill('SIGTERM');
  serve.close();
  await rm(profileDir, { recursive: true, force: true }).catch(() => {});
}
