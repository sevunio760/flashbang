// ===================================================================
//  UI + INPUT: HUD, радар, закупка, таблица, управление
// ===================================================================
const $ = id => document.getElementById(id);
const Settings = { sens: 5, vol: 60 };
try { const s = JSON.parse(localStorage.getItem('flashpoint') || '{}'); if (s.sens) Settings.sens = s.sens; if (s.vol !== undefined) Settings.vol = s.vol; if (s.quality !== undefined) Settings.quality = s.quality; if (s.cfg) Settings.cfg = s.cfg; if (s.bloom !== undefined) Settings.bloom = s.bloom; if (s.film !== undefined) Settings.film = s.film; if (s.nick) Settings.nick = String(s.nick).slice(0, 16); } catch (e) {}
function saveSettings() { try { localStorage.setItem('flashpoint', JSON.stringify(Settings)); } catch (e) {} }

const BUY_CATS = [
  { key: '1', name: 'Пистолеты', items: ['pistol', 'pistol2', 'mpistol', 'revolver'] },
  { key: '2', name: 'Тяжёлое', items: ['shotgun', 'shotgun2', 'sniper', 'sniper2', 'lmg'] },
  { key: '3', name: 'Пистолеты-пулемёты', items: ['smg2', 'smg', 'smg3'] },
  { key: '4', name: 'Винтовки', items: ['rifle2', 'rifle', 'rifle3'] },
  { key: '5', name: 'Снаряжение', items: ['armor', 'kit'] },
  { key: '6', name: 'Гранаты', items: ['frag', 'flash', 'smoke'] },
];
const GEAR = {
  armor: { id: 'armor', name: 'Бронежилет', desc: '+100 брони', price: 650 },
  kit: { id: 'kit', name: 'Набор сапёра', desc: 'обезвреживание за 5 с · только защита', price: 400 },
  frag: { id: 'frag', name: 'Осколочная граната', desc: 'урон по площади · ПКМ — бросок снизу', price: 300 },
  flash: { id: 'flash', name: 'Светошумовая граната', desc: 'ослепляет · до 2 шт.', price: 200 },
  smoke: { id: 'smoke', name: 'Дымовая граната', desc: 'закрывает обзор на 18 с', price: 300 },
};
const buyInfo = id => GEAR[id] || (WEAPONS[id] ? { id, name: WEAPONS[id].name, desc: WEAPONS[id].desc || '', price: WEAPONS[id].price } : null);
const BUY_ITEMS = BUY_CATS.flatMap(c => c.items.map(id => buyInfo(id)));

// покупка предмета бойцом p (для игрока, удалённого игрока на хосте) → 'ok' | 'money' | 'max' | 'na' | 'own' | 'bad'
function buyItem(p, id) {
  if (!p || G.phase !== 'freeze' || !p.alive) return 'bad';
  const it = buyInfo(id); if (!it) return 'bad';
  const w = WEAPONS[id];
  if (w && !w.grenade && (w.slot === 0 ? p.primary === id : p.secondary === id)) return 'own';
  if (p.money < it.price) return 'money';
  if (id === 'armor') { if (p.armor >= 100) return 'own'; p.armor = 100; }
  else if (id === 'kit') { if (p.team !== 'def' || p.kit) return 'na'; p.kit = true; }
  else if (w && w.grenade) { if (!p.giveNade(id)) return 'max'; }
  else p.giveWeapon(id);
  p.money -= it.price; return 'ok';
}

