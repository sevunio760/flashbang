// ===================================================================
//  MAIN: камера, вью-актёр, игровой цикл, отладочные хуки
// ===================================================================
View.kick = 0;
let lastViewKind = null, lastViewTeam = null, lastFov = 72;
const baseFov = 72;

function ensureView() {
  const p = G.player;
  if (p && p.alive) { G.viewActor = p; G.spectating = false; return; }
  G.spectating = true;
  const v = G.viewActor;
  if (!v || !v.alive) {
    const pool = G.actors.filter(a => a.alive && (G.spectateOnly || a.team === (p ? p.team : 'def')));
    if (pool.length) { G.viewActor = pool[0]; G.specIdx = 0; }
    else { const k = p && p.lastDamager; G.viewActor = (k && k.alive) ? k : (v || p || G.actors[0]); }
  }
}

function menuCamera(t) {
  const a = t * 0.00012, R = 46;
  camera.position.set(WORLD_W / 2 + Math.cos(a) * R, 62, WORLD_H / 2 + Math.sin(a) * R * 0.9 + 6);
  camera.lookAt(WORLD_W / 2, 0, WORLD_H / 2 + 4);
  if (camera.fov !== 52) { camera.fov = 52; camera.updateProjectionMatrix(); }
  scene.fog.far = 400; scene.fog.near = 200;
}

function updateCamera(dt) {
  const v = G.viewActor; if (!v) return;
  scene.fog.near = FOG_NEAR; scene.fog.far = FOG_FAR;
  const speedK = clamp(v.speedXZ / RUN_SPEED, 0, 1);
  const bob = v.alive && v.onGround ? Math.sin(v.walkPhase * 2) * 0.018 * speedK : 0;
  let ey = v.alive ? v.eyeY() + bob : Math.max(0.35, v.y + 0.5);
  let sx = 0, sy = 0;
  if (G.shake > 0) { sx = (Math.random() - 0.5) * G.shake * 0.25; sy = (Math.random() - 0.5) * G.shake * 0.25; }
  camera.position.set(v.x + sx, ey + sy, v.z);
  const human = v.human;
  camera.rotation.set(v.pitch + (human ? v.punchP * DEG : 0) + (v.alive ? 0 : -0.5), v.yaw + (human ? v.punchY * DEG : 0), (G.shake > 0 ? (Math.random() - 0.5) * G.shake * 0.04 : 0));
  // зум
  let tf = baseFov;
  if (v.scoped === 1) tf = 34; else if (v.scoped === 2) tf = 13;
  lastFov = lerp(lastFov, tf, 1 - Math.exp(-16 * dt));
  if (Math.abs(camera.fov - lastFov) > 0.01) { camera.fov = lastFov; camera.updateProjectionMatrix(); }
  // вьюмодель
  const w = v.weapon;
  if (lastViewKind !== w.kind || View.stale) { View.show(w.kind); lastViewKind = w.kind; }
  if (lastViewTeam !== v.team) { View.setTeam(v.team); lastViewTeam = v.team; }
  View.kick = Math.max(0, View.kick - dt * 7); View.throwT = Math.max(0, View.throwT - dt * 2.2);
  View.update(dt, { moving: v.onGround ? speedK : 0.3, kick: View.kick, reloading: v.reload > 0 ? 1 - v.reload / w.reloadT : -1, scoped: !!v.scoped, hide: !v.alive, flash: v.flashT, knifeSwing: v.swing, throwing: View.throwT > 0 ? Math.max(0.001, 1 - View.throwT) : 0 });
  SFX.setListener(v.x, v.z, v.yaw);
  // чтобы вид от первого лица не показывал свою модель
  for (const a of G.actors) if (a.model) a.model.visible = a !== v;
}

let lastT = performance.now(), acc = 0, fpsAcc = 0, fpsN = 0, qFixed = false;
{ const qp = new URLSearchParams(location.search).get('q'); qFixed = qp != null; Quality.apply(qp != null ? +qp : (Settings.quality != null ? Settings.quality : 2)); }
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (Net.mode) Net.frame(dt);
  if (G.phase === 'menu') {
    menuCamera(now);
  } else {
    if (!Input.paused || Net.mode) {   // в сетевом матче пауза — только оверлей: мир не останавливается
      Input.apply(dt);
      const total = Math.min(dt, 0.05) * G.timeScale, n = Math.max(1, Math.ceil(total / 0.034));
      for (let i = 0; i < n; i++) G.update(total / n);
    } else { Input.apply(dt); }
    ensureView();
    updateCamera(dt);
    if (!Input.paused) HUD.update(dt);
  }
  if (!Input.paused || G.phase === 'menu') FX.update(dt);
  sky.position.copy(camera.position); Dust.update(dt, camera.position.x, camera.position.y, camera.position.z); Weather.update(dt, camera.position.x, camera.position.y, camera.position.z);
  if (!qFixed && G.phase !== 'menu' && !Input.paused) { fpsAcc += dt; if (++fpsN >= 100) { const avg = fpsAcc / fpsN; fpsAcc = 0; fpsN = 0; if (avg > 0.042 && Quality.level > 0) { Quality.apply(Quality.level - 1); Settings.quality = Quality.level; saveSettings(); HUD.msg('Графика снижена для плавности', 2200); } } }
  const usePost = Post && Post.active;
  if (usePost) Post.begin(); else { renderer.setRenderTarget(null); renderer.clear(); }
  renderer.render(scene, camera);
  if (G.phase !== 'menu' && G.viewActor && !G.viewActor.scoped) { renderer.clearDepth(); renderer.render(vScene, vCamera); }
  if (usePost) Post.end(dt, G.phase === 'menu');
}

// ---------- запуск ----------
HUD.init(); Input.init(); Menu.init(); Net.init();
View.show('pistol');
requestAnimationFrame(frame);

window.__fp = { Net, NetIO, G, Input, HUD, SFX, Menu, FX, View, camera, scene, tryFire, findPath, hasLOS, SITES, MAP_ROWS, WEAPONS, Brain, applyDamage, Meta, Store, Skins, Preview, Nades, Smoke, SKINS, throwNadeAt, launchNade, Quality, CAT, KNIFE_KINDS, buildGun, GUN_BUILDERS };
(function autostart() {
  const q = new URLSearchParams(location.search);
  if (q.get('auto')) {
    Menu.cfg.side = q.get('side') || 'spec'; Menu.cfg.diff = +(q.get('diff') || 1); Menu.cfg.rounds = +(q.get('rounds') || 3);
    Menu.play(); G.timeScale = +(q.get('fast') || 1);
  }
})();
