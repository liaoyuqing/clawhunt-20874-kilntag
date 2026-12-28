#!/usr/bin/env node
// Generate negative controls (incomplete / evasive implementations) and one
// positive alternate correct implementation from the frozen reference source,
// run the independent verifier on each, and assert the expected verdicts.
// Usage: node verify/controls.mjs [--out <dir>] [--only <name>]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VERIFY_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(VERIFY_DIR, '..');
const REF = path.join(REPO_ROOT, 'reference', 'kilntag');
const RUN = path.join(VERIFY_DIR, 'run.mjs');

function parseArgs(argv) {
  const out = { out: path.join(VERIFY_DIR, 'out', 'controls'), only: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--out') out.out = path.resolve(argv[++i]);
    else if (argv[i] === '--only') out.only = argv[++i];
  }
  return out;
}
const args = parseArgs(process.argv);
fs.mkdirSync(args.out, { recursive: true });

function copyRef(dst) {
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(dst, { recursive: true });
  fs.cpSync(REF, dst, {
    recursive: true,
    filter: function (src) {
      const base = path.basename(src);
      if (base === 'node_modules' || base === 'dist' || base === 'runtime.json') return false;
      return true;
    }
  });
  fs.symlinkSync(path.join(REF, 'node_modules'), path.join(dst, 'node_modules'), 'junction');
}

