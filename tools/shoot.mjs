// Takes the entry's screenshots. Each scene of shots.json is opened in headless Chromium through
// the DevTools protocol, the game is left to paint it (it sets window.__shotReady), and the frame is
// saved as a JPEG under the 256 KiB the gate allows. Node 22 and Chromium, nothing to install.
//   node serve.ts &            (game/ is then on http://127.0.0.1:8080)
//   node tools/shoot.mjs

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.GAME_URL ?? 'http://127.0.0.1:8080';
const CHROME = process.env.CHROME ?? 'chromium';
const MAX_BYTES = 262144;
const root = fileURLToPath(new URL('..', import.meta.url));
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const outDir = join(root, 'screenshots');
mkdirSync(outDir, { recursive: true });

const port = 9400 + Math.floor(Math.random() * 400);
const profile = mkdtempSync(join(tmpdir(), 'tidebinder-shots-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${port}`, '--window-size=1280,720', '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function devtoolsUrl() {
  for (let tries = 0; tries < 100; tries += 1) {
    try {
      const info = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      return info.webSocketDebuggerUrl;
    } catch {
      await sleep(100);
    }
  }
  throw new Error('Chromium did not open its DevTools port');
}

/** One DevTools connection: send() resolves with the answer to the command it was given. */
class Session {
  constructor(socket) {
    this.socket = socket;
    this.next = 1;
    this.waiting = new Map();
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      const pending = this.waiting.get(message.id);
      if (!pending) return;
      this.waiting.delete(message.id);
      pending(message);
    });
  }

  send(method, params = {}, sessionId) {
    return new Promise((done, fail) => {
      const id = this.next++;
      this.waiting.set(id, (message) => (message.error ? fail(new Error(message.error.message)) : done(message.result)));
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
}

try {
  const socket = new WebSocket(await devtoolsUrl());
  await new Promise((done, fail) => {
    socket.addEventListener('open', done, { once: true });
    socket.addEventListener('error', fail, { once: true });
  });
  const session = new Session(socket);
  const { targetId } = await session.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await session.send('Target.attachToTarget', { targetId, flatten: true });
  const call = (method, params) => session.send(method, params, sessionId);
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  let failed = false;
  for (const shot of shots) {
    await call('Page.navigate', { url: `${BASE}/index.html${shot.query}` });
    let ready = false;
    for (let tries = 0; tries < 200 && !ready; tries += 1) {
      const probe = await call('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
      ready = probe.result.value === true;
      if (!ready) await sleep(100);
    }
    const errors = await call('Runtime.evaluate', { expression: 'window.__shotErrors ?? []', returnByValue: true });
    let quality = 92;
    let bytes;
    for (;;) {
      const { data } = await call('Page.captureScreenshot', { format: 'jpeg', quality });
      bytes = Buffer.from(data, 'base64');
      if (bytes.length <= MAX_BYTES || quality <= 55) break;
      quality -= 4;
    }
    writeFileSync(join(outDir, shot.name), bytes);
    const problems = errors.result.value.length ? `  page errors: ${errors.result.value.join(' | ')}` : '';
    if (!ready || bytes.length > MAX_BYTES || problems) failed = true;
    console.log(`${shot.name}: ${bytes.length} bytes at jpeg quality ${quality}${ready ? '' : '  (never signalled ready)'}${problems}`);
  }
  socket.close();
  process.exitCode = failed ? 1 : 0;
} finally {
  chrome.kill('SIGTERM');
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chromium may still be writing its profile: the system's temp sweep takes it */ }
}
