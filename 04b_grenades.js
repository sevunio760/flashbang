// ===================================================================
//  ГРАНАТЫ: осколочная, светошумовая, дымовая (физика, эффекты, урон)
// ===================================================================
Object.assign(WEAPONS, {
  frag: { id: 'frag', name: 'Осколочная', slot: 3, kind: 'frag', grenade: true, cd: 0.55, price: 300, speed: 1.0, mag: 1, reserve: 0, kill: 300, reloadT: 0, auto: false, headMul: 1, armor: 0.5, dmg: 0 },
  flash: { id: 'flash', name: 'Светошумовая', slot: 3, kind: 'flash', grenade: true, cd: 0.55, price: 200, speed: 1.0, mag: 1, reserve: 0, kill: 300, reloadT: 0, auto: false, headMul: 1, armor: 0.5, dmg: 0 },
  smoke: { id: 'smoke', name: 'Дымовая', slot: 3, kind: 'smoke', grenade: true, cd: 0.55, price: 300, speed: 1.0, mag: 1, reserve: 0, kill: 300, reloadT: 0, auto: false, headMul: 1, armor: 0.5, dmg: 0 },
});
const GREN_MAX = { frag: 1, flash: 2, smoke: 1 }, GREN_ORDER = ['frag', 'flash', 'smoke'];
const GREN_G = 17, GREN_FUSE = { frag: 1.65, flash: 1.5, smoke: 1.2 };

Actor.prototype.giveNade = function (type) {
  if (!this.nades) this.nades = { frag: 0, flash: 0, smoke: 0 };
  if (this.nades[type] >= GREN_MAX[type]) return false;
  this.nades[type]++; this.ammo[type] = { mag: this.nades[type], reserve: 0 }; return true;
};
Actor.prototype.nadeCount = function () { const n = this.nades; return n ? n.frag + n.flash + n.smoke : 0; };
Actor.prototype.nextNade = function () {
  const n = this.nades; if (!n) return null; const st = GREN_ORDER.indexOf(this.cur);
  for (let k = 1; k <= 3; k++) { const t = GREN_ORDER[(st + k + 3) % 3]; if (n[t] > 0) return t; }
  return null;
};

