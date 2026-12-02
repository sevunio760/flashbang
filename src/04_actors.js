// ===================================================================
//  ACTORS: оружие, бойцы, движение, стрельба, урон
// ===================================================================
const RUN_SPEED = 5.2, JUMP_V = 5.6, GRAVITY = 17;
const WEAPONS = {
  knife:   { id: 'knife', name: 'Нож', slot: 2, kind: 'knife', cat: 'knife', dmg: 40, cd: 0.55, range: 2.5, speed: 1.08, kill: 1500, price: 0 },
  // --- пистолеты (слот 2)
  pistol:  { id: 'pistol', name: 'Вектор P9', slot: 1, kind: 'pistol', cat: 'pistol', auto: false, dmg: 30, cd: 0.17, mag: 13, reserve: 52, spread: 0.35, moveSpread: 3.4, heat: 1.0, heatMax: 3.0, heatDecay: 7, recoilP: 1.5, recoilY: 0.45, price: 0, reloadT: 1.8, speed: 1.0, headMul: 3.2, armor: 0.6, kill: 300, desc: 'стандартный' },
  pistol2: { id: 'pistol2', name: 'Страж .45', slot: 1, kind: 'pistol2', cat: 'pistol', auto: false, dmg: 38, cd: 0.2, mag: 8, reserve: 40, spread: 0.4, moveSpread: 3.2, heat: 1.3, heatMax: 3.0, heatDecay: 7, recoilP: 2.0, recoilY: 0.5, price: 450, reloadT: 2.0, speed: 1.0, headMul: 3.3, armor: 0.68, kill: 300, desc: 'мощный самозарядный' },
  revolver:{ id: 'revolver', name: 'Громобой', slot: 1, kind: 'revolver', cat: 'pistol', auto: false, dmg: 88, cd: 0.64, mag: 6, reserve: 24, spread: 0.22, moveSpread: 4.6, heat: 1.6, heatMax: 3.2, heatDecay: 5, recoilP: 3.4, recoilY: 0.55, price: 700, reloadT: 3.0, speed: 0.97, headMul: 3.0, armor: 0.88, kill: 300, desc: 'тяжёлый револьвер' },
  mpistol: { id: 'mpistol', name: 'Шершень', slot: 1, kind: 'mpistol', cat: 'pistol', auto: true, dmg: 19, cd: 0.07, mag: 20, reserve: 80, spread: 0.85, moveSpread: 3.0, heat: 0.38, heatMax: 3.6, heatDecay: 8, recoilP: 0.95, recoilY: 0.5, price: 500, reloadT: 2.0, speed: 1.0, headMul: 2.8, armor: 0.45, kill: 300, desc: 'автоматический пистолет' },
  // --- пистолеты-пулемёты
  smg:     { id: 'smg', name: 'Оса SMG', slot: 0, kind: 'smg', cat: 'smg', auto: true, dmg: 22, cd: 0.075, mag: 30, reserve: 120, spread: 0.6, moveSpread: 2.6, heat: 0.22, heatMax: 3.2, heatDecay: 9, recoilP: 0.75, recoilY: 0.42, price: 1250, reloadT: 2.3, speed: 0.98, headMul: 3.0, armor: 0.5, kill: 450, desc: 'пистолет-пулемёт' },
  smg2:    { id: 'smg2', name: 'Скорпион', slot: 0, kind: 'smg2', cat: 'smg', auto: true, dmg: 21, cd: 0.066, mag: 30, reserve: 120, spread: 0.72, moveSpread: 2.2, heat: 0.26, heatMax: 3.4, heatDecay: 9, recoilP: 0.8, recoilY: 0.46, price: 1000, reloadT: 2.1, speed: 1.0, headMul: 2.9, armor: 0.48, kill: 600, desc: 'компактный, быстрый' },
  smg3:    { id: 'smg3', name: 'Шквал', slot: 0, kind: 'smg3', cat: 'smg', auto: true, dmg: 20, cd: 0.062, mag: 50, reserve: 100, spread: 0.55, moveSpread: 2.9, heat: 0.18, heatMax: 3.0, heatDecay: 9, recoilP: 0.65, recoilY: 0.4, price: 1500, reloadT: 3.3, speed: 0.96, headMul: 2.9, armor: 0.52, kill: 300, desc: 'буллпап · магазин на 50' },
  // --- винтовки
  rifle:   { id: 'rifle', name: 'Рейнджер R4', slot: 0, kind: 'rifle', cat: 'rifle', auto: true, dmg: 34, cd: 0.1, mag: 30, reserve: 90, spread: 0.25, moveSpread: 3.8, heat: 0.4, heatMax: 3.6, heatDecay: 8, recoilP: 1.2, recoilY: 0.55, price: 2700, reloadT: 2.6, speed: 0.93, headMul: 3.7, armor: 0.72, kill: 300, desc: 'штурмовая винтовка' },
  rifle2:  { id: 'rifle2', name: 'Кобра', slot: 0, kind: 'rifle2', cat: 'rifle', auto: true, dmg: 38, cd: 0.105, mag: 30, reserve: 90, spread: 0.3, moveSpread: 4.0, heat: 0.52, heatMax: 4.0, heatDecay: 7.5, recoilP: 1.5, recoilY: 0.7, price: 2500, reloadT: 2.5, speed: 0.92, headMul: 3.8, armor: 0.78, kill: 300, desc: 'мощная, сильная отдача' },
  rifle3:  { id: 'rifle3', name: 'Гепард', slot: 0, kind: 'rifle3', cat: 'rifle', auto: false, dmg: 58, cd: 0.3, mag: 15, reserve: 60, spread: 0.12, moveSpread: 5.5, heat: 0.9, heatMax: 2.5, heatDecay: 8, recoilP: 2.0, recoilY: 0.45, price: 3200, reloadT: 2.8, speed: 0.9, headMul: 3.5, armor: 0.85, kill: 300, desc: 'самозарядная марксманская' },
  // --- снайперские
  sniper:  { id: 'sniper', name: 'Дальнобой', slot: 0, kind: 'sniper', cat: 'sniper', scope: true, auto: false, dmg: 118, cd: 1.45, mag: 5, reserve: 20, spread: 0.03, unscoped: 4.2, moveSpread: 6.5, heat: 0, heatMax: 0, heatDecay: 8, recoilP: 3.2, recoilY: 0.4, price: 4750, reloadT: 3.5, speed: 0.84, headMul: 2.0, armor: 0.9, kill: 100, desc: 'снайперская винтовка' },
  sniper2: { id: 'sniper2', name: 'Ястреб', slot: 0, kind: 'sniper2', cat: 'sniper', scope: true, auto: false, dmg: 80, cd: 0.34, mag: 10, reserve: 40, spread: 0.05, unscoped: 4.6, moveSpread: 6.5, heat: 0, heatMax: 0, heatDecay: 8, recoilP: 2.4, recoilY: 0.4, price: 4900, reloadT: 3.2, speed: 0.86, headMul: 2.0, armor: 0.86, kill: 100, desc: 'самозарядная снайперская' },
  // --- дробовики и пулемёт
  shotgun: { id: 'shotgun', name: 'Таран', slot: 0, kind: 'shotgun', cat: 'shotgun', auto: false, dmg: 15, cd: 0.85, mag: 6, reserve: 24, spread: 3.1, moveSpread: 1.4, heat: 0, heatMax: 0, heatDecay: 8, recoilP: 4.5, recoilY: 0.8, pellets: 8, price: 1200, reloadT: 3.0, speed: 0.95, headMul: 2.0, armor: 0.5, kill: 900, desc: 'помповый дробовик' },
  shotgun2:{ id: 'shotgun2', name: 'Картечь', slot: 0, kind: 'shotgun2', cat: 'shotgun', auto: false, dmg: 11, cd: 0.3, mag: 8, reserve: 32, spread: 3.4, moveSpread: 1.4, heat: 0, heatMax: 0, heatDecay: 8, recoilP: 3.0, recoilY: 0.7, pellets: 8, price: 1800, reloadT: 3.4, speed: 0.94, headMul: 2.0, armor: 0.5, kill: 900, desc: 'самозарядный дробовик' },
  lmg:     { id: 'lmg', name: 'Бастион', slot: 0, kind: 'lmg', cat: 'lmg', auto: true, dmg: 30, cd: 0.085, mag: 100, reserve: 200, spread: 0.45, moveSpread: 6.5, heat: 0.32, heatMax: 5.0, heatDecay: 6, recoilP: 1.0, recoilY: 0.65, price: 5200, reloadT: 5.0, speed: 0.8, headMul: 3.2, armor: 0.75, kill: 300, desc: 'ленточный пулемёт · 100 патронов' },
};

