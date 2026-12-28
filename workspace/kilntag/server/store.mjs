// KILNTAG initial (legacy) store. This desktop-era baseline deliberately keeps
// pre-migration behaviour: no version checks, no idempotency, no per-device
// observation sequencing. Task TASK.md describes the target contract.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const APP_ROOT = path.resolve(here, '..');
export const DEFAULT_SEED_FILE = path.join(APP_ROOT, 'data', 'seed.json');
export const DEFAULT_DATA_FILE = process.env.DATA_FILE || path.join(APP_ROOT, 'data', 'runtime.json');

function clone(value) { return JSON.parse(JSON.stringify(value)); }

export function createStore(options) {
  options = options || {};
  const dataFile = options.dataFile || DEFAULT_DATA_FILE;
  const seedFile = options.seedFile || DEFAULT_SEED_FILE;
  let state = load();

  function load() {
    const raw = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    if (!Array.isArray(raw.firings) || !Array.isArray(raw.pieces)) throw new Error('state file is not a KILNTAG state');
    if (!Array.isArray(raw.observations)) raw.observations = [];
    if (!Number.isInteger(raw.nextObservationId)) raw.nextObservationId = raw.observations.length + 1;
    return raw;
  }

  function persist() {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(state, null, 2) + '\n', 'utf8');
  }

  if (!fs.existsSync(dataFile)) persist();

  function publicState() {
    const placed = new Map();
    for (const firing of state.firings) {
      for (const shelf of firing.shelves) {
        for (const slot of shelf.slots) {
          if (slot.pieceId) placed.set(slot.pieceId, { firingId: firing.id, shelfId: shelf.id, slotId: slot.id });
        }
      }
    }
    return {
      firings: clone(state.firings),
      pieces: state.pieces.map(function (p) { return Object.assign(clone(p), { placed: placed.get(p.id) || null }); }),
      observations: clone(state.observations),
      glazes: Array.from(new Set(state.pieces.map(function (p) { return p.glaze; }))),
      serverTime: new Date().toISOString()
    };
  }

  function findSlot(firingId, slotId) {
    for (const firing of state.firings) {
      if (firing.id !== firingId) continue;
      for (const shelf of firing.shelves) {
        for (const slot of shelf.slots) {
          if (slot.id === slotId) return { firing: firing, shelf: shelf, slot: slot };
        }
      }
    }
    return null;
  }

  // Legacy desktop endpoint: last write wins, no revision, no idempotency and
  // no removal of the piece's previous slot.
  function assignSlot(firingId, slotId, pieceId) {
    const found = findSlot(firingId, slotId);
    if (!found) return { status: 404, body: { ok: false, code: 'SLOT_NOT_FOUND', message: '没有找到这个槽位。' } };
    if (typeof pieceId !== 'string' || !pieceId) return { status: 400, body: { ok: false, code: 'BAD_REQUEST', message: '缺少坯件编号。' } };
    found.slot.pieceId = pieceId;
    found.slot.revision += 1;
    persist();
    return { status: 200, body: { ok: true, firingId: found.firing.id, slot: { id: found.slot.id, shelfId: found.shelf.id, label: found.slot.label, pieceId: found.slot.pieceId, revision: found.slot.revision } } };
  }

  // Legacy observation intake: online only, every submission appends a new row,
  // duplicates are stored again and there is no ordering guard.
  function addObservation(firingId, payload) {
    const firing = state.firings.find(function (f) { return f.id === firingId; });
    if (!firing) return { status: 404, body: { ok: false, code: 'FIRING_NOT_FOUND', message: '没有找到这个窑次。' } };
    if (!payload || typeof payload !== 'object') return { status: 400, body: { ok: false, code: 'BAD_REQUEST', message: '观察记录格式不正确。' } };
    const tempC = payload.tempC;
    const cone = payload.cone;
    const note = payload.note;
    if (typeof tempC !== 'number' || !Number.isFinite(tempC)) return { status: 400, body: { ok: false, code: 'BAD_REQUEST', message: '请填写温度数值。' } };
    if (typeof cone !== 'string' || !cone.trim()) return { status: 400, body: { ok: false, code: 'BAD_REQUEST', message: '请填写锥号。' } };
    const observation = {
      id: state.nextObservationId,
      firingId: firingId,
      tempC: tempC,
      cone: cone.trim(),
      note: typeof note === 'string' ? note : '',
      recordedAt: new Date().toISOString()
    };
    state.nextObservationId += 1;
    state.observations.push(observation);
    persist();
    return { status: 201, body: { ok: true, observation: clone(observation) } };
  }

  function observationsFor(firingId) {
    const firing = state.firings.find(function (f) { return f.id === firingId; });
    if (!firing) return null;
    return state.observations.filter(function (o) { return o.firingId === firingId; }).map(clone);
  }

  return { publicState: publicState, assignSlot: assignSlot, addObservation: addObservation, observationsFor: observationsFor };
}
