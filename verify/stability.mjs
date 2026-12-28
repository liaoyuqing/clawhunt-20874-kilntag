#!/usr/bin/env node
// Start the target app N times against fresh data files and verify that the
// health endpoint, static shell and initial public state hash are identical.
// Usage: node verify/stability.mjs --target <appDir> --out <dir> [--runs 3] [--skip-build]
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

function parseArgs(argv) {
  const out = { target: null, out: null, runs: 3, skipBuild: false };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--target') out.target = argv[++i];
    else if (argv[i] === '--out') out.out = argv[++i];
    else if (argv[i] === '--runs') out.runs = Number(argv[++i]);
    else if (argv[i] === '--skip-build') out.skipBuild = true;
  }
  return out;
}
const args = parseArgs(process.argv);
if (!args.target) { process.stderr.write('--target is required\n'); process.exit(2); }
const TARGET = path.resolve(args.target);
const OUT = path.resolve(args.out || path.join(TARGET, '..', 'stability-out'));
fs.mkdirSync(OUT, { recursive: true });

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function killTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === 'win32') { try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 15000 }); } catch (e) {} }
  else { try { child.kill('SIGTERM'); } catch (e) {} }
}
function freePort() {
  return new Promise(function (resolve, reject) {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', function () { const p = s.address().port; s.close(function () { resolve(p); }); });
  });
}
function stableStringify(value) {
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).filter(function (k) { return k !== 'serverTime'; }).sort().map(function (k) { return JSON.stringify(k) + ':' + stableStringify(value[k]); }).join(',') + '}';
  }
  return JSON.stringify(value);
}

const result = { schema: 'kilntag-stability/1', target: TARGET, runs: [], stable: false, built: null, startedAt: new Date().toISOString() };
if (!args.skipBuild) {
  const b = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], { cwd: TARGET, encoding: 'utf8', shell: process.platform === 'win32', timeout: 300000 });
  fs.writeFileSync(path.join(OUT, 'build.log'), (b.stdout || '') + '\n' + (b.stderr || ''), 'utf8');
  result.built = b.status === 0;
  if (b.status !== 0) { fs.writeFileSync(path.join(OUT, 'stability.json'), JSON.stringify(result, null, 2) + '\n'); process.exit(1); }
}

for (let i = 0; i < args.runs; i++) {
  const port = await freePort();
  const dataFile = path.join(OUT, 'data', 'run-' + (i + 1) + '.json');
  fs.rmSync(dataFile, { force: true });
  // Launch through the project's own package.json start script; do not assume a server filename.
  if (!result.startScript) {
    const pkg = JSON.parse(fs.readFileSync(path.join(TARGET, 'package.json'), 'utf8'));
    result.startScript = pkg.scripts && pkg.scripts.start;
    if (!result.startScript) { result.runs.push({ run: i + 1, ok: false, error: 'package.json has no scripts.start' }); fs.writeFileSync(path.join(OUT, 'stability.json'), JSON.stringify(result, null, 2) + '\n'); process.exit(1); }
  }
  const child = process.platform === 'win32'
    ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', result.startScript], { cwd: TARGET, env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_FILE: dataFile }), stdio: ['ignore', 'pipe', 'pipe'] })
    : spawn('sh', ['-c', result.startScript], { cwd: TARGET, env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_FILE: dataFile }), stdio: ['ignore', 'pipe', 'pipe'] });
  let logs = '';
  child.stdout.on('data', function (c) { logs += String(c); });
  child.stderr.on('data', function (c) { logs += String(c); });
  const base = 'http://127.0.0.1:' + port;
  let health = null;
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(base + '/api/health');
      if (r.status === 200) { health = await r.json(); break; }
    } catch (e) {}
    await sleep(200);
  }
  if (!health) {
    killTree(child);
    result.runs.push({ run: i + 1, ok: false, error: 'health not reachable', logs: logs });
    fs.writeFileSync(path.join(OUT, 'stability.json'), JSON.stringify(result, null, 2) + '\n');
    process.exit(1);
  }
  const stateRes = await fetch(base + '/api/state');
  const state = await stateRes.json();
  const htmlRes = await fetch(base + '/');
  const html = await htmlRes.text();
  const htmlShellOk = htmlRes.status === 200 && /<html[\s>]/i.test(html) && /<script[\s>]/i.test(html);
  await sleep(100);
  killTree(child);
  const canonical = stableStringify(state);
  result.runs.push({
    run: i + 1,
    ok: health.ok === true && stateRes.status === 200 && htmlShellOk,
    healthOk: health.ok === true,
    stateStatus: stateRes.status,
    htmlStatus: htmlRes.status,
    htmlShellOk: htmlShellOk,
    stateSha256: crypto.createHash('sha256').update(canonical).digest('hex'),
    dataFileWritten: fs.existsSync(dataFile),
    dataFileBytes: fs.existsSync(dataFile) ? fs.statSync(dataFile).size : 0,
    logs: logs.trim()
  });
  await sleep(300);
}
const hashes = result.runs.map(function (r) { return r.stateSha256; });
result.stable = result.runs.every(function (r) { return r.ok; }) && hashes.every(function (h) { return h === hashes[0]; });
result.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'stability.json'), JSON.stringify(result, null, 2) + '\n');
process.stdout.write('stability target=' + TARGET + ' runs=' + result.runs.length + ' stable=' + result.stable + ' stateSha256=' + hashes[0] + '\n');
process.exit(result.stable ? 0 : 1);
