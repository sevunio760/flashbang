// ===================================================================
//  МЕТА-ИНТЕРФЕЙС: магазин, инвентарь, контракты, открытие кейсов
// ===================================================================
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/ /g, ' ');
const WEAPON_ORDER = ['rifle', 'rifle2', 'rifle3', 'smg', 'smg2', 'smg3', 'shotgun', 'shotgun2', 'sniper', 'sniper2', 'lmg', 'pistol', 'pistol2', 'mpistol', 'revolver', 'knife'];
const tierCol = t => TIERS[t].col;
const caseSvg = c => `<svg viewBox="0 0 120 90" class="csvg"><defs><linearGradient id="g${c}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COLLECTIONS[c].accent}"/><stop offset="1" stop-color="#14181f"/></linearGradient></defs><path d="M12 30 L60 8 L108 30 L108 66 L60 86 L12 66 Z" fill="url(#g${c})" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><path d="M12 30 L60 52 L108 30 M60 52 L60 86" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="1.5"/>${COLLECTIONS[c].knives ? `<path d="M60 36 L67 58 L60 64 L53 58 Z" fill="#e8eef8" stroke="#0d1016" stroke-width="1.2"/><path d="M60 36 L60 64" stroke="#8a96a8" stroke-width="1"/><rect x="55" y="64" width="10" height="3.5" rx="1" fill="${COLLECTIONS[c].accent}" stroke="#0d1016"/><rect x="57.5" y="67.5" width="5" height="9" rx="1.5" fill="#2a2e38" stroke="#0d1016"/>` : `<rect x="52" y="48" width="16" height="14" rx="2" fill="#0d1016" stroke="${COLLECTIONS[c].accent}" stroke-width="1.5"/><circle cx="60" cy="55" r="2.4" fill="${COLLECTIONS[c].accent}"/>`}</svg>`;

