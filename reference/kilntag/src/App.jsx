import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchState, patchPlacement } from './api.js';
import { initQueue, subscribeQueue, enqueueObservation } from './offlineQueue.js';

function makeKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'k-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function findSlot(firing, slotId) {
  if (!firing) return null;
  for (const shelf of firing.shelves) {
    for (const slot of shelf.slots) {
      if (slot.id === slotId) return { shelf: shelf, slot: slot };
    }
  }
  return null;
}

export default function App() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [firingId, setFiringId] = useState('');
  const [glaze, setGlaze] = useState('all');
  const [pieceId, setPieceId] = useState(null);
  const [slotId, setSlotId] = useState(null);
  const [conflict, setConflict] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState({ pending: 0, error: '' });
  const [temp, setTemp] = useState('');
  const [cone, setCone] = useState('');
  const [note, setNote] = useState('');
  const [obsError, setObsError] = useState('');
  const [obsBusy, setObsBusy] = useState(false);
  const attemptRef = useRef({ sig: '', key: '' });
  const dragPieceRef = useRef(null);
  const lastPendingRef = useRef(0);
  const firingIdRef = useRef('');
  firingIdRef.current = firingId;

  const refresh = useCallback(async function () {
    try {
      const next = await fetchState();
      setData(next);
      setLoadError('');
      if (next.firings && next.firings.length) {
        const current = firingIdRef.current;
        const exists = next.firings.some(function (f) { return f.id === current; });
        if (!exists) setFiringId(next.firings[0].id);
      }
      return next;
    } catch (err) {
      setLoadError('排窑台数据暂时读取不到，请检查网络后重试。');
      return null;
    }
  }, []);

  useEffect(function () {
    refresh();
    initQueue();
    const unsubscribe = subscribeQueue(function (snapshot) {
      setQueue(snapshot);
      const previous = lastPendingRef.current;
      lastPendingRef.current = snapshot.pending;
      if (previous > 0 && snapshot.pending === 0) refresh();
    });
    return unsubscribe;
  }, [refresh]);

  const firing = useMemo(function () {
    if (!data) return null;
    return data.firings.find(function (f) { return f.id === firingId; }) || null;
  }, [data, firingId]);

  const pieceById = useMemo(function () {
    const map = new Map();
    if (data) data.pieces.forEach(function (p) { map.set(p.id, p); });
    return map;
  }, [data]);

  const visiblePieces = useMemo(function () {
    if (!data) return [];
    return data.pieces.filter(function (p) { return glaze === 'all' || p.glaze === glaze; });
  }, [data, glaze]);

  const glazes = useMemo(function () {
    if (!data) return [];
    if (Array.isArray(data.glazes) && data.glazes.length) return data.glazes;
    return Array.from(new Set(data.pieces.map(function (p) { return p.glaze; })));
  }, [data]);

  const place = useCallback(async function (targetPieceId, targetSlotId) {
    if (!data || !firing) return;
    const found = findSlot(firing, targetSlotId);
    if (!found) return;
    const piece = pieceById.get(targetPieceId);
    if (!piece) return;
    const signature = [firing.id, targetPieceId, targetSlotId, found.slot.revision].join('|');
    if (attemptRef.current.sig !== signature) attemptRef.current = { sig: signature, key: makeKey() };
    const key = attemptRef.current.key;
    setBusy(true);
    setConflict('');
    setNotice('');
    try {
      const res = await patchPlacement({
        pieceId: targetPieceId,
        firingId: firing.id,
        slotId: targetSlotId,
        revision: found.slot.revision,
        key: key
      });
      if (res.status === 200) {
        attemptRef.current = { sig: '', key: '' };
        setPieceId(null);
        setSlotId(null);
        setNotice('已把「' + piece.name + '」装入 ' + found.slot.label + ' 槽位。');
        await refresh();
        return;
      }
      const body = res.data || {};
      let message = body.message || '这次装窑没有成功，请刷新后重试。';
      const occupantId = body.slot && body.slot.pieceId;
      if (occupantId && body.code !== 'IDEMPOTENCY_KEY_REUSED') {
        const occupant = pieceById.get(occupantId);
        const label = (body.slot && body.slot.label) || found.slot.label;
        if (occupant) message = '槽位 ' + label + ' 已被「' + occupant.name + '」占用，请查看最新占用后再选。';
      }
      setConflict(message);
      if (body.code === 'IDEMPOTENCY_KEY_REUSED') attemptRef.current = { sig: '', key: '' };
      setSlotId(null);
      await refresh();
    } catch (err) {
      attemptRef.current = { sig: '', key: '' };
      setConflict('网络中断，装窑没有保存成功。请恢复网络后重新确认，不会重复占用。');
    } finally {
      setBusy(false);
    }
  }, [data, firing, pieceById, refresh]);

  function chooseFiring(nextId) {
    setFiringId(nextId);
    setSlotId(null);
    setConflict('');
    setNotice('');
    attemptRef.current = { sig: '', key: '' };
  }

  function choosePiece(nextId) {
    setPieceId(nextId);
    setNotice('');
    setConflict('');
  }

  function chooseSlot(nextId) {
    setSlotId(nextId);
    setConflict('');
  }

  async function submitObservation(event) {
    event.preventDefault();
    const tempC = Number(temp);
    if (String(temp).trim() === '' || !Number.isFinite(tempC) || tempC < 0 || tempC > 1400) {
      setObsError('温度需填写 0 到 1400 之间的数字，记录还没有保存。');
      return;
    }
    if (!cone.trim()) {
      setObsError('请填写锥号，例如 08，记录还没有保存。');
      return;
    }
    if (!firingId) {
      setObsError('请先选择窑次，再记录观察。');
      return;
    }
    setObsBusy(true);
    setObsError('');
    try {
      await enqueueObservation(firingId, { tempC: tempC, cone: cone.trim(), note: note });
      setNote('');
      setTemp('');
    } catch (err) {
      setObsError('本机存储不可用，观察没有保存。请检查浏览器存储设置后重试。');
    }
    setObsBusy(false);
  }

  const firingObservations = useMemo(function () {
    if (!data) return [];
    return data.observations.filter(function (o) { return o.firingId === firingId; });
  }, [data, firingId]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">窑</span>
          <div>
            <h1>窑签 KILNTAG</h1>
            <p className="subtitle">慢火共烧工坊 · 共享排窑台</p>
          </div>
        </div>
        <div className="topbar-controls">
          <label className="field">
            <span>窑次</span>
            <select data-testid="firing-select" value={firingId} onChange={function (e) { chooseFiring(e.target.value); }}>
              {!data ? <option value="">加载中…</option> : null}
              {data ? data.firings.map(function (f) {
                return <option key={f.id} value={f.id}>{f.title}</option>;
              }) : null}
            </select>
          </label>
          <label className="field">
            <span>釉色筛选</span>
            <select data-testid="glaze-filter" value={glaze} onChange={function (e) { setGlaze(e.target.value); }}>
              <option value="all">全部釉色</option>
              {glazes.map(function (g) { return <option key={g} value={g}>{g}</option>; })}
            </select>
          </label>
        </div>
      </header>

      {loadError ? <div className="alert" role="alert">{loadError}</div> : null}
      {!data && !loadError ? <p className="loading">正在读取排窑台…</p> : null}

      {data ? (
        <div className="layout">
          <section className="panel pieces-panel" aria-label="坯件">
            <div className="panel-head">
              <h2>坯件单</h2>
              <span className="hint">共 {visiblePieces.length} 件 · 点选或拖到槽位</span>
            </div>
            <div className="pieces-grid">
              {visiblePieces.map(function (p) {
                const disabled = !!(p.placed && firing && p.placed.firingId !== firing.id);
                const selected = pieceId === p.id;
                const statusText = p.placed
                  ? (firing && p.placed.firingId === firing.id ? '在本窑 ' + p.placed.slotId : '已在 ' + p.placed.firingId)
                  : '待装';
                return (
                  <div
                    key={p.id}
                    role="button"
                    tabIndex={disabled ? -1 : 0}
                    data-testid={'piece-' + p.id}
                    className={'piece' + (selected ? ' is-selected' : '') + (disabled ? ' is-disabled' : '')}
                    draggable={!disabled}
                    aria-disabled={disabled ? 'true' : 'false'}
                    aria-pressed={selected ? 'true' : 'false'}
                    onClick={function () { if (!disabled) choosePiece(p.id); }}
                    onKeyDown={function (e) {
                      if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choosePiece(p.id); }
                    }}
                    onDragStart={function (e) {
                      if (disabled) { e.preventDefault(); return; }
                      dragPieceRef.current = p.id;
                      e.dataTransfer.setData('text/plain', p.id);
                      e.dataTransfer.effectAllowed = 'move';
                      choosePiece(p.id);
                    }}
                    onDragEnd={function () { dragPieceRef.current = null; }}
                  >
                    <span className="piece-name">{p.name}</span>
                    <span className="piece-meta">{p.size} · {statusText}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="board">
            <div className="panel">
              <div className="panel-head">
                <h2>{firing ? firing.title : '排窑'}</h2>
                <span className="hint">{firing ? firing.date + ' · ' + firing.status : ''}</span>
              </div>
              {conflict ? <div data-testid="conflict-banner" role="alert" className="alert alert-conflict">{conflict}</div> : null}
              {notice ? <div data-testid="notice" role="status" className="alert alert-ok">{notice}</div> : null}
              {firing ? firing.shelves.map(function (shelf) {
                return (
                  <div key={shelf.id} className="shelf">
                    <h3>{shelf.name}</h3>
                    <div className="slots">
                      {shelf.slots.map(function (slot) {
                        const occupant = slot.pieceId ? pieceById.get(slot.pieceId) : null;
                        const selected = slotId === slot.id;
                        return (
                          <div
                            key={slot.id}
                            role="button"
                            tabIndex={0}
                            data-testid={'slot-' + slot.id}
                            data-occupied={slot.pieceId ? 'true' : 'false'}
                            className={'slot' + (selected ? ' is-selected' : '') + (slot.pieceId ? ' is-occupied' : '')}
                            aria-pressed={selected ? 'true' : 'false'}
                            aria-label={'槽位 ' + slot.label + (occupant ? '，已放 ' + occupant.name : '，空')}
                            onClick={function () { chooseSlot(slot.id); }}
                            onKeyDown={function (e) {
                              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chooseSlot(slot.id); }
                            }}
                            onDragOver={function (e) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                            onDrop={function (e) {
                              e.preventDefault();
                              const dragged = e.dataTransfer.getData('text/plain') || dragPieceRef.current;
                              dragPieceRef.current = null;
                              if (dragged) place(dragged, slot.id);
                            }}
                          >
                            <span className="slot-label">{slot.label}</span>
                            <span className="slot-occupant">{occupant ? occupant.name : '空槽'}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }) : <p className="loading">请选择窑次。</p>}
            </div>

            <div className="panel confirm-panel">
              <div className="selection-summary">
                <span>已选坯件：<strong>{pieceId && pieceById.get(pieceId) ? pieceById.get(pieceId).name : '未选择'}</strong></span>
                <span>已选槽位：<strong>{slotId || '未选择'}</strong></span>
              </div>
              <button
                type="button"
                data-testid="confirm-placement"
                className="primary"
                disabled={busy || !pieceId || !slotId}
                onClick={function () { if (pieceId && slotId) place(pieceId, slotId); }}
              >
                {busy ? '正在装窑…' : '确认装入所选槽位'}
              </button>
            </div>

            <div className="panel" aria-label="窑房观察">
              <div className="panel-head">
                <h2>窑房观察</h2>
                <span className="hint">断网也能记 · 待同步 <strong data-testid="pending-count">{queue.pending}</strong> 条</span>
              </div>
              <form className="obs-form" onSubmit={submitObservation} data-testid="observation-form">
                <label className="field">
                  <span>温度 ℃</span>
                  <input data-testid="obs-temp" type="number" inputMode="numeric" min="0" max="1400" value={temp} onChange={function (e) { setTemp(e.target.value); }} placeholder="例如 1180" />
                </label>
                <label className="field">
                  <span>锥号</span>
                  <input data-testid="obs-cone" type="text" maxLength="8" value={cone} onChange={function (e) { setCone(e.target.value); }} placeholder="例如 08" />
                </label>
                <label className="field field-wide">
                  <span>观察备注</span>
                  <input data-testid="obs-note" type="text" maxLength="500" value={note} onChange={function (e) { setNote(e.target.value); }} placeholder="例如 棚板边缘升温偏慢" />
                </label>
                <button type="submit" className="primary" data-testid="obs-submit" disabled={obsBusy}>
                  {obsBusy ? '正在记录…' : '记录观察'}
                </button>
              </form>
              {obsError || queue.error ? <div data-testid="obs-error" role="alert" className="alert alert-conflict">{obsError || queue.error}</div> : null}
              <ul className="obs-list" aria-label="已同步观察">
                {firingObservations.slice().reverse().slice(0, 8).map(function (o) {
                  return (
                    <li key={o.id}>
                      <span className="obs-time">{o.cone} 锥 · {o.tempC}℃</span>
                      <span>{o.note || '（无备注）'}</span>
                    </li>
                  );
                })}
                {!firingObservations.length ? <li className="empty">这个窑次还没有观察记录。</li> : null}
              </ul>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
