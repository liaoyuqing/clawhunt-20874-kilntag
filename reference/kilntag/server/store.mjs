// KILNTAG reference store: single-writer state machine for placement and
// offline observation ingest. All checks happen synchronously before any
// mutation, so concurrent HTTP requests are serialized by the Node event loop.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const APP_ROOT = path.resolve(here, '..');
export const DEFAULT_SEED_FILE = path.join(APP_ROOT, 'data', 'seed.json');
export const DEFAULT_DATA_FILE = process.env.DATA_FILE || path.join(APP_ROOT, 'data', 'runtime.json');

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function fail(status, code, message, extra) {
  return { status: status, body: Object.assign({ ok: false, code: code, message: message }, extra || {}) };
}

export function createStore(options) {
  options = options || {};
  const dataFile = options.dataFile || DEFAULT_DATA_FILE;
  const seedFile = options.seedFile || DEFAULT_SEED_FILE;
  let state = load();

  function load() {
    let raw;
    if (fs.existsSync(dataFile)) {
      raw = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    } else {
      raw = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    }
    if (!Array.isArray(raw.firings) || !Array.isArray(raw.pieces)) throw new Error('state file is not a KILNTAG state');
    if (!Array.isArray(raw.observations)) raw.observations = [];
    if (!raw.idempotency || typeof raw.idempotency !== 'object') raw.idempotency = {};
    if (!Number.isInteger(raw.nextObservationId)) raw.nextObservationId = raw.observations.length + 1;
    return raw;
  }

  function persist() {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    const tmp = dataFile + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, dataFile);
  }

  if (!fs.existsSync(dataFile)) persist();

  function placedMap() {
    const map = new Map();
    for (const firing of state.firings) {
      for (const shelf of firing.shelves) {
        for (const slot of shelf.slots) {
          if (slot.pieceId) map.set(slot.pieceId, { firingId: firing.id, shelfId: shelf.id, slotId: slot.id });
        }
      }
    }
    return map;
  }

  function slotView(firing, shelf, slot) {
    return { firingId: firing.id, shelfId: shelf.id, slotId: slot.id, label: slot.label, pieceId: slot.pieceId, revision: slot.revision };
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

  function findPieceSlot(pieceId) {
    for (const firing of state.firings) {
      for (const shelf of firing.shelves) {
        for (const slot of shelf.slots) {
          if (slot.pieceId === pieceId) return { firing: firing, shelf: shelf, slot: slot };
        }
      }
    }
    return null;
  }

  function publicState() {
    const placed = placedMap();
    return {
      firings: clone(state.firings),
      pieces: state.pieces.map(function (p) {
        return Object.assign(clone(p), { placed: placed.get(p.id) || null });
      }),
      observations: clone(state.observations),
      glazes: Array.from(new Set(state.pieces.map(function (p) { return p.glaze; }))),
      serverTime: new Date().toISOString()
    };
  }

  // input: { pieceId, firingId, slotId, revision, idempotencyKey }
  function placePiece(input) {
    const pieceId = input.pieceId;
    const firingId = input.firingId;
    const slotId = input.slotId;
    const revision = input.revision;
    const key = input.idempotencyKey;
    if (typeof pieceId !== 'string' || !pieceId) return fail(400, 'BAD_REQUEST', '缺少坯件编号，请刷新排窑台后重试。');
    if (typeof firingId !== 'string' || !firingId) return fail(400, 'BAD_REQUEST', '缺少窑次编号，请刷新排窑台后重试。');
    if (typeof slotId !== 'string' || !slotId) return fail(400, 'BAD_REQUEST', '缺少槽位编号，请刷新排窑台后重试。');
    if (!Number.isInteger(revision) || revision < 0) return fail(400, 'BAD_REQUEST', '槽位版本号必须是大于等于 0 的整数。');
    if (typeof key !== 'string' || key.trim().length < 1 || key.length > 200) return fail(400, 'IDEMPOTENCY_KEY_REQUIRED', '请求缺少 Idempotency-Key 请求头，请重新发起操作。');

    const fingerprint = JSON.stringify([pieceId, firingId, slotId, revision]);
    const previous = state.idempotency[key];
    if (previous) {
      if (previous.fingerprint !== fingerprint) return fail(422, 'IDEMPOTENCY_KEY_REUSED', '这个幂等键已用于另一份装窑请求，请关闭提示后重新发起操作。');
      return { status: 200, body: Object.assign(clone(previous.response), { replayed: true }) };
    }

    const piece = state.pieces.find(function (p) { return p.id === pieceId; });
    if (!piece) return fail(404, 'PIECE_NOT_FOUND', '没有找到这件坯件，可能已被移出本窑次的坯件单。');
    const found = findSlot(firingId, slotId);
    if (!found) return fail(404, 'SLOT_NOT_FOUND', '没有找到这个槽位，请刷新排窑台后重新选择。');
    const firing = found.firing;
    const shelf = found.shelf;
    const slot = found.slot;

    if (revision !== slot.revision) {
      return fail(409, 'STALE_REVISION', '这个槽位刚刚被其他设备更新过，请查看最新占用后再决定。', {
        slot: slotView(firing, shelf, slot),
        latest: { pieceId: slot.pieceId, revision: slot.revision }
      });
    }
    if (slot.pieceId === pieceId) {
      const body = { ok: true, replayed: false, pieceId: pieceId, slot: slotView(firing, shelf, slot), freedSlot: null };
      state.idempotency[key] = { fingerprint: fingerprint, response: clone(body) };
      persist();
      return { status: 200, body: body };
    }
    if (slot.pieceId) {
      return fail(409, 'SLOT_OCCUPIED', '这个槽位已被占用，请查看最新占用后换一个槽位。', {
        slot: slotView(firing, shelf, slot),
        latest: { pieceId: slot.pieceId, revision: slot.revision }
      });
    }
    const current = findPieceSlot(pieceId);
    if (current && current.firing.id !== firingId) {
      return fail(409, 'PIECE_IN_OTHER_FIRING', '这件坯件已在「' + current.firing.title + '」中，请先在该窑次内调整，不能同时在两个窑次里烧制。', {
        piece: { id: piece.id, name: piece.name },
        current: slotView(current.firing, current.shelf, current.slot)
      });
    }

    let freedSlot = null;
    if (current) {
      current.slot.pieceId = null;
      current.slot.revision += 1;
      freedSlot = slotView(current.firing, current.shelf, current.slot);
    }
    slot.pieceId = pieceId;
    slot.revision += 1;
    const body = { ok: true, replayed: false, pieceId: pieceId, firingId: firingId, slot: slotView(firing, shelf, slot), freedSlot: freedSlot };
    state.idempotency[key] = { fingerprint: fingerprint, response: clone(body) };
    persist();
    return { status: 200, body: body };
  }

  // payload: { deviceId, clientSeq, tempC, cone, note?, recordedAt? }
  function addObservation(firingId, payload) {
    if (!isPlainObject(payload)) return fail(400, 'BAD_REQUEST', '观察记录格式不正确，请重新填写。');
    const firing = state.firings.find(function (f) { return f.id === firingId; });
    if (!firing) return fail(404, 'FIRING_NOT_FOUND', '没有找到这个窑次，请刷新页面后重试。');
    const deviceId = payload.deviceId;
    const clientSeq = payload.clientSeq;
    const tempC = payload.tempC;
    const cone = payload.cone;
    const note = payload.note === undefined ? '' : payload.note;
    if (typeof deviceId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(deviceId)) return fail(400, 'BAD_REQUEST', '设备标识缺失或格式不正确。');
    if (!Number.isInteger(clientSeq) || clientSeq < 1 || clientSeq > 1000000) return fail(400, 'BAD_REQUEST', '观察序号必须是正整数。');
    if (typeof tempC !== 'number' || !Number.isFinite(tempC) || tempC < 0 || tempC > 1400) return fail(400, 'BAD_REQUEST', '温度需填写 0 到 1400 之间的数字。');
    if (typeof cone !== 'string' || cone.trim().length < 1 || cone.trim().length > 8) return fail(400, 'BAD_REQUEST', '锥号需填写 1 到 8 个字符。');
    if (typeof note !== 'string' || note.length > 500) return fail(400, 'BAD_REQUEST', '观察备注最多 500 个字符。');
    let recordedAt = payload.recordedAt;
    if (recordedAt !== undefined) {
      if (typeof recordedAt !== 'string' || !Number.isFinite(Date.parse(recordedAt))) return fail(400, 'BAD_REQUEST', '记录时间格式不正确。');
    } else {
      recordedAt = new Date().toISOString();
    }

    const stream = state.observations.filter(function (o) { return o.firingId === firingId && o.deviceId === deviceId; }).sort(function (a, b) { return a.clientSeq - b.clientSeq; });
    const max = stream.length ? stream[stream.length - 1].clientSeq : 0;
    const existing = stream.find(function (o) { return o.clientSeq === clientSeq; });
    if (existing) {
      const same = existing.tempC === tempC && existing.cone === cone && existing.note === note;
      if (same) return { status: 200, body: { ok: true, replayed: true, observation: clone(existing) } };
      return fail(409, 'OBSERVATION_CONFLICT', '这台设备同一条序号的观察内容与已保存记录不一致，已保留原记录。', { observation: clone(existing) });
    }
    if (clientSeq > max + 1) return fail(409, 'SEQ_GAP', '前一条观察还没有送达，请按设备序号顺序重试。', { expectedNext: max + 1 });
    if (clientSeq <= max) return fail(409, 'SEQ_GAP', '观察序号出现缺口，请刷新设备队列后重试。', { expectedNext: max + 1 });

    const observation = {
      id: state.nextObservationId,
      firingId: firingId,
      deviceId: deviceId,
      clientSeq: clientSeq,
      tempC: tempC,
      cone: cone,
      note: note,
      recordedAt: recordedAt,
      receivedAt: new Date().toISOString()
    };
    state.nextObservationId += 1;
    state.observations.push(observation);
    persist();
    return { status: 201, body: { ok: true, replayed: false, observation: clone(observation) } };
  }

  function observationsFor(firingId) {
    const firing = state.firings.find(function (f) { return f.id === firingId; });
    if (!firing) return null;
    return state.observations.filter(function (o) { return o.firingId === firingId; }).map(clone);
  }

  return {
    publicState: publicState,
    placePiece: placePiece,
    addObservation: addObservation,
    observationsFor: observationsFor
  };
}
