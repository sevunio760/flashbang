// Мок capability `room` для локальных тестов: BroadcastChannel между вкладками одного origin.
// Повторяет контракт: presence мёрджится и шлётся пачкой ~30/с, лимит 4 KiB, peers() — замороженный снимок,
// onPeers — не чаще раза за кадр, именованные комнаты через join().
(() => {
  if (window.__mockRoomInstalled) return; window.__mockRoomInstalled = true;
  const ID = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
  const bc = new BroadcastChannel('mockroom');
  const LAT = +(localStorage.getItem('mock_lat') || 25);
  const stats = window.__mock = { flushes: 0, bytes: 0, maxBytes: 0, rejected: 0, perSec: 0, _w: [] };
  const rooms = new Map();
  const now = () => Date.now();
  const sizeOf = o => new TextEncoder().encode(JSON.stringify(o)).length;

  function mk(name) {
    const R = {
      name, peersMap: new Map(), me: { peer: ID, presence: {}, updatedAt: now() }, cb: new Set(), conn: new Set(), snap: [], dirty: true, left: false,
      pending: false, joinedL: [], leftL: [], updL: [],
    };
    R.peersMap.set(ID, R.me);
    const recompute = () => {
      R.snap = Object.freeze([...R.peersMap.values()].map(p => p.frozen || (p.frozen = Object.freeze({ peer: p.peer, by: null, isMe: p.peer === ID, sameTab: p.peer === ID, kind: 'viewer', guest: false, presence: Object.freeze(p.presence), updatedAt: p.updatedAt }))));
    };
    R.invalidate = (p, kind) => { p.frozen = null; if (kind === 'j') R.joinedL.push(p.peer); else if (kind === 'l') R.leftL.push(p.peer); else R.updL.push(p.peer); recompute(); R.dirty = true; };
    R.send = (msg) => { msg.room = name; msg.from = ID; bc.postMessage(msg); };
    R.onMsg = (m) => {
      if (R.left) return;
      if (m.k === 'pres') {
        let p = R.peersMap.get(m.from), isNew = !p;
        if (!p) { p = { peer: m.from, presence: {}, updatedAt: now() }; R.peersMap.set(m.from, p); }
        p.presence = m.presence; p.updatedAt = now(); R.invalidate(p, isNew ? 'j' : 'u');
      } else if (m.k === 'hello') { R.flush(true); }
      else if (m.k === 'bye') { const p = R.peersMap.get(m.from); if (p) { R.peersMap.delete(m.from); R.invalidate(p, 'l'); } }
    };
    R.flush = (force) => {
      if (R.left) return; if (!R.pending && !force) return; R.pending = false;
      stats.flushes++; stats._w.push(now()); stats.bytes += sizeOf(R.me.presence);
      R.send({ k: 'pres', presence: R.me.presence });
    };
    R.presence = (patch) => {
      if (R.left) return Promise.reject({ code: 'invalid_argument' });
      const merged = Object.assign({}, R.me.presence);
      for (const k of Object.keys(patch)) { if (patch[k] === null) delete merged[k]; else merged[k] = patch[k]; }
      const sz = sizeOf(merged); stats.maxBytes = Math.max(stats.maxBytes, sz);
      if (sz > 4096) { stats.rejected++; return Promise.reject({ code: 'invalid_argument', message: 'presence too large ' + sz }); }
      if (JSON.stringify(merged) === JSON.stringify(R.me.presence)) return Promise.resolve();
      R.me.presence = merged; R.me.updatedAt = now(); R.invalidate(R.me, 'u'); R.pending = true;
      return Promise.resolve();
    };
    R.api = {
      get name() { return name; },
      emit: () => Promise.resolve(), on: () => () => {},
      presence: R.presence, peers: () => R.snap,
      onPeers: (fn) => { const h = { fn }; R.cb.add(h); R.dirty = true; return () => R.cb.delete(h); },
      connected: () => true,
      onConnection: (fn) => { setTimeout(() => fn(true), 0); return () => {}; },
      leave: () => { if (R.left) return Promise.resolve(); R.send({ k: 'bye' }); R.left = true; rooms.delete(name); return Promise.resolve(); },
    };
    recompute();
    R.send({ k: 'hello' });
    return R;
  }
  const lobby = mk('');
  rooms.set('', lobby);
  bc.onmessage = (ev) => {
    const m = ev.data; if (!m || m.from === ID) return;
    setTimeout(() => { const R = rooms.get(m.room); if (R) R.onMsg(m); }, LAT);
  };
  setInterval(() => { for (const R of rooms.values()) R.flush(false); const t = now(); stats._w = stats._w.filter(x => t - x < 1000); stats.perSec = stats._w.length; }, 33);
  function pump() {
    for (const R of rooms.values()) {
      if (!R.dirty) continue; R.dirty = false;
      const change = { peers: R.snap, joined: R.snap.filter(p => R.joinedL.includes(p.peer)), left: [], updated: R.snap.filter(p => R.updL.includes(p.peer)) };
      R.joinedL = []; R.leftL = []; R.updL = [];
      for (const h of [...R.cb]) { try { h.fn(change); } catch (e) { console.error('onPeers handler', e); } }
    }
    requestAnimationFrame(pump);
  }
  requestAnimationFrame(pump);
  window.addEventListener('beforeunload', () => { for (const R of rooms.values()) R.send({ k: 'bye' }); });
  const ns = Object.assign({}, lobby.api, {
    join: async (name) => { if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)) throw { code: 'invalid_argument' }; let R = rooms.get(name); if (!R) { R = mk(name); rooms.set(name, R); } return R.api; },
  });
  window.claude = { use: async (n) => n === 'room' ? ns : null };
})();
