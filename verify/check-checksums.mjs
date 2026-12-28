#!/usr/bin/env node
// Verify evidence/checksums.sha256 against the files on disk. Text files are
// compared after normalizing CRLF to LF so the check is independent of how the
// clone happened to materialize line endings; binary files (with a NUL byte)
// are hashed as-is. Reports missing files and mismatches; exit 0 only when
// both are zero. Usage: node verify/check-checksums.mjs [repoRoot]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const MANIFEST = path.join(ROOT, 'evidence', 'checksums.sha256');
const lines = fs.readFileSync(MANIFEST, 'utf8').replace(/\r\n/g, '\n').trim().split('\n').filter(Boolean);
const missing = [];
const mismatch = [];
let ok = 0;
for (const line of lines) {
  const m = /^([0-9a-f]{64})  (.+)$/.exec(line);
  if (!m) { mismatch.push(line); continue; }
  const expected = m[1];
  const rel = m[2];
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { missing.push(rel); continue; }
  let buf = fs.readFileSync(file);
  if (buf.indexOf(0) === -1) {
    const text = buf.toString('utf8').replace(/\r\n/g, '\n');
    buf = Buffer.from(text, 'utf8');
  }
  const actual = crypto.createHash('sha256').update(buf).digest('hex');
  if (actual === expected) ok += 1; else mismatch.push(rel + ' expected ' + expected.slice(0, 12) + ' actual ' + actual.slice(0, 12));
}
process.stdout.write('checksums checked=' + lines.length + ' ok=' + ok + ' missing=' + missing.length + ' mismatch=' + mismatch.length + '\n');
if (missing.length) process.stdout.write('MISSING:\n' + missing.map(function (f) { return '  ' + f; }).join('\n') + '\n');
if (mismatch.length) process.stdout.write('MISMATCH:\n' + mismatch.map(function (f) { return '  ' + f; }).join('\n') + '\n');
process.exit(missing.length === 0 && mismatch.length === 0 ? 0 : 1);
