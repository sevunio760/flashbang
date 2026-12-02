// ===================================================================
//  NET: лобби, комнаты и матч 5×5 по сети.
//  Транспорт — capability `room` (presence + именованные комнаты).
//  Один из игроков — хост: он гоняет всю симуляцию (боты, раунды, бомба,
//  экономика, урон); остальные — клиенты-«зеркала»: двигаются сами,
//  а состояние мира берут из снапшотов хоста. Всё состояние идёт через
//  presence (оно доходит до всех ролей), события — кольцом с номерами.
// ===================================================================
const WLIST = Object.keys(WEAPONS), WIDX = {}; WLIST.forEach((k, i) => { WIDX[k] = i; });
const REASONS = ['Защитники уничтожены', 'Нападающие уничтожены', 'Время вышло', 'Бомба обезврежена', 'Бомба взорвалась'];
const PHASES = ['freeze', 'live', 'roundend', 'matchend'], BSTATES = ['carried', 'dropped', 'planted', 'defused', 'exploded'];
const cleanName = s => String(s == null ? '' : s).replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const cleanText = s => String(s == null ? '' : s).replace(/[\p{Cc}\p{Co}\p{Cn}]|(?![‍️])\p{Cf}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 120);
const q100 = v => Math.round(v * 100), d100 = v => v / 100, q1k = v => Math.round(v * 1000), d1k = v => v / 1000;
const nnum = (v, lo, hi, def = 0) => (typeof v === 'number' && isFinite(v)) ? clamp(v, lo, hi) : def;
const isSelf = p => p.sameTab === undefined ? !!p.isMe : !!p.sameTab;
const codeChars = 'abcdefghjkmnpqrstuvwxyz23456789';
const randCode = () => { let s = ''; for (let i = 0; i < 4; i++) s += codeChars[(Math.random() * codeChars.length) | 0]; return s; };
const validCode = c => typeof c === 'string' && /^[a-z0-9]{4}$/.test(c);
const NET_FREQ_HOST = 0.05, NET_FREQ_CLIENT = 0.05, NET_STALE_MS = 7000;

// ---------- транспорт ----------
const NetIO = {
  lobby: null, ok: false, conn: false, err: '',
  async init() {
    try {
      if (!(window.claude && typeof window.claude.use === 'function')) { this.err = 'нет среды'; return; }
      const r = await Promise.race([window.claude.use('room'), new Promise(res => setTimeout(() => res(null), 12000))]);
      if (!r) { this.err = 'недоступно'; return; }
      this.lobby = r; this.ok = true; this.conn = !!(r.connected && r.connected());
      if (r.onConnection) r.onConnection(c => { this.conn = !!c; Net.uiDirty = true; });
      r.onPeers(() => { Net.uiDirty = true; }, () => { this.ok = false; this.err = 'отключено'; Net.uiDirty = true; });
    } catch (e) { this.ok = false; this.err = 'ошибка'; }
  },
};