let ACTOR_ID = 0;
class Actor {
  constructor(name, team, human) {
    this.id = ACTOR_ID++; this.name = name; this.team = team; this.human = human;
    this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0;
    this.yaw = 0; this.pitch = 0; this.hp = 100; this.armor = 0; this.kit = false; this.alive = true; this.money = 800;
    this.primary = null; this.secondary = 'pistol'; this.ammo = { pistol: { mag: 13, reserve: 52 } }; this.cur = 'pistol'; this.last = 'pistol';
    this.fireCd = 0; this.reload = 0; this.heat = 0; this.punchP = 0; this.punchY = 0;
    this.crouch = 0; this.onGround = true; this.radius = 0.38; this.scoped = 0; this.triggerHeld = false;
    this.kills = 0; this.deaths = 0; this.model = null; this.walkPhase = 0; this.stepDist = 0; this.flashT = 0; this.deadT = 0;
    this.intent = { mx: 0, mz: 0, walk: false, jump: false, crouch: false };
    this.action = null;       // {type:'plant'|'defuse', t}
    this.brain = null; this.lastDamager = null; this.swing = 0; this.shotsFired = 0; this.lastShotAt = -99;
    this.hasBomb = false; this.speedXZ = 0; this.nades = { frag: 0, flash: 0, smoke: 0 }; this.blindT = 0; this.blindMax = 1; this.pendingBack = 0;
    this.remote = false; this.peer = ''; this.idx = -1; this.net = null;   // сетевой игрок (на хосте — живой человек, на клиенте — «зеркало»)
  }
  get weapon() { return WEAPONS[this.cur]; }
  eyeY() { return this.y + lerp(1.62, 1.2, this.crouch); }
  aimYaw() { return this.yaw + (this.human ? this.punchY * DEG : 0); }
  aimPitch() { return this.pitch + (this.human ? this.punchP * DEG : 0); }
  forward(yaw = this.yaw, pitch = this.pitch) { const cp = Math.cos(pitch); return [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp]; }
  giveWeapon(id) {
    const w = WEAPONS[id];
    if (w.slot === 0) this.primary = id; else if (w.slot === 1) { if (this.secondary !== id) delete this.ammo[this.secondary]; this.secondary = id; }
    this.ammo[id] = { mag: w.mag, reserve: w.reserve };
    this.select(w.slot === 0 ? 0 : 1, true);
  }
  select(slot, silent) {
    const id = slot === 0 ? this.primary : (slot === 1 ? this.secondary : (slot === 3 ? this.nextNade() : 'knife'));
    if (!id || id === this.cur) return false;
    this.last = this.cur; this.cur = id; this.reload = 0; this.scoped = 0; this.fireCd = Math.max(this.fireCd, 0.42);
    if (this.human) { View.show(WEAPONS[id].kind); G.hud && G.hud.onWeapon(); }
    return true;
  }
  startReload() {
    const w = this.weapon; if (w.id === 'knife' || w.grenade || this.reload > 0) return;
    const am = this.ammo[w.id]; if (!am || am.mag >= w.mag || am.reserve <= 0) return;
    this.reload = w.reloadT; this.scoped = 0;
    SFX.reload(this.x, this.z);
    if (Net.mode === 'client' && this === G.player) Net.sendEv(4);
  }
  resetRound(spawn, keep) {
    this.x = spawn.x; this.z = spawn.z; this.y = 0; this.vx = this.vy = this.vz = 0;
    this.hp = 100; this.alive = true; this.crouch = 0; this.onGround = true; this.reload = 0; this.fireCd = 0.3; this.heat = 0; this.punchP = this.punchY = 0; this.scoped = 0;
    this.action = null; this.hasBomb = false; this.deadT = 0; this.lastDamager = null; this.swing = 0;
    this.blindT = 0; this.pendingBack = 0;
    if (!keep) { this.primary = null; this.secondary = 'pistol'; this.armor = 0; this.kit = false; this.ammo = { pistol: { mag: 13, reserve: 52 } }; this.nades = { frag: 0, flash: 0, smoke: 0 }; }
    else { for (const t of GREN_ORDER) if (this.nades[t] > 0) this.ammo[t] = { mag: this.nades[t], reserve: 0 }; }
    // восполнить запасные патроны
    for (const id in this.ammo) { const w = WEAPONS[id]; this.ammo[id].reserve = w.reserve; if (this.ammo[id].mag < w.mag && !keep) this.ammo[id].mag = w.mag; }
    this.cur = this.primary || this.secondary; this.last = this.secondary;
    if (this.human) View.show(WEAPONS[this.cur].kind);
  }
}