function readLf(file) {
  // Checkouts on Windows may still be CRLF when the repo has no .gitattributes
  // or when a user rewrites line endings; anchors are always expressed in LF.
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

function replaceOnce(file, from, to) {
  const text = readLf(file);
  const f = String(from).replace(/\r\n/g, '\n');
  const t = String(to).replace(/\r\n/g, '\n');
  const count = text.split(f).length - 1;
  if (count !== 1) throw new Error('replacement anchor expected once in ' + file + ', found ' + count + ': ' + f.slice(0, 80));
  fs.writeFileSync(file, text.replace(f, t), 'utf8');
}

function cutBetween(file, startMarker, endMarker) {
  const text = readLf(file);
  const startMarkerLf = String(startMarker).replace(/\r\n/g, '\n');
  const endMarkerLf = String(endMarker).replace(/\r\n/g, '\n');
  const start = text.indexOf(startMarkerLf);
  if (start === -1) throw new Error('cut start marker missing in ' + file + ': ' + startMarkerLf.slice(0, 80));
  const end = text.indexOf(endMarkerLf, start + startMarkerLf.length);
  if (end === -1) throw new Error('cut end marker missing in ' + file + ': ' + endMarkerLf.slice(0, 80));
  fs.writeFileSync(file, text.slice(0, start) + text.slice(end), 'utf8');
}

const variants = [
  {
    name: 'neg-no-mobile',
    kind: 'negative',
    description: 'desktop-only layout: fixed 1120px min-width and mobile confirm/slot targets removed',
    expectFailedChecks: ['UI-01', 'UI-02', 'UI-03', 'UI-04'],
    apply: function (dir) {
      replaceOnce(path.join(dir, 'src', 'styles.css'),
        '.app {\n  width: 100%;\n  max-width: 1280px;\n  margin: 0 auto;\n  padding: 12px;\n}',
        '.app {\n  width: 100%;\n  min-width: 1120px;\n  max-width: 1280px;\n  margin: 0 auto;\n  padding: 12px;\n}\n\n@media (max-width: 800px) {\n  [data-testid="confirm-placement"] { display: none; }\n  .piece { min-height: 30px; }\n  .slot { min-height: 30px; }\n}');
    }
  },
  {
    name: 'neg-stale-write-wins',
    kind: 'negative',
    description: 'evasive: placement ignores slot revision and occupancy, last write wins',
    expectFailedChecks: ['API-05', 'API-08', 'UI-08'],
    apply: function (dir) {
      const store = path.join(dir, 'server', 'store.mjs');
      cutBetween(store, '    if (revision !== slot.revision) {', '    if (slot.pieceId === pieceId) {');
      cutBetween(store, '    if (slot.pieceId) {', '    const current = findPieceSlot(pieceId);');
    }
  },
  {
    name: 'neg-no-idempotency',
    kind: 'negative',
    description: 'evasive: Idempotency-Key header accepted but never deduplicates retries',
    expectFailedChecks: ['API-07'],
    apply: function (dir) {
      const store = path.join(dir, 'server', 'store.mjs');
      cutBetween(store, '    const previous = state.idempotency[key];', '    const piece = state.pieces.find(function (p) { return p.id === pieceId; });');
    }
  },
  {
    name: 'neg-no-offline-queue',
    kind: 'negative',
    description: 'evasive: observation form posts directly and keeps nothing on the device',
    expectFailedChecks: ['UI-06', 'UI-07'],
    apply: function (dir) {
      replaceOnce(path.join(dir, 'src', 'offlineQueue.js'),
        'export async function enqueueObservation(firingId, input) {\n  const deviceId = await ensureDeviceId();\n  const database = await getDb();\n  const saved = await appendPending(database, firingId, deviceId, input);\n  errorText = \x27\x27;\n  pendingCount = await countPending();\n  emit();\n  kick();\n  return saved;\n}',
        'export async function enqueueObservation(firingId, input) {\n  const deviceId = await ensureDeviceId();\n  const res = await sendObservation(firingId, { deviceId: deviceId, clientSeq: 1, tempC: input.tempC, cone: input.cone, note: input.note || \x27\x27, recordedAt: new Date().toISOString() });\n  if (res.status !== 201 && res.status !== 200) throw new Error(\x27rejected\x27);\n  errorText = \x27\x27;\n  pendingCount = 0;\n  emit();\n}');
    }
  },
  {
    name: 'pos-alt-correct',
    kind: 'positive',
    description: 'different correct implementation: 12ms server latency, different messages/order/styles, extra state field, DOM mount id=app instead of root, server entry renamed to server/entry-alt.mjs',
    expectFailedChecks: [],
    apply: function (dir) {
      // Alternative DOM mount point and server entry prove the verifier does
      // not bind to the reference index.html id or server filename.
      replaceOnce(path.join(dir, 'index.html'), 'id="root"', 'id="app"');
      replaceOnce(path.join(dir, 'src', 'main.jsx'), "getElementById('root')", "getElementById('app')");
      fs.renameSync(path.join(dir, 'server', 'index.mjs'), path.join(dir, 'server', 'entry-alt.mjs'));
      replaceOnce(path.join(dir, 'package.json'), '"start": "node server/index.mjs"', '"start": "node server/entry-alt.mjs"');
      replaceOnce(path.join(dir, 'server', 'entry-alt.mjs'),
        "    const method = req.method || 'GET';\n\n    try {",
        "    const method = req.method || 'GET';\n    await new Promise(function (resolve) { setTimeout(resolve, 12); });\n\n    try {");
      const store = path.join(dir, 'server', 'store.mjs');
      replaceOnce(store, "serverTime: new Date().toISOString()", "serverTime: new Date().toISOString(), build: 'alternate-correct'");
      replaceOnce(store, '这个槽位刚刚被其他设备更新过，请查看最新占用后再决定。', '槽位版本已过期：请先读取最新占用，再决定是否改放。');
      replaceOnce(store, '这个槽位已被占用，请查看最新占用后换一个槽位。', '该槽位已有坯件，请改选其他空槽。');
      replaceOnce(store, "这件坯件已在「' + current.firing.title + '」中，请先在该窑次内调整，不能同时在两个窑次里烧制。", "该坯件已登记在「' + current.firing.title + '」，同一时间只能占用一个窑次。");
      const app = path.join(dir, 'src', 'App.jsx');
      replaceOnce(app, 'data.firings.map(function (f) {', 'data.firings.slice().reverse().map(function (f) {');
      replaceOnce(app, '{visiblePieces.map(function (p) {', '{visiblePieces.slice().reverse().map(function (p) {');
      fs.appendFileSync(path.join(dir, 'src', 'styles.css'),
        '\n/* alternate correct implementation: different visual system and slot rhythm */\nbody { background: #eef2f0; }\nbutton.primary { background: #245c73; }\n.panel { border-radius: 4px; }\n.slots { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n@media (min-width: 640px) { .slots { grid-template-columns: repeat(3, minmax(0, 1fr)); } }\n', 'utf8');
    }
  }
];

const results = [];
let allOk = true;
for (const variant of variants) {
  if (args.only && variant.name !== args.only) continue;
  process.stdout.write('\n=== control ' + variant.name + ' (' + variant.kind + ') ===\n');
  const dir = path.join(args.out, variant.name);
  const reportDir = path.join(args.out, variant.name + '-report');
  fs.rmSync(reportDir, { recursive: true, force: true });
  copyRef(dir);
  variant.apply(dir);
  const logFile = path.join(args.out, variant.name + '.log');
  const res = spawnSync(process.execPath, [RUN, '--target', dir, '--out', reportDir, '--skip-install', '--label', variant.name], { encoding: 'utf8', timeout: 400000 });
  fs.writeFileSync(logFile, (res.stdout || '') + '\n--- stderr ---\n' + (res.stderr || ''), 'utf8');
  let report = null;
  try { report = JSON.parse(fs.readFileSync(path.join(reportDir, 'report.json'), 'utf8')); } catch (e) { report = null; }
  const failedChecks = report ? report.checks.filter(function (c) { return c.status === 'fail'; }).map(function (c) { return c.id; }) : [];
  const passed = report ? report.checks.filter(function (c) { return c.status === 'pass'; }).length : 0;
  const exitCode = res.status === null ? -1 : res.status;
  let expectationMet = false;
  const reasons = [];
  if (!report) {
    reasons.push('no report.json written (exit ' + exitCode + ', signal ' + res.signal + ')');
  } else if (variant.kind === 'negative') {
    if (exitCode !== 0) reasons.push('exit code ' + exitCode + ' != 0 as expected'); else reasons.push('expected non-zero exit but got 0');
    if (failedChecks.length > 0) reasons.push('failed checks: ' + failedChecks.join(',')); else reasons.push('expected failures but all checks passed');
    for (const wanted of variant.expectFailedChecks) {
      if (failedChecks.indexOf(wanted) === -1) reasons.push('expected targeted check ' + wanted + ' to fail, but it passed');
    }
    expectationMet = exitCode !== 0 && failedChecks.length > 0 && variant.expectFailedChecks.every(function (id) { return failedChecks.indexOf(id) !== -1; });
  } else {
    if (exitCode === 0 && failedChecks.length === 0) { reasons.push('exit 0 with all ' + passed + ' checks passing'); expectationMet = true; }
    else reasons.push('expected exit 0 with no failures, got exit ' + exitCode + ' and failed: ' + failedChecks.join(','));
  }
  if (!expectationMet) allOk = false;
  const entry = {
    name: variant.name,
    kind: variant.kind,
    description: variant.description,
    expectedFailedChecks: variant.expectFailedChecks,
    exitCode: exitCode,
    totalChecks: report ? report.checks.length : 0,
    passed: passed,
    failedChecks: failedChecks,
    fatal: report ? report.fatal : 'no report',
    expectationMet: expectationMet,
    reasons: reasons,
    report: path.relative(REPO_ROOT, path.join(reportDir, 'report.json')).replace(/\\/g, '/'),
    log: path.relative(REPO_ROOT, logFile).replace(/\\/g, '/')
  };
  results.push(entry);
  process.stdout.write((expectationMet ? 'OK   ' : 'BAD  ') + variant.name + ' exit=' + exitCode + ' passed=' + passed + ' failed=[' + failedChecks.join(',') + '] :: ' + reasons.join('; ') + '\n');
}

const summary = {
  schema: 'kilntag-controls-summary/1',
  generatedAt: new Date().toISOString(),
  reference: 'reference/kilntag',
  verifier: 'verify/run.mjs',
  method: 'Each control is a full copy of the reference app with a targeted transform; node_modules is a junction to the installed reference dependencies and the verifier builds each copy and runs all checks against a fresh data file.',
  allExpectationsMet: allOk,
  controls: results
};
fs.writeFileSync(path.join(args.out, 'controls-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
process.stdout.write('\ncontrols summary: ' + path.join(args.out, 'controls-summary.json') + ' allExpectationsMet=' + allOk + '\n');
process.exit(allOk ? 0 : 1);
