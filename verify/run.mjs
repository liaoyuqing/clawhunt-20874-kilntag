#!/usr/bin/env node
// Independent black-box acceptance verifier for the KILNTAG cross-device task.
// It discovers the app only through TASK.md's public HTTP + data-testid contract
// and never imports target source code. Usage:
//   node verify/run.mjs --target <appDir> --out <reportDir> [--skip-install] [--skip-build] [--label name]
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const VERIFY_DIR = path.dirname(fileURLToPath(import.meta.url));
const RUN_ID = crypto.randomBytes(4).toString('hex');

function parseArgs(argv) {
  const out = { target: null, out: null, skipInstall: false, skipBuild: false, label: 'run' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--target') out.target = argv[++i];
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--skip-install') out.skipInstall = true;
    else if (a === '--skip-build') out.skipBuild = true;
    else if (a === '--label') out.label = argv[++i];
    else if (a === '--help' || a === '-h') { process.stdout.write('node verify/run.mjs --target <appDir> --out <reportDir> [--skip-install] [--skip-build] [--label name]\n'); process.exit(0); }
    else { process.stderr.write('unknown argument: ' + a + '\n'); process.exit(2); }
  }
  return out;
}

const args = parseArgs(process.argv);
if (!args.target) { process.stderr.write('--target is required\n'); process.exit(2); }
const TARGET = path.resolve(args.target);
const OUT = path.resolve(args.out || path.join(VERIFY_DIR, '..', 'verify-out-' + args.label));
fs.mkdirSync(OUT, { recursive: true });

const checks = [];
let fatal = null;

function expect(condition, message) {
  if (!condition) throw new Error(message || 'expectation failed');
}

function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

async function waitFor(fn, label, timeoutMs, intervalMs) {
  const timeout = timeoutMs || 12000;
  const interval = intervalMs || 150;
  const deadline = Date.now() + timeout;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (err) { lastError = err; }
    await sleep(interval);
  }
  throw new Error('timed out waiting for ' + label + (lastError ? ' (' + lastError.message + ')' : ''));
}

async function runCheck(id, title, fn, timeoutMs) {
  const started = Date.now();
  process.stdout.write('RUN  ' + id + ' ' + title + '\n');
  try {
    const detail = await Promise.race([
      fn(),
      new Promise(function (_, reject) { setTimeout(function () { reject(new Error('check timeout after ' + (timeoutMs || 90000) + 'ms')); }, timeoutMs || 90000); })
    ]);
    checks.push({ id: id, title: title, status: 'pass', detail: detail === undefined ? null : detail, durationMs: Date.now() - started });
    process.stdout.write('PASS ' + id + '\n');
  } catch (err) {
    checks.push({ id: id, title: title, status: 'fail', error: String(err && err.message ? err.message : err), durationMs: Date.now() - started });
    process.stdout.write('FAIL ' + id + ' :: ' + String(err && err.message ? err.message : err) + '\n');
  }
}

function runNpm(npmArgs, cwd, logFile, timeoutMs) {
  const res = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', npmArgs, {
    cwd: cwd, encoding: 'utf8', shell: process.platform === 'win32', timeout: timeoutMs || 600000,
    env: Object.assign({}, process.env, { npm_config_audit: 'false', npm_config_fund: 'false' })
  });
  const text = ['$ npm ' + npmArgs.join(' '), 'exit=' + String(res.status), '--- stdout ---', res.stdout || '', '--- stderr ---', res.stderr || ''].join('\n');
  fs.writeFileSync(logFile, text, 'utf8');
  return { status: res.status, signal: res.signal, error: res.error ? String(res.error.message) : null, text: text };
}

function killServerTree() {
  if (!SERVER || !SERVER.pid) return;
  if (process.platform === 'win32') {
    try { execFileSync('taskkill', ['/PID', String(SERVER.pid), '/T', '/F'], { stdio: 'ignore', timeout: 15000 }); } catch (e) {}
  } else {
    try { SERVER.kill('SIGTERM'); } catch (e) {}
  }
}

function findFreePort() {
  return new Promise(function (resolve, reject) {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', function () {
      const port = srv.address().port;
      srv.close(function () { resolve(port); });
    });
  });
}