// ---------- движение ----------
function updateMovement(a, dt) {
  const w = a.weapon, it = a.intent;
  const frozen = G.phase === 'freeze' || G.phase === 'menu';
  let target = RUN_SPEED * w.speed * (it.walk ? 0.5 : 1);
  if (a.crouch > 0.5) target *= 0.5;
  if (a.scoped) target *= 0.75;
  if (frozen) target = 0;
  const tx = it.mx * target, tz = it.mz * target;
  const accel = a.onGround ? 48 : 7;
  const k = 1 - Math.exp(-accel * dt * (it.mx || it.mz ? 1 : 0.8));
  a.vx = lerp(a.vx, tx, k); a.vz = lerp(a.vz, tz, k);
  a.crouch = lerp(a.crouch, it.crouch ? 1 : 0, 1 - Math.exp(-14 * dt));
  if (it.jump && a.onGround && !frozen) { a.vy = JUMP_V; a.onGround = false; }
  a.vy -= GRAVITY * dt; a.y += a.vy * dt;
  if (a.y <= 0) { a.y = 0; if (!a.onGround && a.vy < -3) { a.landed = true; } a.vy = 0; a.onGround = true; }
  a.x += a.vx * dt; resolveCircle(a, a.radius);
  a.z += a.vz * dt; resolveCircle(a, a.radius);
  a.speedXZ = Math.hypot(a.vx, a.vz);
  // шаги
  if (a.onGround && a.speedXZ > 0.5) {
    a.walkPhase += a.speedXZ * dt * 2.3; a.stepDist += a.speedXZ * dt;
    if (a.stepDist > 1.9) {
      a.stepDist = 0;
      const loud = !it.walk && a.crouch < 0.5 && a.speedXZ > 3.2;
      if (loud) { SFX.step(a.x, a.z, !a.human); if (!a.human) G.hearNoise(a, 24); else G.hearNoise(a, 24); }
    }
  }
  if (G.phase !== 'menu') {
    // мягкое расталкивание
    for (const o of G.actors) {
      if (o === a || !o.alive) continue;
      const dx = a.x - o.x, dz = a.z - o.z, d2 = dx * dx + dz * dz, min = 0.7;
      if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2), p = (min - d) * 0.5; a.x += dx / d * p * 0.5; a.z += dz / d * p * 0.5; }
    }
  }
}