const Net = {
  mode: null,                       // null | 'host' | 'client' — только пока идёт сетевой матч
  avail: false, nick: '', room: null, code: '', isHost: false, myPeer: '',
  cfg: { r: 5, d: 1 }, ros: [], wantTeam: 0, ready: 0, st: 0, uiDirty: true, lastHtml: {}, mapOf: {},
  evq: [], evSeq: 0, cq: [], cSeq: 0, lastEvSeq: -1, pubT: 0, sendT: 0, hb: 0, lastSnapAt: 0, mid: '', lastMid: '', lastHostPres: null,
  chatSeen: new Set(), myCh: [], toastMsg: '', arList: [], hsSig: '',

  // ====================== запуск ======================
  init() {
    this.nick = cleanName(Settings.nick) || ('Игрок' + (1000 + ((Math.random() * 9000) | 0)));
    this.bindUI();
    NetIO.init().then(() => {
      this.avail = NetIO.ok; this.uiDirty = true;
      if (this.avail) {
        this.pubLobby();
        let j = null; try { j = localStorage.getItem('flashpoint_join'); localStorage.removeItem('flashpoint_join'); } catch (e) {}
        if (j) { const o = (() => { try { return JSON.parse(j); } catch (e) { return null; } })(); if (o && validCode(o.c) && Date.now() - o.t < 30000) { Menu.view('net'); this.joinRoom(o.c); } }
      }
    });
    setInterval(() => this.tick(), 250);
    setInterval(() => { if (this.uiDirty && !$('menu').classList.contains('hidden')) { this.uiDirty = false; this.render(); } }, 150);
    // если вкладка свёрнута, кадры не идут — хост всё равно шлёт «пульс»
    setInterval(() => { if (this.mode === 'host' && performance.now() - this.lastPubAt > 900) this.publish(); }, 500);
  },
  toast(t) { try { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(this.toastT); this.toastT = setTimeout(() => e.classList.remove('show'), 3500); } catch (e) {} },
  // запись presence матч-комнаты с зеркалом (для точного подсчёта размера в байтах)
  mir: {},
  rp(patch) {
    if (!this.room) return;
    for (const k in patch) { if (patch[k] == null) delete this.mir[k]; else this.mir[k] = patch[k]; }
    this.room.presence(patch).catch(() => {});
  },
  mirBytes(extra) {
    let o = this.mir; if (extra) { o = Object.assign({}, this.mir); for (const k in extra) { if (extra[k] == null) delete o[k]; else o[k] = extra[k]; } }
    try { return new TextEncoder().encode(JSON.stringify(o)).length; } catch (e) { return JSON.stringify(o).length * 2; }
  },
  myPeerLabel() { const r = this.room || NetIO.lobby; if (!r) return ''; const m = r.peers().find(isSelf); return m ? m.peer : ''; },

  // ====================== лобби: presence и чат ======================
  pubLobby() {
    if (!NetIO.lobby) return;
    const hs = this.isHost && this.room ? { c: this.code, m: MAP_ID, r: this.cfg.r, d: this.cfg.d, n: this.ros.length, s: this.st } : null;
    const sig = JSON.stringify([this.nick, this.room ? this.code : 0, hs]); if (sig === this.lobSig) return; this.lobSig = sig;
    NetIO.lobby.presence({ g: 1, n: this.nick, rm: this.room ? this.code : 0, hs }).catch(() => {});
  },
  sendChat(text) {
    text = cleanText(text); if (!text) return;
    this.myCh = this.myCh.concat([[Date.now(), text]]).slice(-3);
    this.logChat(this.nick, text, true);
    if (this.room) this.rp({ ch: this.myCh }); else if (NetIO.lobby) NetIO.lobby.presence({ ch: this.myCh }).catch(() => {});
  },
  logChat(name, text, me) {
    const el = $('netLog'); if (!el) return;
    const d = document.createElement('div'); d.className = me ? 'me' : '';
    const b = document.createElement('b'); b.textContent = name + ': '; const s = document.createElement('span'); s.textContent = text;
    d.appendChild(b); d.appendChild(s); el.appendChild(d);
    while (el.childNodes.length > 60) el.removeChild(el.firstChild);
    el.scrollTop = el.scrollHeight;
  },
  readChat() {
    const R = this.room || NetIO.lobby; if (!R) return;
    for (const p of R.peers()) {
      if (isSelf(p) || !p.presence || !Array.isArray(p.presence.ch)) continue;
      for (const m of p.presence.ch) {
        if (!Array.isArray(m) || typeof m[1] !== 'string') continue;
        const key = p.peer + ':' + m[0] + ':' + (this.room ? this.code : 'L');
        if (this.chatSeen.has(key)) continue; this.chatSeen.add(key);
        this.logChat(cleanName(p.presence.n) || 'Игрок', cleanText(m[1]), false);
      }
    }
  },

  // ====================== комнаты ======================
  async createRoom() {
    if (!this.avail || this.room) return;
    this.cfg = { r: Menu.cfg.rounds || 5, d: Menu.cfg.diff != null ? Menu.cfg.diff : 1 };
    await this.enter(randCode(), true);
  },
  async joinRoom(code) {
    if (!this.avail || this.room || !validCode(code)) return;
    // чужая карта — перезагружаем страницу с нужной картой и входим сразу после
    const info = this.roomsList().find(r => r.c === code);
    if (info && info.m !== MAP_ID && MAPS.some(m => m.id === info.m)) {
      try { localStorage.setItem('flashpoint_map', info.m); localStorage.setItem('flashpoint_join', JSON.stringify({ c: code, t: Date.now() })); } catch (e) {}
      try { window.name = (window.name || '').replace(/fpmap:\w+/g, '') + ' fpmap:' + info.m; } catch (e) {}
      $('csLoadTxt').textContent = 'ЗАГРУЗКА КАРТЫ ДЛЯ КОМНАТЫ…'; $('csLoad').classList.remove('hidden');
      setTimeout(() => location.reload(), 80); return;
    }
    await this.enter(code, false);
  },
  async enter(code, host) {
    let r;
    try { r = await NetIO.lobby.join('fp-' + code); } catch (e) { this.toast('Не удалось войти в комнату'); return; }
    this.room = r; this.mir = {}; this.code = code; this.isHost = host; this.ros = []; this.wantTeam = 0; this.ready = 0; this.st = 0; this.lastHostPres = null; this.lastMid = '';
    this.chatSeen = new Set(); this.myCh = []; $('netLog').innerHTML = '';
    this.unPeers = r.onPeers(() => { this.uiDirty = true; }, () => { if (this.room === r) this.dropRoom('Связь с комнатой потеряна'); });
    const pr = { n: this.nick, w: 0, rd: 0, ch: null };
    if (host) Object.assign(pr, { host: 1, cfg: { m: MAP_ID, r: this.cfg.r, d: this.cfg.d }, ros: [], st: 0 });
    this.rp(pr);
    this.joinedAt = performance.now(); this.pubLobby(); this.uiDirty = true;
    if (!host) this.logChat('Система', 'Вы вошли в комнату ' + code.toUpperCase(), false);
  },
  async leaveRoom(msg) {
    if (this.mode) Menu.toMenu();
    this.dropRoom(msg || '');
  },
  dropRoom(msg) {
    const r = this.room; if (!r) return;
    this.room = null; this.code = ''; this.isHost = false; this.ros = []; this.st = 0; this.mode = null; this.lastHostPres = null;
    try { this.unPeers && this.unPeers(); } catch (e) {}
    try { r.leave(); } catch (e) {}
    this.myCh = []; this.pubLobby(); this.uiDirty = true; this.render(true);
    if (msg) this.toast(msg);
  },
  roomsList() {
    const L = NetIO.lobby; if (!L) return [];
    const out = [];
    for (const p of L.peers()) {
      const h = p.presence && p.presence.hs; if (!h || typeof h !== 'object' || !validCode(h.c)) continue;
      out.push({ c: h.c, m: String(h.m || ''), r: nnum(h.r, 1, 20, 5), d: nnum(h.d, 0, 2, 1), n: nnum(h.n, 0, 10, 0), s: h.s ? 1 : 0, host: cleanName(p.presence.n) || 'Игрок', me: isSelf(p) });
    }
    return out;
  },
  hostPeer() { const r = this.room; if (!r) return null; return r.peers().find(p => p.presence && p.presence.host === 1 && !(this.isHost && !isSelf(p))) || null; },

  // периодические дела: раздача команд, статус комнаты, чат
  tick() {
    if (!this.avail) return;
    this.readChat();
    const r = this.room; if (!r) { this.pubLobby(); return; }
    const peers = r.peers(), me = peers.find(isSelf); this.myPeer = me ? me.peer : this.myPeer;
    if (this.isHost) {
      if (this.mode == null) {
        const ids = new Set(peers.map(p => p.peer));
        let ros = this.ros.filter(x => ids.has(x[0])), changed = ros.length !== this.ros.length;
        const cnt = t => ros.filter(x => x[1] === t).length;
        for (const p of peers) {
          if (p.kind !== 'viewer' || !p.presence || !p.presence.n) continue;
          const pr = p.presence, want = pr.w === 1 ? 0 : (pr.w === 2 ? 1 : -1), cur = ros.find(x => x[0] === p.peer);
          if (!cur) { const t = cnt(0) <= cnt(1) ? 0 : 1; if (cnt(t) < 5) ros.push([p.peer, t]); else if (cnt(1 - t) < 5) ros.push([p.peer, 1 - t]); else continue; changed = true; }
          else if (want >= 0 && want !== cur[1] && cnt(want) < 5) { cur[1] = want; changed = true; }
        }
        if (changed) { this.ros = ros; this.rp({ ros }); }
      }
      const sig = [this.code, this.cfg.r, this.cfg.d, this.ros.length, this.st, MAP_ID].join();
      if (sig !== this.hsSig) { this.hsSig = sig; this.pubLobby(); }
    } else {
      const hp = this.hostPeer();
      if (!hp) { if (this.mode === 'client' ? performance.now() - this.lastSnapAt > 3000 : performance.now() - this.joinedAt > 6000) this.leaveRoom('Комната закрыта: хост вышел'); }
      else {
        this.hostSeen = performance.now();
        const pr = hp.presence;
        if (pr.cfg) this.cfg = { r: nnum(pr.cfg.r, 1, 20, 5), d: nnum(pr.cfg.d, 0, 2, 1) };
        if (Array.isArray(pr.ros)) this.ros = pr.ros.filter(x => Array.isArray(x) && typeof x[0] === 'string').map(x => [x[0], x[1] ? 1 : 0]);
        if (this.mode == null && pr.st === 1 && pr.mid && pr.mid !== this.lastMid && Array.isArray(pr.ar) && pr.S) this.clientBegin(pr);
        if (this.mode === 'client' && pr.st !== 1 && G.phase !== 'matchend') { this.toast('Хост завершил матч'); Menu.toMenu(); }
      }
    }
    if (this.mode === 'client' && performance.now() - this.lastSnapAt > NET_STALE_MS) { this.toast('Связь с хостом потеряна'); this.leaveRoom('Связь с хостом потеряна'); }
  },

  // ====================== общий кадр ======================
  lastPubAt: 0,
  badge() {
    const e = $('netBadge'); if (!e) return;
    if (!this.mode || !this.room) { if (!e.classList.contains('hidden')) e.classList.add('hidden'); return; }
    const hum = G.actors.filter(a => a.remote || a === G.player).length;
    let t, bad = false;
    if (this.mode === 'host') t = '● ХОСТ · ' + this.code.toUpperCase() + ' · игроков ' + hum;
    else { const age = Math.round(performance.now() - this.lastSnapAt); bad = age > 700; t = '● ' + this.code.toUpperCase() + ' · ' + (bad ? 'ЛАГ ' + age + ' мс' : 'сеть ОК'); }
    if (e.textContent !== t) e.textContent = t;
    e.classList.toggle('bad', bad); e.classList.remove('hidden');
  },
  frame(dt) {
    this.badgeT = (this.badgeT || 0) + dt; if (this.badgeT > 0.5 || !this.mode) { this.badgeT = 0; this.badge(); }
    if (this.mode === 'host') {
      this.pollClients(dt);
      this.pubT += dt; if (this.pubT >= NET_FREQ_HOST) { this.pubT = 0; this.publish(); }
    } else if (this.mode === 'client') {
      this.pollHost();
      this.sendT += dt; if (this.sendT >= NET_FREQ_CLIENT) { this.sendT = 0; this.sendC(); }
    }
  },
  afterMatch() {
    const was = this.mode; this.mode = null; this.badge(); this.evq.length = 0; this.cq.length = 0; this.lastHostPres = null;
    const r = this.room;
    if (r) {
      if (was === 'host') { this.st = 0; this.rp({ st: 0, S: null, E: null, ar: null, mid: null }); this.hsSig = ''; }
      else if (was === 'client') this.rp({ C: null, Q: null, lv: this.mid });
      this.ready = 0; this.rp({ rd: 0 });
      Menu.view('net');
    }
    this.uiDirty = true;
  },

  // ====================== ХОСТ ======================
  hostStart() {
    if (!this.isHost || !this.room || this.mode) return;
    const peers = this.room.peers(), humans = [];
    for (const [pid, team] of this.ros) {
      const p = peers.find(x => x.peer === pid); if (!p) continue;
      humans.push({ peer: pid, name: cleanName(p.presence && p.presence.n) || 'Игрок', team: team ? 'atk' : 'def', me: isSelf(p) });
    }
    if (!humans.some(h => h.me)) { this.toast('Выберите команду'); return; }
    const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5), roster = [];
    for (const team of ['def', 'atk']) {
      for (const h of humans.filter(x => x.team === team).slice(0, 5)) roster.push({ team, name: h.name, peer: h.peer, me: h.me });
      let n = roster.filter(x => x.team === team).length;
      while (n++ < 5) roster.push({ team, name: names.pop(), peer: '', me: false });
    }
    const myTeam = roster.find(r => r.me).team;
    this.mid = Math.random().toString(36).slice(2, 8); this.lastMid = this.mid; this.evq.length = 0; this.evSeq = 0; this.hb = 0;
    this.arList = roster.map(r => [r.team === 'atk' ? 1 : 0, r.name, r.peer]);
    this.beginMatchUI(() => { G.startNetMatch({ side: myTeam, diff: this.cfg.d, rounds: this.cfg.r }, roster, 'host'); this.mode = 'host'; });
    for (const a of G.actors) { a.lastSeen = a.lastC = performance.now(); a.hadC = false; a.evSeq = -1; a.lastPres = null; a.rShot = -9; }
    this.st = 1; this.hsSig = '';
    this.myCh = []; this.rp({ st: 1, mid: this.mid, ar: this.arList, ros: null, S: null, E: null, ch: null });
    this.publish(); this.pubLobby();
  },
  beginMatchUI(startFn) {
    SFX.init(); if (SFX.master) SFX.master.gain.value = Settings.vol / 100 * 0.9;
    $('endscreen').classList.add('hidden'); $('pause').classList.add('hidden');
    HUD.show(true); G.hud = HUD; HUD.cache = {};
    startFn();
    Input.paused = false; $('menu').classList.add('hidden');
    if (G.player) Input.requestLock(); canvasEl.focus();
    const v = G.player; if (v) View.show(WEAPONS[v.cur].kind);
  },
  // события хоста → кольцо в presence
  evPush(type, ...args) { this.evq.push({ t: performance.now(), e: [++this.evSeq, type, ...args] }); },
  evShot(a, ex, ey, ez, s) { if (!s) return; this.evPush(1, a.idx, WIDX[a.cur], q100(ex), q100(ey), q100(ez), q100(s.x), q100(s.y), q100(s.z), s.kind, Math.round(s.nx * 10), Math.round(s.ny * 10), Math.round(s.nz * 10)); },
  evMelee(a) { this.evPush(1, a.idx, WIDX.knife, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0); },
  evKill(v, a, w, head) { this.evPush(2, v.idx, a ? a.idx : -1, w ? WIDX[w.id] : -1, head ? 1 : 0); },
  evHit(v, a, loss, head, killed) { this.evPush(5, v.idx, a ? a.idx : -1, loss | 0, head ? 1 : 0, killed ? 1 : 0); },
  evNade(n) { this.evPush(3, n.nid, GREN_ORDER.indexOf(n.type), n.owner ? n.owner.idx : -1, q100(n.x), q100(n.y), q100(n.z), q100(n.vx), q100(n.vy), q100(n.vz)); },
  evBoom(n) { this.evPush(4, n.nid, GREN_ORDER.indexOf(n.type), q100(n.x), q100(n.y), q100(n.z)); },

  publish() {
    if (!this.room || this.mode !== 'host') return;
    this.lastPubAt = performance.now();
    const A = G.actors.map(a => {
      const f = (a.alive ? 1 : 0) | (a.hasBomb ? 2 : 0) | (a.kit ? 4 : 0) | (a.reload > 0 ? 8 : 0) | (a.onGround ? 16 : 0) | ((a.scoped & 3) << 5);
      const pm = a.primary && a.ammo[a.primary] || { mag: 0, reserve: 0 }, sm = a.ammo[a.secondary] || { mag: 0, reserve: 0 }, n = a.nades;
      return [q100(a.x), q100(a.z), q100(a.y), q100(a.yaw), q100(a.pitch), Math.max(0, Math.ceil(a.hp)), Math.ceil(a.armor), WIDX[a.cur], f, Math.round(a.crouch * 10), a.money,
        a.primary ? WIDX[a.primary] : -1, WIDX[a.secondary], n.frag + n.flash * 10 + n.smoke * 100, pm.mag, pm.reserve, sm.mag, sm.reserve, a.kills, a.deaths,
        a.action ? (a.action.type === 'plant' ? 1 : 2) : 0, a.action ? Math.round(a.action.t * 10) : 0];
    });
    const b = G.bomb;
    const S = { q: ++this.hb, ph: Math.max(0, PHASES.indexOf(G.phase)), rd: G.round, sa: G.scoreAtk, sd: G.scoreDef, tg: G.target, fl: Math.round(G.freezeLeft * 10), rl: Math.round(G.roundLeft * 10), el: Math.round(G.endLeft * 10),
      w: G.lastWinner === 'atk' ? 1 : 0, rr: Math.max(0, REASONS.indexOf(G.lastReason)), b: [Math.max(0, BSTATES.indexOf(b.state)), q100(b.x), q100(b.z), Math.round(b.timer * 10), b.site === 'B' ? 1 : 0], a: A };
    const now = performance.now();
    this.evq = this.evq.filter(x => now - x.t < 700).slice(-34);
    let E = this.evq.map(x => x.e);
    let size = this.mirBytes({ S, E });
    while (size > 3900 && E.length) { E = E.slice(Math.max(1, Math.ceil(E.length / 4))); size = this.mirBytes({ S, E }); }
    this.lastSize = size;
    this.rp({ S, E });
  },

  // чтение ввода клиентов
  pollClients(dt) {
    const peers = this.room.peers(), now = performance.now();
    for (const a of G.actors) {
      if (!a.remote || !a.peer) continue;
      const p = peers.find(x => x.peer === a.peer);
      if (!p) { if (now - a.lastSeen > 2500) this.toBot(a, 'отключился'); continue; }
      const pr = p.presence || {};
      if (pr.C) { a.lastC = now; a.hadC = true; }
      if (pr.lv === this.mid || (!pr.C && now - a.lastC > (a.hadC ? 2500 : 10000))) { this.toBot(a, 'вышел из матча'); continue; }
      if (pr !== a.lastPres) {
        a.lastPres = pr; a.lastSeen = now;
        const C = pr.C;
        if (Array.isArray(C) && C.length >= 9 && C[0] === G.round && a.alive) {
          a.net = { x: nnum(d100(C[1]), 0, WORLD_W, a.x), z: nnum(d100(C[2]), 0, WORLD_H, a.z), y: nnum(d100(C[3]), 0, 6, 0), yaw: nnum(d100(C[4]), -1e4, 1e4, a.yaw), pitch: nnum(d100(C[5]), -1.6, 1.6, 0), crouch: nnum(C[6] / 10, 0, 1, 0) };
          const id = WLIST[C[7] | 0];
          if (id && id !== a.cur && this.owns(a, id)) { a.last = a.cur; a.cur = id; a.reload = 0; a.scoped = 0; a.fireCd = Math.max(a.fireCd, 0.42); }
          const f = C[8] | 0; a.triggerHeld = !!(f & 1); a.eHeld = !!(f & 2); a.scoped = a.weapon.scope ? ((f >> 2) & 3) : 0;
        }
        if (Array.isArray(pr.Q)) {
          for (const e of pr.Q) { if (!Array.isArray(e) || typeof e[0] !== 'number' || e[0] <= a.evSeq) continue; a.evSeq = e[0]; this.hostHandle(a, e); }
        }
      }
      a.wantAction = a.eHeld && a.alive ? (G.canPlant(a) ? 'plant' : (G.canDefuse(a) ? 'defuse' : null)) : null;
    }
  },
  owns(a, id) {
    if (id === 'knife') return true;
    if (id === a.primary || id === a.secondary) return true;
    return !!(WEAPONS[id] && WEAPONS[id].grenade && a.nades[id] > 0);
  },
  hostHandle(a, e) {
    if (!a.alive) return;
    switch (e[1]) {
      case 1: {   // выстрел: [seq,1,yaw*1000,pitch*1000,weaponIdx]
        const w = a.weapon; if (WLIST[e[4]] !== a.cur) return;
        if (a.net) { a.x = a.net.x; a.z = a.net.z; a.y = a.net.y; }
        const now = performance.now(); if (now - (a.rShot || 0) < w.cd * 500) return;   // защита от «скорострельности» — по реальному времени
        a.rShot = now; const oy = a.yaw, op = a.pitch;
        a.yaw = nnum(d1k(e[2]), -1e4, 1e4, a.yaw); a.pitch = nnum(d1k(e[3]), -1.6, 1.6, a.pitch);
        a.fireCd = 0;   // темп стрельбы ограничивает клиент, хост лишь проверяет (rShot) — иначе выстрелы теряются после смены оружия
        tryFire(a); a.yaw = oy; a.pitch = op; break;
      }
      case 2: { const id = e[2]; if (typeof id === 'string' && BUY_ITEMS.some(i => i && i.id === id)) buyItem(a, id); break; }
      case 3: {   // бросок гранаты: [seq,3,power*10,yaw*1000,pitch*1000]
        if (!a.weapon.grenade) return;
        if (a.net) { a.x = a.net.x; a.z = a.net.z; a.y = a.net.y; }
        if (performance.now() - (a.rNade || 0) < 400) return; a.rNade = performance.now();
        const oy = a.yaw, op = a.pitch; a.yaw = nnum(d1k(e[3]), -1e4, 1e4, a.yaw); a.pitch = nnum(d1k(e[4]), -1.6, 1.6, a.pitch);
        a.fireCd = 0;
        throwHeld(a, e[2] >= 8 ? 1 : 0.5); a.yaw = oy; a.pitch = op; break;
      }
      case 4: a.startReload(); break;
    }
  },
  // движение удалённого игрока на хосте (позиция приходит от клиента)
  remoteMove(a, dt) {
    const t = a.net; if (!t) { a.speedXZ = 0; a.vx = a.vz = 0; return; }
    const px = a.x, pz = a.z, k = 1 - Math.exp(-18 * dt), id = Math.max(dt, 1e-3);
    a.x = lerp(a.x, t.x, k); a.z = lerp(a.z, t.z, k); a.y = lerp(a.y, t.y, k); a.yaw += angDiff(a.yaw, t.yaw) * k; a.pitch = lerp(a.pitch, t.pitch, k); a.crouch = t.crouch;
    a.vx = (a.x - px) / id; a.vz = (a.z - pz) / id;
    a.speedXZ = lerp(a.speedXZ, Math.hypot(a.vx, a.vz), 1 - Math.exp(-12 * dt)); a.onGround = a.y < 0.08;
    if (a.onGround && a.speedXZ > 0.5) {
      a.walkPhase += a.speedXZ * dt * 2.3; a.stepDist += a.speedXZ * dt;
      if (a.stepDist > 1.9) { a.stepDist = 0; if (a.crouch < 0.5 && a.speedXZ > 3.2) { SFX.step(a.x, a.z, true); G.hearNoise(a, 24); } }
    }
  },
  // игрок ушёл — на его место встаёт бот
  toBot(a, why) {
    if (!a.remote) return;
    a.remote = false; a.net = null; const nm = a.name; a.peer = '';
    a.brain = new Brain(a, G.config.diff);
    if (this.arList[a.idx]) this.arList[a.idx][2] = '';
    if (a.alive) {
      if (a.team === 'atk') a.brain.setPlan(G.makeExecutePlan(a, G.atkSite));
      else { const s = pick(['A', 'B', 'M']), spot = s === 'M' ? randomOpenCellNear(MID_POINT.x, MID_POINT.z, 2, 5) : randomOpenCellNear(SITES[s].x, SITES[s].z, 3, 7, SITES[s]); a.brain.setPlan({ type: 'hold', x: spot.x, z: spot.z, watch: G.watchFor(spot, 'def') }); }
    }
    HUD.msg(nm + ' ' + why + ' — его заменил бот', 3000);
  },

  // ====================== КЛИЕНТ ======================
  clientBegin(pr) {
    const myPeer = this.myPeer || this.myPeerLabel();
    const roster = pr.ar.slice(0, 10).map(x => ({ team: x[0] ? 'atk' : 'def', name: cleanName(x[1]) || 'Игрок', peer: typeof x[2] === 'string' ? x[2] : '', me: x[2] === myPeer }));
    if (roster.length !== 10 || !roster.some(r => r.me)) return;
    this.lastMid = pr.mid; this.mid = pr.mid; this.lastEvSeq = -1; this.snapSeen = false; this.cq.length = 0; this.cSeq = 0; this.lastSnapAt = performance.now();
    const my = roster.find(r => r.me);
    this.beginMatchUI(() => { G.startNetMatch({ side: my.team, diff: this.cfg.d, rounds: this.cfg.r }, roster, 'client'); this.mode = 'client'; });
    this.lastHostPres = null; this.pollHost();
  },
  pollHost() {
    const hp = this.hostPeer(); if (!hp) return;
    const pr = hp.presence; if (pr === this.lastHostPres) return; this.lastHostPres = pr;
    if (pr.st !== 1 || pr.mid !== this.mid || !pr.S) return;
    this.lastSnapAt = performance.now(); this.applySnap(pr.S, pr.E);
  },
  applySnap(S, E) {
    const A = S.a; if (!Array.isArray(A) || A.length !== G.actors.length || !Array.isArray(S.b)) return;
    const newRound = S.rd !== G.round, prevPhase = G.phase, prevAlive = G.actors.map(a => a.alive);
    const phase = PHASES[S.ph] || 'live';
    if (newRound) this.clientNewRound(S, A);
    G.target = nnum(S.tg, 1, 20, 5); G.scoreAtk = nnum(S.sa, 0, 99, 0); G.scoreDef = nnum(S.sd, 0, 99, 0);
    G.phase = phase; G.freezeLeft = nnum(S.fl / 10, 0, 60, 0); G.roundLeft = nnum(S.rl / 10, 0, 300, 0); G.endLeft = nnum(S.el / 10, 0, 60, 0);
    G.lastWinner = S.w ? 'atk' : 'def'; G.lastReason = REASONS[S.rr] || '';
    // бомба
    const b = G.bomb, bp = b.state, bs = BSTATES[S.b[0]] || 'carried';
    b.state = bs; b.x = d100(S.b[1]); b.z = d100(S.b[2]); b.timer = S.b[3] / 10; b.site = S.b[4] ? 'B' : 'A';
    if (bs !== bp) {
      if (bs === 'planted') { bombModel.visible = true; bombModel.position.set(b.x, 0, b.z); SFX.planted(b.x, b.z); G.hud.onPlanted(b.site); }
      else if (bs === 'exploded') { SFX.explosion(b.x, b.z); G.explodeFX(b); }
      else if (bs === 'defused') { bombModel.userData.lit.intensity = 0; bombModel.userData.led.material.color.setHex(0x30ff60); SFX.defused(b.x, b.z); }
      else if (bs === 'carried') bombModel.visible = false;
    }
    // бойцы
    for (let i = 0; i < A.length; i++) this.applyRec(G.actors[i], A[i], newRound);
    // события раунда
    if (newRound) { G.viewActor = G.player; G.spectating = !G.player.alive; G.hud.onNewRound(); SFX.roundStart(); }
    if (phase !== prevPhase || newRound) {
      if (phase === 'live') G.hud.onLive();
      else if (phase === 'roundend') { const me = G.player.team; if (G.lastWinner === me) SFX.win(); else SFX.lose(); G.hud.onRoundEnd(G.lastWinner, G.lastReason); }
      else if (phase === 'matchend') { G.hud.onMatchEnd(); }
    }
    // события (кольцо)
    if (Array.isArray(E)) {
      if (!this.snapSeen) { this.snapSeen = true; for (const e of E) if (Array.isArray(e) && e[0] > this.lastEvSeq) this.lastEvSeq = e[0]; }
      else for (const e of E) { if (!Array.isArray(e) || typeof e[0] !== 'number' || e[0] <= this.lastEvSeq) continue; this.lastEvSeq = e[0]; try { this.onEv(e); } catch (err) {} }
    } else this.snapSeen = true;
  },
  clientNewRound(S, A) {
    G.round = S.rd; FX.clearHoles(); Nades.clear(); bombModel.visible = false; bombModel.userData.lit.intensity = 0; bombModel.userData.led.material.color.setHex(0xff2020);
    for (let i = 0; i < A.length; i++) {
      const a = G.actors[i], r = A[i];
      a.x = d100(r[0]); a.z = d100(r[1]); a.y = 0; a.yaw = d100(r[3]); a.pitch = 0; a.vx = a.vz = a.vy = 0; a.crouch = 0; a.onGround = true; a.deadT = 0; a.flashT = 0; a.swing = 0; a.blindT = 0; a.speedXZ = 0;
      a.net = { x: a.x, z: a.z, y: 0, yaw: a.yaw, pitch: 0, crouch: 0 }; a.action = null; a.reload = 0; a.fireCd = 0.3; a.heat = 0; a.punchP = a.punchY = 0; a.scoped = 0; a.alive = true; a.model.rotation.x = 0;
    }
    const p = G.player; p.last = p.secondary; if (View.stale !== undefined) View.stale = true;
  },
  applyRec(a, r, newRound) {
    if (!a || !Array.isArray(r) || r.length < 22) return;
    const f = r[8] | 0, alive = !!(f & 1), wasAlive = a.alive;
    a.hp = r[5]; a.armor = r[6]; a.money = r[10]; a.kills = r[18]; a.deaths = r[19]; a.kit = !!(f & 4); a.hasBomb = !!(f & 2);
    if (alive !== wasAlive) { a.alive = alive; a.deadT = 0; if (!alive) { a.action = null; a.scoped = 0; a.vx = a.vz = 0; } }
    const act = r[20] | 0; a.action = act && alive ? { type: act === 1 ? 'plant' : 'defuse', t: r[21] / 10, need: act === 1 ? T_PLANT : (a.kit ? T_DEFUSE_KIT : T_DEFUSE), tick: 1 } : null;
    const isMe = a === G.player;
    // инвентарь (для всех: нужен таблице и модели)
    const oldP = a.primary, oldS = a.secondary, pw = WLIST[r[11]], sw = WLIST[r[12]];
    a.primary = pw || null; a.secondary = sw || 'pistol';
    const nc = r[13] | 0; a.nades = { frag: nc % 10, flash: Math.floor(nc / 10) % 10, smoke: Math.floor(nc / 100) % 10 };
    if (isMe) {
      for (const t of GREN_ORDER) a.ammo[t] = { mag: a.nades[t], reserve: 0 };
      if (a.primary && !(a.reload > 0 && a.cur === a.primary)) a.ammo[a.primary] = { mag: r[14], reserve: r[15] }; else if (a.primary && a.ammo[a.primary]) a.ammo[a.primary].reserve = r[15];
      if (!(a.reload > 0 && a.cur === a.secondary)) a.ammo[a.secondary] = { mag: r[16], reserve: r[17] }; else if (a.ammo[a.secondary]) a.ammo[a.secondary].reserve = r[17];
      if (!newRound) {
        if (a.primary && a.primary !== oldP) { a.last = a.cur; a.cur = a.primary; a.reload = 0; a.scoped = 0; }
        else if (a.secondary !== oldS && a.cur === oldS) { a.last = a.cur; a.cur = a.secondary; a.reload = 0; a.scoped = 0; }
      }
      if (!this.owns(a, a.cur) || (WEAPONS[a.cur].grenade && !a.nades[a.cur])) { a.cur = a.primary || a.secondary; a.reload = 0; }
      if (newRound) a.cur = a.primary || a.secondary;
    } else {
      const id = WLIST[r[7]]; if (id) a.cur = id;
      a.reload = (f & 8) ? 1 : 0; a.scoped = (f >> 5) & 3;
      a.net = { x: d100(r[0]), z: d100(r[1]), y: d100(r[2]), yaw: d100(r[3]), pitch: d100(r[4]), crouch: r[9] / 10 };
    }
  },
  // события от хоста
  onEv(e) {
    const me = G.player, A = G.actors;
    switch (e[1]) {
      case 1: {   // выстрел
        const a = A[e[2]]; if (!a || a === me || !a.alive) return;
        const wid = WLIST[e[3]], w = WEAPONS[wid]; if (!w) return;
        if (wid === 'knife') { a.swing = 1; SFX.shot('knife', a.x, a.z); return; }
        a.flashT = 0.05; SFX.shot(w.cat, a.x, a.z, w.id);
        const ex = d100(e[4]), ey = d100(e[5]), ez = d100(e[6]), px = d100(e[7]), py = d100(e[8]), pz = d100(e[9]), kind = e[10];
        const dx = px - ex, dy = py - ey, dz = pz - ez, l = Math.hypot(dx, dy, dz) || 1, fx = dx / l, fy = dy / l, fz = dz / l;
        const yaw = a.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw);
        _tmpV1.set(ex + fx * 0.7 + rx * 0.22, ey + fy * 0.7 - 0.16, ez + fz * 0.7 + rz * 0.22); _tmpV2.set(px, py, pz);
        if (kind !== 2 && _tmpV1.distanceTo(_tmpV2) > 3 && (w.cat !== 'pistol' || Math.random() < 0.7)) FX.tracer(_tmpV1, _tmpV2);
        if (kind === 1) FX.impact({ x: px, y: py, z: pz }, { x: -fx * 0.4, y: 0.2, z: -fz * 0.4 }, 'blood');
        else if (kind === 0) FX.impact({ x: px, y: py, z: pz }, { x: e[11] / 10, y: e[12] / 10, z: e[13] / 10 }, 'wall');
        muzzleLight.position.set(ex + fx * 0.8, ey + fy * 0.8, ez + fz * 0.8); muzzleLight.intensity = 2.2;
        if (Math.hypot(a.x - camera.position.x, a.z - camera.position.z) < 28) FX.shell(ex + fx * 0.45 + rx * 0.2, ey - 0.12, ez + fz * 0.45 + rz * 0.2, rx, rz, w.cat);
        break;
      }
      case 2: {   // убийство
        const v = A[e[2]], k = e[3] >= 0 ? A[e[3]] : null, w = e[4] >= 0 ? WEAPONS[WLIST[e[4]]] : null; if (!v) return;
        if (k && k === me && k !== v && k.team !== v.team && w) Store.onKill(w.id);
        G.hud.onKill(v, k, w || null, !!e[5]);
        if (v === G.viewActor) { G.spectating = true; G.specIdx = 0; }
        break;
      }
      case 5: {   // попадание: [seq,5,victim,attacker,loss,head,killed]
        const v = A[e[2]], k = e[3] >= 0 ? A[e[3]] : null;
        if (k && k === me) { G.hud.hitMarker(!!e[6], !!e[5]); SFX.hitMarker(!!e[5]); }
        if (v === me) { SFX.hurt(); G.hud.onHurt(k); }
        break;
      }
      case 3: {   // бросок гранаты: [seq,3,nid,type,owner,x,y,z,vx,vy,vz]
        const own = e[4] >= 0 ? A[e[4]] : null; if (own === me) return;
        const type = GREN_ORDER[e[3]]; if (!type) return;
        const n = Nades.spawn(own, type, d100(e[5]), d100(e[6]), d100(e[7]), d100(e[8]), d100(e[9]), d100(e[10])); n.nid = e[2]; n.net = true;
        SFX.nadeThrow(n.x, n.z); break;
      }
      case 4: {   // взрыв: [seq,4,nid,type,x,y,z]
        const type = GREN_ORDER[e[3]]; if (!type) return;
        const x = d100(e[4]), y = d100(e[5]), z = d100(e[6]);
        let n = Nades.list.find(q => q.nid === e[2] && q.net);
        if (!n) { let bd = 12; for (const q of Nades.list) { if (!q.pred || q.type !== type || q.dead) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; n = q; } } }
        if (n) { n.x = x; n.y = y; n.z = z; n.dead = true; Nades.detonate(n); }
        else Nades.detonate({ type, x, y, z, owner: null, dead: true });
        break;
      }
    }
  },
  // кадр клиента: то, что на хосте делает G.update
  clientUpdate(dt) {
    G.time += dt;
    const b = G.bomb;
    if (G.phase === 'freeze') G.freezeLeft = Math.max(0, G.freezeLeft - dt);
    else if (G.phase === 'live') {
      if (b.state !== 'planted') G.roundLeft = Math.max(0, G.roundLeft - dt);
      else {
        b.timer -= dt; b.beepT -= dt;
        const frac = clamp(b.timer / T_BOMB, 0, 1), interval = lerp(0.13, 1.0, frac);
        if (b.beepT <= 0 && b.timer > 0) { b.beepT = interval; SFX.beep(b.x, b.z, frac < 0.25); bombModel.userData.lit.intensity = 2; bombModel.userData.led.material.color.setHex(0xff3030); G.ledOffAt = G.time + 0.07; }
        if (G.ledOffAt && G.time > G.ledOffAt) { bombModel.userData.lit.intensity = 0; bombModel.userData.led.material.color.setHex(0x601010); G.ledOffAt = 0; }
      }
    }
    const p = G.player;
    for (const a of G.actors) {
      if (a === p) {
        if (a.alive) { updateActorCommon(a, dt); if (a.action) { a.intent.mx = a.intent.mz = 0; a.intent.jump = false; } updateMovement(a, dt); } else { a.vx = a.vz = 0; a.flashT = Math.max(0, a.flashT - dt); }
      } else this.mirrorMove(a, dt);
      syncActorModel(a, dt);
    }
    if (b.state === 'dropped') { bombModel.visible = true; bombModel.position.set(b.x, 0, b.z); }
    if (b.state === 'planted') { bombModel.visible = true; bombModel.position.set(b.x, 0, b.z); const tl = Math.max(0, Math.ceil(b.timer)); bombModel.userData.display(String(Math.floor(tl / 60)).padStart(2, '0') + ':' + String(tl % 60).padStart(2, '0')); }
    Nades.update(dt);
    G.shake = Math.max(0, G.shake - dt * 1.4); G.flashWhite = Math.max(0, G.flashWhite - dt * 0.8);
  },
  mirrorMove(a, dt) {
    a.flashT = Math.max(0, a.flashT - dt); a.swing = Math.max(0, a.swing - dt * 3.5); if (a.blindT > 0) a.blindT = Math.max(0, a.blindT - dt);
    const t = a.net; if (!t || !a.alive) { a.speedXZ = 0; return; }
    const px = a.x, pz = a.z, k = 1 - Math.exp(-16 * dt), id = Math.max(dt, 1e-3);
    a.x = lerp(a.x, t.x, k); a.z = lerp(a.z, t.z, k); a.y = lerp(a.y, t.y, k); a.yaw += angDiff(a.yaw, t.yaw) * k; a.pitch = lerp(a.pitch, t.pitch, k); a.crouch = lerp(a.crouch, t.crouch, k);
    a.speedXZ = lerp(a.speedXZ, Math.hypot(a.x - px, a.z - pz) / id, 1 - Math.exp(-10 * dt)); a.onGround = a.y < 0.08;
    if (a.onGround && a.speedXZ > 0.5) {
      a.walkPhase += a.speedXZ * dt * 2.3; a.stepDist += a.speedXZ * dt;
      if (a.stepDist > 1.9) { a.stepDist = 0; if (a.crouch < 0.5 && a.speedXZ > 3.2) SFX.step(a.x, a.z, true); }
    }
  },
  // отправка своего состояния хосту
  sendC() {
    const p = G.player, r = this.room; if (!p || !r) return;
    const f = (p.triggerHeld ? 1 : 0) | (p.wantAction ? 2 : 0) | ((p.scoped & 3) << 2);
    const C = [G.round, q100(p.x), q100(p.z), q100(p.y), q100(p.yaw), q100(p.pitch), Math.round(p.crouch * 10), WIDX[p.cur], f];
    const now = performance.now(); this.cq = this.cq.filter(x => now - x.t < 2000).slice(-24);
    this.rp({ C, Q: this.cq.map(x => x.e) });
  },
  sendEv(type, ...args) { this.cq.push({ t: performance.now(), e: [++this.cSeq, type, ...args] }); },
  sendFire(yaw, pitch) { const p = G.player; this.sendEv(1, q1k(yaw), q1k(pitch), WIDX[p.cur]); },
  sendBuy(id) { this.sendEv(2, id); },
  sendNade(power, yaw, pitch) { this.sendEv(3, Math.round(power * 10), q1k(yaw), q1k(pitch)); },

  // ====================== интерфейс лобби ======================
  bindUI() {
    const nick = $('netNick'); nick.value = this.nick;
    nick.addEventListener('change', () => { this.nick = cleanName(nick.value) || this.nick; nick.value = this.nick; Settings.nick = this.nick; saveSettings(); this.pubLobby(); if (this.room) this.rp({ n: this.nick }); this.uiDirty = true; });
    $('netCreate').addEventListener('click', () => { SFX.init(); SFX.click(); this.createRoom(); });
    $('netLeave').addEventListener('click', () => { SFX.click(); this.leaveRoom(); });
    const msg = $('netMsg'); msg.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { this.sendChat(msg.value); msg.value = ''; } });
    nick.addEventListener('keydown', e => e.stopPropagation());
    $('netRooms').addEventListener('click', e => { const b = e.target.closest('[data-join]'); if (b) { SFX.init(); SFX.click(); this.joinRoom(b.dataset.join); } });
    $('netMain').addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b || !this.room) return; SFX.init(); SFX.click();
      const act = b.dataset.act, r = this.room;
      if (act === 'def' || act === 'atk') { this.wantTeam = act === 'def' ? 1 : 2; this.rp({ w: this.wantTeam }); }
      else if (act === 'ready') { this.ready = this.ready ? 0 : 1; this.rp({ rd: this.ready }); }
      else if (act === 'start') this.hostStart();
      else if (act === 'rounds' && this.isHost) { this.cfg.r = +b.dataset.v; this.rp({ cfg: { m: MAP_ID, r: this.cfg.r, d: this.cfg.d } }); }
      else if (act === 'diff' && this.isHost) { this.cfg.d = +b.dataset.v; this.rp({ cfg: { m: MAP_ID, r: this.cfg.r, d: this.cfg.d } }); }
      this.uiDirty = true;
    });
  },
  render(force) {
    if (!$('viewNet')) return;
    const set = (id, html) => { if (force || this.lastHtml[id] !== html) { this.lastHtml[id] = html; $(id).innerHTML = html; } };
    const L = NetIO.lobby, ok = this.avail && NetIO.ok;
    $('netDot').className = ok && NetIO.conn ? 'on' : '';
    $('netState').textContent = !ok ? (NetIO.err ? 'сеть недоступна' : 'подключение…') : (NetIO.conn ? 'онлайн' : 'переподключение…');
    $('netCreate').classList.toggle('hidden', !!this.room); $('netCreate').disabled = !ok;
    $('netLeave').classList.toggle('hidden', !this.room);
    $('netChatCtx').textContent = this.room ? '· комната ' + this.code.toUpperCase() : '· лобби';
    // комнаты
    if (ok) {
      const rooms = this.roomsList();
      $('netRoomCnt').textContent = rooms.length ? '· ' + rooms.length : '';
      set('netRooms', rooms.length ? rooms.map(r => {
        const mp = MAPS.find(m => m.id === r.m), full = r.n >= 10, can = !this.room && !r.s && !full && !!mp;
        return `<div class="rmRow ${r.me ? 'mine' : ''}"><div class="rmI"><b>${esc(r.c.toUpperCase())}</b><span>${esc(r.host)} · ${esc(mp ? mp.name : r.m)}</span><small>${r.n}/10 · до ${r.r} побед · ${r.s ? 'идёт матч' : 'ожидание'}</small></div><button class="nbtn sm" data-join="${esc(r.c)}" ${can ? '' : 'disabled'}>${r.s ? 'ИДЁТ' : (full ? 'ПОЛНА' : 'ВОЙТИ')}</button></div>`;
      }).join('') : '<div class="netEmpty">Открытых комнат нет. Создайте свою — другие игроки увидят её здесь.</div>');
      const ppl = L.peers().filter(p => p.presence && p.presence.n);
      $('netPplCnt').textContent = '· ' + ppl.length;
      set('netPeople', ppl.map(p => `<div class="pRow ${isSelf(p) ? 'me' : ''}"><i class="${p.presence.rm ? 'in' : ''}"></i><span>${esc(cleanName(p.presence.n) || 'Игрок')}${isSelf(p) ? ' (вы)' : ''}</span><small>${p.presence.rm ? 'комната ' + esc(String(p.presence.rm).toUpperCase()) : (p.presence.hs ? 'хост' : 'в лобби')}</small></div>`).join(''));
    } else { $('netRoomCnt').textContent = ''; set('netRooms', ''); set('netPeople', ''); }
    // центр
    if (!ok) {
      set('netMain', `<div class="netHint"><h2>Сетевая игра недоступна</h2><p>Онлайн-режим работает, когда страницу открывает вошедший в аккаунт участник организации-владельца или приглашённый гость. По публичной ссылке (без входа) комнаты не подключаются — одиночная игра с ботами при этом работает как обычно.</p></div>`);
    } else if (!this.room) {
      set('netMain', `<div class="netHint"><h2>СЕТЕВАЯ ИГРА 5×5</h2><p>Нажмите «Создать комнату» — вы станете хостом: матч считается у вас в браузере, остальные подключаются к коду комнаты. Пустые места в командах займут боты.</p><p class="sm">Хосту нужно держать вкладку открытой и на виду. Карту выберите до создания комнаты (вкладка «Играть»).</p></div>`);
    } else this.renderRoom(set);
  },
  renderRoom(set) {
    const r = this.room, peers = r.peers(), hp = this.hostPeer(), mapn = (MAPS.find(m => m.id === (hp && hp.presence.cfg ? hp.presence.cfg.m : MAP_ID)) || MAP).name;
    const slot = (t) => {
      const humans = this.ros.filter(x => x[1] === t), out = [];
      for (const [pid] of humans) {
        const p = peers.find(x => x.peer === pid); if (!p) continue;
        const pr = p.presence || {}, host = pr.host === 1;
        out.push(`<div class="rmSlot human ${isSelf(p) ? 'me' : ''} ${pr.rd ? 'rdy' : ''}"><b>${esc(cleanName(pr.n) || 'Игрок')}</b><small>${host ? '★ хост' : (pr.rd ? '✓ готов' : 'в комнате')}${isSelf(p) ? ' · вы' : ''}</small></div>`);
      }
      while (out.length < 5) out.push('<div class="rmSlot bot"><b>БОТ</b><small>займёт место</small></div>');
      return out.join('');
    };
    const isH = this.isHost, seg = (act, vals, cur) => vals.map(([v, n]) => `<button class="${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}" ${isH ? '' : 'disabled'}>${n}</button>`).join('');
    const myTeam = (this.ros.find(x => x[0] === this.myPeer) || [0, -1])[1];
    const html = `<div class="rmHead"><div><b>КОМНАТА ${esc(this.code.toUpperCase())}</b><span>карта: ${esc(mapn)}</span></div><div class="rmCfg"><span>до побед</span><div class="seg2">${seg('rounds', [[3, '3'], [5, '5'], [8, '8']], this.cfg.r)}</div><span>боты</span><div class="seg2">${seg('diff', [[0, 'Новичок'], [1, 'Опытный'], [2, 'Профи']], this.cfg.d)}</div></div></div>
      <div class="rmTeams"><div class="rmTeam def"><div class="rmTh"><span>ЗАЩИТА</span><button class="nbtn sm" data-act="def" ${myTeam === 0 ? 'disabled' : ''}>${myTeam === 0 ? 'вы здесь' : 'ПЕРЕЙТИ'}</button></div>${slot(0)}</div><div class="rmTeam atk"><div class="rmTh"><span>АТАКА</span><button class="nbtn sm" data-act="atk" ${myTeam === 1 ? 'disabled' : ''}>${myTeam === 1 ? 'вы здесь' : 'ПЕРЕЙТИ'}</button></div>${slot(1)}</div></div>
      <div class="rmFoot"><div class="rmNote">${isH ? 'Вы — хост: матч считается в вашем браузере. Пустые слоты займут боты.' : 'Ждём, пока хост начнёт матч.'}</div>${isH ? '' : `<button class="nbtn" data-act="ready">${this.ready ? 'НЕ ГОТОВ' : 'ГОТОВ'}</button>`}${isH ? '<button class="goBtn sm" data-act="start">НАЧАТЬ МАТЧ</button>' : ''}</div>`;
    set('netMain', html);
  },
};