// ---------- гранаты в полёте ----------
const Nades = {
  list: [], scorch: [], scorchIdx: 0, ready: false,
  init() {
    if (this.ready) return; this.ready = true;
    const g = new THREE.PlaneGeometry(4, 4);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: texOil, transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, color: 0x111111 })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); this.scorch.push(m); }
  },
  clear() { for (const n of this.list) scene.remove(n.mesh); this.list.length = 0; for (const s of SMOKE_LIST) { for (const sp of s.sprites) scene.remove(sp); } SMOKE_LIST.length = 0; for (const m of this.scorch) m.visible = false; },
  nid: 0,
  spawn(owner, type, x, y, z, vx, vy, vz) {
    this.init();
    const mesh = gunClone(type); mesh.scale.setScalar(1.35); mesh.traverse(o => { if (o.isMesh) o.castShadow = Quality.level > 0; });
    mesh.position.set(x, y, z); scene.add(mesh);
    const n = { nid: ++this.nid, owner, type, x, y, z, vx, vy, vz, t: 0, fuse: GREN_FUSE[type], mesh, rest: false, spin: [rand(-9, 9), rand(-9, 9), rand(-9, 9)], bounces: 0, dead: false };
    this.list.push(n); return n;
  },
  step(n, dt) {
    if (n.rest) return;
    n.vy -= GREN_G * dt;
    const sp = Math.hypot(n.vx, n.vy, n.vz), dist = sp * dt;
    if (dist > 1e-5) {
      const dx = n.vx / sp, dy = n.vy / sp, dz = n.vz / sp;
      if (raycastWorld(n.x, n.y, n.z, dx, dy, dz, dist + 0.07) && RC.t <= dist + 0.07) {
        const t = Math.max(0, RC.t - 0.07); n.x += dx * t; n.y += dy * t; n.z += dz * t;
        const dot = n.vx * RC.nx + n.vy * RC.ny + n.vz * RC.nz;
        if (dot < 0) {
          n.vx -= 1.5 * dot * RC.nx; n.vy -= 1.5 * dot * RC.ny; n.vz -= 1.5 * dot * RC.nz;
          const k = RC.ny > 0.7 ? 0.8 : 0.9; n.vx *= k; n.vz *= k; n.bounces++;
          if (-dot > 1.5) SFX.nadeHit(n.x, n.z);
        }
        return;
      }
    }
    n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt;
    if (n.y < 0.06) {
      n.y = 0.06;
      if (n.vy < -1.4) { n.vy = -n.vy * 0.4; n.vx *= 0.76; n.vz *= 0.76; n.bounces++; SFX.nadeHit(n.x, n.z); }
      else { n.vy = 0; const f = Math.exp(-4.5 * dt); n.vx *= f; n.vz *= f; if (Math.hypot(n.vx, n.vz) < 0.3) { n.vx = n.vz = 0; n.rest = true; } }
    }
  },
  update(dt) {
    for (const n of this.list) {
      if (n.dead) continue;
      n.t += dt;
      const sub = Math.max(1, Math.ceil(dt / 0.016)); for (let i = 0; i < sub; i++) this.step(n, dt / sub);
      if (!n.rest) { n.mesh.rotation.x += n.spin[0] * dt; n.mesh.rotation.y += n.spin[1] * dt; n.mesh.rotation.z += n.spin[2] * dt; }
      n.mesh.position.set(n.x, n.y, n.z);
      if (Net.mode === 'client') { if (n.t >= n.fuse + 1.4) { n.dead = true; this.detonate(n); } }
      else if (n.t >= n.fuse || (n.type === 'smoke' && n.rest && n.t > 0.8)) { n.dead = true; this.detonate(n); }
    }
    if (this.list.some(n => n.dead)) { for (const n of this.list) if (n.dead) scene.remove(n.mesh); this.list = this.list.filter(n => !n.dead); }
    Smoke.update(dt);
    for (const m of this.scorch) if (m.visible) { m.material.opacity -= dt * 0.02; if (m.material.opacity < 0.05) m.visible = false; }
  },
  detonate(n) {
    if (Net.mode === 'host') Net.evBoom(n);
    if (n.type === 'frag') this.explodeFrag(n); else if (n.type === 'flash') this.explodeFlash(n); else this.popSmoke(n);
  },
  explodeFrag(n) {
    const R = 11; SFX.fragBang(n.x, n.z);
    for (const v of G.actors) {
      if (!v.alive) continue;
      const cy = v.y + 1.0, d = Math.hypot(v.x - n.x, cy - n.y, v.z - n.z);
      if (d > R) continue;
      if (d > 0.9 && !hasLOS(n.x, n.y + 0.25, n.z, v.x, cy, v.z) && !hasLOS(n.x, n.y + 0.25, n.z, v.x, v.y + 0.4, v.z)) continue;
      const own = v === n.owner, friend = n.owner && v.team === n.owner.team && !own; if (friend) continue;
      let dmg = 105 * Math.pow(1 - d / R, 1.25) * (own ? 0.6 : 1); if (dmg < 4) continue;
      if (Net.mode !== 'client') applyDamage(v, n.owner, dmg, false, false, WEAPONS.frag);
    }
    for (let i = 0; i < 46; i++) FX.spark(n.x, n.y + 0.2, n.z, rand(-9, 9), rand(1, 11), rand(-9, 9), pick([0xffb040, 0xff7020, 0xffe090, 0x555555]), rand(0.08, 0.26), rand(0.3, 0.9), 11);
    for (let i = 0; i < 9; i++) FX.spark(n.x + rand(-0.5, 0.5), n.y + 0.4, n.z + rand(-0.5, 0.5), rand(-1.4, 1.4), rand(0.3, 1.8), rand(-1.4, 1.4), 0x3a3834, rand(1.2, 2.2), rand(0.8, 1.5), -0.2, 1.4, smokeTexP);
    FX.spark(n.x, n.y + 0.3, n.z, 0, 0.5, 0, 0xffd080, 3.4, 0.22, -1, 1.8);
    muzzleLight.position.set(n.x, n.y + 1.2, n.z); muzzleLight.intensity = 38;
    const cam = camera.position, dd = Math.hypot(cam.x - n.x, cam.z - n.z); G.shake = Math.max(G.shake, clamp(1.2 - dd / 22, 0, 1.2));
    if (n.y < 0.5) { const m = this.scorch[this.scorchIdx++ % 6]; m.visible = true; m.position.set(n.x, 0.03, n.z); m.material.opacity = 0.8; m.scale.setScalar(rand(0.8, 1.1)); m.rotation.z = rand(0, 6); }
    G.hearNoise({ x: n.x, z: n.z, team: n.owner ? n.owner.team : 'x' }, 50, true);
  },
  explodeFlash(n) {
    SFX.flashBang(n.x, n.z);
    muzzleLight.position.set(n.x, n.y + 0.5, n.z); muzzleLight.intensity = 45;
    for (let i = 0; i < 14; i++) FX.spark(n.x, n.y + 0.3, n.z, rand(-6, 6), rand(0.5, 6), rand(-6, 6), 0xffffff, rand(0.15, 0.4), rand(0.2, 0.5), 6);
    FX.spark(n.x, n.y + 0.3, n.z, 0, 0, 0, 0xffffff, 5.5, 0.28, -1, 1.4);
    for (const v of G.actors) {
      if (!v.alive) continue;
      const ey = v.eyeY(), dx = n.x - v.x, dy = n.y - ey, dz = n.z - v.z, d = Math.hypot(dx, dy, dz);
      if (d > 30 || !hasLOS(n.x, n.y + 0.2, n.z, v.x, ey, v.z)) continue;
      const f = v.forward(v.yaw, v.pitch), facing = (f[0] * dx + f[1] * dy + f[2] * dz) / (d || 1);
      const base = clamp(1.15 - d / 30, 0.1, 1), ang = facing > 0.35 ? 1 : facing > -0.25 ? 0.55 : 0.28;
      const dur = (0.6 + 4.6 * base) * ang;
      if (dur > (v.blindT || 0)) { v.blindT = dur; v.blindMax = dur; }
      if (v.human) { SFX.ring(dur); }
    }
    G.hearNoise({ x: n.x, z: n.z, team: n.owner ? n.owner.team : 'x' }, 30, false);
  },
  popSmoke(n) { SFX.smokePop(n.x, n.z); Smoke.add(n.x, Math.max(0.05, n.y), n.z); },
};

