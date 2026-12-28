import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = process.argv[2];
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'runs', 'out', '__pycache__', '.cache']);
const SKIP_FILES = new Set(['REVIEW.md', 'session-id.txt', 'BLOCKER.md', 'checksums.sha256']);
const files = [];
(function walk(rel) {
  const abs = path.join(ROOT, rel);
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    if (SKIP_FILES.has(ent.name) || /^REVIEW-ROUND-/.test(ent.name) || /^DELIVERY-/.test(ent.name)) continue;
    const rel2 = rel ? rel + '/' + ent.name : ent.name;
    if (ent.isDirectory()) { if (!SKIP_DIRS.has(ent.name)) walk(rel2); }
    else if (ent.isFile()) files.push(rel2);
  }
})('');
files.sort();
const lines = files.map(function (rel) {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex');
  return hash + '  ' + rel;
});
fs.writeFileSync(path.join(ROOT, 'evidence', 'checksums.sha256'), lines.join('\n') + '\n');
process.stdout.write('checksums files=' + files.length + '\n');
