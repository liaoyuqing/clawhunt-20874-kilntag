// KILNTAG reference HTTP server. Uses only Node built-ins; serves the built
// React app from dist/ and exposes the public JSON contract under /api/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, APP_ROOT } from './store.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text)
  });
  res.end(text);
}

function sendText(res, status, text, type) {
  res.writeHead(status, { 'content-type': type || 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
  res.end(text);
}

function readJson(req) {
  return new Promise(function (resolve) {
    const chunks = [];
    let size = 0;
    let done = false;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > 1024 * 1024) {
        if (!done) { done = true; resolve({ ok: false, status: 413, code: 'BODY_TOO_LARGE', message: '请求内容过大，请精简后重试。' }); }
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      if (done) return;
      done = true;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) { resolve({ ok: true, value: {} }); return; }
      try {
        const value = JSON.parse(raw);
        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
          resolve({ ok: false, status: 400, code: 'BAD_REQUEST', message: '请求体必须是 JSON 对象。' });
          return;
        }
        resolve({ ok: true, value: value });
      } catch (e) {
        resolve({ ok: false, status: 400, code: 'BAD_REQUEST', message: '请求体不是有效的 JSON，请重试。' });
      }
    });
    req.on('error', function () {
      if (done) return;
      done = true;
      resolve({ ok: false, status: 400, code: 'BAD_REQUEST', message: '读取请求内容失败，请重试。' });
    });
  });
}

export function createApp(options) {
  options = options || {};
  const store = options.store || createStore({ dataFile: options.dataFile, seedFile: options.seedFile });
  const distDir = options.distDir || path.join(APP_ROOT, 'dist');

  async function handler(req, res) {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://kilntag.local').pathname);
    } catch (e) {
      sendJson(res, 400, { ok: false, code: 'BAD_REQUEST', message: '地址格式不正确。' });
      return;
    }
    const segs = pathname.split('/').filter(Boolean);
    const method = req.method || 'GET';

    try {
      if (segs[0] === 'api') {
        if (method === 'GET' && segs.length === 2 && segs[1] === 'health') {
          sendJson(res, 200, { ok: true, service: 'kilntag', time: new Date().toISOString() });
          return;
        }
        if (method === 'GET' && segs.length === 2 && segs[1] === 'state') {
          sendJson(res, 200, store.publicState());
          return;
        }
        if (segs.length === 4 && segs[1] === 'pieces' && segs[3] === 'placement') {
          if (method !== 'PATCH') { sendJson(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: '该地址只支持 PATCH。' }); return; }
          const parsed = await readJson(req);
          if (!parsed.ok) { sendJson(res, parsed.status, { ok: false, code: parsed.code, message: parsed.message }); return; }
          const body = parsed.value;
          const result = store.placePiece({
            pieceId: segs[2],
            firingId: body.firingId,
            slotId: body.slotId,
            revision: body.revision,
            idempotencyKey: req.headers['idempotency-key']
          });
          sendJson(res, result.status, result.body);
          return;
        }
        if (segs.length === 4 && segs[1] === 'firings' && segs[3] === 'observations') {
          if (method === 'GET') {
            const list = store.observationsFor(segs[2]);
            if (!list) { sendJson(res, 404, { ok: false, code: 'FIRING_NOT_FOUND', message: '没有找到这个窑次。' }); return; }
            sendJson(res, 200, { ok: true, firingId: segs[2], observations: list });
            return;
          }
          if (method === 'POST') {
            const parsed = await readJson(req);
            if (!parsed.ok) { sendJson(res, parsed.status, { ok: false, code: parsed.code, message: parsed.message }); return; }
            const result = store.addObservation(segs[2], parsed.value);
            sendJson(res, result.status, result.body);
            return;
          }
          sendJson(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: '该地址只支持 GET 或 POST。' });
          return;
        }
        sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: '没有这个接口。' });
        return;
      }

      if (method !== 'GET' && method !== 'HEAD') {
        sendJson(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: '静态资源只支持 GET。' });
        return;
      }
      let rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      let file = path.resolve(distDir, rel);
      if (!file.startsWith(path.resolve(distDir) + path.sep) && file !== path.resolve(distDir)) {
        sendText(res, 403, 'forbidden');
        return;
      }
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        if (!path.extname(rel)) { file = path.join(distDir, 'index.html'); } else { sendText(res, 404, 'not found'); return; }
      }
      if (!fs.existsSync(file)) {
        sendText(res, 503, '前端尚未构建：请先在应用目录执行 npm run build，再重新启动服务。');
        return;
      }
      const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
      const body = fs.readFileSync(file);
      res.writeHead(200, { 'content-type': type, 'content-length': body.length, 'cache-control': 'no-cache' });
      res.end(method === 'HEAD' ? undefined : body);
    } catch (err) {
      sendJson(res, 500, { ok: false, code: 'INTERNAL_ERROR', message: '服务器处理请求时出错，请稍后重试。', detail: String(err && err.message ? err.message : err) });
    }
  }

  return { handler: handler, store: store };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 4173);
  const host = process.env.HOST || '127.0.0.1';
  const app = createApp();
  const server = http.createServer(app.handler);
  server.listen(port, host, function () {
    process.stdout.write('KILNTAG reference server listening on ' + host + ':' + port + '\n');
  });
  const stop = function () { server.close(function () { process.exit(0); }); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
