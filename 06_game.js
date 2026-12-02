// ===================================================================
//  GAME: матч, раунды, экономика, бомба, планы ботов
// ===================================================================
const T_FREEZE = 7, T_ROUND = 100, T_BOMB = 40, T_PLANT = 3.2, T_DEFUSE = 10, T_DEFUSE_KIT = 5, T_ENDDELAY = 5.5;
const LANE_A = { x: 9, z: 49 }, LANE_B = { x: 79, z: 49 };
const BOT_NAMES = ['Волк', 'Призрак', 'Нова', 'Кронос', 'Ласка', 'Тайга', 'Рысь', 'Вектор', 'Зевс', 'Мираж', 'Шторм', 'Барс', 'Ворон', 'Искра', 'Кобра', 'Сокол'];

const G = {
  phase: 'menu', time: 0, round: 0, scoreAtk: 0, scoreDef: 0, target: 5, freezeLeft: 0, roundLeft: T_ROUND, roundElapsed: 0, endLeft: 0,
  actors: [], player: null, viewActor: null, spectating: false, specIdx: 0, spectateOnly: false, config: { side: 'def', diff: 1, rounds: 5 },
  bomb: { state: 'carried', x: 0, z: 0, site: 'A', timer: T_BOMB, beepT: 0, carrier: null, planter: null, defuser: null },
  lossStreak: { atk: 0, def: 0 }, atkSite: 'A', hud: null, timeScale: 1, lastWinner: null, history: [], shake: 0, flashWhite: 0,

  // ---------- матч ----------
  startMatch(cfg) {
    this.config = cfg;
    for (const a of this.actors) if (a.model) scene.remove(a.model);
    this.actors = []; this.player = null; this.history = [];
    const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
    const mk = (team, human, name) => { const a = new Actor(name, team, human); if (!human) a.brain = new Brain(a, cfg.diff); a.model = makeBotModel(team); a.model.userData.human = human; SkinHook.applyBot(a.model, 'rifle'); const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); fl.scale.set(0.7, 0.7, 1); fl.visible = false; a.model.add(fl); a.model.userData.flash = fl; scene.add(a.model); this.actors.push(a); return a; };
    const mySide = cfg.side === 'atk' ? 'atk' : 'def', other = mySide === 'atk' ? 'def' : 'atk';
    this.spectateOnly = cfg.side === 'spec';
    if (this.spectateOnly) {
      for (let i = 0; i < 5; i++) { mk('def', false, names.pop()); mk('atk', false, names.pop()); }
    } else {
      this.player = mk(mySide, true, 'Вы'); this.player.name = 'Вы';
      for (let i = 0; i < 4; i++) mk(mySide, false, names.pop());
      for (let i = 0; i < 5; i++) mk(other, false, names.pop());
      View.setTeam(mySide);
    }
    this.target = cfg.rounds; this.round = 0; this.scoreAtk = 0; this.scoreDef = 0; this.lossStreak = { atk: 0, def: 0 };
    for (const a of this.actors) a.money = 800;
    this.specIdx = 0;
    this.nextRound();
  },
  // ---------- сетевой матч: roster = [{team,name,peer,me}] в порядке индексов актёров ----------
  startNetMatch(cfg, roster, mode) {
    this.config = cfg;
    for (const a of this.actors) if (a.model) scene.remove(a.model);
    this.actors = []; this.player = null; this.history = []; this.spectateOnly = false; this.lastReason = '';
    for (const r of roster) {
      const human = !!r.me, bot = !r.peer && !r.me;
      const a = new Actor(r.name, r.team, human);
      a.idx = this.actors.length; a.peer = r.peer || '';
      if (!human) { a.remote = true; if (bot && mode === 'host') { a.remote = false; a.brain = new Brain(a, cfg.diff); } }
      a.model = makeBotModel(r.team); a.model.userData.human = human; SkinHook.applyBot(a.model, 'rifle');
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); fl.scale.set(0.7, 0.7, 1); fl.visible = false; a.model.add(fl); a.model.userData.flash = fl;
      scene.add(a.model); this.actors.push(a); if (human) this.player = a;
    }
    if (this.player) View.setTeam(this.player.team);
    this.target = cfg.rounds; this.round = 0; this.scoreAtk = 0; this.scoreDef = 0; this.lossStreak = { atk: 0, def: 0 };
    for (const a of this.actors) a.money = 800;
    this.specIdx = 0; this.viewActor = this.player;
    if (mode === 'host') this.nextRound();
    else { this.phase = 'freeze'; this.freezeLeft = 5; this.roundLeft = T_ROUND; this.bomb = { state: 'carried', x: 0, z: 0, site: 'A', timer: T_BOMB, beepT: 0, carrier: null, planter: null, defuser: null }; }
  },
  nextRound() {
    this.round++;
    FX.clearHoles(); Nades.clear();
    const shuffle = arr => arr.slice().sort(() => Math.random() - 0.5);
    const sp = { atk: shuffle(spawnsATK), def: shuffle(spawnsDEF) }, idx = { atk: 0, def: 0 };
    const first = this.round === 1;
    for (const a of this.actors) {
      const keep = !first && a.alive;
      if (!keep && !first) { /* потеряли снаряжение */ }
      const s = sp[a.team][idx[a.team]++ % sp[a.team].length];
      a.resetRound(s, keep); if (a.remote) a.net = null;
      { const tgt = a.team === 'atk' ? { x: 45, z: 60 } : { x: 45, z: 30 }; a.yaw = Math.atan2(-(tgt.x - a.x), -(tgt.z - a.z)) + rand(-0.15, 0.15); a.pitch = 0; a.model.rotation.x = 0; }
      if (a.brain) { a.brain.plan = null; a.brain.nadeUsedExec = false; a.brain.nadeCool = 0; a.brain.target = null; a.brain.path = []; a.brain.alert = null; a.brain.burst = 0; a.brain.holdYaw = a.yaw; }
    }
    // бомба
    const atks = this.actors.filter(a => a.team === 'atk');
    const carrier = pick(atks); carrier.hasBomb = true;
    this.bomb = { state: 'carried', x: carrier.x, z: carrier.z, site: 'A', timer: T_BOMB, beepT: 0, carrier, planter: null, defuser: null };
    bombModel.visible = false; bombModel.userData.lit.intensity = 0;
    // закупка ботов
    for (const a of this.actors) if (a.brain) botBuy(a);
    this.assignPlans();
    this.phase = 'freeze'; this.freezeLeft = first ? T_FREEZE + 2 : T_FREEZE; this.roundLeft = T_ROUND; this.roundElapsed = 0;
    this.viewActor = this.player; this.spectating = !this.player;
    if (this.spectateOnly) this.viewActor = this.actors.find(a => a.alive);
    this.hud && this.hud.onNewRound();
    SFX.roundStart();
  },
  endRound(winner, reason) {
    if (this.phase !== 'live') return;
    this.phase = 'roundend'; this.endLeft = T_ENDDELAY; this.lastWinner = winner; this.lastReason = reason;
    if (winner === 'atk') this.scoreAtk++; else this.scoreDef++;
    const loser = winner === 'atk' ? 'def' : 'atk';
    const lossBonus = [1400, 1900, 2400, 2900, 3400][Math.min(this.lossStreak[loser], 4)];
    for (const a of this.actors) {
      if (a.team === winner) a.money += (winner === 'atk' && reason.includes('взорв')) ? 3500 : 3250;
      else { a.money += lossBonus; if (a.team === 'atk' && this.bomb.state === 'planted') a.money += 800; }
      a.money = Math.min(16000, a.money);
    }
    this.lossStreak[loser] = Math.min(4, this.lossStreak[loser] + 1); this.lossStreak[winner] = 0;
    this.history.push(winner);
    const mySide = this.player ? this.player.team : null;
    if (mySide) { if (winner === mySide) SFX.win(); else SFX.lose(); }
    this.hud && this.hud.onRoundEnd(winner, reason);
  },
  checkRoundEnd() {
    if (this.phase !== 'live') return;
    const b = this.bomb;
    const aa = this.actors.filter(a => a.team === 'atk' && a.alive).length, da = this.actors.filter(a => a.team === 'def' && a.alive).length;
    if (b.state === 'planted') {
      if (da === 0) this.endRound('atk', 'Защитники уничтожены');
    } else if (b.state === 'defused') {
      /* завершено в completeDefuse */
    } else {
      if (da === 0) this.endRound('atk', 'Защитники уничтожены');
      else if (aa === 0) this.endRound('def', 'Нападающие уничтожены');
      else if (this.roundLeft <= 0) this.endRound('def', 'Время вышло');
    }
  },

  // ---------- планы ботов ----------
  assignPlans() {
    this.atkSite = Math.random() < 0.5 ? 'A' : 'B';
    const bots = this.actors.filter(a => a.brain);
    const atk = bots.filter(a => a.team === 'atk'), def = bots.filter(a => a.team === 'def');
    const other = this.atkSite === 'A' ? 'B' : 'A';
    let lurker = null;
    if (atk.length >= 4) lurker = pick(atk.filter(a => !a.hasBomb));
    for (const a of atk) {
      if (a === lurker) { const lp = other === 'A' ? LANE_A : LANE_B; const spot = randomOpenCellNear(lp.x, lp.z, 0, 3); a.brain.setPlan({ type: 'lurk', x: spot.x, z: spot.z, watch: { x: lp.x, z: 8 } }); }
      else a.brain.setPlan(this.makeExecutePlan(a, this.atkSite));
    }
    const sites = ['A', 'B', 'A', 'B', 'M'].sort(() => Math.random() - 0.5);
    def.forEach((a, i) => {
      const s = sites[i % sites.length];
      let spot;
      if (s === 'M') spot = randomOpenCellNear(MID_POINT.x, MID_POINT.z, 2, 5);
      else spot = randomOpenCellNear(SITES[s].x, SITES[s].z, 3, 7, SITES[s]);
      a.brain.setPlan({ type: 'hold', x: spot.x, z: spot.z, watch: this.watchFor(spot, 'def') });
    });
  },
  makeExecutePlan(a, site) {
    const via = Math.random() < 0.5 ? (site === 'A' ? LANE_A : LANE_B) : MID_POINT;
    const s = SITES[site];
    const goal = a.hasBomb ? { x: s.x, z: s.z } : randomOpenCellNear(s.x, s.z, 1, 4);
    const v = randomOpenCellNear(via.x, via.z, 0, 2);
    return { type: 'execute', site, via: v, viaDone: false, siteGoal: goal, x: v.x, z: v.z };
  },
  makePostPlantPlan(a, force) {
    const planted = this.bomb.state === 'planted';
    const c = planted ? { x: this.bomb.x, z: this.bomb.z } : SITES[this.atkSite];
    const spot = randomOpenCellNear(c.x, c.z, 3, 8, { x: c.x, z: c.z });
    return { type: planted ? 'postplant' : 'guard', x: spot.x, z: spot.z, watch: this.watchFor(spot, 'atk') };
  },
  watchFor(spot, forTeam) {
    // откуда придёт противник: от точки появления противоположной команды
    const origin = forTeam === 'def' ? spawnsATK[0] : spawnsDEF[0];
    const path = findPath(origin.x, origin.z, spot.x, spot.z);
    if (!path || !path.length) return { x: origin.x, z: origin.z };
    for (let i = path.length - 2; i >= 0; i--) {
      if (Math.hypot(path[i].x - spot.x, path[i].z - spot.z) > 6) return path[i];
    }
    return path[0];
  },
  callout(src, enemy) {
    // союзники по защите: двое ближайших, не занятых боем, идут на помощь
    const mates = this.actors.filter(b => !b.human && b.alive && b !== src && b.team === src.team && b.brain && b.brain.plan && b.brain.plan.type === 'hold' && !b.brain.plan.rotated && Math.hypot(b.x - enemy.x, b.z - enemy.z) > 16)
      .sort((p, q) => Math.hypot(p.x - enemy.x, p.z - enemy.z) - Math.hypot(q.x - enemy.x, q.z - enemy.z)).slice(0, 2);
    for (const m of mates) { if (Math.random() < 0.58) { m.brain.callout = { x: enemy.x, z: enemy.z }; m.brain.calloutT = this.time; } }
  },
  nearestAlive(team, x, z) {
    let best = null, bd = 1e9;
    for (const a of this.actors) { if (a.team !== team || !a.alive || a.human || a.remote) continue; const d = Math.hypot(a.x - x, a.z - z); if (d < bd) { bd = d; best = a; } }
    return best;
  },
  hearNoise(src, radius, isShot) {
    for (const b of this.actors) {
      if (b.human || !b.alive || b.team === src.team || !b.brain) continue;
      const d = Math.hypot(b.x - src.x, b.z - src.z);
      if (d > radius) continue;
      if (Math.random() < (isShot ? 0.95 : 0.55) * (1 - d / radius * 0.5)) { b.brain.alert = { x: src.x, z: src.z }; b.brain.alertT = this.time; }
    }
  },

  // ---------- бомба и действия ----------
  siteAt(x, z) { for (const k of ['A', 'B']) if (Math.hypot(x - SITES[k].x, z - SITES[k].z) < 5.2) return k; return null; },
  canPlant(a) { return this.phase === 'live' && a.alive && a.hasBomb && this.bomb.state === 'carried' && a.onGround && !!this.siteAt(a.x, a.z); },
  canDefuse(a) { return this.phase === 'live' && a.alive && a.team === 'def' && this.bomb.state === 'planted' && a.onGround && Math.hypot(a.x - this.bomb.x, a.z - this.bomb.z) < 2.3; },
  processAction(a, dt) {
    const want = a.wantAction;
    let ok = false, need = 0;
    if (want === 'plant' && this.canPlant(a)) { ok = true; need = T_PLANT; }
    else if (want === 'defuse' && this.canDefuse(a)) { ok = true; need = a.kit ? T_DEFUSE_KIT : T_DEFUSE; }
    if (!ok) { a.action = null; return; }
    // стоять на месте
    a.intent.mx = a.intent.mz = 0; a.intent.jump = false;
    if (a.speedXZ > 1.6) { a.action = null; return; }
    if (!a.action || a.action.type !== want) { a.action = { type: want, t: 0, need, tick: 0 }; if (want === 'defuse') this.bomb.defuser = a; }
    a.action.t += dt; a.action.need = need; a.action.tick -= dt; a.scoped = 0;
    if (a.action.tick <= 0) { a.action.tick = want === 'plant' ? 0.5 : 0.8; SFX.plantTick(a.x, a.z); }
    if (a.action.t >= need) {
      if (want === 'plant') this.completePlant(a); else this.completeDefuse(a);
      a.action = null;
    }
  },
  completePlant(a) {
    const b = this.bomb;
    b.state = 'planted'; b.x = a.x; b.z = a.z; b.site = this.siteAt(a.x, a.z) || 'A'; b.timer = T_BOMB; b.beepT = 0; b.planter = a;
    a.hasBomb = false; a.money = Math.min(16000, a.money + 300);
    bombModel.visible = true; bombModel.position.set(a.x, 0, a.z);
    SFX.planted(a.x, a.z);
    this.hud && this.hud.onPlanted(b.site);
  },
  completeDefuse(a) {
    const b = this.bomb; b.state = 'defused'; a.money = Math.min(16000, a.money + 300);
    bombModel.userData.lit.intensity = 0; bombModel.userData.led.material.color.setHex(0x30ff60);
    SFX.defused(b.x, b.z);
    this.endRound('def', 'Бомба обезврежена');
  },
  explode() {
    const b = this.bomb; b.state = 'exploded';
    SFX.explosion(b.x, b.z);
    for (const a of this.actors) {
      if (!a.alive) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 22) {
        const dmg = d < 7 ? 999 : 160 * (1 - (d - 7) / 15) + (hasLOS(b.x, 1, b.z, a.x, 1, a.z) ? 40 : -40);
        if (dmg > 0) { a.hp -= dmg; if (a.hp <= 0) killActor(a, null, null, false); else if (a.human) { SFX.hurt(); this.hud.onHurt(null); } }
      }
    }
    this.explodeFX(b);
    this.endRound('atk', 'Бомба взорвалась');
  },
  explodeFX(b) {
    for (let i = 0; i < 70; i++) FX.spark(b.x + rand(-1, 1), rand(0.2, 1.5), b.z + rand(-1, 1), rand(-9, 9), rand(2, 12), rand(-9, 9), pick([0xffb040, 0xff7020, 0x444444, 0xffe090]), rand(0.4, 1.6), rand(0.6, 1.5), 6);
    muzzleLight.position.set(b.x, 3, b.z); muzzleLight.intensity = 30;
    this.shake = 1.4; this.flashWhite = 1;
    bombModel.visible = false;
  },
  onKill(v, a, w, head) {
    if (v.hasBomb) { v.hasBomb = false; this.bomb.state = 'dropped'; this.bomb.x = v.x; this.bomb.z = v.z; this.bomb.carrier = null; }
    if (Net.mode === 'host') Net.evKill(v, a, w, head);
    this.hud && this.hud.onKill(v, a, w, head);
    if (v === this.viewActor) { this.spectating = true; this.specIdx = 0; }
  },
  cycleSpectate(dir = 1) {
    const mates = this.actors.filter(a => a.alive && (this.spectateOnly || a.team === (this.player ? this.player.team : 'def')));
    const list = mates.length ? mates : this.actors.filter(a => a.alive);
    if (!list.length) return;
    this.specIdx = (this.specIdx + dir + list.length) % list.length;
    this.viewActor = list[this.specIdx];
  },

  // ---------- главный цикл симуляции ----------
  update(dt) {
    if (this.phase === 'menu') return;
    if (Net.mode === 'client') { Net.clientUpdate(dt); return; }
    this.time += dt;
    if (this.phase === 'freeze') { this.freezeLeft -= dt; if (this.freezeLeft <= 0) { this.phase = 'live'; this.hud && this.hud.onLive(); } }
    else if (this.phase === 'live') {
      this.roundElapsed += dt;
      if (this.bomb.state !== 'planted') this.roundLeft = Math.max(0, this.roundLeft - dt);
      else {
        const b = this.bomb; b.timer -= dt;
        b.beepT -= dt;
        const frac = clamp(b.timer / T_BOMB, 0, 1), interval = lerp(0.13, 1.0, frac);
        if (b.beepT <= 0 && b.timer > 0) { b.beepT = interval; SFX.beep(b.x, b.z, frac < 0.25); bombModel.userData.lit.intensity = 2; bombModel.userData.led.material.color.setHex(0xff3030); this.ledOffAt = this.time + 0.07; }
        if (this.ledOffAt && this.time > this.ledOffAt) { bombModel.userData.lit.intensity = 0; bombModel.userData.led.material.color.setHex(0x601010); this.ledOffAt = 0; }
        if (b.timer <= 0 && b.state === 'planted') this.explode();
      }
    } else if (this.phase === 'roundend') {
      this.endLeft -= dt;
      if (this.endLeft <= 0) {
        if (this.scoreAtk >= this.target || this.scoreDef >= this.target) { this.phase = 'matchend'; this.hud && this.hud.onMatchEnd(); }
        else this.nextRound();
      }
    }
    // бойцы
    for (const a of this.actors) {
      if (a.alive) {
        if (a.brain) a.brain.update(dt);
        updateActorCommon(a, dt);
        this.processAction(a, dt);
        if (a.remote) Net.remoteMove(a, dt); else updateMovement(a, dt);
        // подбор бомбы
        if (this.phase === 'live' && a.team === 'atk' && this.bomb.state === 'dropped' && !a.hasBomb && Math.hypot(a.x - this.bomb.x, a.z - this.bomb.z) < 1.4) {
          a.hasBomb = true; this.bomb.state = 'carried'; this.bomb.carrier = a; if (a.human) this.hud.msg('Вы подобрали бомбу');
        }
      } else { a.vx = a.vz = 0; }
      syncActorModel(a, dt);
    }
    // бомба на земле
    if (this.bomb.state === 'dropped') { bombModel.visible = true; bombModel.position.set(this.bomb.x, 0, this.bomb.z); }
    else if (this.bomb.state === 'carried') bombModel.visible = false;
    Nades.update(dt);
    if (this.bomb.state === 'planted') { const tl = Math.max(0, Math.ceil(this.bomb.timer)); bombModel.userData.display(String(Math.floor(tl / 60)).padStart(2, '0') + ':' + String(tl % 60).padStart(2, '0')); }
    this.checkRoundEnd();
    this.shake = Math.max(0, this.shake - dt * 1.4); this.flashWhite = Math.max(0, this.flashWhite - dt * 0.8);
  },
};