// ---------- дым ----------
const SMOKE_R = 4.4;
const Smoke = {
  add(x, y, z) {
    const sprites = [], N = 34;
    for (let i = 0; i < N; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTexP, transparent: true, depthWrite: false, color: new THREE.Color().setHSL(0.58, 0.04, 0.62 + Math.random() * 0.16), opacity: 0 }));
      const a = Math.random() * 6.3, b = Math.acos(2 * Math.random() - 1), rr = SMOKE_R * 0.82 * Math.cbrt(Math.random());
      sp.userData = { ox: Math.cos(a) * Math.sin(b) * rr, oy: Math.max(0.1, 0.9 + Math.cos(b) * rr * 0.8), oz: Math.sin(a) * Math.sin(b) * rr, size: 4.2 + Math.random() * 2.6, rot: Math.random() * 6.3, rs: (Math.random() - 0.5) * 0.25, ph: Math.random() * 6 };
      sp.position.set(x + sp.userData.ox * 0.2, y + sp.userData.oy * 0.2, z + sp.userData.oz * 0.2); sp.scale.set(0.5, 0.5, 1); scene.add(sp); sprites.push(sp);
    }
    SMOKE_LIST.push({ x, y, z, t: 0, life: 18, r: SMOKE_R, sprites });
  },
  update(dt) {
    for (let i = SMOKE_LIST.length - 1; i >= 0; i--) {
      const s = SMOKE_LIST[i]; s.t += dt;
      const grow = clamp(s.t / 1.6, 0, 1), fade = s.t > s.life - 4 ? clamp((s.life - s.t) / 4, 0, 1) : 1;
      for (const sp of s.sprites) {
        const u = sp.userData, k = 1 - Math.pow(1 - grow, 3);
        sp.position.set(s.x + u.ox * k + Math.sin(s.t * 0.4 + u.ph) * 0.12, s.y + u.oy * k + Math.sin(s.t * 0.3 + u.ph) * 0.1, s.z + u.oz * k);
        sp.scale.set(u.size * (0.35 + 0.65 * k), u.size * (0.35 + 0.65 * k), 1); u.rot += u.rs * dt; sp.material.rotation = u.rot; sp.material.opacity = 0.6 * k * fade;
      }
      if (s.t >= s.life) { for (const sp of s.sprites) { scene.remove(sp); sp.material.dispose(); } SMOKE_LIST.splice(i, 1); }
    }
  },
};

