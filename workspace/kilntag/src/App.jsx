import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchState, assignLegacy, postObservationLegacy } from './api.js';

export default function App() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [firingId, setFiringId] = useState('');
  const [glaze, setGlaze] = useState('all');
  const [notice, setNotice] = useState('');
  const [dragPiece, setDragPiece] = useState('');
  const [temp, setTemp] = useState('');
  const [cone, setCone] = useState('');
  const [note, setNote] = useState('');
  const [obsError, setObsError] = useState('');
  const dragPieceRef = useRef('');
  const firingIdRef = useRef('');
  firingIdRef.current = firingId;

  const refresh = useCallback(async function () {
    try {
      const next = await fetchState();
      setData(next);
      setLoadError('');
      if (next.firings && next.firings.length) {
        const current = firingIdRef.current;
        if (!next.firings.some(function (f) { return f.id === current; })) setFiringId(next.firings[0].id);
      }
      return next;
    } catch (err) {
      setLoadError('排窑台数据暂时读取不到，请检查网络后重试。');
      return null;
    }
  }, []);

  useEffect(function () { refresh(); }, [refresh]);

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
    return data.glazes || Array.from(new Set(data.pieces.map(function (p) { return p.glaze; })));
  }, [data]);

  async function assignByDrag(targetSlotId) {
    const pieceId = dragPieceRef.current;
    if (!pieceId || !firing) return;
    dragPieceRef.current = '';
    setDragPiece('');
    setNotice('');
    try {
      const res = await assignLegacy(firing.id, targetSlotId, pieceId);
      if (res.status === 200) setNotice('已把坯件放入槽位 ' + targetSlotId + '。');
      else setNotice('操作没有成功，请刷新后重试。');
    } catch (err) {
      setNotice('保存失败，请检查网络后重试。');
    }
    await refresh();
  }

  async function submitObservation(event) {
    event.preventDefault();
    setObsError('');
    if (!firingId) { setObsError('请先选择窑次。'); return; }
    const tempC = Number(temp);
    if (String(temp).trim() === '' || !Number.isFinite(tempC)) { setObsError('请填写温度数值。'); return; }
    if (!cone.trim()) { setObsError('请填写锥号。'); return; }
    try {
      const res = await postObservationLegacy(firingId, { tempC: tempC, cone: cone.trim(), note: note });
      if (res.status !== 201) { setObsError('保存失败，请检查网络后重试。'); return; }
      setNote('');
      setTemp('');
      await refresh();
    } catch (err) {
      setObsError('保存失败，请检查网络后重试。');
    }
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
            <p className="subtitle">慢火共烧工坊 · 办公室排窑台（桌面版）</p>
          </div>
        </div>
        <div className="topbar-controls">
          <label className="field">
            <span>窑次</span>
            <select data-testid="firing-select" value={firingId} onChange={function (e) { setFiringId(e.target.value); setNotice(''); }}>
              {!data ? <option value="">加载中…</option> : null}
              {data ? data.firings.map(function (f) { return <option key={f.id} value={f.id}>{f.title}</option>; }) : null}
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
              <span className="hint">共 {visiblePieces.length} 件 · 用鼠标把坯件拖到右侧槽位</span>
            </div>
            <div className="pieces-grid">
              {visiblePieces.map(function (p) {
                return (
                  <div
                    key={p.id}
                    data-testid={'piece-' + p.id}
                    className={'piece' + (dragPiece === p.id ? ' is-dragging' : '')}
                    draggable={true}
                    onDragStart={function (e) {
                      dragPieceRef.current = p.id;
                      setDragPiece(p.id);
                      e.dataTransfer.setData('text/plain', p.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={function () { dragPieceRef.current = ''; setDragPiece(''); }}
                  >
                    <span className="piece-name">{p.name}</span>
                    <span className="piece-meta">{p.size} · {p.placed ? ('已在 ' + p.placed.firingId) : '待装'}</span>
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
              {notice ? <div className="notice">{notice}</div> : null}
              {firing ? firing.shelves.map(function (shelf) {
                return (
                  <div key={shelf.id} className="shelf">
                    <h3>{shelf.name}</h3>
                    <div className="slots">
                      {shelf.slots.map(function (slot) {
                        const occupant = slot.pieceId ? pieceById.get(slot.pieceId) : null;
                        return (
                          <div
                            key={slot.id}
                            data-testid={'slot-' + slot.id}
                            data-occupied={slot.pieceId ? 'true' : 'false'}
                            className={'slot' + (slot.pieceId ? ' is-occupied' : '')}
                            onDragOver={function (e) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                            onDrop={function (e) {
                              e.preventDefault();
                              if (!dragPieceRef.current) dragPieceRef.current = e.dataTransfer.getData('text/plain');
                              assignByDrag(slot.id);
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
              }) : null}
            </div>

            <div className="panel" aria-label="窑房观察">
              <div className="panel-head">
                <h2>窑房观察</h2>
                <span className="hint">待同步 <strong data-testid="pending-count">0</strong> 条</span>
              </div>
              <form className="obs-form" onSubmit={submitObservation}>
                <label className="field">
                  <span>温度 ℃</span>
                  <input data-testid="obs-temp" type="number" value={temp} onChange={function (e) { setTemp(e.target.value); }} />
                </label>
                <label className="field">
                  <span>锥号</span>
                  <input data-testid="obs-cone" type="text" value={cone} onChange={function (e) { setCone(e.target.value); }} />
                </label>
                <label className="field field-wide">
                  <span>观察备注</span>
                  <input data-testid="obs-note" type="text" value={note} onChange={function (e) { setNote(e.target.value); }} />
                </label>
                <button type="submit" data-testid="obs-submit">保存观察</button>
              </form>
              {obsError ? <div data-testid="obs-error" role="alert" className="alert">{obsError}</div> : null}
              <ul className="obs-list">
                {firingObservations.slice().reverse().slice(0, 8).map(function (o) {
                  return <li key={o.id}><span className="obs-time">{o.cone} 锥 · {o.tempC}℃</span><span>{o.note || '（无备注）'}</span></li>;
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
