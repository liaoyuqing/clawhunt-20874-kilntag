#!/usr/bin/env node
// Checks that the four required deliverables plus provenance/license files exist
// and that the two seed copies and lock dependency ranges agree.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const required = [
  'TASK.md', 'README.md', 'LICENSE.md', 'PROVENANCE.md', 'THIRD_PARTY.md',
  'workspace/kilntag/package.json', 'workspace/kilntag/package-lock.json', 'workspace/kilntag/data/seed.json',
  'workspace/kilntag/src/App.jsx', 'workspace/kilntag/server/index.mjs', 'workspace/kilntag/tests/legacy.test.mjs',
  'reference/kilntag/package.json', 'reference/kilntag/package-lock.json', 'reference/kilntag/data/seed.json',
  'reference/kilntag/src/App.jsx', 'reference/kilntag/src/offlineQueue.js', 'reference/kilntag/server/index.mjs',
  'reference/kilntag/server/store.mjs', 'reference/kilntag/tests/api.test.mjs',
  'verify/run.mjs', 'verify/controls.mjs', 'verify/stability.mjs', 'verify/RUBRIC.md', 'verify/README.md', 'verify/REVIEW-AC3.md',
  'evidence/reference-report.json', 'evidence/initial-report.json', 'evidence/controls-summary.json'
];
const missing = required.filter(function (rel) { return !fs.existsSync(path.join(ROOT, rel)); });
function sha(rel) { return crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex'); }
function countFiles(rel, skip) {
  let n = 0;
  (function walk(p) {
    for (const ent of fs.readdirSync(p, { withFileTypes: true })) {
      if (skip && skip.has(ent.name)) continue;
      const f = path.join(p, ent.name);
      if (ent.isDirectory()) walk(f); else if (ent.isFile()) n++;
    }
  })(path.join(ROOT, rel));
  return n;
}
const seedWorkspace = sha('workspace/kilntag/data/seed.json');
const seedReference = sha('reference/kilntag/data/seed.json');
const lockWorkspace = JSON.parse(fs.readFileSync(path.join(ROOT, 'workspace/kilntag/package-lock.json'), 'utf8'));
const lockReference = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference/kilntag/package-lock.json'), 'utf8'));
const rootDeps = function (lock) { return JSON.stringify({ dependencies: lock.packages[''].dependencies, devDependencies: lock.packages[''].devDependencies }); };
const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'workspace/kilntag/data/seed.json'), 'utf8'));
const result = {
  schema: 'kilntag-package-check/1',
  checkedAt: new Date().toISOString(),
  requiredCount: required.length,
  missing: missing,
  deliverables: {
    task: fs.existsSync(path.join(ROOT, 'TASK.md')) ? fs.statSync(path.join(ROOT, 'TASK.md')).size : 0,
    workspaceFiles: countFiles('workspace/kilntag', new Set(['node_modules', 'dist'])),
    referenceFiles: countFiles('reference/kilntag', new Set(['node_modules', 'dist'])),
    verifyFiles: countFiles('verify', new Set(['node_modules', 'out'])),
    thirdPartyLicenseDirs: fs.existsSync(path.join(ROOT, 'THIRD_PARTY')) ? fs.readdirSync(path.join(ROOT, 'THIRD_PARTY')).length : 0
  },
  seed: {
    sha256Workspace: seedWorkspace,
    sha256Reference: seedReference,
    identical: seedWorkspace === seedReference,
    firings: seed.firings.length,
    slots: seed.firings.reduce(function (n, f) { return n + f.shelves.reduce(function (m, s) { return m + s.slots.length; }, 0); }, 0),
    pieces: seed.pieces.length,
    glazes: Array.from(new Set(seed.pieces.map(function (p) { return p.glaze; }))).length,
    preplaced: seed.firings.reduce(function (n, f) { return n + f.shelves.reduce(function (m, s) { return m + s.slots.filter(function (sl) { return sl.pieceId; }).length; }, 0); }, 0)
  },
  locks: {
    workspaceLockfileVersion: lockWorkspace.lockfileVersion,
    referenceLockfileVersion: lockReference.lockfileVersion,
    identicalDirectRanges: rootDeps(lockWorkspace) === rootDeps(lockReference),
    verifyLockfileVersion: JSON.parse(fs.readFileSync(path.join(ROOT, 'verify/package-lock.json'), 'utf8')).lockfileVersion
  }
};
result.ok = missing.length === 0 && result.seed.identical && result.locks.identicalDirectRanges;
process.stdout.write(JSON.stringify(result, null, 2) + '\n');
process.exit(result.ok ? 0 : 1);