// ---------- бросок ----------
function launchNade(a, type, vx, vy, vz, ox, oy, oz) {
  if (!a.nades || a.nades[type] <= 0) return false;
  a.nades[type]--; a.ammo[type].mag = a.nades[type];
  const n = Nades.spawn(a, type, ox, oy, oz, vx, vy, vz);
  if (Net.mode === 'host') Net.evNade(n); else if (Net.mode === 'client') n.pred = true;
  SFX.nadeThrow(a.x, a.z); a.lastShotAt = G.time - 0.5;
  if (!a.human) { G.hearNoise(a, 14, false); }
  return n;
}
// бросок игрока (power: 1 — сильно, 0.5 — «снизу»)
function throwHeld(a, power) {
  const type = a.cur; if (!WEAPONS[type] || !WEAPONS[type].grenade) return false;
  if (!a.alive || a.fireCd > 0 || G.phase === 'freeze' || G.phase === 'menu' || G.phase === 'matchend' || a.action) return false;
  const pitch = a.aimPitch() + 0.14 * power, yaw = a.aimYaw(), cp = Math.cos(pitch);
  const dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp, sp = power >= 1 ? 21 : 10.5;
  const ey = a.eyeY() - 0.1;
  if (!launchNade(a, type, dx * sp + a.vx * 0.5, dy * sp + 1.2 * power, dz * sp + a.vz * 0.5, a.x + dx * 0.45, ey + dy * 0.45, a.z + dz * 0.45)) return false;
  a.fireCd = 0.55; a.pendingBack = 0.55; if (a.human) { View.throwT = 1; }
  if (Net.mode === 'client' && a === G.player) Net.sendNade(power, a.aimYaw(), a.aimPitch());
  return true;
}
// бросок бота: в точку (tx, tz)
function throwNadeAt(a, type, tx, tz) {
  if (!a.nades || a.nades[type] <= 0) return false;
  const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz) || 1, th = d < 9 ? 0.75 : 0.55;
  const v = clamp(Math.sqrt(GREN_G * d * 0.84 / Math.sin(2 * th)) * (0.94 + Math.random() * 0.12), 6, 26);
  const yaw = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.05, hx = dx / d, hz = dz / d;
  a.yaw = Math.atan2(-hx, -hz);
  return launchNade(a, type, hx * v * Math.cos(th), v * Math.sin(th), hz * v * Math.cos(th), a.x + hx * 0.4, a.eyeY() - 0.15, a.z + hz * 0.4);
}