const HUD = {
  els: {}, cache: {}, msgT: 0, hitT: 0, dmgT: 0, bannerT: 0, kfList: [], buyOpen: false, scoreOpen: false, radarMap: null, tagEls: [], lastRadar: 0,
  init() {
    this.radarCtx = $('radar').getContext('2d');
    // карта для радара
    const s = 8, cv = document.createElement('canvas'); cv.width = GRID_W * s; cv.height = GRID_H * s;
    const c = cv.getContext('2d'); c.fillStyle = '#0c1118'; c.fillRect(0, 0, cv.width, cv.height);
    for (let r = 0; r < GRID_H; r++) for (let q = 0; q < GRID_W; q++) {
      const h = hgrid[r * GRID_W + q];
      if (h === 0) { c.fillStyle = '#3a4656'; c.fillRect(q * s, r * s, s, s); }
      else if (h < H_WALL) { c.fillStyle = h >= H_CRATE ? '#6b5a3c' : '#566070'; c.fillRect(q * s, r * s, s, s); }
    }
    c.font = 'bold 22px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd23c';
    for (const k of ['A', 'B']) c.fillText(k, SITES[k].x / CELL * s, SITES[k].z / CELL * s);
    this.radarMap = cv; this.radarScale = s / CELL;
    for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.style.display = 'none'; $('tags').appendChild(d); this.tagEls.push(d); }
    this.buildSlots();
  },
  buildSlots() { $('slots').innerHTML = '<span id="sl0">1</span><span id="sl1">2</span><span id="sl2">3</span><span id="sl3">4</span>'; },
  show(v) { $('hud').classList.toggle('hidden', !v); },
  set(id, text) { if (this.cache[id] !== text) { this.cache[id] = text; $(id).textContent = text; } },
  msg(t, ms = 2200) { const e = $('msg'); e.textContent = t; e.classList.add('show'); this.msgT = ms / 1000; },
  onWeapon() {},
  onShot() {},
  hitMarker(kill, head) { const e = $('hitmarker'); e.className = 'on' + (kill ? ' kill' : (head ? ' head' : '')); this.hitT = 0.14; },
  onHurt(att) {
    $('vignette').style.opacity = String(clamp(1 - G.player.hp / 100, 0.15, 0.9)); this.vigT = 0.5;
    if (att && G.player) { this.dmgFrom = { x: att.x, z: att.z }; this.dmgT = 0.9; }
  },
  onKill(v, a, w, head) {
    const kf = document.createElement('div'); kf.className = 'kf' + ((G.player && (a === G.player || v === G.player)) ? ' me' : '');
    const an = a ? `<span class="${a.team}">${a.name}</span>` : '<span>💥</span>';
    const wn = w ? w.name : 'Взрыв';
    kf.innerHTML = `${an}<span class="w">${wn}</span>${head ? '<span class="hs">✦</span>' : ''}<span class="${v.team}">${v.name}</span>`;
    $('killfeed').prepend(kf); this.kfList.push({ el: kf, t: 6 });
    if (this.kfList.length > 6) { const o = this.kfList.shift(); o.el.remove(); }
    if (v === G.player) this.msg('Вы погибли', 2500);
  },
  onNewRound() {
    const b = $('banner'); b.classList.add('hidden'); $('vignette').style.opacity = 0;
    this.msg(`Раунд ${G.round}`, 1800);
    if (G.player && !G.spectateOnly) this.openBuy(true); else this.closeBuy();
  },
  onLive() { this.closeBuy(); SFX.roundStart(); this.msg(G.player && G.player.team === 'atk' ? 'Начали! Установите бомбу на точку A или B' : 'Начали! Не дайте поставить бомбу', 2600); },
  onPlanted(site) { this.msg(`Бомба установлена — точка ${site}`, 3000); },
  onRoundEnd(winner, reason) {
    const b = $('banner'), me = G.player ? G.player.team : null;
    b.classList.remove('hidden', 'win', 'lose', 'neutral');
    b.classList.add(!me ? 'neutral' : (winner === me ? 'win' : 'lose'));
    b.querySelector('.b1').textContent = !me ? (winner === 'atk' ? 'ПОБЕДА АТАКИ' : 'ПОБЕДА ЗАЩИТЫ') : (winner === me ? 'РАУНД ВЫИГРАН' : 'РАУНД ПРОИГРАН');
    b.querySelector('.b2').textContent = reason;
    this.closeBuy();
  },
  onMatchEnd() {
    const me = G.player ? G.player.team : null;
    const atkWon = G.scoreAtk > G.scoreDef;
    const winTeam = atkWon ? 'atk' : 'def';
    $('endTitle').textContent = !me ? (atkWon ? 'ПОБЕДА АТАКИ' : 'ПОБЕДА ЗАЩИТЫ') : (winTeam === me ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ');
    $('endTitle').style.color = !me ? '#fff' : (winTeam === me ? '#7dff95' : '#ff6a5a');
    $('endSub').textContent = `Счёт: Защита ${G.scoreDef} : ${G.scoreAtk} Атака`;
    $('endTable').innerHTML = this.scoreTables();
    { let rw = null; if (G.player && !G.spectateOnly) rw = Store.matchEnd({ won: winTeam === me, kills: G.player.kills, roundsWon: me === 'atk' ? G.scoreAtk : G.scoreDef }); $('endReward').innerHTML = rw ? Meta.rewardHtml(rw) : ''; if (rw) { Meta.thumbs($('endReward')); SFX.coin(); } }
    $('endscreen').classList.remove('hidden'); document.exitPointerLock && document.exitPointerLock();
    Input.paused = true;
  },
  // ---------- закупка ----------
  openBuy(auto) {
    if (!G.player || G.phase !== 'freeze') return;
    this.buyOpen = true; this.awaitItem = false; this.renderBuy(); $('buy').classList.remove('hidden');
  },
  closeBuy() { this.buyOpen = false; $('buy').classList.add('hidden'); },
  buyCat: 0,
  renderBuy() {
    const p = G.player; if (!p) return;
    let h = `<div class="buy-panel"><h3><span>ЗАКУПКА</span><span class="m">$${p.money}</span></h3><div class="t">цифра — раздел, затем цифра — предмет · B — закрыть</div>`;
    BUY_CATS.forEach((c, ci) => {
      const open = ci === this.buyCat;
      h += `<div class="buy-cat ${open ? 'open' : ''}" data-cat="${ci}"><span class="k">${c.key}</span><span class="n">${c.name}</span><span class="ar">${open ? '▾' : '▸'}</span></div>`;
      if (!open) return;
      c.items.forEach((id, ii) => {
        const it = buyInfo(id), w = WEAPONS[id];
        const own = w && !w.grenade ? (w.slot === 0 ? p.primary === id : p.secondary === id) : ((id === 'armor' && p.armor >= 100) || (id === 'kit' && p.kit) || (w && w.grenade && p.nades[id] >= GREN_MAX[id]));
        const na = id === 'kit' && p.team !== 'def';
        const can = p.money >= it.price && !own && !na;
        let stat = ''; if (w && w.dmg && !w.grenade) stat = `<em>урон ${w.dmg}${w.pellets ? '×' + w.pellets : ''} · ${w.mag} пат.</em>`;
        h += `<div class="buy-item ${can ? '' : 'no'} ${own ? 'own' : ''}" data-id="${id}"><span class="k">${ii + 1}</span><span class="n">${it.name}<small>${it.desc}${stat ? ' · ' : ''}${stat}</small></span><span class="p">${own ? '✓' : (it.price ? '$' + it.price : 'бесплатно')}</span></div>`;
      });
    });
    $('buy').innerHTML = h + '</div>';
    $('buy').querySelectorAll('.buy-item').forEach(el => el.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); this.buy(el.dataset.id); }));
    $('buy').querySelectorAll('.buy-cat').forEach(el => el.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); this.buyCat = +el.dataset.cat; this.renderBuy(); }));
  },
  buyKey(n) {   // цифра: пункт текущего раздела (1..N); с зажатым Alt или в других случаях — смена раздела
    const c = BUY_CATS[this.buyCat], id = c && c.items[n - 1];
    if (id) this.buy(id);
  },
  buy(id) {
    const p = G.player; if (!p || G.phase !== 'freeze' || !p.alive) return;
    if (Net.mode === 'client') {   // покупку выполняет хост
      const it = buyInfo(id); if (!it) return;
      if (p.money < it.price) { SFX.deny(); this.msg('Недостаточно денег', 1200); return; }
      Net.sendBuy(id); SFX.buy(); return;
    }
    const r = buyItem(p, id);
    if (r === 'ok') { SFX.buy(); this.renderBuy(); }
    else if (r === 'money') { SFX.deny(); this.msg('Недостаточно денег', 1200); }
    else if (r === 'max') { SFX.deny(); this.msg('Больше взять нельзя', 1000); }
    else if (r === 'na') SFX.deny();
  },
  // ---------- таблица ----------
  scoreTables() {
    const mk = team => {
      const rows = G.actors.filter(a => a.team === team).sort((a, b) => b.kills - a.kills);
      let h = `<table class="sb ${team}"><tr><th>${team === 'def' ? 'ЗАЩИТА' : 'АТАКА'}</th><th>У</th><th>С</th><th>$</th></tr>`;
      for (const a of rows) h += `<tr class="${a.alive ? '' : 'dead'} ${a === G.player ? 'me' : ''}"><td>${a.name}${a.hasBomb && a.alive ? ' 💣' : ''}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${(G.player && a.team === G.player.team) || !G.player ? a.money : '—'}</td></tr>`;
      return h + '</table>';
    };
    return mk('def') + mk('atk');
  },
  renderScore() {
    $('scoreboard').innerHTML = `<div class="panel"><div class="sb-head"><span class="d">ЗАЩИТА ${G.scoreDef}</span><span>РАУНД ${G.round} · до ${G.target}</span><span class="a">${G.scoreAtk} АТАКА</span></div>${this.scoreTables()}</div>`;
  },
  // ---------- радар ----------
  drawRadar() {
    const v = G.viewActor; if (!v) return;
    const ctx = this.radarCtx, W = 190, H = 190, s = this.radarScale;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2 - 2, 0, 6.3); ctx.clip();
    ctx.translate(W / 2, H / 2); ctx.rotate(v.yaw); ctx.translate(-v.x * s, -v.z * s);
    ctx.drawImage(this.radarMap, 0, 0);
    const myTeam = G.player ? G.player.team : v.team;
    // бомба
    const b = G.bomb;
    if (b.state === 'planted' || b.state === 'dropped') { ctx.fillStyle = b.state === 'planted' ? '#ff3a3a' : '#ffd23c'; ctx.beginPath(); ctx.arc(b.x * s, b.z * s, 5, 0, 6.3); ctx.fill(); }
    // видимость врагов: если хоть один живой союзник видит
    const allies = G.actors.filter(a => a.alive && a.team === myTeam);
    for (const a of G.actors) {
      if (!a.alive) continue;
      const ally = a.team === myTeam || G.spectateOnly;
      let vis = ally;
      if (!ally) {
        for (const m of allies) { if (Math.hypot(m.x - a.x, m.z - a.z) < 60 && hasLOS(m.x, m.eyeY(), m.z, a.x, a.y + 1.3, a.z)) { vis = true; break; } }
      }
      if (!vis) continue;
      ctx.save(); ctx.translate(a.x * s, a.z * s); ctx.rotate(-a.yaw);
      ctx.fillStyle = a.team === 'def' ? '#52a8ff' : '#ff9a3c';
      if (a === v) { ctx.fillStyle = '#fff'; }
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 4.5); ctx.lineTo(0, 2); ctx.lineTo(-4.5, 4.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  },
  // ---------- ники ----------
  updateTags() {
    const v = G.viewActor; let n = 0;
    if (v && G.phase !== 'menu') {
      for (const a of G.actors) {
        if (!a.alive || a === v || a.team !== v.team || n >= this.tagEls.length) continue;
        if (!hasLOS(v.x, v.eyeY(), v.z, a.x, a.y + 1.5, a.z)) continue;
        _tmpV1.set(a.x, a.y + 2.0 - 0.3 * a.crouch, a.z).project(camera);
        if (_tmpV1.z > 1 || _tmpV1.z < -1) continue;
        const e = this.tagEls[n++]; e.style.display = 'block'; e.textContent = a.name + (a.hasBomb ? ' 💣' : '');
        e.style.left = ((_tmpV1.x * 0.5 + 0.5) * window.innerWidth) + 'px'; e.style.top = ((-_tmpV1.y * 0.5 + 0.5) * window.innerHeight) + 'px';
        e.style.color = a.team === 'def' ? '#52a8ff' : '#ff9a3c';
      }
    }
    for (; n < this.tagEls.length; n++) this.tagEls[n].style.display = 'none';
  },
  update(dt) {
    const v = G.viewActor, p = G.player;
    if (!v) return;
    // таймер/счёт
    const t = G.bomb.state === 'planted' ? Math.max(0, G.bomb.timer) : (G.phase === 'freeze' ? G.freezeLeft : G.roundLeft);
    const mm = Math.floor(t / 60), ss = Math.floor(t % 60);
    this.set('timeTxt', G.bomb.state === 'planted' ? `💣 ${Math.ceil(t)}` : `${mm}:${String(ss).padStart(2, '0')}`);
    $('timeTxt').classList.toggle('bomb', G.bomb.state === 'planted');
    this.set('roundTxt', `Раунд ${G.round}`);
    this.set('sDef', String(G.scoreDef)); this.set('sAtk', String(G.scoreAtk));
    for (const team of ['def', 'atk']) {
      const list = G.actors.filter(a => a.team === team), key = team + list.map(a => a.alive ? 1 : 0).join('');
      if (this.cache['al' + team] !== key) { this.cache['al' + team] = key; $('alive' + (team === 'def' ? 'Def' : 'Atk')).innerHTML = list.map(a => `<i class="${a.alive ? '' : 'dead'}"></i>`).join(''); }
    }
    // здоровье / оружие
    this.set('hpVal', String(Math.max(0, Math.ceil(v.hp)))); $('hpVal').classList.toggle('low', v.hp <= 30);
    this.set('arVal', String(Math.ceil(v.armor)));
    const w = v.weapon, am = v.ammo[w.id];
    this.set('wName', w.name);
    this.set('magVal', w.id === 'knife' ? '—' : String(am ? am.mag : 0)); this.set('resVal', (w.id === 'knife' || w.grenade) ? '' : '/ ' + (am ? am.reserve : 0));
    $('br').querySelector('.ammo').classList.toggle('low', !!am && w.id !== 'knife' && !w.grenade && am.mag <= Math.ceil(w.mag * 0.25));
    this.set('moneyVal', '$' + v.money);
    const ic = []; if (v.hasBomb) ic.push('<span>💣 БОМБА</span>'); if (v.kit) ic.push('<span>🔧 НАБОР</span>');
    const icKey = ic.join(''); if (this.cache.icons !== icKey) { this.cache.icons = icKey; $('icons').innerHTML = icKey; }
    $('sl0').style.display = v.primary ? '' : 'none'; $('sl0').textContent = '1 · ' + (v.primary ? WEAPONS[v.primary].name : '');
    $('sl1').textContent = '2 · ' + WEAPONS[v.secondary].name; $('sl2').textContent = '3 · Нож';
    { const n = v.nades || { frag: 0, flash: 0, smoke: 0 }, tot = n.frag + n.flash + n.smoke; $('sl3').style.display = tot ? '' : 'none'; $('sl3').textContent = '4 · ' + (n.frag ? '💥' : '') + '⚡'.repeat(n.flash) + (n.smoke ? '☁' : ''); $('sl3').className = w.grenade ? 'on' : ''; }
    $('sl0').className = v.cur === v.primary ? 'on' : ''; $('sl1').className = v.cur === v.secondary ? 'on' : ''; $('sl2').className = v.cur === 'knife' ? 'on' : '';
    // прицел
    const spread = currentSpread(v), pxDeg = window.innerHeight / camera.fov;
    const gap = clamp(3 + spread * pxDeg * 0.6, 3, 70);
    const ch = $('crosshair');
    ch.style.display = (v.scoped || !v.alive || v.cur === 'knife') ? 'none' : 'block';
    ch.querySelector('.l').style.left = (-gap - 9) + 'px'; ch.querySelector('.r').style.left = gap + 'px';
    ch.querySelector('.t').style.top = (-gap - 9) + 'px'; ch.querySelector('.b').style.top = gap + 'px';
    $('scope').classList.toggle('on', !!v.scoped && v.alive);
    // прогресс закладки/обезвреживания
    const act = v.action;
    $('progress').classList.toggle('hidden', !act);
    if (act) { this.set('progLabel', act.type === 'plant' ? 'Установка бомбы…' : 'Обезвреживание…'); $('progBar').firstElementChild.style.width = (clamp(act.t / act.need, 0, 1) * 100) + '%'; }
    // подсказки
    let hint = '';
    if (p && p.alive && G.phase === 'live') {
      if (G.canPlant(p) && !p.action) hint = 'Удерживайте E — установить бомбу';
      else if (G.canDefuse(p) && !p.action) hint = 'Удерживайте E — обезвредить бомбу' + (p.kit ? '' : ' (10 с)');
      else if (p.hasBomb && G.roundElapsed < 12) hint = 'У вас бомба — несите на точку A или B';
    }
    this.set('hint', hint);
    // оверлеи затухания
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) $('msg').classList.remove('show'); }
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) $('hitmarker').className = ''; }
    if (this.vigT > 0) { this.vigT -= dt; if (this.vigT <= 0 && p && p.alive) $('vignette').style.opacity = '0'; }
    if (this.dmgT > 0 && this.dmgFrom && p) {
      this.dmgT -= dt;
      const ang = Math.atan2(-(this.dmgFrom.x - p.x), -(this.dmgFrom.z - p.z)) - p.yaw;
      $('dmgdir').firstElementChild.style.transform = `rotate(${-ang}rad)`; $('dmgdir').className = 'on';
      if (this.dmgT <= 0) $('dmgdir').className = '';
    }
    for (let i = this.kfList.length - 1; i >= 0; i--) { const k = this.kfList[i]; k.t -= dt; if (k.t < 0.6) k.el.style.opacity = 0; if (k.t <= 0) { k.el.remove(); this.kfList.splice(i, 1); } }
    $('white').style.opacity = String(clamp(Math.max(G.flashWhite, (G.viewActor && G.viewActor.blindT > 0) ? Math.min(1, G.viewActor.blindT / ((G.viewActor.blindMax || 1) * 0.5)) : 0), 0, 1));
    // режим наблюдения
    const spec = $('spec');
    if (!p || !p.alive) { spec.classList.remove('hidden'); spec.innerHTML = `Наблюдение: ${v.name}<small>ЛКМ / ПКМ — следующий боец</small>`; } else spec.classList.add('hidden');
    // закупка: подсказка
    const fz = $('freezeInfo');
    if (G.phase === 'freeze') { fz.classList.remove('hidden'); fz.innerHTML = `Подготовка: ${Math.ceil(G.freezeLeft)} с${p ? '<small>B — закупка</small>' : ''}`; } else fz.classList.add('hidden');
    if (this.buyOpen) { const k = 'buy' + (p ? p.money : 0); if (this.cache.buyk !== k) { this.cache.buyk = k; this.renderBuy(); } }
    // радар (30 к/с)
    this.lastRadar += dt; if (this.lastRadar > 0.033) { this.lastRadar = 0; this.drawRadar(); }
    this.updateTags();
    if (this.scoreOpen) this.renderScore();
  },
};