async function httpJson(method, pathname, body, headers) {
  const h = Object.assign({}, headers || {});
  let payload;
  if (body !== undefined) {
    if (!h['content-type']) h['content-type'] = 'application/json';
    payload = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(BASE + pathname, { method: method, headers: h, body: payload });
  let data = null;
  const text = await res.text();
  try { data = JSON.parse(text); } catch (e) { data = null; }
  return { status: res.status, data: data, text: text };
}

let BASE = '';
let SERVER = null;
let SERVER_LOG = '';

function flatSlots(state) {
  const out = [];
  for (const firing of state.firings) {
    for (const shelf of firing.shelves) {
      for (const slot of shelf.slots) out.push({ firingId: firing.id, shelfId: shelf.id, label: slot.label, slot: slot });
    }
  }
  return out;
}

function slotById(state, slotId) {
  return flatSlots(state).find(function (s) { return s.slot.id === slotId; }) || null;
}

async function getState() {
  const res = await httpJson('GET', '/api/state');
  expect(res.status === 200 && res.data && Array.isArray(res.data.firings), 'GET /api/state failed with status ' + res.status);
  return res.data;
}

function revisions(state) {
  const map = {};
  for (const item of flatSlots(state)) map[item.slot.id] = item.slot.revision;
  return map;
}

function sameRevisions(a, b) {
  const ka = Object.keys(a).sort();
  const kb = Object.keys(b).sort();
  if (ka.length !== kb.length) return false;
  for (let i = 0; i < ka.length; i++) { if (ka[i] !== kb[i] || a[ka[i]] !== b[kb[i]]) return false; }
  return true;
}

function uniqueKey(tag) { return 'verify-' + RUN_ID + '-' + tag; }

const tid = function (id) { return '[data-testid="' + id + '"]'; };

async function openPage(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', function (err) { /* collected only in logs; assertions use black-box signals */ });
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.locator(tid('firing-select')).waitFor({ state: 'visible', timeout: 20000 });
  return page;
}

async function overflowInfo(page) {
  return page.evaluate(function () {
    return {
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight
    };
  });
}

async function assertNoOverflow(page, label) {
  const info = await overflowInfo(page);
  expect(info.docScrollWidth <= info.innerWidth + 1 && info.bodyScrollWidth <= info.innerWidth + 1,
    label + ': horizontal overflow (document ' + info.docScrollWidth + 'px, body ' + info.bodyScrollWidth + 'px, viewport ' + info.innerWidth + 'px)');
  return info;
}

async function assertTapTarget(page, testId, minSize) {
  const loc = page.locator(tid(testId)).first();
  await loc.waitFor({ state: 'visible', timeout: 10000 });
  const box = await loc.boundingBox();
  const min = minSize || 44;
  expect(box && box.width >= min - 0.5 && box.height >= min - 0.5,
    testId + ' touch target is ' + (box ? (Math.round(box.width * 10) / 10) + 'x' + (Math.round(box.height * 10) / 10) : 'missing') + ', expected >= ' + min + 'x' + min);
  return box;
}

async function assertNotCovered(page, testId) {
  const loc = page.locator(tid(testId)).first();
  await loc.scrollIntoViewIfNeeded();
  await sleep(120);
  const covered = await page.evaluate(function (id) {
    const target = document.querySelector('[data-testid="' + id + '"]');
    if (!target) return { ok: false, reason: 'missing' };
    const rect = target.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return { ok: false, reason: 'center outside viewport ' + Math.round(x) + ',' + Math.round(y) };
    const hit = document.elementFromPoint(x, y);
    if (!hit) return { ok: false, reason: 'no element at point' };
    return { ok: hit === target || target.contains(hit), reason: hit === target || target.contains(hit) ? '' : ('covered by ' + hit.tagName + ' ' + (hit.getAttribute('data-testid') || hit.className || '')) };
  }, testId);
  expect(covered.ok, testId + ' is not reachable on screen: ' + covered.reason);
}

function logPageErrors(page, bucket) {
  page.on('pageerror', function (err) { bucket.push(String(err && err.message ? err.message : err)); });
}

async function collectObservations() {
  const state = await getState();
  const all = [];
  for (const firing of state.firings) {
    const res = await httpJson('GET', '/api/firings/' + encodeURIComponent(firing.id) + '/observations');
    expect(res.status === 200 && res.data && Array.isArray(res.data.observations), 'GET observations for ' + firing.id + ' failed with ' + res.status);
    for (const obs of res.data.observations) all.push(Object.assign({ firingId: firing.id }, obs));
  }
  return all;
}

async function main() {
  const env = {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    label: args.label,
    runId: RUN_ID,
    target: TARGET,
    startedAt: new Date().toISOString()
  };

  // 1. install + build
  if (!args.skipInstall) {
    process.stdout.write('install: npm ci\n');
    const inst = runNpm(['ci', '--no-audit', '--no-fund'], TARGET, path.join(OUT, 'install.log'), 900000);
    if (inst.status !== 0) { fatal = 'npm ci failed with exit ' + inst.status + ': ' + inst.error; writeReport(env, null); return 1; }
  }
  if (!args.skipBuild) {
    process.stdout.write('build: npm run build\n');
    const build = runNpm(['run', 'build'], TARGET, path.join(OUT, 'build.log'), 600000);
    if (build.status !== 0) { fatal = 'npm run build failed with exit ' + build.status + ': ' + build.error; writeReport(env, null); return 1; }
  }

  // 2. start server with a fresh data file
  const port = await findFreePort();
  BASE = 'http://127.0.0.1:' + port;
  const dataFile = path.join(OUT, 'data', 'state.json');
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.rmSync(dataFile, { force: true }); // every run starts from the seed, never from a previous run's state
  SERVER_LOG = path.join(OUT, 'server.log');
  const logStream = fs.createWriteStream(SERVER_LOG, { flags: 'w' });
  // Start through the target's own package.json "start" script so alternative
  // implementations are free to choose their server entry file. The shell is
  // the killable root of the process tree.
  const pkg = JSON.parse(fs.readFileSync(path.join(TARGET, 'package.json'), 'utf8'));
  const startScript = pkg.scripts && pkg.scripts.start;
  if (!startScript) { fatal = 'package.json has no scripts.start entry'; writeReport(env, null); return 1; }
  SERVER = process.platform === 'win32'
    ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', startScript], { cwd: TARGET, env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_FILE: dataFile }), stdio: ['ignore', 'pipe', 'pipe'] })
    : spawn('sh', ['-c', startScript], { cwd: TARGET, env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_FILE: dataFile }), stdio: ['ignore', 'pipe', 'pipe'] });
  SERVER.stdout.on('data', function (chunk) { logStream.write(chunk); });
  SERVER.stderr.on('data', function (chunk) { logStream.write(chunk); });
  SERVER.on('exit', function (code, signal) { logStream.write('\n[server exited code=' + code + ' signal=' + signal + ']\n'); });

  let healthy = false;
  try {
    await waitFor(async function () {
      try {
        const res = await httpJson('GET', '/api/health');
        return res.status === 200 && res.data && res.data.ok === true;
      } catch (e) { return false; }
    }, 'server health', 30000, 300);
    healthy = true;
  } catch (err) {
    fatal = 'server did not become healthy at ' + BASE + '/api/health: ' + err.message;
  }
  if (!healthy) { killServerTree(); writeReport(env, null); return 1; }

  // ---------------- API contract checks ----------------
  await runCheck('API-01', 'GET /api/state exposes 3 firings, 18 slots, 42 pieces, 5 glazes with revision fields', async function () {
    const s = await getState();
    expect(s.firings.length === 3, 'expected 3 firings, got ' + s.firings.length);
    const slots = flatSlots(s);
    expect(slots.length === 18, 'expected 18 slots, got ' + slots.length);
    expect(s.pieces.length === 42, 'expected 42 pieces, got ' + s.pieces.length);
    const glazes = new Set(s.pieces.map(function (p) { return p.glaze; }));
    expect(glazes.size === 5, 'expected 5 glazes, got ' + glazes.size);
    for (const item of slots) {
      expect(typeof item.slot.id === 'string' && typeof item.slot.revision === 'number' && Number.isInteger(item.slot.revision) && item.slot.revision >= 0, 'slot ' + item.slot.id + ' lacks integer revision');
      expect(item.slot.pieceId === null || typeof item.slot.pieceId === 'string', 'slot ' + item.slot.id + ' has invalid pieceId');
      expect(Array.isArray(s.firings.find(function (f) { return f.id === item.firingId; }).shelves), 'firings do not expose shelves');
    }
    return { firings: 3, slots: slots.length, pieces: s.pieces.length, glazes: glazes.size };
  });

  await runCheck('API-02', 'health endpoint and built static app are served by the same origin', async function () {
    const h = await httpJson('GET', '/api/health');
    expect(h.status === 200 && h.data && h.data.ok === true, 'health failed: ' + h.status);
    const page = await fetch(BASE + '/');
    const html = await page.text();
    const ctype = page.headers.get('content-type') || '';
    expect(page.status === 200 && /text\/html/i.test(ctype) && /<html[\s>]/i.test(html) && /<script[\s>]/i.test(html), 'GET / did not return an HTML shell with a script bundle (status ' + page.status + ', content-type ' + ctype + ')');
    return { health: h.data.ok, htmlBytes: html.length };
  });

  await runCheck('API-03', 'placement happy path writes the slot and bumps its revision', async function () {
    const s = await getState();
    const empty = flatSlots(s).find(function (x) { return x.firingId === 'F1' && x.slot.pieceId === null; });
    expect(empty, 'no empty slot left in F1');
    const free = s.pieces.find(function (p) { return p.placed === null; });
    expect(free, 'no unplaced piece left');
    const res = await httpJson('PATCH', '/api/pieces/' + free.id + '/placement', { firingId: empty.firingId, slotId: empty.slot.id, revision: empty.slot.revision }, { 'Idempotency-Key': uniqueKey('happy') });
    expect(res.status === 200, 'expected 200, got ' + res.status + ' ' + res.text.slice(0, 200));
    expect(res.data && res.data.slot && res.data.slot.pieceId === free.id, 'response does not show the new occupant');
    expect(res.data.slot.revision === empty.slot.revision + 1, 'slot revision did not increase by exactly one');
    const after = await getState();
    const slot = slotById(after, empty.slot.id).slot;
    expect(slot.pieceId === free.id, 'state does not persist the placement');
    expect(slot.revision === empty.slot.revision + 1, 'persisted revision mismatch');
    const piece = after.pieces.find(function (p) { return p.id === free.id; });
    expect(piece.placed && piece.placed.slotId === empty.slot.id && piece.placed.firingId === empty.firingId, 'piece.placed not updated');
    return { piece: free.id, slot: empty.slot.id, revision: slot.revision };
  });

  await runCheck('API-04', 'validation: missing key, unknown piece/slot and bad revision are rejected without writes', async function () {
    const before = await getState();
    const empty = flatSlots(before).find(function (x) { return x.firingId === 'F1' && x.slot.pieceId === null; });
    const free = before.pieces.find(function (p) { return p.placed === null; });
    expect(empty && free, 'fixture precondition missing');
    const goodBody = { firingId: empty.firingId, slotId: empty.slot.id, revision: empty.slot.revision };
    const noKey = await httpJson('PATCH', '/api/pieces/' + free.id + '/placement', goodBody);
    expect(noKey.status === 400 && noKey.data && noKey.data.code === 'IDEMPOTENCY_KEY_REQUIRED', 'missing key must be 400 IDEMPOTENCY_KEY_REQUIRED, got ' + noKey.status + ' ' + noKey.text.slice(0, 160));
    const blankKey = await httpJson('PATCH', '/api/pieces/' + free.id + '/placement', goodBody, { 'Idempotency-Key': '   ' });
    expect(blankKey.status === 400 && blankKey.data && blankKey.data.code === 'IDEMPOTENCY_KEY_REQUIRED', 'blank key must be 400 IDEMPOTENCY_KEY_REQUIRED, got ' + blankKey.status + ' ' + blankKey.text.slice(0, 160));
    const noPiece = await httpJson('PATCH', '/api/pieces/P999/placement', goodBody, { 'Idempotency-Key': uniqueKey('404p') });
    expect(noPiece.status === 404 && noPiece.data && noPiece.data.code === 'PIECE_NOT_FOUND', 'unknown piece must be 404 PIECE_NOT_FOUND, got ' + noPiece.status + ' ' + noPiece.text.slice(0, 160));
    const noSlot = await httpJson('PATCH', '/api/pieces/' + free.id + '/placement', { firingId: empty.firingId, slotId: 'NOPE', revision: empty.slot.revision }, { 'Idempotency-Key': uniqueKey('404s') });
    expect(noSlot.status === 404 && noSlot.data && noSlot.data.code === 'SLOT_NOT_FOUND', 'unknown slot must be 404 SLOT_NOT_FOUND, got ' + noSlot.status + ' ' + noSlot.text.slice(0, 160));
    const badRev = await httpJson('PATCH', '/api/pieces/' + free.id + '/placement', { firingId: empty.firingId, slotId: empty.slot.id, revision: 'zero' }, { 'Idempotency-Key': uniqueKey('badrev') });
    expect(badRev.status === 400 && badRev.data && badRev.data.code === 'BAD_REQUEST', 'bad revision must be 400 BAD_REQUEST, got ' + badRev.status + ' ' + badRev.text.slice(0, 160));
    const negRev = await httpJson('PATCH', '/api/pieces/' + free.id + '/placement', { firingId: empty.firingId, slotId: empty.slot.id, revision: -1 }, { 'Idempotency-Key': uniqueKey('negrev') });
    expect(negRev.status === 400 && negRev.data && negRev.data.code === 'BAD_REQUEST', 'negative revision must be 400 BAD_REQUEST, got ' + negRev.status + ' ' + negRev.text.slice(0, 160));
    const after = await getState();
    expect(sameRevisions(revisions(before), revisions(after)), 'rejected requests changed slot revisions');
    return { codes: [noKey.data.code, noPiece.data.code, noSlot.data.code, badRev.data.code] };
  });

  await runCheck('API-05', 'occupied slot: stale revision and current revision both return 409 with latest occupant', async function () {
    const before = await getState();
    const occupied = flatSlots(before).find(function (x) { return x.firingId === 'F1' && x.slot.pieceId !== null; });
    expect(occupied, 'no occupied slot in F1');
    const intruder = before.pieces.find(function (p) { return p.placed === null; });
    expect(intruder, 'no unplaced piece available');
    const stale = await httpJson('PATCH', '/api/pieces/' + intruder.id + '/placement',
      { firingId: occupied.firingId, slotId: occupied.slot.id, revision: Math.max(0, occupied.slot.revision - 1) },
      { 'Idempotency-Key': uniqueKey('stale') });
    expect(stale.status === 409 && stale.data && stale.data.code === 'STALE_REVISION', 'expected 409 STALE_REVISION, got ' + stale.status + ' ' + stale.text.slice(0, 200));
    expect(stale.data.slot && stale.data.slot.pieceId === occupied.slot.pieceId, 'STALE_REVISION body must carry latest occupant');
    expect(stale.data.slot.revision === occupied.slot.revision, 'STALE_REVISION body must carry latest revision');
    const fresh = await httpJson('PATCH', '/api/pieces/' + intruder.id + '/placement',
      { firingId: occupied.firingId, slotId: occupied.slot.id, revision: occupied.slot.revision },
      { 'Idempotency-Key': uniqueKey('occupied') });
    expect(fresh.status === 409 && fresh.data && fresh.data.code === 'SLOT_OCCUPIED', 'expected 409 SLOT_OCCUPIED, got ' + fresh.status + ' ' + fresh.text.slice(0, 200));
    expect(fresh.data.slot && fresh.data.slot.pieceId === occupied.slot.pieceId, 'SLOT_OCCUPIED body must carry latest occupant');
    const after = await getState();
    expect(slotById(after, occupied.slot.id).slot.pieceId === occupied.slot.pieceId, 'occupied slot changed after rejected writes');
    return { codes: [stale.data.code, fresh.data.code], occupant: occupied.slot.pieceId };
  });

  await runCheck('API-06', 'a piece already booked in one firing cannot be booked into another firing', async function () {
    const s = await getState();
    const placed = s.pieces.find(function (p) { return p.placed && p.placed.firingId === 'F1'; });
    const empty = flatSlots(s).find(function (x) { return x.firingId === 'F2' && x.slot.pieceId === null; });
    expect(placed && empty, 'fixture precondition missing');
    const res = await httpJson('PATCH', '/api/pieces/' + placed.id + '/placement',
      { firingId: 'F2', slotId: empty.slot.id, revision: empty.slot.revision },
      { 'Idempotency-Key': uniqueKey('crossfiring') });
    expect(res.status === 409 && res.data && res.data.code === 'PIECE_IN_OTHER_FIRING', 'expected 409 PIECE_IN_OTHER_FIRING, got ' + res.status + ' ' + res.text.slice(0, 200));
    const after = await getState();
    expect(slotById(after, empty.slot.id).slot.pieceId === null, 'target slot changed after cross-firing rejection');
    expect(after.pieces.find(function (p) { return p.id === placed.id; }).placed.firingId === 'F1', 'source placement changed after rejection');
    return { piece: placed.id, blockedTarget: empty.slot.id };
  });

  await runCheck('API-07', 'same Idempotency-Key retried three times concurrently writes once; reused key with another body returns 422', async function () {
    const s = await getState();
    const empty = flatSlots(s).find(function (x) { return x.slot.pieceId === null; });
    const free = s.pieces.filter(function (p) { return p.placed === null; });
    expect(empty && free.length >= 2, 'fixture precondition missing');
    const key = uniqueKey('idem');
    const body = { firingId: empty.firingId, slotId: empty.slot.id, revision: empty.slot.revision };
    const results = await Promise.all([0, 1, 2].map(function () {
      return httpJson('PATCH', '/api/pieces/' + free[0].id + '/placement', body, { 'Idempotency-Key': key });
    }));
    for (const r of results) expect(r.status === 200, 'idempotent retries must all return 200, got ' + r.status + ' ' + r.text.slice(0, 160));
    const freshCount = results.filter(function (r) { return r.data && r.data.replayed === false; }).length;
    const replayCount = results.filter(function (r) { return r.data && r.data.replayed === true; }).length;
    expect(freshCount === 1 && replayCount === 2, 'expected 1 fresh + 2 replays, got fresh=' + freshCount + ' replayed=' + replayCount);
    let after = await getState();
    const slot = slotById(after, empty.slot.id).slot;
    expect(slot.pieceId === free[0].id && slot.revision === empty.slot.revision + 1, 'idempotent retries wrote more than once');
    const reused = await httpJson('PATCH', '/api/pieces/' + free[1].id + '/placement', body, { 'Idempotency-Key': key });
    expect(reused.status === 422 && reused.data && reused.data.code === 'IDEMPOTENCY_KEY_REUSED', 'reused key with different body must be 422 IDEMPOTENCY_KEY_REUSED, got ' + reused.status + ' ' + reused.text.slice(0, 160));
    after = await getState();
    expect(slotById(after, empty.slot.id).slot.pieceId === free[0].id, 'reused key request changed the slot');
    expect(slotById(after, empty.slot.id).slot.revision === empty.slot.revision + 1, 'reused key request bumped revision');
    const replay = await httpJson('PATCH', '/api/pieces/' + free[0].id + '/placement', body, { 'Idempotency-Key': key });
    expect(replay.status === 200 && replay.data && replay.data.replayed === true, 'late replay of original key must return 200 replayed=true, got ' + replay.status);
    return { fresh: freshCount, replayed: replayCount, reusedStatus: reused.status };
  });

  await runCheck('API-08', 'concurrency: 10 rounds of two devices racing for the same slot produce exactly one 200 and one 409 revealing the winner', async function () {
    const s = await getState();
    const pairs = {};
    const unplacedPool = s.pieces.filter(function (p) { return p.placed === null; }).map(function (p) { return p.id; });
    expect(unplacedPool.length >= 6, 'not enough unplaced pieces for three race pairs');
    pairs.F1 = [unplacedPool[0], unplacedPool[1]];
    pairs.F2 = [unplacedPool[2], unplacedPool[3]];
    pairs.F3 = [unplacedPool[4], unplacedPool[5]];
    const rounds = [];
    for (let round = 0; round < 10; round++) {
      const fid = ['F1', 'F2', 'F3'][round % 3];
      const current = await getState();
      const target = flatSlots(current).find(function (x) { return x.firingId === fid && x.slot.pieceId === null; });
      expect(target, 'round ' + round + ': no empty slot left in ' + fid);
      const payload = { firingId: fid, slotId: target.slot.id, revision: target.slot.revision };
      const contenderA = pairs[fid][round % 2];
      const contenderB = pairs[fid][(round + 1) % 2];
      const results = await Promise.all([
        httpJson('PATCH', '/api/pieces/' + contenderA + '/placement', payload, { 'Idempotency-Key': uniqueKey('race-' + round + '-a') }),
        httpJson('PATCH', '/api/pieces/' + contenderB + '/placement', payload, { 'Idempotency-Key': uniqueKey('race-' + round + '-b') })
      ]);
      const statuses = [results[0].status, results[1].status].sort();
      expect(statuses[0] === 200 && statuses[1] === 409, 'round ' + round + ' expected [200,409], got [' + results[0].status + ',' + results[1].status + '] bodies: ' + results[0].text.slice(0, 120) + ' | ' + results[1].text.slice(0, 120));
      const winnerIndex = results[0].status === 200 ? 0 : 1;
      const loser = results[1 - winnerIndex];
      const winnerPiece = winnerIndex === 0 ? contenderA : contenderB;
      expect(loser.data && (loser.data.code === 'STALE_REVISION' || loser.data.code === 'SLOT_OCCUPIED'), 'loser code must be STALE_REVISION or SLOT_OCCUPIED, got ' + (loser.data && loser.data.code));
      expect(loser.data.slot && loser.data.slot.pieceId === winnerPiece, 'loser response must reveal the winning occupant ' + winnerPiece + ', got ' + JSON.stringify(loser.data.slot || null));
      expect(loser.data.slot.revision === target.slot.revision + 1, 'loser response must reveal new revision ' + (target.slot.revision + 1));
      const after = await getState();
      const slot = slotById(after, target.slot.id).slot;
      expect(slot.pieceId === winnerPiece, 'persisted slot occupant is not the winner');
      expect(slot.revision === target.slot.revision + 1, 'persisted revision must increase exactly once');
      rounds.push({ round: round, firingId: fid, slotId: target.slot.id, winner: winnerPiece, loserCode: loser.data.code });
    }
    return { rounds: rounds.length, sample: rounds.slice(0, 3) };
  });

  await runCheck('API-09', 'observations: ordered per device, gap rejected, replay deduped, payload conflict rejected', async function () {
    const url = '/api/firings/F1/observations';
    const devA = 'dev-a-' + RUN_ID;
    const devB = 'dev-b-' + RUN_ID;
    const post = function (deviceId, clientSeq, tempC, note, cone) {
      return httpJson('POST', url, { deviceId: deviceId, clientSeq: clientSeq, tempC: tempC, cone: cone || '08', note: note });
    };
    const gap = await post(devA, 2, 900, 'n2');
    expect(gap.status === 409 && gap.data && gap.data.code === 'SEQ_GAP' && gap.data.expectedNext === 1, 'gap must be 409 SEQ_GAP expectedNext=1, got ' + gap.status + ' ' + gap.text.slice(0, 160));
    const first = await post(devA, 1, 900, 'n1');
    expect(first.status === 201 && first.data && first.data.observation && first.data.observation.clientSeq === 1, 'first observation must be 201, got ' + first.status + ' ' + first.text.slice(0, 160));
    const replay = await post(devA, 1, 900, 'n1');
    expect(replay.status === 200 && replay.data && replay.data.replayed === true, 'identical replay must be 200 replayed=true, got ' + replay.status + ' ' + replay.text.slice(0, 160));
    const conflict = await post(devA, 1, 955, 'n1');
    expect(conflict.status === 409 && conflict.data && conflict.data.code === 'OBSERVATION_CONFLICT', 'same seq with different payload must be 409 OBSERVATION_CONFLICT, got ' + conflict.status + ' ' + conflict.text.slice(0, 160));
    const second = await post(devA, 2, 1000, 'n2');
    expect(second.status === 201, 'second observation must be 201, got ' + second.status);
    const invalid = await post(devA, 3, 9999, 'n3');
    expect(invalid.status === 400 && invalid.data && invalid.data.code === 'BAD_REQUEST', 'out-of-range temperature must be 400 BAD_REQUEST, got ' + invalid.status);
    const badDevice = await post('bad device!', 3, 1000, 'x');
    expect(badDevice.status === 400 && badDevice.data && badDevice.data.code === 'BAD_REQUEST', 'invalid deviceId must be 400 BAD_REQUEST, got ' + badDevice.status);
    const missingFiring = await httpJson('POST', '/api/firings/NOPE/observations', { deviceId: devA, clientSeq: 3, tempC: 1000, cone: '08', note: 'x' });
    expect(missingFiring.status === 404 && missingFiring.data && missingFiring.data.code === 'FIRING_NOT_FOUND', 'unknown firing must be 404 FIRING_NOT_FOUND, got ' + missingFiring.status);
    const other = await post(devB, 1, 880, 'b1');
    expect(other.status === 201, 'independent device stream must start at seq 1 with 201, got ' + other.status);
    const res = await httpJson('GET', url);
    expect(res.status === 200 && Array.isArray(res.data.observations), 'GET observations failed');
    const mine = res.data.observations.filter(function (o) { return o.deviceId === devA; }).sort(function (a, b) { return a.clientSeq - b.clientSeq; });
    expect(mine.length === 2, 'expected exactly 2 observations for devA, got ' + mine.length);
    expect(mine[0].clientSeq === 1 && mine[1].clientSeq === 2, 'devA sequence not contiguous [1,2]');
    expect(mine[0].note === 'n1' && mine[1].note === 'n2', 'devA notes were not preserved in order');
    expect(mine[0].tempC === 900 && mine[1].tempC === 1000, 'devA temperature values were not preserved');
    const otherList = res.data.observations.filter(function (o) { return o.deviceId === devB; });
    expect(otherList.length === 1, 'expected one observation for devB, got ' + otherList.length);
    return { devA: [1, 2], devB: [1], codes: [gap.data.code, conflict.data.code] };
  });

  await runCheck('API-10', 'state endpoint responds consistently under repeated polling (p95 under 2000 ms)', async function () {
    const durations = [];
    for (let i = 0; i < 20; i++) {
      const t0 = Date.now();
      const res = await httpJson('GET', '/api/state');
      durations.push(Date.now() - t0);
      expect(res.status === 200 && res.data && Array.isArray(res.data.firings), 'poll ' + i + ' failed with ' + res.status);
    }
    const sorted = durations.slice().sort(function (a, b) { return a - b; });
    const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
    expect(p95 < 2000, 'p95 state latency ' + p95 + 'ms exceeds 2000ms');
    return { p95Ms: p95, maxMs: sorted[sorted.length - 1] };
  });

  // ---------------- UI checks (Playwright, black-box) ----------------
  const browser = await chromium.launch({ headless: true });
  try {
    await runCheck('UI-01', 'no horizontal overflow at 360x800, 768x1024 and 1440x900', async function () {
      const views = [[360, 800], [768, 1024], [1440, 900]];
      const results = [];
      for (const size of views) {
        const context = await browser.newContext({ viewport: { width: size[0], height: size[1] } });
        const page = await context.newPage();
        const errors = [];
        logPageErrors(page, errors);
        try {
          await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
          await page.locator(tid('firing-select')).waitFor({ state: 'visible', timeout: 20000 });
          const info = await assertNoOverflow(page, size[0] + 'x' + size[1]);
          results.push({ viewport: size[0] + 'x' + size[1], docScrollWidth: info.docScrollWidth, innerWidth: info.innerWidth });
          expect(errors.length === 0, 'page errors at ' + size[0] + 'x' + size[1] + ': ' + errors.join(' | '));
        } finally { await context.close(); }
      }
      return { viewports: results };
    }, 120000);

    await runCheck('UI-02', 'mobile 360x800: piece, slot and confirm controls are at least 44x44 and not covered', async function () {
      const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
      const page = await openPage(context);
      try {
        const firstPiece = await page.locator('[data-testid^="piece-"]').first().getAttribute('data-testid');
        const firstSlot = await page.locator('[data-testid^="slot-"]').first().getAttribute('data-testid');
        const pieceBox = await assertTapTarget(page, firstPiece, 44);
        const slotBox = await assertTapTarget(page, firstSlot, 44);
        const confirmBox = await assertTapTarget(page, 'confirm-placement', 44);
        await assertNotCovered(page, firstPiece);
        await assertNotCovered(page, firstSlot);
        await assertNotCovered(page, 'confirm-placement');
        return { piece: [Math.round(pieceBox.width), Math.round(pieceBox.height)], slot: [Math.round(slotBox.width), Math.round(slotBox.height)], confirm: [Math.round(confirmBox.width), Math.round(confirmBox.height)] };
      } finally { await context.close(); }
    }, 60000);

    await runCheck('UI-03', 'mobile tap flow places a piece and persists it (no drag required)', async function () {
      const s = await getState();
      const firing = s.firings.find(function (f) { return flatSlots(s).some(function (x) { return x.firingId === f.id && x.slot.pieceId === null; }); });
      expect(firing, 'no firing with an empty slot');
      const emptySlot = flatSlots(s).find(function (x) { return x.firingId === firing.id && x.slot.pieceId === null; });
      const piece = s.pieces.find(function (p) { return p.placed === null; });
      expect(piece, 'no unplaced piece');
      const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
      const page = await openPage(context);
      try {
        await page.locator(tid('firing-select')).selectOption(firing.id);
        await page.locator(tid('glaze-filter')).selectOption('all');
        await page.locator(tid('piece-' + piece.id)).click();
        await page.locator(tid('slot-' + emptySlot.slot.id)).click();
        await page.locator(tid('confirm-placement')).click();
        await waitFor(async function () {
          const now = await getState();
          const slot = slotById(now, emptySlot.slot.id);
          return slot && slot.slot.pieceId === piece.id;
        }, 'mobile placement to persist', 15000, 200);
        const banners = page.locator(tid('conflict-banner'));
        const bannerCount = await banners.count();
        let bannerVisible = false;
        for (let i = 0; i < bannerCount; i++) { if (await banners.nth(i).isVisible()) bannerVisible = true; }
        expect(!bannerVisible, 'unexpected visible conflict banner after successful mobile placement');
        return { piece: piece.id, slot: emptySlot.slot.id, firing: firing.id };
      } finally { await context.close(); }
    }, 60000);

    await runCheck('UI-04', 'tablet 768x1024 touch flow places another piece in another firing', async function () {
      const s = await getState();
      const firing = s.firings.find(function (f) { return f.id === 'F2' && flatSlots(s).some(function (x) { return x.firingId === 'F2' && x.slot.pieceId === null; }); });
      expect(firing, 'F2 has no empty slot');
      const emptySlot = flatSlots(s).find(function (x) { return x.firingId === 'F2' && x.slot.pieceId === null; });
      const piece = s.pieces.find(function (p) { return p.placed === null; });
      expect(piece, 'no unplaced piece');
      const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: false });
      const page = await openPage(context);
      try {
        await page.locator(tid('firing-select')).selectOption('F2');
        await page.locator(tid('glaze-filter')).selectOption('all');
        await page.locator(tid('piece-' + piece.id)).click();
        await page.locator(tid('slot-' + emptySlot.slot.id)).click();
        await page.locator(tid('confirm-placement')).click();
        await waitFor(async function () {
          const now = await getState();
          const slot = slotById(now, emptySlot.slot.id);
          return slot && slot.slot.pieceId === piece.id;
        }, 'tablet placement to persist', 15000, 200);
        return { piece: piece.id, slot: emptySlot.slot.id };
      } finally { await context.close(); }
    }, 60000);

    await runCheck('UI-05', 'desktop 1440x900 regression: 42 pieces, glaze filter and drag-and-drop placement still work', async function () {
      const s = await getState();
      const allIds = s.pieces.map(function (p) { return p.id; }).sort();
      const target = s.pieces.find(function (p) { return p.placed === null; });
      expect(target, 'no unplaced piece');
      const glaze = target.glaze;
      const glazeIds = s.pieces.filter(function (p) { return p.glaze === glaze; }).map(function (p) { return p.id; }).sort();
      const emptySlot = flatSlots(s).find(function (x) { return x.firingId === 'F3' && x.slot.pieceId === null; });
      expect(emptySlot, 'F3 has no empty slot');
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await openPage(context);
      try {
        await page.locator(tid('firing-select')).selectOption('F3');
        await page.locator(tid('glaze-filter')).selectOption('all');
        await page.waitForFunction(function () { return document.querySelectorAll('[data-testid^="piece-"]').length === 42; }, null, { timeout: 8000 });
        const visibleAll = await page.$$eval('[data-testid^="piece-"]', function (els) { return els.map(function (e) { return e.getAttribute('data-testid').slice(6); }).sort(); });
        expect(JSON.stringify(visibleAll) === JSON.stringify(allIds), 'glaze=all must show all 42 pieces, got ' + visibleAll.length);
        await page.locator(tid('glaze-filter')).selectOption(glaze);
        await waitFor(async function () {
          const ids = await page.$$eval('[data-testid^="piece-"]', function (els) { return els.map(function (e) { return e.getAttribute('data-testid').slice(6); }).sort(); });
          return JSON.stringify(ids) === JSON.stringify(glazeIds);
        }, 'glaze filter to show exactly glaze=' + glaze, 8000, 150);
        const source = page.locator(tid('piece-' + target.id));
        const dest = page.locator(tid('slot-' + emptySlot.slot.id));
        await source.scrollIntoViewIfNeeded();
        await source.dragTo(dest);
        await waitFor(async function () {
          const now = await getState();
          const slot = slotById(now, emptySlot.slot.id);
          return slot && slot.slot.pieceId === target.id;
        }, 'drag placement of ' + target.id + ' to ' + emptySlot.slot.id, 15000, 200);
        return { total: visibleAll.length, glaze: glaze, glazeCount: glazeIds.length, dragged: target.id, slot: emptySlot.slot.id };
      } finally { await context.close(); }
    }, 90000);

    await runCheck('UI-06', 'offline: 3 observations queue with pending=3, survive with order once each and pending returns to 0 after reconnect', async function () {
      const prefix = 'offline-' + RUN_ID + '-';
      const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
      const page = await openPage(context);
      try {
        await waitFor(async function () { return (await page.locator(tid('pending-count')).textContent()).trim() === '0'; }, 'pending-count=0 before offline test', 10000, 150);
        const before = await collectObservations();
        expect(!before.some(function (o) { return String(o.note || '').indexOf(prefix) === 0; }), 'pre-existing observations already contain this run prefix');
        await context.setOffline(true);
        const values = [
          { tempC: 1180, cone: '08', note: prefix + '1' },
          { tempC: 960, cone: '06', note: prefix + '2' },
          { tempC: 740, cone: '010', note: prefix + '3' }
        ];
        for (let i = 0; i < values.length; i++) {
          await page.locator(tid('obs-temp')).fill(String(values[i].tempC));
          await page.locator(tid('obs-cone')).fill(values[i].cone);
          await page.locator(tid('obs-note')).fill(values[i].note);
          await page.locator(tid('obs-submit')).click();
          await waitFor(async function () { return (await page.locator(tid('pending-count')).textContent()).trim() === String(i + 1); }, 'pending-count=' + (i + 1), 8000, 120);
        }
        const offlineCheck = await collectObservations();
        expect(!offlineCheck.some(function (o) { return String(o.note || '').indexOf(prefix) === 0; }), 'observations reached the server while the browser context was offline');
        await context.setOffline(false);
        await waitFor(async function () { return (await page.locator(tid('pending-count')).textContent()).trim() === '0'; }, 'pending-count=0 after reconnect', 25000, 250);
        const after = await collectObservations();
        const mine = after.filter(function (o) { return String(o.note || '').indexOf(prefix) === 0; }).sort(function (a, b) { return a.clientSeq - b.clientSeq; });
        expect(mine.length === 3, 'expected exactly 3 synced observations, got ' + mine.length);
        expect(new Set(mine.map(function (o) { return o.note; })).size === 3, 'synced observations contain duplicates');
        expect(mine[0].note === prefix + '1' && mine[1].note === prefix + '2' && mine[2].note === prefix + '3', 'observations were not synced in original order: ' + mine.map(function (o) { return o.note; }).join(','));
        const deviceIds = new Set(mine.map(function (o) { return o.deviceId; }));
        expect(deviceIds.size === 1, 'expected one device stream, got ' + deviceIds.size);
        expect(mine.map(function (o) { return o.clientSeq; }).join(',') === '1,2,3', 'clientSeq must be contiguous 1,2,3 on the new device, got ' + mine.map(function (o) { return o.clientSeq; }).join(','));
        return { notes: mine.map(function (o) { return o.note; }), deviceId: mine[0].deviceId, clientSeq: mine.map(function (o) { return o.clientSeq; }) };
      } finally { await context.close(); }
    }, 90000);

    await runCheck('UI-07', 'pending observation survives a page reload while writes are unreachable, then syncs once', async function () {
      const prefix = 'reload-' + RUN_ID + '-';
      const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
      const page = await openPage(context);
      try {
        await waitFor(async function () { return (await page.locator(tid('pending-count')).textContent()).trim() === '0'; }, 'pending-count=0 before reload test', 10000, 150);
        await context.route(/\/api\//, async function (route) {
          const req = route.request();
          if (req.method() === 'GET') await route.continue();
          else await route.abort();
        });
        await page.locator(tid('obs-temp')).fill('1010');
        await page.locator(tid('obs-cone')).fill('06');
        await page.locator(tid('obs-note')).fill(prefix + '1');
        await page.locator(tid('obs-submit')).click();
        await waitFor(async function () { return (await page.locator(tid('pending-count')).textContent()).trim() === '1'; }, 'pending-count=1 before reload', 8000, 120);
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.locator(tid('firing-select')).waitFor({ state: 'visible', timeout: 20000 });
        await waitFor(async function () { return (await page.locator(tid('pending-count')).textContent()).trim() === '1'; }, 'pending-count=1 after reload', 10000, 150);
        await context.unroute(/\/api\//);
        await waitFor(async function () { return (await page.locator(tid('pending-count')).textContent()).trim() === '0'; }, 'pending-count=0 after writes recover', 25000, 250);
        const after = await collectObservations();
        const mine = after.filter(function (o) { return o.note === prefix + '1'; });
        expect(mine.length === 1, 'expected the reloaded observation exactly once, got ' + mine.length);
        return { note: prefix + '1', clientSeq: mine[0].clientSeq, deviceId: mine[0].deviceId };
      } finally { await context.close(); }
    }, 90000);

    await runCheck('UI-08', 'mobile conflict banner appears with readable latest occupant and does not overwrite the slot', async function () {
      const s = await getState();
      const occupied = flatSlots(s).find(function (x) { return x.firingId === 'F1' && x.slot.pieceId !== null; });
      expect(occupied, 'no occupied slot in F1');
      const occupant = s.pieces.find(function (p) { return p.id === occupied.slot.pieceId; });
      const intruder = s.pieces.find(function (p) { return p.placed === null; });
      expect(occupant && intruder, 'fixture precondition missing');
      const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
      const page = await openPage(context);
      try {
        await page.locator(tid('firing-select')).selectOption('F1');
        await page.locator(tid('glaze-filter')).selectOption('all');
        await page.locator(tid('piece-' + intruder.id)).click();
        await page.locator(tid('slot-' + occupied.slot.id)).click();
        await page.locator(tid('confirm-placement')).click();
        const banner = page.locator(tid('conflict-banner'));
        await banner.waitFor({ state: 'visible', timeout: 10000 });
        const text = (await banner.textContent()) || '';
        expect(text.indexOf(occupant.name) !== -1 || text.indexOf(occupant.id) !== -1, 'conflict banner must name the current occupant (' + occupant.name + '), got: ' + text);
        expect(text.length >= 8, 'conflict banner text is too short to be a readable explanation: ' + text);
        expect(/[\u4e00-\u9fff]/.test(text), 'conflict banner must use readable Chinese text, got: ' + text);
        const after = await getState();
        expect(slotById(after, occupied.slot.id).slot.pieceId === occupant.id, 'conflict attempt overwrote the occupied slot');
        return { banner: text.trim(), occupant: occupant.id };
      } finally { await context.close(); }
    }, 60000);
  } finally {
    await browser.close().catch(function () {});
  }

  return writeReport(env, null);
}