// ---------- стрельба ----------
function currentSpread(a) {
  const w = a.weapon;
  let s = w.scope ? (a.scoped ? w.spread : w.unscoped) : w.spread;
  s += a.heat;
  s += w.moveSpread * clamp(a.speedXZ / RUN_SPEED, 0, 1) * (w.scope && a.scoped ? 2 : 1);
  if (!a.onGround) s += w.moveSpread * 0.8 + 2.5;
  if (a.crouch > 0.5) s *= 0.72;
  return s;
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const mx = ox - cx, my = oy - cy, mz = oz - cz;
  const b = mx * dx + my * dy + mz * dz, c = mx * mx + my * my + mz * mz - r * r;
  if (c > 0 && b > 0) return -1;
  const disc = b * b - c; if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc); return t < 0 ? 0 : t;
}
const _hit = { actor: null, t: 0, head: false, leg: false };
function traceActors(shooter, ox, oy, oz, dx, dy, dz, maxT) {
  _hit.actor = null; _hit.t = maxT;
  for (const v of G.actors) {
    if (!v.alive || v.team === shooter.team) continue;
    const cr = v.crouch;
    const zones = [
      [v.y + 1.62 - 0.45 * cr, 0.21, 1], [v.y + 1.15 - 0.32 * cr, 0.34, 0], [v.y + 0.76 - 0.15 * cr, 0.33, 0], [v.y + 0.33, 0.3, 2],
    ];
    for (const z of zones) {
      const t = raySphere(ox, oy, oz, dx, dy, dz, v.x, z[0], v.z, z[1]);
      if (t >= 0 && t < _hit.t) { _hit.t = t; _hit.actor = v; _hit.head = z[2] === 1; _hit.leg = z[2] === 2; }
    }
  }
  return _hit.actor;
}
const _tmpV1 = new THREE.Vector3(), _tmpV2 = new THREE.Vector3();
function tryFire(a) {
  const w = a.weapon;
  if (!a.alive || a.reload > 0 || a.fireCd > 0) return false;
  if (G.phase === 'freeze' || G.phase === 'menu' || G.phase === 'matchend') return false;
  if (a.action) return false;
  if (w.id === 'knife') { const r = meleeAttack(a); if (r && Net.mode === 'client' && a === G.player) Net.sendFire(a.aimYaw(), a.aimPitch()); return r; }
  if (w.grenade) return throwHeld(a, 1);
  const am = a.ammo[w.id];
  if (!am || am.mag <= 0) { if (am && am.reserve > 0) a.startReload(); else if (a.human && a.fireCd <= 0) { SFX.click(); a.fireCd = 0.25; } return false; }
  am.mag--;
  a.fireCd = w.cd; a.shotsFired++; a.lastShotAt = G.time;
  const spread = currentSpread(a);
  const ex = a.x, ey = a.eyeY(), ez = a.z;
  const yaw = a.aimYaw(), pitch = a.aimPitch();
  const f = a.forward(yaw, pitch);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  // up = right x forward
  const upx = 0 * f[2] - rz * f[1], upy = rz * f[0] - rx * f[2], upz = rx * f[1] - 0 * f[0];
  const pellets = w.pellets || 1;
  let anyBlood = false, s0 = null;
  for (let p = 0; p < pellets; p++) {
    const ang = Math.random() * Math.PI * 2, rad = Math.tan(spread * DEG) * Math.sqrt(Math.random());
    const ox = Math.cos(ang) * rad, oy = Math.sin(ang) * rad;
    let dx = f[0] + rx * ox + upx * oy, dy = f[1] + 0 * ox + upy * oy, dz = f[2] + rz * ox + upz * oy;
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    const wallHit = raycastWorld(ex, ey, ez, dx, dy, dz, 220);
    const wallT = wallHit ? RC.t : 220, wnx = RC.nx, wny = RC.ny, wnz = RC.nz, wkind = RC.kind;
    const victim = traceActors(a, ex, ey, ez, dx, dy, dz, wallT);
    const tEnd = victim ? _hit.t : wallT;
    const px = ex + dx * tEnd, py = ey + dy * tEnd, pz = ez + dz * tEnd;
    if (p === 0) s0 = { x: px, y: py, z: pz, kind: victim ? 1 : (wallHit ? 0 : 2), nx: wnx, ny: wny, nz: wnz };
    if (victim) {
      FX.impact({ x: px, y: py, z: pz }, { x: -dx * 0.4, y: 0.2, z: -dz * 0.4 }, 'blood');
      let dmg = w.dmg * (1 - clamp((tEnd - 40) / 160, 0, 0.25) * 0.5);
      if (Net.mode !== 'client') applyDamage(victim, a, dmg, _hit.head, _hit.leg, w);
    } else if (wallHit) {
      FX.impact({ x: px, y: py, z: pz }, { x: wnx, y: wny, z: wnz }, 'wall');
    }
    if (p === 0 || pellets === 1 || p % 3 === 0) {
      // трассер
      const mz = 0.7, mxo = 0.22, myo = -0.16;
      _tmpV1.set(ex + f[0] * mz + rx * mxo, ey + f[1] * mz + myo, ez + f[2] * mz + rz * mxo);
      _tmpV2.set(px, py, pz);
      if (_tmpV1.distanceTo(_tmpV2) > 3 && (w.cat !== 'pistol' || Math.random() < 0.7)) FX.tracer(_tmpV1, _tmpV2);
    }
  }
  // отдача
  if (w.heatMax) a.heat = Math.min(w.heatMax, a.heat + w.heat);
  if (a.human) {
    a.punchP += w.recoilP * (1 + a.heat * 0.05); a.punchY += rand(-1, 1) * w.recoilY + (a.shotsFired % 2 ? 0.05 : -0.05);
    if (w.scope) a.scoped = 0;
    View.kick = Math.min(1.6, View.kick + 0.8); G.hud && G.hud.onShot();
  }
  a.flashT = 0.05;
  muzzleLight.position.set(ex + f[0] * 0.8, ey + f[1] * 0.8, ez + f[2] * 0.8); muzzleLight.intensity = 2.2;
  SFX.shot(w.cat, a.x, a.z, w.id);
  { const sk = w.cat; if (sk !== 'knife' && (a.human || a.alive) && Math.hypot(a.x - camera.position.x, a.z - camera.position.z) < 28) FX.shell(ex + f[0] * 0.45 + rx * 0.2, ey - 0.12, ez + f[2] * 0.45 + rz * 0.2, rx, rz, sk); }
  G.hearNoise(a, 60, true);
  if (am.mag === 0 && am.reserve > 0 && !a.human) a.startReload();
  if (Net.mode === 'host') Net.evShot(a, ex, ey, ez, s0);
  else if (Net.mode === 'client' && a === G.player) Net.sendFire(yaw, pitch);
  return true;
}
function meleeAttack(a) {
  const w = WEAPONS.knife; a.fireCd = w.cd; a.swing = 1; a.lastShotAt = G.time;
  SFX.shot('knife', a.x, a.z);
  const f = a.forward(a.yaw, 0);
  let best = null, bd = 1e9;
  for (const v of G.actors) {
    if (!v.alive || v.team === a.team) continue;
    const dx = v.x - a.x, dz = v.z - a.z, d = Math.hypot(dx, dz);
    if (d > w.range + 0.4 || Math.abs(v.y - a.y) > 1.2) continue;
    const dot = (dx * f[0] + dz * f[2]) / (d || 1);
    if (dot < 0.5 && d > 0.8) continue;
    if (d < bd) { bd = d; best = v; }
  }
  if (best) {
    const vf = best.forward(best.yaw, 0), dx = best.x - a.x, dz = best.z - a.z, d = Math.hypot(dx, dz) || 1;
    const back = (vf[0] * dx + vf[2] * dz) / d > 0.35;
    FX.impact({ x: best.x, y: best.y + 1.2, z: best.z }, { x: 0, y: 0.3, z: 0 }, 'blood');
    if (Net.mode !== 'client') applyDamage(best, a, back ? 130 : w.dmg, false, false, w);
  }
  if (Net.mode === 'host') Net.evMelee(a);
  return true;
}

