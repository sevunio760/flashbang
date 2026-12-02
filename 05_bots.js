// ===================================================================
//  BOTS: восприятие, бой, перемещение по плану, покупка
// ===================================================================
const SKILLS = [
  { name: 'Новичок',  react: [0.55, 0.95], err: 3.6, turn: 5.0, head: 0.08, burst: 0.8 },
  { name: 'Опытный',  react: [0.33, 0.62], err: 2.0, turn: 8.0, head: 0.2, burst: 1.0 },
  { name: 'Профи',    react: [0.2, 0.42], err: 1.1, turn: 12.0, head: 0.36, burst: 1.2 },
];
const MID_POINT = { x: 45, z: 57 };

class Brain {
  constructor(actor, skill) {
    this.a = actor; this.sk = SKILLS[skill];
    this.plan = null; this.path = []; this.pi = 0; this.goal = null;
    this.target = null; this.seenAt = -99; this.lastSeen = null; this.reactAt = 0;
    this.percT = rand(0, 0.1); this.thinkT = rand(0, 0.3);
    this.strafeDir = 1; this.strafeT = 0; this.stopT = 0; this.mode = 'strafe'; this.modeT = 0;
    this.burst = 0; this.burstPause = 0; this.tapAt = 0;
    this.errYaw = 0; this.errPitch = 0; this.errT = 0; this.aimHead = false;
    this.alert = null; this.alertT = -99;
    this.stuckT = 0; this.lastX = actor.x; this.lastZ = actor.z; this.stuckN = 0;
    this.holdYaw = actor.yaw; this.targetDist = 99; this.actionWant = null; this.reloadIdle = 0;
    this.nadeCool = 0; this.nadeUsedExec = false; this.blindDir = { x: 0, z: 0 }; this.blindDirT = 0;
  }
  blindMove(dt) {
    const a = this.a, it = a.intent; this.blindDirT -= dt;
    if (this.blindDirT <= 0) { this.blindDirT = 0.4 + Math.random() * 0.5; const ang = Math.random() * 6.3; this.blindDir = Math.random() < 0.4 ? { x: 0, z: 0 } : { x: Math.cos(ang), z: Math.sin(ang) }; }
    it.mx = this.blindDir.x; it.mz = this.blindDir.z; it.walk = true;
  }
  maybeNade() {
    const a = this.a, now = G.time; if (!a.nadeCount() || now < this.nadeCool || G.phase !== 'live') return;
    const nd = a.nades, e = this.target, seen = e && e.alive && now - this.seenAt < 1.2;
    if (seen) {
      const d = Math.hypot(e.x - a.x, e.z - a.z), los = hasLOS(a.x, a.eyeY(), a.z, e.x, 1.2, e.z);
      if (nd.frag > 0 && d > 9 && d < 34 && los && Math.random() < 0.4) { throwNadeAt(a, 'frag', e.x + e.vx * 0.5, e.z + e.vz * 0.5); this.nadeCool = now + 5 + Math.random() * 5; return; }
      if (nd.flash > 0 && d > 7 && d < 26 && los && Math.random() < 0.28) { throwNadeAt(a, 'flash', e.x, e.z); this.nadeCool = now + 4 + Math.random() * 4; return; }
    }
    if (a.team === 'atk' && this.plan && this.plan.type === 'execute' && G.bomb.state !== 'planted' && !this.nadeUsedExec) {
      const site = SITES[G.atkSite], ds = Math.hypot(a.x - site.x, a.z - site.z);
      if (ds > 12 && ds < 30) { this.nadeUsedExec = true; const k = 0.62, tx = lerp(a.x, site.x, k), tz = lerp(a.z, site.z, k);
        if (nd.smoke > 0 && Math.random() < 0.65) { throwNadeAt(a, 'smoke', tx, tz); this.nadeCool = now + 3; } else if (nd.flash > 0) { throwNadeAt(a, 'flash', lerp(a.x, site.x, 0.72), lerp(a.z, site.z, 0.72)); this.nadeCool = now + 3; } return; }
    }
    if (a.team === 'def' && G.bomb.state === 'planted' && nd.frag > 0) { const b = G.bomb, d = Math.hypot(b.x - a.x, b.z - a.z); if (d > 10 && d < 28 && Math.random() < 0.18) { throwNadeAt(a, 'frag', b.x, b.z); this.nadeCool = now + 8; } }
  }
  setPlan(plan) {
    this.plan = plan; this.path = []; this.pi = 0; this.goal = null;
    if (plan && plan.x !== undefined) this.setGoal(plan.x, plan.z);
  }
  setGoal(x, z) {
    this.goal = { x, z };
    this.path = findPath(this.a.x, this.a.z, x, z) || [];
    this.pi = 0;
  }
  arrived() { return !this.path.length || this.pi >= this.path.length; }
  onDamaged(att) {
    if (!att) return;
    this.alert = { x: att.x, z: att.z }; this.alertT = G.time;
    if (!this.target || G.time - this.seenAt > 0.5) { this.target = att; this.reactAt = Math.max(this.reactAt, G.time + rand(0.15, 0.35)); this.seenAt = G.time - 0.15; }
  }
  perceive() {
    const a = this.a, now = G.time, ex = a.x, ey = a.eyeY(), ez = a.z, f = a.forward(a.yaw, 0);
    let best = null, bd = 1e9;
    for (const e of G.actors) {
      if (!e.alive || e.team === a.team) continue;
      const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz);
      if (d > 80) continue;
      const dot = (dx * f[0] + dz * f[2]) / (d || 1);
      const heard = now - e.lastShotAt < 0.7 && d < 50;
      if (dot < 0.22 && d > 5 && !heard) continue;
      const hy = e.y + 1.55 - 0.45 * e.crouch, cy = e.y + 1.1 - 0.3 * e.crouch;
      if (hasLOS(ex, ey, ez, e.x, hy, e.z) || hasLOS(ex, ey, ez, e.x, cy, e.z)) { if (d < bd) { bd = d; best = e; } }
    }
    if (best) {
      if (this.target !== best || now - this.seenAt > 0.9) {
        this.reactAt = now + rand(this.sk.react[0], this.sk.react[1]);
        this.aimHead = Math.random() < this.sk.head; this.mode = pick(['strafe', 'strafe', 'strafe', 'hold', 'push']); this.modeT = rand(0.8, 1.8);
      }
      this.target = best; this.seenAt = now; this.lastSeen = { x: best.x, z: best.z }; this.targetDist = bd;
      if (a.team === 'def' && now - (a.lastCallout || -99) > 5) { a.lastCallout = now; G.callout(a, best); }
    }
  }
  get engaged() { return this.target && this.target.alive && G.time - this.seenAt < 0.35; }

  decide() {
    const a = this.a, g = G, now = g.time;
    if (a.team === 'atk') {
      if (g.bomb.state === 'planted') { if (!this.plan || this.plan.type !== 'postplant') this.setPlan(g.makePostPlantPlan(a)); }
      else if (g.bomb.state === 'dropped' && !a.hasBomb && g.nearestAlive('atk', g.bomb.x, g.bomb.z) === a && (!this.plan || this.plan.type !== 'pickup')) this.setPlan({ type: 'pickup', x: g.bomb.x, z: g.bomb.z });
      else if (this.plan && this.plan.type === 'lurk' && g.roundElapsed > 45) this.setPlan(g.makeExecutePlan(a, g.atkSite));
      else if (!this.plan && a.hasBomb) this.setPlan(g.makeExecutePlan(a, g.atkSite));
      if (this.plan && this.plan.type === 'pickup' && a.hasBomb) this.setPlan(g.makeExecutePlan(a, g.atkSite));
      if (this.plan && this.plan.type === 'guard' && a.hasBomb) this.setPlan(g.makeExecutePlan(a, g.atkSite));
      if (g.roundLeft < 30 && g.bomb.state !== 'planted' && this.plan && (this.plan.type === 'guard' || this.plan.type === 'lurk')) this.setPlan(g.makeExecutePlan(a, g.atkSite));
    } else {
      if (g.bomb.state === 'planted' && (!this.plan || this.plan.type !== 'defuse')) this.setPlan({ type: 'defuse', x: g.bomb.x, z: g.bomb.z });
      else if (g.bomb.state !== 'planted' && this.plan && this.plan.type === 'hold' && this.callout && now - this.calloutT < 4) {
        // ротация: союзник заметил врага далеко от нас
        const c = this.callout; this.callout = null;
        if (Math.hypot(c.x - a.x, c.z - a.z) > 16 && !this.engaged) {
          const spot = randomOpenCellNear(c.x, c.z, 3, 8, { x: c.x, z: c.z });
          this.setPlan({ type: 'hold', x: spot.x, z: spot.z, watch: { x: c.x, z: c.z }, rotated: true });
        }
      }
    }
    // потеряли врага — пойти проверить, где видели
    if (this.target && this.target.alive && now - this.seenAt > 0.6 && now - this.seenAt < 3.5 && this.lastSeen && this.plan && (this.plan.type === 'hold' ? false : true) && this.plan.type !== 'defuse' && this.plan.type !== 'plant') {
      /* продолжаем по плану — не гоняемся */
    }
  }

  update(dt) {
    const a = this.a, now = G.time, it = a.intent;
    it.mx = it.mz = 0; it.walk = false; it.jump = false; it.crouch = false;
    this.actionWant = null; a.wantAction = null;
    if (!a.alive) return;
    if (a.blindT > 0) { this.target = null; this.seenAt = -99; this.blindMove(dt); return; }
    if (G.phase === 'menu') return;
    // тики восприятия и решений
    this.percT -= dt; if (this.percT <= 0) { this.percT = 0.1 + Math.random() * 0.05; if (G.phase !== 'freeze') this.perceive(); }
    this.thinkT -= dt; if (this.thinkT <= 0) { this.thinkT = 0.35; if (G.phase === 'live') { this.decide(); this.maybeNade(); } }
    if (this.target && !this.target.alive) { this.target = null; }
    const eng = this.engaged;
    const w = a.weapon;

    // ----- прицеливание / стрельба -----
    let wantYaw = null, wantPitch = 0, turnSpeed = this.sk.turn * (eng ? 1 : 0.55);
    if (eng && G.phase !== 'freeze') {
      const e = this.target;
      const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz) || 0.1;
      this.errT -= dt;
      if (this.errT <= 0) {
        this.errT = 0.25 + Math.random() * 0.2;
        const mag = this.sk.err * (0.6 + d / 45) * (a.speedXZ > 1.5 ? 1.35 : 1) * (e.speedXZ > 3 ? 1.25 : 1);
        this.errYaw = (Math.random() + Math.random() + Math.random() - 1.5) * mag * DEG;
        this.errPitch = (Math.random() + Math.random() + Math.random() - 1.5) * mag * 0.7 * DEG;
        if (Math.random() < 0.15) this.aimHead = Math.random() < this.sk.head * 1.5;
      }
      const ty = this.aimHead ? e.y + 1.52 - 0.45 * e.crouch : e.y + 1.12 - 0.3 * e.crouch;
      const lead = 0.05 + d * 0.0006;
      const tx = e.x + e.vx * lead, tz = e.z + e.vz * lead;
      wantYaw = Math.atan2(-(tx - a.x), -(tz - a.z)) + this.errYaw;
      wantPitch = Math.atan2(ty - a.eyeY(), Math.hypot(tx - a.x, tz - a.z)) + this.errPitch;
      this.targetDist = d;
      // оружие по ситуации
      if (a.primary && a.cur !== a.primary && (a.ammo[a.primary].mag > 0 || a.ammo[a.primary].reserve > 0)) a.select(0);
      else if (a.cur === 'knife') a.select(a.primary ? 0 : 1);
      if (a.cur !== a.secondary && a.ammo[a.cur].mag === 0 && a.ammo[a.cur].reserve === 0) a.select(1);
      a.scoped = (w.scope && d > 22 && a.speedXZ < 1.2) ? 1 : 0;
      // стрельба
      const yawErr = Math.abs(angDiff(a.yaw, wantYaw)), pitErr = Math.abs(wantPitch - a.pitch);
      const aimOK = yawErr < 0.05 + 1.2 / d && pitErr < 0.06 + 1.2 / d;
      if (now >= this.reactAt && aimOK && a.reload <= 0) {
        const moving = a.speedXZ > 2.2;
        const range = w.cat === 'shotgun' ? 20 : 90;
        const canShoot = d < range && (!moving || d < 12 || w.cat === 'smg' || this.mode === 'push' || this.sk.burst > 1.1);
        if (canShoot) {
          if (w.auto) {
            if (this.burst <= 0 && now >= this.burstPause) this.burst = d < 12 ? randi(6, 14) : (d < 28 ? randi(3, 7) : randi(2, 4));
            if (this.burst > 0 && tryFire(a)) { this.burst--; if (this.burst <= 0) this.burstPause = now + rand(0.18, 0.5) * (0.5 + d / 25) / this.sk.burst; }
          } else if (now >= this.tapAt) { if (tryFire(a)) this.tapAt = now + rand(0.05, 0.25) / this.sk.burst; }
        }
      }
      a.triggerHeld = this.burst > 0;
      // ----- движение в бою -----
      this.modeT -= dt; if (this.modeT <= 0) { this.modeT = rand(0.7, 1.6); this.mode = pick(['strafe', 'strafe', 'strafe', 'hold', 'push']); this.strafeDir = Math.random() < 0.5 ? -1 : 1; }
      const critical = w.scope && a.scoped;
      if (this.plan && (this.plan.type === 'plant' || this.plan.type === 'defuse') && d > 6 && false) { /* зарезервировано */ }
      if (!critical && this.mode === 'strafe' && d > 4) {
        const px = -dz / d * this.strafeDir, pz = dx / d * this.strafeDir;
        if (circleHitsSolid(a.x + px * 0.8, a.z + pz * 0.8, 0.45)) this.strafeDir *= -1;
        it.mx = px; it.mz = pz;
        this.stopT -= dt; if (this.stopT <= 0) { this.stopT = rand(0.35, 0.8); this.strafeDir *= -1; }
        if (w.cat !== 'smg' && w.cat !== 'lmg' && d > 10 && (Math.floor(now * 3 + a.id) % 2 === 0)) { it.mx = it.mz = 0; }  // стоп-стрельба
      } else if (this.mode === 'push' && d > 7 && !w.scope) {
        it.mx = dx / d; it.mz = dz / d;
        if (circleHitsSolid(a.x + it.mx * 0.9, a.z + it.mz * 0.9, 0.45)) { it.mx = -dz / d; it.mz = dx / d; }
      }
      if (d > 20 && this.mode !== 'push' && Math.random() < 0.002) it.crouch = true;
    } else {
      this.burst = 0; a.triggerHeld = false; a.scoped = 0;
      // осмотр
      if (this.alert && now - this.alertT < 3) wantYaw = Math.atan2(-(this.alert.x - a.x), -(this.alert.z - a.z));
      // авто-перезарядка
      if (a.reload <= 0 && w.id !== 'knife' && a.ammo[w.id] && a.ammo[w.id].mag < w.mag * 0.5 && a.ammo[w.id].reserve > 0) a.startReload();
      if (a.cur === 'knife' || (a.primary && a.cur !== a.primary)) a.select(a.primary ? 0 : 1);
      this.followPlan(dt);
      if (wantYaw === null) wantYaw = this.lookYaw;
    }
    // ----- вращение -----
    if (wantYaw !== null && wantYaw !== undefined) {
      const dy = angDiff(a.yaw, wantYaw);
      a.yaw += clamp(dy * 14, -turnSpeed, turnSpeed) * dt;
      a.pitch += clamp((wantPitch - a.pitch) * 12, -turnSpeed, turnSpeed) * dt;
    }
    // антизастревание
    this.stuckT += dt;
    if (this.stuckT > 1.2) {
      const moved = Math.hypot(a.x - this.lastX, a.z - this.lastZ);
      if (moved < 0.5 && (it.mx || it.mz) && !eng && G.phase === 'live') {
        this.stuckN++;
        if (this.goal) { if (this.stuckN > 2 && this.plan) { this.stuckN = 0; const j = randomOpenCellNear(this.goal.x, this.goal.z, 1, 3); this.setGoal(j.x, j.z); } else this.setGoal(this.goal.x, this.goal.z); }
        it.jump = true;
      } else if (moved > 1) this.stuckN = 0;
      this.lastX = a.x; this.lastZ = a.z; this.stuckT = 0;
    }
  }

  followPlan(dt) {
    const a = this.a, g = G, it = a.intent, p = this.plan;
    this.lookYaw = null;
    if (!p || G.phase === 'freeze') { this.lookYaw = this.holdYaw; return; }
    const lookTo = (pt) => Math.atan2(-(pt.x - a.x), -(pt.z - a.z));
    const bomb = g.bomb;
    if (p.type === 'execute' && p.via && !p.viaDone && this.arrived()) { p.viaDone = true; this.setGoal(p.siteGoal.x, p.siteGoal.z); return; }
    // дошли до места?
    if (p.type === 'execute') {
      const site = SITES[p.site], dS = Math.hypot(a.x - site.x, a.z - site.z);
      if (a.hasBomb && dS < 4.2 && bomb.state === 'carried') { this.setPlan({ type: 'plant', site: p.site, x: a.x, z: a.z }); return; }
      if (!a.hasBomb && dS < 7) { this.setPlan(g.makePostPlantPlan(a, true)); return; }
    }
    if (p.type === 'plant') {
      if (!a.hasBomb || bomb.state !== 'carried') { this.setPlan(g.makePostPlantPlan(a, true)); return; }
      if (G.phase === 'live' && g.canPlant(a)) { this.actionWant = 'plant'; a.wantAction = 'plant'; }
      this.lookYaw = p.watch ? lookTo(p.watch) : a.yaw; return;
    }
    if (p.type === 'defuse') {
      const d = Math.hypot(bomb.x - a.x, bomb.z - a.z);
      if (d < 1.7) {
        const safe = !(this.target && this.target.alive && G.time - this.seenAt < 0.8);
        if (safe) { a.wantAction = 'defuse'; this.lookYaw = lookTo(bomb); return; }
      }
    }
    if (p.type === 'pickup' && (bomb.state !== 'dropped')) { this.plan = null; return; }
    // движение по пути
    if (!this.arrived()) {
      const pt = this.path[this.pi], dx = pt.x - a.x, dz = pt.z - a.z, d = Math.hypot(dx, dz);
      if (d < 0.7) { this.pi++; } else {
        it.mx = dx / d; it.mz = dz / d;
        // поворот по ходу движения (с осмотром по сторонам)
        this.lookYaw = Math.atan2(-dx, -dz);
        if (this.alert && G.time - this.alertT < 2) this.lookYaw = lookTo(this.alert);
        const last = this.pi === this.path.length - 1;
        if (last && d < 3 && (p.type === 'hold' || p.type === 'guard' || p.type === 'lurk' || p.type === 'postplant')) it.walk = d < 2;
      }
    } else {
      // на месте
      if (p.type === 'defuse' || p.type === 'pickup') { const d = Math.hypot(bomb.x - a.x, bomb.z - a.z); if (d > 1.0) { it.mx = (bomb.x - a.x) / d; it.mz = (bomb.z - a.z) / d; } this.lookYaw = lookTo(bomb); }
      else if (p.watch) this.lookYaw = this.alert && G.time - this.alertT < 2.5 ? lookTo(this.alert) : lookTo(p.watch);
      else this.lookYaw = this.holdYaw;
      if (p.type === 'hold' || p.type === 'guard' || p.type === 'lurk' || p.type === 'postplant') {
        if (Math.random() < 0.004) it.crouch = true;
        // «пик» — небольшое покачивание
      }
    }
  }
}

