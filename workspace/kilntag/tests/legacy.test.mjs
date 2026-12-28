import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStore } from '../server/store.mjs';

function freshStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kilntag-legacy-'));
  return createStore({ dataFile: path.join(dir, 'state.json') });
}

test('legacy seed: 3 firings, 18 slots, 42 pieces, 5 glazes', function () {
  const state = freshStore().publicState();
  assert.equal(state.firings.length, 3);
  assert.equal(state.firings.reduce(function (n, f) { return n + f.shelves.reduce(function (m, s) { return m + s.slots.length; }, 0); }, 0), 18);
  assert.equal(state.pieces.length, 42);
  assert.equal(new Set(state.pieces.map(function (p) { return p.glaze; })).size, 5);
  assert.equal(state.pieces.filter(function (p) { return p.placed; }).length, 3);
});

test('legacy behaviour (to be replaced): last write wins, old slot stays occupied, observations duplicate', function () {
  const store = freshStore();
  const before = store.publicState();
  const occupied = before.firings[0].shelves[0].slots[0];
  assert.equal(occupied.pieceId, 'P01');
  const overwrite = store.assignSlot('F1', occupied.id, 'P07');
  assert.equal(overwrite.status, 200);
  let state = store.publicState();
  assert.equal(state.firings[0].shelves[0].slots[0].pieceId, 'P07', 'legacy overwrite keeps no occupancy guard');
  assert.equal(state.pieces.find(function (p) { return p.id === 'P01'; }).placed, null, 'overwritten piece is silently displaced');

  const second = store.assignSlot('F1', 'F1-A2', 'P07');
  assert.equal(second.status, 200);
  state = store.publicState();
  const holding = [];
  state.firings[0].shelves.forEach(function (shelf) { shelf.slots.forEach(function (slot) { if (slot.pieceId === 'P07') holding.push(slot.id); }); });
  assert.deepEqual(holding, ['F1-A1', 'F1-A2'], 'legacy move leaves the old slot occupied');

  const payload = { tempC: 1000, cone: '08', note: 'legacy duplicate' };
  const a = store.addObservation('F1', payload);
  const b = store.addObservation('F1', payload);
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
  const rows = store.observationsFor('F1').filter(function (o) { return o.note === 'legacy duplicate'; });
  assert.equal(rows.length, 2, 'legacy endpoint stores duplicates');
});