function applyDamage(v, a, dmg, head, leg, w) {
  if (!v.alive) return;
  let d = dmg;
  if (head) d *= (w.headMul || 3); else if (leg) d *= 0.72;
  let hpLoss = d;
  if (v.armor > 0 && (!head || true)) { hpLoss = d * (head ? 0.85 : (w.armor || 0.6)); v.armor = Math.max(0, v.armor - d * 0.45); }
  hpLoss = Math.max(1, Math.round(hpLoss));
  v.hp -= hpLoss; v.lastDamager = a;
  if (Net.mode === 'host') Net.evHit(v, a, hpLoss, head, v.hp <= 0);
  if (a.human) { G.hud.hitMarker(v.hp <= 0, head); SFX.hitMarker(head); a.damageDealt = (a.damageDealt || 0) + hpLoss; }
  if (v.human) { SFX.hurt(); G.hud.onHurt(a); }
  if (v.brain) v.brain.onDamaged(a);
  if (v.hp <= 0) killActor(v, a, w, head);
}
function killActor(v, a, w, head) {
  v.hp = 0; v.alive = false; v.deaths++; v.deadT = 0; v.action = null; v.scoped = 0; v.blindT = 0;
  if (a && a.human && a !== v && a.team !== v.team && w) Store.onKill(w.id);
  if (a && a !== v) { a.kills++; if (a.team !== v.team) a.money = Math.min(16000, a.money + (w ? w.kill : 300)); }
  G.onKill(v, a, w, head);
}