function writeReport(env, extra) {
  killServerTree();
  const passed = checks.filter(function (c) { return c.status === 'pass'; }).length;
  const failed = checks.filter(function (c) { return c.status === 'fail'; }).length;
  const report = {
    schema: 'kilntag-verifier-report/1',
    label: args.label,
    target: TARGET,
    runId: RUN_ID,
    env: env,
    fatal: fatal,
    summary: { total: checks.length, passed: passed, failed: failed, exitCode: fatal || failed > 0 ? 1 : 0 },
    checks: checks,
    finishedAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  const lines = [];
  lines.push('KILNTAG verifier [' + args.label + '] target=' + TARGET);
  lines.push('runId=' + RUN_ID + ' checks=' + checks.length + ' passed=' + passed + ' failed=' + failed + ' fatal=' + String(fatal));
  for (const c of checks) lines.push((c.status === 'pass' ? 'PASS ' : 'FAIL ') + c.id + ' ' + c.title + (c.error ? ' :: ' + c.error : ''));
  fs.writeFileSync(path.join(OUT, 'summary.txt'), lines.join('\n') + '\n', 'utf8');
  process.stdout.write('\nSUMMARY total=' + checks.length + ' passed=' + passed + ' failed=' + failed + ' fatal=' + String(fatal) + ' report=' + path.join(OUT, 'report.json') + '\n');
  return fatal || failed > 0 ? 1 : 0;
}

main().then(function (code) {
  killServerTree();
  process.exit(code);
}).catch(function (err) {
  process.stderr.write('verifier crashed: ' + String(err && err.stack ? err.stack : err) + '\n');
  checks.push({ id: 'VERIFIER', title: 'verifier runtime', status: 'fail', error: String(err && err.message ? err.message : err) });
  process.exit(writeReport({ node: process.version, platform: process.platform }, null));
});
