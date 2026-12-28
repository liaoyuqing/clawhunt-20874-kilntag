import fs from 'node:fs';
import path from 'node:path';
const [src, dst] = process.argv.slice(2);
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.cpSync(src, dst, { recursive: true, filter: function (s) { const b = path.basename(s); return b !== 'node_modules' && b !== 'dist' && b !== 'runtime.json'; } });
process.stdout.write('copied ' + src + ' -> ' + dst + '\n');