// ---------- обновление бойца за кадр ----------
function updateActorCommon(a, dt) {
  a.fireCd = Math.max(0, a.fireCd - dt);
  a.flashT = Math.max(0, a.flashT - dt);
  a.swing = Math.max(0, a.swing - dt * 3.5);
  if (a.blindT > 0) a.blindT = Math.max(0, a.blindT - dt);
  if (a.pendingBack > 0) { a.pendingBack -= dt; if (a.pendingBack <= 0 && a.weapon.grenade && a.nades[a.cur] <= 0) { const t = (a.last && !WEAPONS[a.last].grenade && a.ammo[a.last]) ? a.last : (a.primary || a.secondary); a.select(t === a.primary ? 0 : (t === a.secondary ? 1 : 2)); } }
  const w = a.weapon;
  a.heat = Math.max(0, a.heat - (w.heatDecay || 8) * dt);
  // восстановление отдачи
  const rec = 1 - Math.exp(-(a.triggerHeld && w.auto ? 3 : 9) * dt);
  a.punchP = lerp(a.punchP, 0, rec); a.punchY = lerp(a.punchY, 0, rec);
  if (a.reload > 0) {
    a.reload -= dt;
    if (a.reload <= 0) {
      a.reload = 0; const am = a.ammo[w.id], need = w.mag - am.mag, take = Math.min(need, am.reserve);
      am.mag += take; am.reserve -= take;
    }
  }
}

