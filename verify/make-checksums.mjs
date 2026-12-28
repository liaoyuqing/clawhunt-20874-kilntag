#!/usr/bin/env node
// Regenerate evidence/checksums.sha256 from the files that are actually in the
// git index (= will be in the repository). Text files are hashed after
// normalizing CRLF to LF, which is exactly what git stores for this repo
// (.gitattributes: * text=auto eol=lf); binary files are hashed as-is.
// Run after "git add -A" so new files are staged.
// Usage: node verify/make-checksums.mjs <repoRoot>
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const MANIFEST = 'evidence/checksums.sha256';
const raw = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
const files = raw.split('\0').filter(Boolean).filter(function (rel) { return rel !== MANIFEST; }).sort();
const missing = files.filter(function (rel) { return !fs.existsSync(path.join(ROOT, rel)); });
if (missing.length) {
  process.stderr.write('tracked files missing from working tree:\n' + missing.map(function (f) { return '  ' + f; }).join('\n') + '\n');
  process.exit(1);
}
const lines = files.map(function (rel) {
  let buf = fs.readFileSync(path.join(ROOT, rel));
  if (buf.indexOf(0) === -1) buf = Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  return hash + '  ' + rel;
});
const out = path.join(ROOT, MANIFEST);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, lines.join('\n') + '\n', 'utf8');
process.stdout.write('checksums listed=' + files.length + ' (git-tracked files excluding ' + MANIFEST + '), text files LF-normalized\n');