// ===================================================================
//  INPUT
// ===================================================================
const Input = {
  keys: {}, locked: false, fallback: false, paused: true, fireDown: false, fireClick: false, cx: 0, cy: 0, curX: 0, curY: 0, rmbClick: false,
  init() {
    document.addEventListener('keydown', e => this.onKey(e, true));
    document.addEventListener('keyup', e => this.onKey(e, false));
    canvasEl.addEventListener('mousedown', e => this.onMouse(e, true));
    window.addEventListener('mouseup', e => this.onMouse(e, false));
    document.addEventListener('mousemove', e => this.onMove(e));
    canvasEl.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('contextmenu', e => { if (!this.paused) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvasEl;
      if (this.locked) { this.fallback = false; $('nolock').classList.add('hidden'); }
      if (!this.locked && !this.paused && !this.fallback && G.phase !== 'matchend') this.pause();
    });
    document.addEventListener('pointerlockerror', () => this.enterFallback());
    window.addEventListener('blur', () => { this.keys = {}; this.fireDown = false; if (!this.paused && G.phase !== 'menu') this.pause(); });
    window.addEventListener('wheel', e => { if (!this.paused && G.player && G.player.alive) { G.player.select(e.deltaY > 0 ? (G.player.cur === G.player.primary ? 1 : (G.player.cur === G.player.secondary ? 2 : 0)) : (G.player.cur === 'knife' ? 1 : (G.player.cur === G.player.secondary ? 0 : 2))); } }, { passive: true });
  },
  requestLock() {
    try {
      const p = canvasEl.requestPointerLock();
      if (p && p.catch) p.catch(() => this.enterFallback());
    } catch (e) { this.enterFallback(); }
    // если захват не состоялся — режим «курсор-руль»
    setTimeout(() => { if (!this.locked && !this.paused) this.enterFallback(); }, 350);
  },
  enterFallback() { if (this.fallback) return; this.fallback = true; $('nolock').classList.remove('hidden'); canvasEl.style.cursor = 'crosshair'; },
  resume() {
    this.paused = false; $('pause').classList.add('hidden'); $('menu').classList.add('hidden');
    SFX.init(); if (G.player) this.requestLock(); canvasEl.focus();
  },
  pause() {
    if (this.paused) return; this.paused = true; this.fireDown = false;
    $('pause').classList.remove('hidden'); $('pauseSub').textContent = this.fallback ? 'Нажмите «Продолжить» или P' : 'Кликните, чтобы продолжить';
  },
  onKey(e, down) {
    const code = e.code;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) && (!this.paused || G.phase !== 'menu')) e.preventDefault();
    this.keys[code] = down;
    if (!down) { if (code === 'Tab') { HUD.scoreOpen = false; $('scoreboard').classList.add('hidden'); } return; }
    if (e.repeat) return;
    if (code === 'Escape' && !this.paused && G.phase !== 'menu' && !this.locked) { this.pause(); return; }
    if (code === 'KeyP' && G.phase !== 'menu') { if (this.paused) this.resume(); else this.pause(); return; }
    if (this.paused) return;
    const p = G.player;
    if (code === 'Tab') { HUD.scoreOpen = true; HUD.renderScore(); $('scoreboard').classList.remove('hidden'); }
    if (code === 'KeyB') { if (HUD.buyOpen) HUD.closeBuy(); else HUD.openBuy(); }
    if (HUD.buyOpen && /^Digit[1-9]$/.test(code)) { const n = +code.slice(5); if (HUD.awaitItem) { HUD.awaitItem = false; HUD.buyKey(n); } else if (BUY_CATS[n - 1]) { HUD.buyCat = n - 1; HUD.awaitItem = true; HUD.renderBuy(); } return; }
    if (!p || !p.alive) { if (code === 'Space') G.cycleSpectate(1); return; }
    if (code === 'Digit1') p.select(0); else if (code === 'Digit2') p.select(1); else if (code === 'Digit3') p.select(2); else if (code === 'Digit4') p.select(3); else if (code === 'KeyF') View.inspect();
    else if (code === 'KeyQ') { const t = p.last === p.cur ? p.secondary : p.last; p.select(WEAPONS[t].grenade ? 3 : (t === p.primary ? 0 : (t === p.secondary ? 1 : 2))); }
    else if (code === 'KeyR') p.startReload();
    else if (code === 'KeyM') { SFX.muted = !SFX.muted; HUD.msg(SFX.muted ? 'Звук выключен' : 'Звук включён', 1000); }
  },
  onMouse(e, down) {
    if (G.phase === 'menu') return;
    if (this.paused) return;
    if (e.button === 0) { this.fireDown = down; if (down) this.fireClick = true; if (down && !this.locked) this.requestLock(); }
    if (e.button === 2 && down) this.rmbClick = true;
  },
  onMove(e) {
    this.curX = e.clientX; this.curY = e.clientY;
    if (this.paused || !this.locked) return;
    const p = G.player; if (!p || !p.alive) return;
    const k = 0.00042 * Settings.sens * (p.scoped ? (p.scoped === 2 ? 0.2 : 0.45) : 1);
    p.yaw -= e.movementX * k; p.pitch = clamp(p.pitch - e.movementY * k, -1.5, 1.5);
  },
  // применить ввод к игроку (каждый кадр)
  apply(dt) {
    const p = G.player;
    if (!p) { if (!this.paused) { if (this.fireClick) G.cycleSpectate(1); if (this.rmbClick) G.cycleSpectate(-1); } this.fireClick = this.rmbClick = false; return; }
    const it = p.intent; it.mx = it.mz = 0; p.wantAction = null;
    if (this.paused) { it.jump = false; return; }
    const K = this.keys;
    if (p.alive) {
      // обзор стрелками / курсор-руль
      let ly = 0, lp = 0;
      if (K.ArrowLeft) ly += 1; if (K.ArrowRight) ly -= 1; if (K.ArrowUp) lp += 1; if (K.ArrowDown) lp -= 1;
      if (this.fallback && !this.locked) {
        const nx = (this.curX - window.innerWidth / 2) / (window.innerWidth / 2), ny = (this.curY - window.innerHeight / 2) / (window.innerHeight / 2);
        const dz = 0.12, f = v => Math.abs(v) < dz ? 0 : (v - Math.sign(v) * dz) / (1 - dz);
        p.yaw -= f(nx) * Math.abs(f(nx)) * 3.4 * (Settings.sens / 5) * dt * (p.scoped ? 0.4 : 1);
        p.pitch = clamp(p.pitch - f(ny) * Math.abs(f(ny)) * 2.4 * (Settings.sens / 5) * dt, -1.5, 1.5);
      }
      p.yaw += ly * 2.0 * dt; p.pitch = clamp(p.pitch + lp * 1.5 * dt, -1.5, 1.5);
      // движение
      const fwd = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), str = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
      if (fwd || str) {
        const l = Math.hypot(fwd, str), s = Math.sin(p.yaw), c = Math.cos(p.yaw);
        it.mx = (-s * fwd + c * str) / l; it.mz = (-c * fwd - s * str) / l;
      }
      it.walk = !!K.ShiftLeft || !!K.ShiftRight; it.jump = !!K.Space; it.crouch = !!(K.ControlLeft || K.KeyC);
      // действия
      if (K.KeyE) p.wantAction = G.canPlant(p) ? 'plant' : (G.canDefuse(p) ? 'defuse' : null);
      // прицел
      if (this.rmbClick && p.weapon.scope) { p.scoped = (p.scoped + 1) % 3; SFX.click(); }
      if (this.rmbClick && p.weapon.grenade) throwHeld(p, 0.5);
      // огонь
      const w = p.weapon; p.triggerHeld = this.fireDown;
      if (!HUD.buyOpen || true) { if (w.auto ? this.fireDown : this.fireClick) tryFire(p); }
    } else {
      if (this.rmbClick) G.cycleSpectate(-1);
      if (this.fireClick) G.cycleSpectate(1);
      it.jump = false;
    }
    this.fireClick = false; this.rmbClick = false;
    if (p.scoped && (!p.weapon.scope || !p.alive)) p.scoped = 0;
  },
};

