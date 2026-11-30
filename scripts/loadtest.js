#!/usr/bin/env node
'use strict';
// Yumma load test: how many checks one CPU core handles, and what that means for the cost to serve families.
// It starts Yumma on its own (synthetic data, temporary folder, AI step off), pins it to one CPU core where
// the system allows, and sends the 216 challenge messages over and over from a separate process.
//
//   node scripts/loadtest.js            20 seconds per endpoint (default)
//   node scripts/loadtest.js --seconds 30 --concurrency 32 --json evaluation/load-test-results.json

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const SECONDS = Number(opt('--seconds', 20));
const WARMUP = 3;
const CONCURRENCY = Number(opt('--concurrency', 32));
const JSON_OUT = opt('--json', null);
const PORT = 4300 + Math.floor(Math.random() * 500);
const root = path.join(__dirname, '..');

// Every message from the seven frozen challenge sets (216 in total): scams and ordinary messages mixed.
const sets = ['challenge-tuning.json', 'challenge-tuning2.json', 'challenge-holdout.json', 'challenge-fresh.json',
  'challenge-fresh2.json', 'challenge-fresh3.json', 'challenge-official-warnings.json'];
const messages = [];
for (const f of sets) {
  const p = path.join(root, 'evaluation', f);
  if (fs.existsSync(p)) for (const c of JSON.parse(fs.readFileSync(p, 'utf8')).cases || []) if (c.message) messages.push(c.message);
}
if (!messages.length) { console.error('No challenge messages found.'); process.exit(1); }

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yumma-load-'));
// Many phones, not one: each request comes from one of 4,000 simulated devices (via X-Forwarded-For, as behind
// Render's proxy), so Yumma's per-device limit of 120 requests a minute applies as it would in real use.
const DEVICES = 4000;
const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', YUMMA_DATA_DIR: dataDir, YUMMA_LOG_TRACES: 'off', TRUST_PROXY: '1' };
for (const k of ['ANTHROPIC_API_KEY', 'YUMMA_JUDGE_MODE', 'JUDGE_ACCESS_CODE']) delete env[k];

const canPin = process.platform === 'linux' && os.cpus().length > 1 && spawnSync('taskset', ['--version']).status === 0;
const server = canPin
  ? spawn('taskset', ['-c', '0', process.execPath, path.join(root, 'src', 'server.js')], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  : spawn(process.execPath, [path.join(root, 'src', 'server.js')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
if (canPin) spawnSync('taskset', ['-p', '-c', '1', String(process.pid)]);

const agent = new http.Agent({ keepAlive: true, maxSockets: CONCURRENCY });
let nextDevice = 0;
function post(route, body) {
  const d = nextDevice++ % DEVICES;
  return new Promise(resolve => {
    const data = Buffer.from(JSON.stringify(body));
    const t0 = process.hrtime.bigint();
    const req = http.request({ host: '127.0.0.1', port: PORT, path: route, method: 'POST', agent,
      headers: { 'content-type': 'application/json', 'content-length': data.length, 'x-forwarded-for': `10.${(d >> 8) & 255}.${d & 255}.7` } }, res => {
      res.resume();
      res.on('end', () => resolve({ ok: res.statusCode === 200, ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
    });
    req.on('error', () => resolve({ ok: false, ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
    req.end(data);
  });
}

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    const ok = await new Promise(r => http.get({ host: '127.0.0.1', port: PORT, path: '/api/health' }, res => { res.resume(); r(res.statusCode === 200); }).on('error', () => r(false)));
    if (ok) return;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('Yumma did not start.');
}

async function run(route, makeBody) {
  let i = 0, stopAt = 0, counting = false;
  const lat = []; let ok = 0, failed = 0;
  async function worker() {
    while (Date.now() < stopAt) {
      const msg = messages[i++ % messages.length];
      const r = await post(route, makeBody(msg, i));
      if (!counting) continue;
      if (r.ok) { ok++; lat.push(r.ms); } else failed++;
    }
  }
  stopAt = Date.now() + (WARMUP + SECONDS) * 1000;
  setTimeout(() => { counting = true; }, WARMUP * 1000);
  const started = Date.now() + WARMUP * 1000;
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const secs = (Date.now() - started) / 1000;
  lat.sort((a, b) => a - b);
  const pct = p => lat.length ? Math.round(lat[Math.min(lat.length - 1, Math.floor(p / 100 * lat.length))] * 10) / 10 : null;
  return { route, seconds: Math.round(secs * 10) / 10, completed: ok, failed, checksPerSecond: Math.round(ok / secs), latencyMs: { p50: pct(50), p95: pct(95), p99: pct(99) } };
}

(async () => {
  try {
    await waitForServer();
    console.log(`Yumma load test: ${messages.length} challenge messages, ${CONCURRENCY} at a time, ${SECONDS}s per endpoint after ${WARMUP}s warm-up${canPin ? ', Yumma pinned to one CPU core' : ''}.`);
    const device = await run('/api/device/check', m => ({ message: m, from: 'Load test', app: 'WhatsApp' }));
    console.log(`  Message check (what the Android app sends for each new message): ${device.checksPerSecond}/s, p95 ${device.latencyMs.p95} ms, ${device.failed} failed`);
    const full = await run('/api/conversation', (m, n) => ({ message: m, sessionId: 'load-' + (n % 500) }));
    console.log(`  Full intervention (trace + tamper-evident record written): ${full.checksPerSecond}/s, p95 ${full.latencyMs.p95} ms, ${full.failed} failed`);
    const result = {
      date: new Date().toISOString().slice(0, 10), version: require(path.join(root, 'package.json')).version,
      machine: { cpu: os.cpus()[0].model, coresUsedByYumma: canPin ? 1 : os.cpus().length, node: process.version },
      setup: { messages: messages.length, simulatedDevices: DEVICES, concurrency: CONCURRENCY, secondsPerEndpoint: SECONDS, aiStep: 'off (rules only; the AI step is optional and runs only in the full intervention)', data: 'synthetic' },
      results: [device, full]
    };
    if (JSON_OUT) fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(result, null, 2) + '\n');
    if (device.failed || full.failed) process.exitCode = 1;
  } catch (e) { console.error(e.message); process.exitCode = 1; }
  finally { server.kill(); agent.destroy(); fs.rmSync(dataDir, { recursive: true, force: true }); }
})();