const Meta = {
  tab: 'shop', filt: { weapon: 'all', tier: 'all', sort: 'new' }, sel: [], sellArm: false, modalCb: null,
  init() {
    $('mClose').addEventListener('click', () => this.close());
    $('mTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.t; this.render(); } });
    $('metaBody').addEventListener('click', e => this.onClick(e)); $('modalBox').addEventListener('click', e => this.onClick(e));
    $('modal').addEventListener('mousedown', e => { if (e.target === $('modal') && !this.locked) this.closeModal(); });
    document.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => { SFX.init(); SFX.click(); this.open(b.dataset.nav); }));
    Store.on(w => { if (w === 'credits' || w === 'items' || w === 'cloud') this.refreshCred(); });
    window.addEventListener('keydown', e => { if (e.code === 'Escape' && !$('meta').classList.contains('hidden')) { if (!$('modal').classList.contains('hidden')) { if (!this.locked) this.closeModal(); } else this.close(); e.stopPropagation(); } }, true);
    this.refreshCred();
    const b = Store.dailyBonus(); if (b) setTimeout(() => { this.toast('Ежедневный бонус: +' + b + ' ₡'); SFX.coin(); this.refreshCred(); }, 900);
  },
  open(tab) { this.tab = tab || this.tab; $('meta').classList.remove('hidden'); this.render(); },
  close() { $('meta').classList.add('hidden'); this.closeModal(); this.refreshCred(); if (G.phase === 'matchend') { } },
  refreshCred() { const t = '₡ ' + fmt(Store.credits), a = $('mCred'), b = $('credChip'); if (a) a.textContent = t; if (b) b.textContent = t; },
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(this.toastT); this.toastT = setTimeout(() => e.classList.remove('show'), 2600); },
  render() {
    $('mTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab));
    this.refreshCred();
    const body = $('metaBody'); body.scrollTop = 0;
    if (this.tab === 'shop') this.renderShop(body); else if (this.tab === 'inv') this.renderInv(body); else this.renderTrade(body);
    this.thumbs(body);
  },
  thumbs(root) { root.querySelectorAll('img[data-sk],img[data-wp]').forEach(im => { if (im.dataset.done) return; im.dataset.done = 1; const spec = im.dataset.sk ? { skinId: im.dataset.sk, wear: +im.dataset.wear, seed: +im.dataset.seed } : { weapon: im.dataset.wp, wear: 0 }; Preview.lazy(im, spec, 256, 128); }); },
  itemImg(it, cls) { return `<img class="${cls || 'thumb'}" data-sk="${esc(it.skinId)}" data-wear="${Number(it.wear)}" data-seed="${Number(it.seed)}" alt="">`; },
  nameOf(it) { return esc(Skins.name(it)); },

  // ---------------- МАГАЗИН ----------------
  renderShop(body) {
    const st = Store.state; let h = `<div class="sec"><h3>КЕЙСЫ <small>откройте кейс, чтобы получить случайный скин · нужен ключ</small></h3><div class="cases">`;
    for (const id of CASE_IDS) {
      const c = COLLECTIONS[id], own = st.cases[id] || 0, ok = Store.canOpen(id);
      h += `<div class="case" style="--ac:${c.accent}">${caseSvg(id)}<div class="cn">${esc(c.name)}</div><div class="cs">${c.knives ? `только ножи ★ · ${skinsOf(id).length} скинов` : `${skinsOf(id).length} предметов · редкие ★`}</div><div class="cown">В наличии: <b>${own}</b></div>
        <div class="cb"><button data-act="buycase" data-id="${id}" class="${st.credits >= c.price ? '' : 'dis'}">Купить · ${c.price} ₡</button><button data-act="open" data-id="${id}" class="pri ${ok ? '' : 'dis'}">Открыть</button><button data-act="contents" data-id="${id}" class="ghost">Содержимое</button></div></div>`;
    }
    h += `</div></div><div class="sec keysec"><div class="keybox"><svg viewBox="0 0 60 40" class="ksvg"><circle cx="14" cy="20" r="9" fill="none" stroke="#e4ae39" stroke-width="4"/><path d="M23 20 H54 M44 20 V30 M52 20 V28" stroke="#e4ae39" stroke-width="4" fill="none" stroke-linecap="round"/></svg></div>
      <div class="kinfo"><b>Ключ от кейса</b><span>Нужен, чтобы открыть один кейс · у вас: <b>${st.keys}</b></span></div>
      <button data-act="buykey" data-n="1" class="${st.credits >= KEY_PRICE ? '' : 'dis'}">×1 · ${KEY_PRICE} ₡</button><button data-act="buykey" data-n="5" class="${st.credits >= KEY_PRICE * 5 ? '' : 'dis'}">×5 · ${KEY_PRICE * 5} ₡</button></div>`;
    const bought = Store.boughtToday();
    h += `<div class="sec"><h3>РЫНОК ДНЯ <small>8 предметов, обновляются каждый день</small></h3><div class="grid">`;
    for (const o of Store.offers()) {
      const sold = bought.includes(o.id), sk = SKIN_BY_ID[o.spec.skinId], w = WEARS[wearIdx(o.spec.wear)];
      h += `<div class="icard ${sold ? 'sold' : ''}" style="--tc:${tierCol(sk.tier)}">${this.itemImg(o.spec)}<div class="in">${esc(Skins.name(o.spec))}</div><div class="iw">${w.short} · ${o.spec.wear.toFixed(3)}${o.spec.st ? ' · <i class="st">ST™</i>' : ''}</div><button data-act="buyoffer" data-id="${esc(o.id)}" class="${sold || st.credits < o.price ? 'dis' : ''}">${sold ? 'Продано' : 'Купить · ' + fmt(o.price) + ' ₡'}</button></div>`;
    }
    h += `</div></div><div class="sec hint2">Кредиты ₡ зарабатываются за матчи: победа, убийства и выигранные раунды. После каждого матча вы получаете трофей — случайный скин, иногда кейс. ${esc(Store.cloudMsg || '')}</div>`;
    body.innerHTML = h;
  },

  // ---------------- ИНВЕНТАРЬ ----------------
  filtered() {
    const f = this.filt; let list = Store.state.items.slice();
    if (f.weapon !== 'all') list = list.filter(i => SKIN_BY_ID[i.skinId].slot === f.weapon);
    if (f.tier !== 'all') list = list.filter(i => SKIN_BY_ID[i.skinId].tier === +f.tier);
    const v = Skins.value;
    list.sort(f.sort === 'value' ? (a, b) => v(b) - v(a) : f.sort === 'tier' ? (a, b) => SKIN_BY_ID[b.skinId].tier - SKIN_BY_ID[a.skinId].tier || v(b) - v(a) : f.sort === 'wear' ? (a, b) => a.wear - b.wear : (a, b) => b.uid - a.uid);
    return list;
  },
  renderInv(body) {
    const st = Store.state, all = st.items, total = all.reduce((s, i) => s + Skins.value(i), 0);
    let h = `<div class="invtop"><div class="loadout">`;
    for (const w of WEAPON_ORDER) { const it = Store.equipped(w); h += `<div class="slot ${this.filt.weapon === w ? 'on' : ''}" data-act="fweapon" data-w="${w}" ${it ? `style="--tc:${tierCol(SKIN_BY_ID[it.skinId].tier)}"` : ''}>${it ? this.itemImg(it) : `<img class="thumb" data-wp="${w}" alt="">`}<span>${WNAME[w]}</span><small>${it ? esc(SKIN_BY_ID[it.skinId].name) : 'стандарт'}</small></div>`; }
    h += `</div><div class="invstat"><div><b>${all.length}</b> предметов</div><div>Стоимость: <b>₡ ${fmt(total)}</b></div><div>Убийств: <b>${st.stats.kills}</b></div><div>Матчей: <b>${st.stats.matches}</b> · побед <b>${st.stats.wins}</b></div><div>Открыто кейсов: <b>${st.stats.opened}</b></div></div></div>`;
    const cs = CASE_IDS.filter(c => st.cases[c] > 0);
    if (cs.length || st.keys) h += `<div class="mini">Кейсы: ${cs.map(c => `<span style="color:${COLLECTIONS[c].accent}">${esc(COLLECTIONS[c].name)} ×${st.cases[c]}</span>`).join(' · ') || 'нет'} · Ключи: <b>${st.keys}</b> <button data-act="tab" data-t="shop" class="ghost sm">В магазин</button></div>`;
    h += `<div class="filters"><label>Оружие <select data-f="weapon"><option value="all">Все</option>${WEAPON_ORDER.map(w => `<option value="${w}" ${this.filt.weapon === w ? 'selected' : ''}>${WNAME[w]}</option>`).join('')}</select></label>
      <label>Редкость <select data-f="tier"><option value="all">Любая</option>${TIERS.map(t => `<option value="${t.id}" ${String(this.filt.tier) === String(t.id) ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>
      <label>Сортировка <select data-f="sort">${[['new', 'Сначала новые'], ['value', 'По цене'], ['tier', 'По редкости'], ['wear', 'По износу']].map(([v, n]) => `<option value="${v}" ${this.filt.sort === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <button data-act="sellLow" class="ghost sm ${this.sellArm ? 'warn' : ''}">${this.sellArm ? 'Подтвердить продажу' : 'Продать ширпотреб'}</button></div>`;
    const list = this.filtered();
    h += `<div class="grid">` + (list.length ? list.map(i => this.card(i)).join('') : '<div class="empty">Здесь пока пусто — откройте кейс или сыграйте матч.</div>') + `</div>`;
    body.innerHTML = h;
    body.querySelectorAll('select[data-f]').forEach(s => s.addEventListener('change', () => { this.filt[s.dataset.f] = s.value; this.renderInv(body); this.thumbs(body); }));
  },
  card(i, extra) {
    const sk = SKIN_BY_ID[i.skinId], w = WEARS[wearIdx(i.wear)], eq = Store.isEquipped(i.uid);
    return `<div class="icard ${eq ? 'eq' : ''} ${extra || ''}" data-act="item" data-uid="${i.uid}" style="--tc:${tierCol(sk.tier)}">${this.itemImg(i)}${eq ? '<b class="eqb">В ИГРЕ</b>' : ''}<div class="in">${this.nameOf(i)}</div><div class="iw">${w.short} · ${i.wear.toFixed(3)}${i.st ? ' · <i class="st">ST™</i>' : ''}</div><div class="iv">₡ ${fmt(Skins.value(i))}</div></div>`;
  },

  // ---------------- КОНТРАКТ ----------------
  renderTrade(body) {
    const sel = this.sel.map(u => Store.item(u)).filter(Boolean); this.sel = sel.map(i => i.uid);
    const tier = sel.length ? SKIN_BY_ID[sel[0].skinId].tier : null;
    let h = `<div class="trade"><div class="tl"><div class="tinfo">Выберите <b>10 предметов одной редкости</b> — получите <b>1 предмет редкостью выше</b>. Скин выпадает из коллекций ваших предметов, износ зависит от среднего износа.</div><div class="slots10">`;
    for (let k = 0; k < 10; k++) { const it = sel[k]; h += it ? `<div class="s10 full" data-act="unsel" data-uid="${it.uid}" style="--tc:${tierCol(SKIN_BY_ID[it.skinId].tier)}">${this.itemImg(it)}<small>${esc(SKIN_BY_ID[it.skinId].name)}</small></div>` : '<div class="s10"><span>+</span></div>'; }
    h += `</div><div class="tfoot"><div>Выбрано: <b>${sel.length}/10</b>${sel.length ? ` · средний износ <b>${(sel.reduce((s, i) => s + i.wear, 0) / sel.length).toFixed(3)}</b>` : ''}</div>`;
    if (tier != null && tier < 5) {
      const colls = {}; sel.forEach(i => { const c = SKIN_BY_ID[i.skinId].coll; colls[c] = (colls[c] || 0) + 1; });
      const outs = []; for (const c in colls) for (const s of skinsOf(c, tier + 1)) outs.push({ s, p: colls[c] / sel.length });
      const tot = outs.reduce((a, o) => a + o.p, 0);
      h += `<div class="outs"><div class="ot">Возможный результат — ${esc(TIERS[tier + 1].name)}:</div>` + outs.map(o => `<span style="--tc:${tierCol(o.s.tier)}">${esc(WNAME[o.s.weapon] + ' | ' + o.s.name)} <i>${Math.round(o.p / tot * 100)}%</i></span>`).join('') + '</div>';
    }
    h += `<div class="tbtn"><button data-act="clearsel" class="ghost">Очистить</button><button data-act="sign" class="pri big2 ${sel.length === 10 ? '' : 'dis'}">ПОДПИСАТЬ КОНТРАКТ</button></div></div></div><div class="tr"><h3>Ваши предметы ${tier != null ? '· ' + esc(TIERS[tier].name) : ''}</h3><div class="grid sm">`;
    const pool = Store.state.items.filter(i => { const t = SKIN_BY_ID[i.skinId].tier; return t < 5 && (tier == null || t === tier) && !this.sel.includes(i.uid); }).sort((a, b) => a.wear - b.wear);
    h += (pool.length ? pool.map(i => this.card(i).replace('data-act="item"', 'data-act="sel"')).join('') : '<div class="empty">Нет подходящих предметов. Кейсы и трофеи за матчи пополнят список.</div>') + '</div></div></div>';
    body.innerHTML = h;
  },

  // ---------------- события ----------------
  onClick(e) {
    const t = e.target.closest('[data-act]'); if (!t || t.classList.contains('dis')) return; const act = t.dataset.act, id = t.dataset.id;
    SFX.init();
    switch (act) {
      case 'tab': this.tab = t.dataset.t; this.render(); break;
      case 'buycase': if (Store.buyCase(id)) { SFX.buy(); this.render(); } else SFX.deny(); break;
      case 'buykey': if (Store.buyKey(+t.dataset.n)) { SFX.buy(); this.render(); } else SFX.deny(); break;
      case 'open': this.openCase(id); break;
      case 'contents': this.showContents(id); break;
      case 'buyoffer': { const o = Store.offers().find(x => x.id === id); const it = o && Store.buyOffer(o); if (it) { SFX.buy(); this.toast('Куплено: ' + Skins.name(it)); this.render(); } else SFX.deny(); break; }
      case 'fweapon': this.filt.weapon = this.filt.weapon === t.dataset.w ? 'all' : t.dataset.w; this.render(); break;
      case 'item': this.showItem(+t.dataset.uid); break;
      case 'equip': Store.equip(+t.dataset.uid); SFX.click(); this.showItem(+t.dataset.uid); this.render(); break;
      case 'sell': { const it = Store.item(+t.dataset.uid); if (it) { const v = Store.sell([it.uid]); SFX.coin(); this.toast('Продано за ' + fmt(v) + ' ₡'); this.closeModal(); this.render(); } break; }
      case 'sellLow': {
        const low = Store.state.items.filter(i => SKIN_BY_ID[i.skinId].tier <= 1 && !Store.isEquipped(i.uid));
        if (!low.length) { this.toast('Нечего продавать'); break; }
        if (!this.sellArm) { this.sellArm = true; this.toast(`Продать ${low.length} шт. за ${fmt(low.reduce((s, i) => s + Store.sellValue(i), 0))} ₡? Нажмите ещё раз`); this.renderInv($('metaBody')); this.thumbs($('metaBody')); setTimeout(() => { this.sellArm = false; }, 4000); }
        else { this.sellArm = false; const v = Store.sell(low.map(i => i.uid)); SFX.coin(); this.toast('Продано за ' + fmt(v) + ' ₡'); this.render(); }
        break;
      }
      case 'tosel': { const u = +t.dataset.uid; if (this.sel.length < 10 && !this.sel.includes(u)) this.sel.push(u); this.closeModal(); this.tab = 'trade'; this.render(); break; }
      case 'sel': { const u = +t.dataset.uid; const it = Store.item(u); if (!it) break; const tier = SKIN_BY_ID[it.skinId].tier; if (this.sel.length < 10 && !this.sel.includes(u) && (!this.sel.length || SKIN_BY_ID[Store.item(this.sel[0]).skinId].tier === tier)) { this.sel.push(u); SFX.click(); } else SFX.deny(); this.render(); break; }
      case 'unsel': this.sel = this.sel.filter(u => u !== +t.dataset.uid); this.render(); break;
      case 'clearsel': this.sel = []; this.render(); break;
      case 'sign': this.signContract(); break;
      case 'closemodal': this.closeModal(); break;
      case 'again': this.closeModal(); this.openCase(id); break;
      case 'gotoinv': this.closeModal(); this.tab = 'inv'; this.render(); break;
      case 'mclose': this.closeModal(); break;
      case 'meta-open': this.open('inv'); break;
    }
  },

  // ---------------- модальные окна ----------------
  modal(html, locked) { this.locked = !!locked; $('modalBox').innerHTML = html; $('modal').classList.remove('hidden'); this.thumbs($('modalBox')); },
  closeModal() { $('modal').classList.add('hidden'); $('modalBox').innerHTML = ''; this.locked = false; if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; this.pv = null; },
  showContents(id) {
    const c = COLLECTIONS[id]; let h = `<div class="mhead"><h2 style="color:${c.accent}">${esc(c.name)}</h2><button data-act="closemodal" class="ghost sm">✕</button></div><div class="mscroll">`;
    for (const t of [5, 4, 3, 2]) { const list = skinsOf(id, t); h += `<div class="tierhead" style="color:${tierCol(t)}">${esc(TIERS[t].name)} <small>${(TIERS[t].w * 100).toFixed(2)}%</small></div><div class="grid sm">` + list.map(s => `<div class="icard" style="--tc:${tierCol(s.tier)}"><img class="thumb" data-sk="${esc(s.id)}" data-wear="0.1" data-seed="0" alt=""><div class="in">${esc(WNAME[s.weapon] + ' | ' + s.name)}</div></div>`).join('') + '</div>'; }
    const k = skinsOf(id, 6); h += `<div class="tierhead" style="color:${tierCol(6)}">★ Редкие предметы <small>${(TIERS[6].w * 100).toFixed(2)}% · ножи</small></div><div class="grid sm">` + k.map(s => `<div class="icard" style="--tc:${tierCol(6)}"><img class="thumb" data-sk="${esc(s.id)}" data-wear="0.1" data-seed="0" alt=""><div class="in">★ ${esc(s.name)}</div></div>`).join('') + '</div></div>';
    this.modal(h);
  },
  // подробности предмета + 3D
  showItem(uid) {
    const it = Store.item(uid); if (!it) return; const sk = SKIN_BY_ID[it.skinId], w = WEARS[wearIdx(it.wear)], eq = Store.isEquipped(uid), col = tierCol(sk.tier);
    this.modal(`<div class="mhead"><h2 style="color:${col}">${this.nameOf(it)}</h2><button data-act="closemodal" class="ghost sm">✕</button></div>
      <div class="idetail"><div class="pvwrap"><div id="pvhost"></div><div class="pvhint">перетащите, чтобы повернуть</div></div>
      <div class="iinfo"><div class="tag" style="background:${col}">${esc(TIERS[sk.tier].name)}</div>${it.st ? '<div class="tag st">StatTrak™</div>' : ''}
        <div class="kv"><span>Оружие</span><b>${esc(WNAME[sk.weapon])}</b></div><div class="kv"><span>Коллекция</span><b>${esc(COLLECTIONS[sk.coll].name)}</b></div>
        <div class="kv"><span>Износ</span><b>${esc(w.name)}</b></div><div class="kv"><span>Значение износа</span><b>${it.wear.toFixed(5)}</b></div><div class="kv"><span>Шаблон</span><b>#${Number(it.seed)}</b></div>
        ${it.st ? `<div class="kv"><span>Убийств</span><b>${Number(it.stKills)}</b></div>` : ''}<div class="kv"><span>Оценка</span><b>₡ ${fmt(Skins.value(it))}</b></div>
        <div class="mbtns"><button class="pri" data-act="equip" data-uid="${uid}">${eq ? 'Снять с оружия' : 'Экипировать'}</button><button data-act="sell" data-uid="${uid}">Продать · ${fmt(Store.sellValue(it))} ₡</button>${sk.tier < 5 ? `<button class="ghost" data-act="tosel" data-uid="${uid}">В контракт</button>` : ''}</div></div></div>`);
    this.pvStart({ skinId: it.skinId, wear: it.wear, seed: it.seed });
  },
  pvStart(spec, host) {
    host = host || $('pvhost'); if (!host) return;
    const pv = this.pv = { spec, yaw: -0.5, pitch: 0.12, drag: false, dirty: true, host, cv: null };
    const draw = () => { if (this.pv !== pv) return; if (pv.dirty) { pv.dirty = false; try { const c = Preview.render(spec, 640, 320, pv.yaw, pv.pitch); c.className = 'pvcv'; if (pv.cv) host.replaceChild(c, pv.cv); else host.appendChild(c); pv.cv = c; } catch (e) { console.warn(e); } } this.raf = requestAnimationFrame(draw); };
    let lx = 0, ly = 0;
    host.addEventListener('pointerdown', e => { pv.drag = true; lx = e.clientX; ly = e.clientY; host.setPointerCapture(e.pointerId); });
    host.addEventListener('pointermove', e => { if (!pv.drag) return; pv.yaw += (e.clientX - lx) * 0.012; pv.pitch = clamp(pv.pitch + (e.clientY - ly) * 0.008, -0.8, 0.8); lx = e.clientX; ly = e.clientY; pv.dirty = true; });
    host.addEventListener('pointerup', () => { pv.drag = false; });
    draw();
  },

  // ---------------- открытие кейса ----------------
  openCase(id) {
    if (!Store.canOpen(id)) { SFX.deny(); this.toast((Store.state.cases[id] || 0) > 0 ? 'Нужен ключ' : 'Нет такого кейса'); return; }
    const c = COLLECTIONS[id], item = Store.openCase(id); if (!item) return; this.refreshCred();
    const N = 58, WIN = 46, cards = [];
    for (let i = 0; i < N; i++) { const spec = i === WIN ? item : Store.rollCase(id); cards.push(spec); }
    const strip = cards.map(s => { const sk = SKIN_BY_ID[s.skinId]; return `<div class="rcard" style="--tc:${tierCol(sk.tier)}"><img data-sk="${esc(s.skinId)}" data-wear="0.1" data-seed="0" alt=""><div class="rn">${esc(sk.weapon === 'knife' ? '★ ' + sk.name : WNAME[sk.weapon])}</div><div class="rs">${esc(sk.name)}</div></div>`; }).join('');
    this.modal(`<div class="mhead"><h2 style="color:${c.accent}">${esc(c.name)}</h2></div><div class="roul"><div class="pointer"></div><div class="strip" id="strip">${strip}</div></div><div class="resbox" id="resbox"><div class="spinning">Открываем кейс…</div></div>`, true);
    const stripEl = $('strip'), vw = stripEl.parentElement.clientWidth, pitch = 176, jitter = (Math.random() - 0.5) * 100;
    const target = WIN * pitch + 84 + jitter - vw / 2, dur = 7200, t0 = performance.now(); let lastIdx = -1;
    const anim = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4), pos = target * e;
      stripEl.style.transform = `translateX(${-pos}px)`;
      const idx = Math.floor((pos + vw / 2) / pitch); if (idx !== lastIdx) { lastIdx = idx; SFX.caseTick(); }
      if (k < 1) this.raf = requestAnimationFrame(anim); else this.reveal(item, id, 'case');
    };
    // дадим миниатюрам прогрузиться до старта
    setTimeout(() => { this.raf = requestAnimationFrame(anim); }, 500);
  },
  reveal(item, caseId, how) {
    const sk = SKIN_BY_ID[item.skinId], col = tierCol(sk.tier), w = WEARS[wearIdx(item.wear)];
    SFX.caseReveal(sk.tier); this.locked = false;
    const win = document.querySelector('#strip .rcard:nth-child(47)'); if (win) win.classList.add('win');
    $('resbox').innerHTML = `<div class="res" style="--tc:${col}"><div class="rtop"><span class="tag" style="background:${col}">${esc(TIERS[sk.tier].name)}</span>${item.st ? '<span class="tag st">StatTrak™</span>' : ''}</div><div class="rname" style="color:${col}">${this.nameOf(item)}</div><div class="rsub">${esc(w.name)} · ${item.wear.toFixed(4)} · шаблон #${Number(item.seed)} · ₡ ${fmt(Skins.value(item))}</div><div id="pvhost" class="pvsmall"></div>
      <div class="mbtns"><button class="pri" data-act="equip" data-uid="${item.uid}">Экипировать</button><button data-act="sell" data-uid="${item.uid}">Продать · ${fmt(Store.sellValue(item))} ₡</button>${how === 'case' ? `<button data-act="again" data-id="${caseId}" class="${Store.canOpen(caseId) ? '' : 'dis'}">Открыть ещё</button>` : ''}<button class="ghost" data-act="gotoinv">В инвентарь</button></div></div>`;
    this.pvStart({ skinId: item.skinId, wear: item.wear, seed: item.seed });
    if (sk.tier >= 5) this.burst(col);
  },
  burst(col) { const b = $('modalBox'); b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 900); },
  signContract() {
    if (this.sel.length !== 10) return; const it = Store.contract(this.sel.slice()); if (!it) { SFX.deny(); this.toast('Контракт не удалось подписать'); return; }
    this.sel = []; this.refreshCred();
    this.modal(`<div class="mhead"><h2>КОНТРАКТ ПОДПИСАН</h2></div><div class="resbox" id="resbox"></div>`, true);
    this.reveal(it, null, 'contract');
  },
  // награда за матч на экране окончания
  rewardHtml(r) {
    const sk = SKIN_BY_ID[r.drop.skinId];
    return `<div class="reward"><div class="rw1">+${fmt(r.credits)} ₡ <small>за матч</small></div><div class="rw2" style="--tc:${tierCol(sk.tier)}">${this.itemImg(r.drop, 'thumb rwimg')}<div><div class="rwl">Трофей</div><b style="color:${tierCol(sk.tier)}">${this.nameOf(r.drop)}</b><div class="rwi">${esc(TIERS[sk.tier].name)} · ${WEARS[wearIdx(r.drop.wear)].short}</div></div></div>${r.caseDrop ? `<div class="rw3">+ Кейс «${esc(COLLECTIONS[r.caseDrop].name)}»</div>` : ''}</div>`;
  },
};
Meta.init();