// ---------- модель в сцене ----------
function syncActorModel(a, dt) {
  if (!a.model) return;
  const m = a.model, u = m.userData;
  m.position.set(a.x, a.y, a.z); m.rotation.y = a.yaw;
  if (a.alive) {
    m.rotation.x = 0; m.scale.set(1, lerp(1, 0.8, a.crouch), 1);
    const sw = a.onGround ? Math.sin(a.walkPhase) * Math.min(1, a.speedXZ / 4) * 0.8 : 0.5;
    u.legL.rotation.x = sw; u.legR.rotation.x = -sw;
    if (u.legL.userData.knee) { u.legL.userData.knee.rotation.x = Math.max(0, -sw) * 0.9 + a.crouch * 0.5; u.legR.userData.knee.rotation.x = Math.max(0, sw) * 0.9 + a.crouch * 0.5; }
    setBotGun(m, a.weapon.kind);
    botPose(m, { kind: a.weapon.kind, pitch: a.pitch, bob: a.onGround ? Math.abs(Math.sin(a.walkPhase)) * Math.min(1, a.speedXZ / 4) * 0.012 : 0, kick: a.flashT > 0 ? 0.035 : 0, knife: a.cur === 'knife', swing: a.swing, nade: !!a.weapon.grenade });
    u.flash.visible = a.flashT > 0; if (u.flash.visible) { u.flash.rotation.z = Math.random() * 6; }
  } else {
    a.deadT += dt;
    const k = Math.min(1, a.deadT / 0.45);
    m.rotation.x = (1 - Math.pow(1 - k, 2)) * (Math.PI / 2) * -1 * -1; // падает на спину
    m.position.y = a.y + 0.02 * k;
    u.flash.visible = false;
  }
}
