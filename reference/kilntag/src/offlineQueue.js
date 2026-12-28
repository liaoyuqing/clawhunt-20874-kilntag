// Durable offline queue for kiln observations, backed by IndexedDB.
// Every observation receives a per-device, per-firing clientSeq before any
// network call; the queue drains strictly in clientSeq order and only removes
// an item after the server has acknowledged it. Failed items stay on disk.
import { sendObservation } from './api.js';

const DB_NAME = 'kilntag-offline';
const DB_VERSION = 1;
let dbPromise = null;
let listeners = new Set();
let pendingCount = 0;
let errorText = '';
let syncing = false;
let retryTimer = null;
let backoffMs = 400;

function openDb() {
  return new Promise(function (resolve, reject) {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = function () {
      const db = req.result;
      if (!db.objectStoreNames.contains('pending')) db.createObjectStore('pending', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error || new Error('IndexedDB open failed')); };
  });
}

function getDb() {
  if (!dbPromise) dbPromise = openDb().catch(function (err) { dbPromise = null; throw err; });
  return dbPromise;
}

function emit() {
  const snapshot = { pending: pendingCount, error: errorText };
  listeners.forEach(function (fn) { try { fn(snapshot); } catch (e) {} });
}

export function subscribeQueue(fn) {
  listeners.add(fn);
  fn({ pending: pendingCount, error: errorText });
  return function () { listeners.delete(fn); };
}

export async function ensureDeviceId() {
  let id = null;
  try { id = localStorage.getItem('kilntag.deviceId'); } catch (e) { id = null; }
  if (!id || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
    id = 'dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    try { localStorage.setItem('kilntag.deviceId', id); } catch (e) {}
  }
  return id;
}

function getAllPending() {
  return getDb().then(function (database) {
    return new Promise(function (resolve, reject) {
      const tx = database.transaction('pending', 'readonly');
      const req = tx.objectStore('pending').getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error); };
    });
  });
}

function countPending() {
  return getDb().then(function (database) {
    return new Promise(function (resolve, reject) {
      const tx = database.transaction('pending', 'readonly');
      const req = tx.objectStore('pending').count();
      req.onsuccess = function () { resolve(req.result || 0); };
      req.onerror = function () { reject(req.error); };
    });
  });
}

function removePending(id) {
  return getDb().then(function (database) {
    return new Promise(function (resolve, reject) {
      const tx = database.transaction('pending', 'readwrite');
      tx.objectStore('pending').delete(id);
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error); };
    });
  });
}

function appendPending(database, firingId, deviceId, input) {
  return new Promise(function (resolve, reject) {
    const tx = database.transaction(['meta', 'pending'], 'readwrite');
    const metaStore = tx.objectStore('meta');
    const pendingStore = tx.objectStore('pending');
    const seqKey = 'seq:' + firingId;
    let assignedSeq = 0;
    let newId = 0;
    const getReq = metaStore.get(seqKey);
    getReq.onsuccess = function () {
      const prev = getReq.result ? getReq.result.value : 0;
      assignedSeq = prev + 1;
      const payload = {
        deviceId: deviceId,
        clientSeq: assignedSeq,
        tempC: input.tempC,
        cone: input.cone,
        note: input.note || '',
        recordedAt: new Date().toISOString()
      };
      const addReq = pendingStore.add({ firingId: firingId, deviceId: deviceId, payload: payload, createdAt: Date.now() });
      addReq.onsuccess = function () { newId = addReq.result; };
      metaStore.put({ key: seqKey, value: assignedSeq });
    };
    tx.oncomplete = function () { resolve({ id: newId, clientSeq: assignedSeq }); };
    tx.onerror = function () { reject(tx.error); };
    tx.onabort = function () { reject(tx.error); };
  });
}

export async function enqueueObservation(firingId, input) {
  const deviceId = await ensureDeviceId();
  const database = await getDb();
  const saved = await appendPending(database, firingId, deviceId, input);
  errorText = '';
  pendingCount = await countPending();
  emit();
  kick();
  return saved;
}

function scheduleRetry() {
  if (retryTimer) return;
  const wait = backoffMs;
  backoffMs = Math.min(backoffMs * 2, 5000);
  retryTimer = setTimeout(function () { retryTimer = null; drain(); }, wait);
}

function kick() {
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  backoffMs = 400;
  setTimeout(drain, 0);
}

async function drain() {
  if (syncing) return;
  syncing = true;
  let retry = false;
  try {
    while (true) {
      const items = await getAllPending();
      pendingCount = items.length;
      emit();
      if (!items.length) break;
      items.sort(function (a, b) { return a.id - b.id; });
      const item = items[0];
      let res;
      try {
        res = await sendObservation(item.firingId, item.payload);
      } catch (err) {
        errorText = '网络不可用，记录已保存在本机，恢复后会自动补传。';
        retry = true;
        break;
      }
      if (res.status === 200 || res.status === 201) {
        await removePending(item.id);
        errorText = '';
        backoffMs = 400;
        continue;
      }
      const body = res.data || {};
      if (res.status >= 500 || res.status === 429) {
        errorText = '窑房网络不稳定，记录已保存在本机，稍后自动重试。';
        retry = true;
        break;
      }
      if (res.status === 409 && body.code === 'SEQ_GAP' && typeof body.expectedNext === 'number' && body.expectedNext <= item.payload.clientSeq) {
        errorText = body.message || '等待前序观察送达后重试。';
        retry = true;
        break;
      }
      errorText = body.message || '这条观察被服务器拒绝，草稿仍保留在本机。';
      break;
    }
  } catch (err) {
    errorText = '本机队列读取失败，请稍后刷新页面重试。';
  } finally {
    syncing = false;
    try { pendingCount = await countPending(); } catch (e) {}
    emit();
    if (retry) scheduleRetry();
    else if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  }
}

let initialised = false;
export function initQueue() {
  if (initialised) return;
  initialised = true;
  ensureDeviceId().catch(function () {});
  countPending().then(function (n) { pendingCount = n; emit(); }).catch(function () {});
  if (typeof window !== 'undefined') {
    window.addEventListener('online', function () { kick(); });
  }
  setTimeout(drain, 0);
}