// ---------- выбор карты (карточки с миникартой) ----------
const MapPick = {
  shade(hex, k, a) { const [r, g, b] = hexRGB(hex); return `rgba(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0},${a == null ? 1 : a})`; },
  draw(cv, m) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, T = m.theme, cs = Math.floor(H / 44 * 0.96), ox = Math.floor((W - cs * 44) / 2), oy = Math.floor((H - cs * 44) / 2);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, T.sky[0]); g.addColorStop(0.6, T.sky[1]); g.addColorStop(1, T.sky[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(6,9,14,.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = this.shade(T.ui.floor, 0.8, 0.95); ctx.fillRect(ox, oy, cs * 44, cs * 44);
    const wallC = this.shade(T.ui.wall, 0.26), crateC = this.shade(T.ui.accent, 0.7), lowC = this.shade(T.ui.floor, 0.5);
    for (let r = 0; r < 44; r++) for (let c = 0; c < 44; c++) {
      const ch = m.rows[r][c], x = ox + c * cs, y = oy + r * cs;
      if (ch === '#') { ctx.fillStyle = wallC; ctx.fillRect(x, y, cs, cs); }
      else if (ch === 'c') { ctx.fillStyle = crateC; ctx.fillRect(x, y, cs, cs); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y + cs - 1, cs, 1); }
      else if (ch === 'l') { ctx.fillStyle = lowC; ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2); }
      else if (ch === 'T') { ctx.fillStyle = '#ff9a3c'; ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2); }
      else if (ch === 'C') { ctx.fillStyle = '#4aa3ff'; ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2); }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.strokeRect(ox - 0.5, oy - 0.5, cs * 44 + 1, cs * 44 + 1);
    for (const [ch, col] of [['A', '#ffd23c'], ['B', '#ffd23c']]) for (let r = 0; r < 44; r++) for (let c = 0; c < 44; c++) if (m.rows[r][c] === ch) {
      const x = ox + (c + 0.5) * cs, y = oy + (r + 0.5) * cs; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, cs * 1.9, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#111'; ctx.font = `900 ${cs * 2.6}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, x, y + 1);
    }
  },
  build() {
    const grid = $('mapGrid'); grid.innerHTML = '';
    MAPS.forEach(m => {
      const card = document.createElement('div'); card.className = 'mcard' + (m.id === MAP_ID ? ' on' : ''); card.dataset.map = m.id;
      const cv = document.createElement('canvas'); cv.width = 520; cv.height = 250; card.appendChild(cv);
      card.insertAdjacentHTML('beforeend', `<div class="tag">${esc(m.tag)}</div><div class="chk">✓</div><div class="mb"><div><div class="mn">${esc(m.name)}</div><div class="mt">${esc(m.size)} карта · ${m.rows.join('').split('A').length - 1 + m.rows.join('').split('B').length - 1} точки</div></div></div>`);
      grid.appendChild(card); this.draw(cv, m);
      card.addEventListener('click', () => this.choose(m.id));
    });
    $('csMapCount').textContent = '· ' + MAPS.length + ' шт.';
    $('mapInfo').innerHTML = `<b>${esc(MAP.name)}</b> — ${esc(MAP.desc)}`;
  },
  choose(id) {
    SFX.init(); SFX.click();
    if (id === MAP_ID) return;
    try { localStorage.setItem('flashpoint_map', id); } catch (e) {}
    try { window.name = (window.name || '').replace(/fpmap:\w+/g, '') + ' fpmap:' + id; } catch (e) {}
    $('csLoadTxt').textContent = 'ЗАГРУЗКА КАРТЫ · ' + MAPS.find(m => m.id === id).name.toUpperCase(); $('csLoad').classList.remove('hidden');
    setTimeout(() => {
      try { const u = new URL(location.href); if (u.searchParams.has('map')) { u.searchParams.set('map', id); location.href = u.toString(); return; } } catch (e) {}
      location.reload();
    }, 80);
  },
};

