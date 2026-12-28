import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const sources = [
  { lock: path.join(root, 'reference', 'kilntag', 'package-lock.json'), modules: path.join(root, 'reference', 'kilntag', 'node_modules'), usedIn: 'workspace + reference (app)' },
  { lock: path.join(root, 'verify', 'package-lock.json'), modules: path.join(root, 'verify', 'node_modules'), usedIn: 'verify (tooling)' }
];

const packages = new Map();
function walkModules(dir, depth) {
  if (depth > 4 || !fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const full = path.join(dir, ent.name);
    if (ent.name === '.bin') continue;
    if (ent.name.startsWith('@')) { walkModules(full, depth); continue; }
    const pj = path.join(full, 'package.json');
    if (fs.existsSync(pj)) {
      try {
        const p = JSON.parse(fs.readFileSync(pj, 'utf8'));
        if (p.name && p.version) packages.set(p.name + '@' + p.version, { name: p.name, version: p.version, license: p.license || (p.licenses && p.licenses.map(function (l) { return l.type; }).join(' OR ')) || 'UNKNOWN', repository: p.repository && (p.repository.url || p.repository) || '', dir: full, homepage: p.homepage || '' });
      } catch (e) {}
    }
    const nested = path.join(full, 'node_modules');
    if (fs.existsSync(nested)) walkModules(nested, depth + 1);
  }
}

const needed = new Map();
for (const s of sources) {
  const lock = JSON.parse(fs.readFileSync(s.lock, 'utf8'));
  for (const key of Object.keys(lock.packages || {})) {
    if (!key) continue;
    const entry = lock.packages[key];
    if (!entry.version) continue;
    const name = entry.name || key.split('node_modules/').pop();
    const id = name + '@' + entry.version;
    if (!needed.has(id)) needed.set(id, { name: name, version: entry.version, usedIn: [], license: entry.license || '' });
    if (entry.license && !needed.get(id).license) needed.get(id).license = entry.license;
    if (!needed.get(id).usedIn.includes(s.usedIn)) needed.get(id).usedIn.push(s.usedIn);
  }
  walkModules(s.modules, 0);
}

const licenseRoot = path.join(root, 'THIRD_PARTY');
fs.rmSync(licenseRoot, { recursive: true, force: true });
fs.mkdirSync(licenseRoot, { recursive: true });
fs.mkdirSync(path.join(root, 'evidence'), { recursive: true });

const rows = [];
const missingLicenseText = [];
for (const id of Array.from(needed.keys()).sort()) {
  const info = packages.get(id) || { name: needed.get(id).name, version: needed.get(id).version, license: needed.get(id).license || 'UNKNOWN', repository: '', dir: '', homepage: '' };
  const safe = id.replace(/\//g, '__');
  const dst = path.join(licenseRoot, safe);
  let licenseFile = null;
  for (const cand of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'COPYING', 'LICENSE-MIT']) {
    const f = info.dir ? path.join(info.dir, cand) : '';
    if (f && fs.existsSync(f) && fs.statSync(f).isFile()) {
      fs.mkdirSync(dst, { recursive: true });
      fs.copyFileSync(f, path.join(dst, 'LICENSE'));
      licenseFile = 'THIRD_PARTY/' + safe + '/LICENSE';
      break;
    }
  }
  if (!licenseFile) missingLicenseText.push(id);
  const repo = String(info.repository || '').replace(/^git\+/, '').replace(/\.git$/, '') || ('https://www.npmjs.com/package/' + info.name);
  const reg = 'https://registry.npmjs.org/' + info.name + '/' + info.version;
  rows.push({ id: id, name: info.name, version: info.version, license: info.license, repository: repo, registry: reg, usedIn: needed.get(id).usedIn.join('; '), licenseFile: licenseFile || '' });
}
fs.writeFileSync(path.join(root, 'evidence', 'third-party-inventory.json'), JSON.stringify({ generatedAt: new Date().toISOString(), node: process.version, packages: rows }, null, 2) + '\n');
const md = [];
md.push('# THIRD_PARTY · 第三方依赖与许可证清单');
md.push('');
md.push('本仓库的原创代码与文档（见 LICENSE.md）之外，构建/运行/验收使用了下列开源 npm 包。版本由 workspace/kilntag/package-lock.json、reference/kilntag/package-lock.json 与 verify/package-lock.json 精确锁定；下表由 evidence/third-party-inventory.json 的同一清单生成，能找到的许可证原文逐包复制在 THIRD_PARTY/<name>@<version>/LICENSE，未改一字。');
md.push('');
md.push('- 运行时与构建：React 19、React DOM 19、Vite 7、@vitejs/plugin-react 及其传递依赖（仅在 npm ci / npm run build 时需要网络，应用运行时不访问外网）。');
md.push('- 验收工具：Playwright 1.66.1 与 Playwright Core（仅 verify/ 使用；Chromium 浏览器二进制由 npx playwright install chromium 从微软官方分发获取，不在仓库内）。');
md.push('- 没有使用任何付费素材、闭源 SDK、CDN 字体、真实业务数据或需要署名以外的附加条款；未复制任何第三方源码进原创代码。');
md.push('');
md.push('| 包 | 版本 | 许可证 | 来源 | 用途 | 许可证原文 |');
md.push('| --- | --- | --- | --- | --- | --- |');
for (const r of rows) md.push('| ' + r.name + ' | ' + r.version + ' | ' + r.license + ' | ' + r.registry + ' | ' + r.usedIn + ' | ' + (r.licenseFile || 'package.json 声明') + ' |');
md.push('');
md.push('共 ' + rows.length + ' 个包；其中 ' + rows.filter(function (r) { return r.licenseFile; }).length + ' 个随附许可证原文，' + missingLicenseText.length + ' 个未随包分发独立许可证文件（以各包 package.json 的 license 字段与 npm registry 元数据为准）：' + (missingLicenseText.join(', ') || '无') + '。');
md.push('');
fs.writeFileSync(path.join(root, 'THIRD_PARTY.md'), md.join('\n') + '\n');
process.stdout.write('inventory packages=' + rows.length + ' withLicenseText=' + rows.filter(function (r) { return r.licenseFile; }).length + ' missing=' + missingLicenseText.length + '\n');
process.stdout.write('licenses: ' + Array.from(new Set(rows.map(function (r) { return r.license; }))).join(' | ') + '\n');