// ---------- покупка ботов ----------
function botBuy(a) {
  const buy = id => { a.money -= WEAPONS[id].price; a.giveWeapon(id); };
  const pick = list => list[(Math.random() * list.length) | 0];
  if (!a.primary) {
    const m = a.money, r = Math.random();
    if (m >= 5400 && r < 0.22) buy(pick(['sniper', 'sniper', 'sniper2', 'lmg']));
    else if (m >= 3350) buy(r < 0.12 ? 'rifle3' : pick(['rifle', 'rifle', 'rifle2']));
    else if (m >= 2700 && Math.random() < 0.7) buy(pick(['rifle', 'rifle2']));
    else if (m >= 1900 && Math.random() < 0.55) buy(pick(['smg', 'smg2', 'smg3', 'shotgun', 'shotgun2', 'shotgun']));
    else if (m >= 3000) buy(pick(['smg', 'smg2', 'smg3']));
    else if (m >= 1250 + 650 && Math.random() < 0.3) buy(pick(['smg2', 'smg']));
  }
  // второй слот: иногда покупают пистолет получше
  if (a.secondary === 'pistol' && a.money >= 650 + (a.primary ? 0 : 400) && Math.random() < (a.primary ? 0.3 : 0.6)) { const id = pick(['pistol2', 'mpistol', 'revolver', 'pistol2']); if (a.money >= WEAPONS[id].price + 300) buy(id); }
  if (a.armor < 50 && a.money >= 650 && (a.primary || a.money >= 1100)) { a.money -= 650; a.armor = 100; }
  if (a.team === 'def' && !a.kit && a.money >= 400 + 200 && Math.random() < 0.6) { a.money -= 400; a.kit = true; }
  for (const [t, p, pr] of [['smoke', 300, 0.35], ['flash', 200, 0.6], ['frag', 300, 0.4], ['flash', 200, 0.25]]) if (a.money >= p + 300 && Math.random() < pr) { if (a.giveNade(t)) a.money -= p; }
  a.select(a.primary ? 0 : 1);
}
