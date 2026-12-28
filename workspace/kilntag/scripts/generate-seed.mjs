// Deterministic synthetic seed generator for KILNTAG.
// All names, firings, pieces and observations below are fictional and authored
// for this exercise. No real customer, kiln or production data is used.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '..', 'data');

export const GLAZES = ['月白釉', '青灰釉', '柿红釉', '乌金釉', '草木灰釉'];
export const FORMS = ['茶杯', '马克杯', '小花器', '浅盘', '香插', '盖碗'];
export const SIZES = ['小', '中', '大'];

export function buildSeed() {
  const firingDefs = [
    { id: 'F1', title: '霜降夜窑 · 素烧', date: '2026-10-23', status: '装窑中' },
    { id: 'F2', title: '立冬釉烧 · 还原', date: '2026-11-07', status: '装窑中' },
    { id: 'F3', title: '小雪试片窑', date: '2026-11-22', status: '装窑中' }
  ];
  const firings = firingDefs.map(function (def) {
    const shelves = ['A', 'B'].map(function (letter) {
      const slots = [1, 2, 3].map(function (n) {
        return { id: def.id + '-' + letter + n, label: letter + '-' + n, pieceId: null, revision: 0 };
      });
      return { id: def.id + '-' + letter, name: letter === 'A' ? '上层棚板' : '下层棚板', slots: slots };
    });
    return { id: def.id, title: def.title, date: def.date, status: def.status, shelves: shelves };
  });
  const placed = {
    'P01': ['F1', 'F1-A1'], 'P02': ['F2', 'F2-A1'], 'P03': ['F3', 'F3-A1']
  };
  const pieces = [];
  for (let i = 1; i <= 42; i++) {
    const nn = String(i).padStart(2, '0');
    const glaze = GLAZES[(i - 1) % GLAZES.length];
    const form = FORMS[(i - 1) % FORMS.length];
    const size = SIZES[(i - 1) % SIZES.length];
    pieces.push({ id: 'P' + nn, name: glaze + form + ' ' + nn, glaze: glaze, form: form, size: size });
  }
  Object.keys(placed).forEach(function (pieceId) {
    const target = placed[pieceId];
    const firing = firings.find(function (f) { return f.id === target[0]; });
    let found = null;
    firing.shelves.forEach(function (shelf) {
      shelf.slots.forEach(function (slot) { if (slot.id === target[1]) found = slot; });
    });
    if (!found) throw new Error('seed placement target missing: ' + target[1]);
    found.pieceId = pieceId;
    found.revision = 1;
  });
  const observations = [
    { id: 1, firingId: 'F1', deviceId: 'seed-device', clientSeq: 1, tempC: 980, cone: '06', note: '棚板预热稳定，记录一次', recordedAt: '2026-10-23T10:05:00.000Z', receivedAt: '2026-10-23T10:05:01.000Z' },
    { id: 2, firingId: 'F1', deviceId: 'seed-device', clientSeq: 2, tempC: 1180, cone: '08', note: '保温阶段，按计划继续观察', recordedAt: '2026-10-23T11:20:00.000Z', receivedAt: '2026-10-23T11:20:02.000Z' }
  ];
  return {
    generatedBy: 'scripts/generate-seed.mjs',
    scenario: 'kilntag-synthetic-v1',
    firings: firings,
    pieces: pieces,
    observations: observations,
    nextObservationId: 3,
    idempotency: {}
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  fs.mkdirSync(outDir, { recursive: true });
  const seed = buildSeed();
  fs.writeFileSync(path.join(outDir, 'seed.json'), JSON.stringify(seed, null, 2) + '\n');
  process.stdout.write('seed written: ' + seed.firings.length + ' firings, ' + seed.pieces.length + ' pieces\n');
}
