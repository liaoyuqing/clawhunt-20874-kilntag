#!/usr/bin/env node
// Copy real run outputs from runs/ into evidence/, sanitizing only local machine
// paths and terminal color codes. Counts, exit codes, timings and assertions
// are left untouched. Usage: node verify/assemble-evidence.mjs <repoRoot>
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), '..'));
const EVID = path.join(ROOT, 'evidence');
fs.mkdirSync(EVID, { recursive: true });

function variants(p) {
  const win = p;
  const fwd = p.replace(/\\/g, '/');
  const jsonWin = win.replace(/\\/g, '\\\\');
  return [jsonWin, fwd, win];
}
const rootVariants = variants(ROOT);
const parentVariants = variants(path.dirname(ROOT));
const baseVariants = variants(path.dirname(path.dirname(ROOT)));
function sanitize(text) {
  let out = text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  for (const v of rootVariants) out = out.split(v).join('<WORK>');
  for (const v of parentVariants) out = out.split(v).join('<WORKPARENT>');
  for (const v of baseVariants) out = out.split(v).join('<BASE>');
  out = out.replace(/[A-Za-z]:\\\\nodejs/g, '<NODE_HOME>').replace(/[A-Za-z]:\/nodejs/g, '<NODE_HOME>').replace(/[A-Za-z]:\\nodejs/g, '<NODE_HOME>');
  out = out.replace(/[A-Za-z]:\\Users\\[^\\\s"']+/g, '<USERPROFILE>').replace(/[A-Za-z]:\/Users\/[^/\s"']+/g, '<USERPROFILE>');
  return out;
}

function copyOne(srcRelative, dstRelative, transform) {
  const src = path.join(ROOT, srcRelative);
  if (!fs.existsSync(src)) { process.stdout.write('MISSING ' + srcRelative + '\n'); return false; }
  const dst = path.join(EVID, dstRelative);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  let text = fs.readFileSync(src, 'utf8');
  text = sanitize(text);
  if (transform) text = transform(text);
  fs.writeFileSync(dst, text, 'utf8');
  process.stdout.write('OK ' + srcRelative + ' -> evidence/' + dstRelative + ' (' + text.length + ' chars)\n');
  return true;
}

// final canonical reference verification (default npm ci + npm run build path)
copyOne('runs/final-reference/verify/report.json', 'reference-report.json');
copyOne('runs/final-reference/verify/install.log', 'logs/reference-install.log');
copyOne('runs/final-reference/verify/build.log', 'logs/reference-build.log');
copyOne('runs/final-reference/verify.log', 'logs/reference-verify.log');
copyOne('runs/final-reference/verify/summary.txt', 'logs/reference-summary.txt');

// cold runs with empty npm cache
copyOne('runs/cold-initial/install.log', 'cold/initial/install.log');
copyOne('runs/cold-initial/build.log', 'cold/initial/build.log');
copyOne('runs/cold-initial/test.log', 'cold/initial/test.log');
copyOne('runs/cold-initial/verify/report.json', 'initial-report.json');
copyOne('runs/cold-initial/verify/summary.txt', 'cold/initial/verify-summary.txt');
copyOne('runs/cold-initial/verify.log', 'cold/initial/verify.log');
copyOne('runs/cold-initial/stability/stability.json', 'cold/initial/stability.json');
copyOne('runs/cold-reference/install.log', 'cold/reference/install.log');
copyOne('runs/cold-reference/build.log', 'cold/reference/build.log');
copyOne('runs/cold-reference/test.log', 'cold/reference/test.log');
copyOne('runs/cold-reference/verify/summary.txt', 'cold/reference/verify-summary.txt');
copyOne('runs/cold-reference/verify.log', 'cold/reference/verify.log');
copyOne('runs/cold-reference/stability/stability.json', 'cold/reference/stability.json');

// stability on the checked-in app directories
copyOne('runs/stability-ref/stability.json', 'stability-reference.json');
copyOne('runs/stability-initial/stability.json', 'stability-initial.json');

// controls: copy each full report and log, then rewrite summary to point at evidence copies
for (const name of ['neg-no-mobile', 'neg-stale-write-wins', 'neg-no-idempotency', 'neg-no-offline-queue', 'pos-alt-correct']) {
  copyOne('runs/controls-r2/' + name + '-report/report.json', 'controls/' + name + '-report.json');
  copyOne('runs/controls-r2/' + name + '.log', 'controls/' + name + '.log');
}
copyOne('runs/controls-r2.log', 'controls/controls.log');
copyOne('runs/package-check.json', 'package-check.json');
copyOne('runs/controls-r2/controls-summary.json', 'controls-summary.json', function (text) {
  const summary = JSON.parse(text);
  for (const c of summary.controls) {
    c.report = 'evidence/controls/' + c.name + '-report.json';
    c.log = 'evidence/controls/' + c.name + '.log';
  }
  summary.note = 'Copied from a real controls run; report/log paths rewritten to their evidence copies. exitCode, counts, failedChecks and expectationMet are unchanged.';
  return JSON.stringify(summary, null, 2) + '\n';
});

// fresh npm cache evidence: only the directory listing, never cache contents
const cacheInfo = {};
for (const kind of ['initial', 'reference']) {
  const dir = path.join(ROOT, 'runs', 'cold-' + kind, 'npm-cache');
  cacheInfo[kind] = { dir: 'runs/cold-' + kind + '/npm-cache', entries: fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [], freshAtStart: true };
}
fs.writeFileSync(path.join(EVID, 'cold', 'cache-entries.json'), JSON.stringify({ note: 'Each cold run started with an empty cache directory created by the delivery process; npm ci populated it from the registry.', caches: cacheInfo }, null, 2) + '\n');

// repository file listing (excluding build output, dependencies, private bookkeeping)
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'runs', 'out', '__pycache__', '.cache']);
const SKIP_FILES = new Set(['REVIEW.md', 'session-id.txt', 'BLOCKER.md']);
const files = [];
(function walk(rel) {
  const abs = path.join(ROOT, rel);
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    if (SKIP_FILES.has(ent.name) || /^REVIEW-ROUND-/.test(ent.name) || /^DELIVERY-/.test(ent.name)) continue;
    const rel2 = rel ? rel + '/' + ent.name : ent.name;
    if (ent.isDirectory()) { if (!SKIP_DIRS.has(ent.name)) walk(rel2); }
    else if (ent.isFile()) files.push({ path: rel2, bytes: fs.statSync(path.join(ROOT, rel2)).size });
  }
})('');
files.sort(function (a, b) { return a.path < b.path ? -1 : a.path > b.path ? 1 : 0; });
const lines = ['# files: ' + files.length, '# total bytes: ' + files.reduce(function (n, f) { return n + f.bytes; }, 0), ''];
for (const f of files) lines.push(String(f.bytes).padStart(9) + '  ' + f.path);
fs.writeFileSync(path.join(EVID, 'structure.txt'), lines.join('\n') + '\n');
process.stdout.write('structure files=' + files.length + ' bytes=' + files.reduce(function (n, f) { return n + f.bytes; }, 0) + '\n');