// ---------- меню ----------
const RANKS = [[0, 'Новичок'], [1, 'Бронза'], [3, 'Серебро'], [6, 'Золото'], [11, 'Платина'], [21, 'Элита']];
const MODE_NAMES = { 3: 'Блиц', 5: 'Обычный', 8: 'Соревновательный' }, SIDE_NAMES = { def: 'Защита', atk: 'Атака', spec: 'Наблюдатель' }, DIFF_NAMES = ['Новички', 'Опытные', 'Профи'];
const Menu = {
  cfg: Object.assign({ side: 'def', diff: 1, rounds: 5 }, Settings.cfg || {}),
  init() {
    const sync = () => {
      for (const [id, key] of [['segSide', 'side'], ['segDiff', 'diff'], ['segRounds', 'rounds']]) $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', String(b.dataset.v) === String(this.cfg[key])));
      this.refresh();
    };
    const seg = (id, key, conv) => $(id).querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      $(id).querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); this.cfg[key] = conv(b.dataset.v); Settings.cfg = { ...this.cfg }; saveSettings(); SFX.init(); SFX.click(); this.refresh();
    }));
    seg('segSide', 'side', v => v); seg('segDiff', 'diff', v => +v); seg('segRounds', 'rounds', v => +v);
    // вкладки верхней панели
    $('csNav').querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { SFX.init(); SFX.click(); this.view(b.dataset.view); }));
    $('setTabs').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      SFX.init(); SFX.click(); $('setTabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      document.querySelectorAll('.setPane').forEach(p => p.classList.toggle('on', p.dataset.pane === b.dataset.s));
    }));
    { const ql = Quality.level; $('segQual').querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.v === ql); b.addEventListener('click', () => { $('segQual').querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); Quality.apply(+b.dataset.v); Settings.quality = Quality.level; saveSettings(); SFX.init(); SFX.click(); }); }); }
    for (const [id, key] of [['segBloom', 'bloom'], ['segFilm', 'film']]) {
      const on = Settings[key] !== 0; $(id).querySelectorAll('button').forEach(b => { b.classList.toggle('on', (+b.dataset.v === 1) === on); b.addEventListener('click', () => { $(id).querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); Settings[key] = +b.dataset.v; saveSettings(); SFX.init(); SFX.click(); }); });
    }
    $('btnInv').addEventListener('click', () => Meta.open('inv'));
    $('sens').value = Settings.sens; $('sensVal').textContent = Settings.sens; $('vol').value = Settings.vol; $('volVal').textContent = Settings.vol;
    $('sens').addEventListener('input', e => { Settings.sens = +e.target.value; $('sensVal').textContent = Settings.sens; saveSettings(); });
    $('vol').addEventListener('input', e => { Settings.vol = +e.target.value; $('volVal').textContent = Settings.vol; saveSettings(); if (SFX.master) SFX.master.gain.value = Settings.vol / 100 * 0.9; });
    $('btnPlay').addEventListener('click', () => this.play());
    $('btnResume').addEventListener('click', () => Input.resume());
    $('pause').addEventListener('mousedown', e => { if (e.target.id === 'pause' || e.target.classList.contains('panel')) { } });
    $('pause').addEventListener('click', e => { if (e.target.id === 'pause') Input.resume(); });
    $('btnQuit').addEventListener('click', () => this.toMenu());
    $('btnAgain').addEventListener('click', () => this.toMenu());
    MapPick.build(); sync();
    Store.on(w => { if (w === 'stats' || w === 'items' || w === 'cloud' || w === 'credits') this.refreshRank(); });
  },
  view(v) {
    $('csNav').querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    $('viewPlay').classList.toggle('on', v === 'play'); $('viewSettings').classList.toggle('on', v === 'settings'); $('viewNet').classList.toggle('on', v === 'net'); if (v === 'net') Net.render(true);
  },
  refreshRank() {
    try { const w = Store.state.stats.wins; let name = RANKS[0][1]; for (const [n, nm] of RANKS) if (w >= n) name = nm; $('csRank').textContent = 'Ранг: ' + name + ' · побед ' + w; } catch (e) {}
  },
  refresh() {
    const c = this.cfg, party = [];
    if (c.side !== 'spec') party.push(`<div class="slot me ${c.side === 'atk' ? 't' : 'ct'}">ВЫ</div>`);
    for (let i = 0; i < (c.side === 'spec' ? 5 : 4); i++) party.push(`<div class="slot bot ${c.side === 'atk' ? 't' : 'ct'}">БОТ</div>`);
    $('csParty').innerHTML = party.join('');
    $('goInfo').innerHTML = `Режим: <b>${MODE_NAMES[c.rounds] || c.rounds}</b> · до ${c.rounds} побед<br>Карта: <b>${esc(MAP.name)}</b> · Сторона: <b>${SIDE_NAMES[c.side]}</b> · Боты: <b>${DIFF_NAMES[c.diff]}</b>`;
    this.refreshRank();
  },
  play() {
    SFX.init(); if (SFX.master) SFX.master.gain.value = Settings.vol / 100 * 0.9;
    $('endscreen').classList.add('hidden'); $('pause').classList.add('hidden');
    HUD.show(true); G.hud = HUD; HUD.cache = {};
    G.startMatch({ ...this.cfg });
    Input.paused = false; $('menu').classList.add('hidden');
    if (G.player) Input.requestLock(); canvasEl.focus();
    const v = G.player; if (v) View.show(WEAPONS[v.cur].kind);
  },
  toMenu() {
    document.exitPointerLock && document.exitPointerLock();
    G.phase = 'menu'; Input.paused = true; HUD.show(false); HUD.closeBuy();
    $('pause').classList.add('hidden'); $('endscreen').classList.add('hidden'); $('menu').classList.remove('hidden'); $('banner').classList.add('hidden'); this.view('play'); this.refresh();
    for (const a of G.actors) if (a.model) scene.remove(a.model);
    Nades.clear(); FX.clearHoles();
    G.actors = []; G.player = null; G.viewActor = null; bombModel.visible = false;
    Net.afterMatch();
  },
};
G.hud = HUD;
