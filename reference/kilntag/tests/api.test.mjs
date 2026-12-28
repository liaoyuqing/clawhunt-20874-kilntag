import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/index.mjs';

async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kilntag-test-'));
  const dataFile = path.join(dir, 'state.json');
  const app = createApp({ dataFile: dataFile });
  const server = http.createServer(app.handler);
  await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  return {
    base: 'http://127.0.0.1:' + port,
    state: function () { return app.store.publicState(); },
    close: function () { return new Promise(function (resolve) { server.close(resolve); }); }
  };
}

async function call(base, pathname, options) {
  const res = await fetch(base + pathname, options);
  let body = null;
  try { body = await res.json(); } catch (e) { body = null; }
  return { status: res.status, body: body };
}

function allSlots(state) {
  const out = [];
  state.firings.forEach(function (f) { f.shelves.forEach(function (sh) { sh.slots.forEach(function (sl) { out.push({ firingId: f.id, shelfId: sh.id, slot: sl }); }); }); });
  return out;
}

test('seed shape: 3 firings, 18 slots, 42 pieces, 5 glazes', async function () {
  const srv = await startServer();
  try {
    const state = srv.state();
    assert.equal(state.firings.length, 3);
    assert.equal(allSlots(state).length, 18);
    assert.equal(state.pieces.length, 42);
    assert.equal(new Set(state.pieces.map(function (p) { return p.glaze; })).size, 5);
    const placed = state.pieces.filter(function (p) { return p.placed; });
    assert.equal(placed.length, 3);
  } finally { await srv.close(); }
});

test('placement: revision conflict exposes latest occupant and idempotent retry does not write twice', async function () {
  const srv = await startServer();
  try {
    const state = srv.state();
    const empty = allSlots(state).find(function (s) { return s.firingId === 'F1' && s.slot.pieceId === null; });
    const free = state.pieces.filter(function (p) { return p.placed === null; });
    const first = free[0].id;
    const second = free[1].id;
    const body = JSON.stringify({ firingId: empty.firingId, slotId: empty.slot.id, revision: empty.slot.revision });
    const headers = { 'content-type': 'application/json', 'Idempotency-Key': 'test-key-1' };
    const ok = await call(srv.base, '/api/pieces/' + first + '/placement', { method: 'PATCH', headers: headers, body: body });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.slot.pieceId, first);
    assert.equal(ok.body.slot.revision, empty.slot.revision + 1);
    const replay = await call(srv.base, '/api/pieces/' + first + '/placement', { method: 'PATCH', headers: headers, body: body });
    assert.equal(replay.status, 200);
    assert.equal(replay.body.replayed, true);
    const afterReplay = allSlots(srv.state()).find(function (s) { return s.slot.id === empty.slot.id; });
    assert.equal(afterReplay.slot.revision, empty.slot.revision + 1);

    const late = await call(srv.base, '/api/pieces/' + second + '/placement', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', 'Idempotency-Key': 'test-key-2' },
      body: body
    });
    assert.equal(late.status, 409);
    assert.equal(late.body.code, 'STALE_REVISION');
    assert.equal(late.body.slot.pieceId, first);

    const conflictKey = await call(srv.base, '/api/pieces/' + second + '/placement', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', 'Idempotency-Key': 'test-key-1' },
      body: body
    });
    assert.equal(conflictKey.status, 422);
    assert.equal(conflictKey.body.code, 'IDEMPOTENCY_KEY_REUSED');
  } finally { await srv.close(); }
});

test('a piece cannot be booked into two firings', async function () {
  const srv = await startServer();
  try {
    const state = srv.state();
    const placedInF1 = state.pieces.find(function (p) { return p.placed && p.placed.firingId === 'F1'; }).id;
    const empty = allSlots(state).find(function (s) { return s.firingId === 'F2' && s.slot.pieceId === null; });
    const res = await call(srv.base, '/api/pieces/' + placedInF1 + '/placement', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', 'Idempotency-Key': 'test-cross-firing' },
      body: JSON.stringify({ firingId: empty.firingId, slotId: empty.slot.id, revision: empty.slot.revision })
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'PIECE_IN_OTHER_FIRING');
  } finally { await srv.close(); }
});

test('observations: seq gap, replay, payload conflict and per-device streams', async function () {
  const srv = await startServer();
  try {
    const url = '/api/firings/F1/observations';
    const emit = function (deviceId, clientSeq, tempC) {
      return call(srv.base, url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ deviceId: deviceId, clientSeq: clientSeq, tempC: tempC, cone: '08', note: 'n' + clientSeq })
      });
    };
    const gap = await emit('dev-a', 2, 900);
    assert.equal(gap.status, 409);
    assert.equal(gap.body.code, 'SEQ_GAP');
    assert.equal(gap.body.expectedNext, 1);
    const first = await emit('dev-a', 1, 900);
    assert.equal(first.status, 201);
    const replay = await emit('dev-a', 1, 900);
    assert.equal(replay.status, 200);
    assert.equal(replay.body.replayed, true);
    const clash = await emit('dev-a', 1, 950);
    assert.equal(clash.status, 409);
    assert.equal(clash.body.code, 'OBSERVATION_CONFLICT');
    const second = await emit('dev-a', 2, 1000);
    assert.equal(second.status, 201);
    const otherDevice = await emit('dev-b', 1, 880);
    assert.equal(otherDevice.status, 201);
    const list = await call(srv.base, url, { method: 'GET' });
    const mine = list.body.observations.filter(function (o) { return o.deviceId === 'dev-a'; });
    assert.deepEqual(mine.map(function (o) { return o.clientSeq; }), [1, 2]);
    assert.equal(list.body.observations.filter(function (o) { return o.deviceId === 'dev-a' && o.clientSeq === 1; }).length, 1);
  } finally { await srv.close(); }
});

test('validation: missing key, unknown piece and unknown slot are rejected without writes', async function () {
  const srv = await startServer();
  try {
    const state = srv.state();
    const empty = allSlots(state).find(function (s) { return s.slot.pieceId === null; });
    const free = state.pieces.find(function (p) { return p.placed === null; }).id;
    const body = JSON.stringify({ firingId: empty.firingId, slotId: empty.slot.id, revision: empty.slot.revision });
    const noKey = await call(srv.base, '/api/pieces/' + free + '/placement', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: body });
    assert.equal(noKey.status, 400);
    assert.equal(noKey.body.code, 'IDEMPOTENCY_KEY_REQUIRED');
    const unknownPiece = await call(srv.base, '/api/pieces/P999/placement', { method: 'PATCH', headers: { 'content-type': 'application/json', 'Idempotency-Key': 'k-404' }, body: body });
    assert.equal(unknownPiece.status, 404);
    assert.equal(unknownPiece.body.code, 'PIECE_NOT_FOUND');
    const unknownSlot = await call(srv.base, '/api/pieces/' + free + '/placement', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', 'Idempotency-Key': 'k-404s' },
      body: JSON.stringify({ firingId: empty.firingId, slotId: 'NOPE', revision: 0 })
    });
    assert.equal(unknownSlot.status, 404);
    assert.equal(unknownSlot.body.code, 'SLOT_NOT_FOUND');
  } finally { await srv.close(); }
});
