// ===================================================================
//  МОДЕЛИ БОЙЦОВ v3: сглаженные тела, снаряжение, варианты голов.
//  Спецназ (def): тёмная форма, баллистический шлем, бронеплиты, очки, гарнитура.
//  Террористы (atk): разномастная одежда, маски, шемаги, разгрузка, патронташи.
//  Все детали собираются в один меш на материал внутри каждой части тела (мало draw-call).
// ===================================================================
const _cg = {};
const cgc = (k, f) => _cg[k] || (_cg[k] = f());
const latheG = (pts, seg = 22) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const limbG = (rt, rb, h, seg = 14) => cgc('l' + [rt, rb, h, seg], () => new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, -h / 2, 0));
const cylG = (rt, rb, h, seg = 14) => cgc('y' + [rt, rb, h, seg], () => new THREE.CylinderGeometry(rt, rb, h, seg));
const sphG = (r, ws = 16, hs = 12) => cgc('s' + [r, ws, hs], () => new THREE.SphereGeometry(r, ws, hs));
const capG = (r, len, cs = 5, rs = 10) => cgc('c' + [r, len, cs, rs], () => new THREE.CapsuleGeometry(r, len, cs, rs));
const torG = (r, t, rs = 6, ts = 20) => cgc('t' + [r, t, rs, ts], () => new THREE.TorusGeometry(r, t, rs, ts));
const domeG = (r, phi, ws = 22, hs = 14) => cgc('d' + [r, phi, ws, hs], () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, phi));
function geoRound(w, h, d, r) {
  const k = 'r' + [w, h, d, r]; if (_cg[k]) return _cg[k];
  const e = Math.min(r * 0.5, w * 0.2, h * 0.2, d * 0.2), a = w / 2 - e, b = h / 2 - e, c0 = Math.max(0.0005, Math.min(r - e, a - 0.0005, b - 0.0005));
  const sh = new THREE.Shape();
  sh.moveTo(-a + c0, -b); sh.lineTo(a - c0, -b); sh.absarc(a - c0, -b + c0, c0, -Math.PI / 2, 0, false);
  sh.lineTo(a, b - c0); sh.absarc(a - c0, b - c0, c0, 0, Math.PI / 2, false);
  sh.lineTo(-a + c0, b); sh.absarc(-a + c0, b - c0, c0, Math.PI / 2, Math.PI, false);
  sh.lineTo(-a, -b + c0); sh.absarc(-a + c0, -b + c0, c0, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - 2 * e), bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * e) / 2); return _cg[k] = g;
}

// конструктор «части тела»: копит геометрию по материалам и сливает в один меш на материал
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _pv = new THREE.Vector3(), _ps = new THREE.Vector3();
class PB {
  constructor() { this.map = new Map(); }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _pe.set(rx, ry, rz); _pq.setFromEuler(_pe); _pm.compose(_pv.set(x, y, z), _pq, _ps.set(sx, sy, sz));
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(_pm);
    let a = this.map.get(mat); if (!a) { a = []; this.map.set(mat, a); } a.push(g); return this;
  }
  mirrorX(fn) { fn(1); fn(-1); return this; }
  build(parent) {
    for (const [mat, list] of this.map) {
      let n = 0; for (const g of list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
      for (const g of list) {
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
        o += g.attributes.position.count; g.dispose();
      }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const m = new THREE.Mesh(mg, mat); m.castShadow = true; parent.add(m);
    }
    this.map.clear(); return parent;
  }
}

// ---------- текстуры одежды ----------
const ripTex = (base, line, amp = 12, rep = 2) => makeTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = line; ctx.globalAlpha = 0.2; ctx.lineWidth = 1;
  for (let i = 0; i < w; i += 6) { ctx.beginPath(); ctx.moveTo(i + 0.5, 0); ctx.lineTo(i + 0.5, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i + 0.5); ctx.lineTo(w, i + 0.5); ctx.stroke(); }
  ctx.globalAlpha = 0.35; for (let i = 0; i < w; i += 24) { ctx.beginPath(); ctx.moveTo(i + 0.5, 0); ctx.lineTo(i + 0.5, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i + 0.5); ctx.lineTo(w, i + 0.5); ctx.stroke(); }
  ctx.globalAlpha = 1; noiseFill(ctx, w, h, amp);
}, [rep, rep]);
const molleTex = (base, slot) => makeTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = slot; for (let y = 6; y < h; y += 16) { for (let x = 4; x < w; x += 12) { ctx.fillRect(x, y, 8, 2.5); } ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, y + 4, w, 1); ctx.fillStyle = slot; }
  noiseFill(ctx, w, h, 10);
}, [1, 1]);
const shemaghTex = (bg, fg) => makeTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { if (((x + y) / 16) % 2 === 0) { ctx.fillRect(x + 2, y + 2, 5, 5); ctx.fillRect(x + 9, y + 9, 5, 5); } }
  ctx.globalAlpha = 0.5; ctx.fillRect(0, 0, w, 3); ctx.fillRect(0, h - 3, w, 3); ctx.globalAlpha = 1; noiseFill(ctx, w, h, 14);
}, [2, 2]);
const bandanaTex = (bg, fg) => makeTex(64, 64, (ctx, w, h) => {
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); ctx.fillStyle = fg;
  for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.ellipse(rand(0, w), rand(0, h), rand(2, 4), rand(1, 2), rand(0, 3), 0, 6.3); ctx.fill(); }
  noiseFill(ctx, w, h, 12);
}, [1, 1]);

const dside = o => Object.assign({ side: THREE.DoubleSide }, o || {});
const SKIN_TONES = [0xe6bd98, 0xcf9a72, 0x9a6844, 0xf2cfae];
const HAIR_COLS = [0x15110d, 0x2a1d14, 0x4a3524, 0x8a6a3a, 0x7a7a7a];
const charMats = {
  def: {
    shirt: stdM(0xffffff, 0, 0.88, dside({ map: ripTex('#1d2638', '#3a4764') })), pants: stdM(0xffffff, 0, 0.9, dside({ map: ripTex('#171d2c', '#313c58') })),
    vest: stdM(0xffffff, 0.05, 0.82, dside({ map: molleTex('#15181d', '#2c323c') })), plate: stdM(0x1b1e24, 0.3, 0.55), pouch: stdM(0x20242b, 0.05, 0.8), pouchDk: stdM(0x111317, 0.05, 0.8),
    helmet: stdM(0x1e222a, 0.25, 0.5), pad: stdM(0x18191d, 0.1, 0.7), boot: stdM(0x16120f, 0.1, 0.55), sole: stdM(0x0a0a0a, 0, 0.9), belt: stdM(0x101114, 0.1, 0.7),
    cap: stdM(0x16223b, 0, 0.9), cloth: stdM(0x0d0e11, 0, 0.92), glove: stdM(0x14161a, 0.05, 0.75), pack: stdM(0x1a1f27, 0, 0.88), accent: stdM(0x8a9099, 0.7, 0.35),
  },
  atk: {
    shirts: [stdM(0xffffff, 0, 0.9, dside({ map: ripTex('#4c5136', '#6c7350') })), stdM(0xffffff, 0, 0.9, dside({ map: ripTex('#8f7c58', '#b09a72') })), stdM(0xffffff, 0, 0.9, dside({ map: ripTex('#202225', '#3a3d42') })), stdM(0xffffff, 0, 0.9, dside({ map: ripTex('#5b4731', '#7a6244') }))],
    pants: stdM(0xffffff, 0, 0.92, dside({ map: texPantsATK })), pantsB: stdM(0xffffff, 0, 0.92, dside({ map: ripTex('#3d3f2e', '#5a5d44') })),
    vest: stdM(0xffffff, 0.02, 0.85, dside({ map: molleTex('#4a3f2a', '#6a5c3e') })), plate: stdM(0x3a3428, 0.2, 0.65), pouch: stdM(0x3d3626, 0, 0.85), pouchDk: stdM(0x241f15, 0, 0.85),
    helmet: stdM(0x3b3326, 0.15, 0.6), pad: stdM(0x2a261c, 0, 0.8), boot: stdM(0x2a2018, 0.05, 0.7), sole: stdM(0x0d0b09, 0, 0.9), belt: stdM(0x3a2e1e, 0.05, 0.7),
    cap: stdM(0x2a2d22, 0, 0.92), cloth: stdM(0x0f0f0f, 0, 0.93), glove: stdM(0x3a3226, 0, 0.82), pack: stdM(0x4e4630, 0, 0.9), accent: stdM(0xc9a24b, 0.9, 0.3), leather: stdM(0x4a3320, 0, 0.7),
    shemagh: [stdM(0xffffff, 0, 0.95, dside({ map: shemaghTex('#d9d2ba', '#26262a') })), stdM(0xffffff, 0, 0.95, dside({ map: shemaghTex('#d6c9ae', '#9a2a22') }))],
    bandana: [stdM(0xffffff, 0, 0.92, dside({ map: bandanaTex('#9a1c1c', '#e8d8c8') })), stdM(0xffffff, 0, 0.92, dside({ map: bandanaTex('#16181c', '#6a6e76') }))],
  },
};
const GLASS_DK = stdM(0x07080a, 0.9, 0.08, { transparent: true, opacity: 0.92 });
const EYE_W = stdM(0xf2f2ee, 0, 0.4), EYE_I = stdM(0x2a1c10, 0, 0.3), LIP = stdM(0xa86a5a, 0, 0.55);

function makeBotModel(team) {
  const sw = team === 'def', M = charMats[team], root = new THREE.Group();
  const rnd = mulberry32((Math.random() * 1e9) | 0);
  const variant = (rnd() * 4) | 0, tone = SKIN_TONES[(rnd() * 4) | 0], hairC = HAIR_COLS[(rnd() * HAIR_COLS.length) | 0];
  const skin = stdM(tone, 0, 0.6), hair = stdM(hairC, 0, 0.85);
  const shirt = sw ? M.shirt : M.shirts[(rnd() * M.shirts.length) | 0], pants = sw ? M.pants : (rnd() < 0.55 ? M.pants : M.pantsB);
  const rolled = !sw && rnd() < 0.5;       // у части террористов закатаны рукава

  // ---------- ноги ----------
  const mkLeg = sx => {
    const leg = new THREE.Group(); leg.position.set(sx * 0.105, 0.86, 0);
    const p = new PB();
    p.add(limbG(0.099, 0.074, 0.43), pants);
    p.add(rboxS(0.05, 0.15, 0.12, 0.012), pants, sx * 0.092, -0.2, 0.0);             // карман-карго
    p.add(rboxS(0.052, 0.04, 0.125, 0.01), sw ? M.pouchDk : M.pouch, sx * 0.095, -0.145, 0.0);
    if (sw) { p.add(geoRound(0.05, 0.19, 0.1, 0.014), M.pouchDk, sx * 0.108, -0.18, 0.015); p.add(geoRound(0.012, 0.19, 0.02, 0.004), M.belt, sx * 0.07, -0.18, 0.0); }
    p.build(leg);
    const knee = new THREE.Group(); knee.position.set(0, -0.42, 0); leg.add(knee);
    const k = new PB();
    k.add(sphG(0.073), pants);
    k.add(limbG(0.07, 0.052, 0.4), pants);
    k.add(limbG(0.066, 0.063, 0.14), M.boot, 0, -0.26, 0);                           // голенище
    k.add(torG(0.065, 0.007, 5, 16), M.pad, 0, -0.265, 0, Math.PI / 2, 0, 0);       // манжета
    k.add(geoRound(0.108, 0.08, 0.27, 0.032), M.boot, 0, -0.405, -0.055);            // ботинок
    k.add(sphG(0.054), M.boot, 0, -0.4, -0.17, 0, 0, 0, 1, 0.75, 0.9);               // носок
    k.add(geoRound(0.116, 0.026, 0.295, 0.01), M.sole, 0, -0.448, -0.058);          // подошва
    for (let i = 0; i < 3; i++) k.add(geoRound(0.07, 0.006, 0.012, 0.003), M.dark || MATS.dark, 0, -0.355 - i * 0.012, -0.1 - i * 0.025, 0.4, 0, 0);  // шнуровка
    k.add(geoRound(0.108, 0.112, 0.055, 0.022), sw ? M.pad : M.pad, 0, -0.02, -0.07);   // наколенник
    k.build(knee);
    leg.userData.knee = knee; return leg;
  };
  const legL = mkLeg(-1), legR = mkLeg(1); const hip = new THREE.Group(); hip.add(legL, legR); root.add(hip);

  // ---------- таз и пояс ----------
  const pel = new PB();
  pel.add(latheG([[0.001, 0.8], [0.165, 0.8], [0.19, 0.86], [0.196, 0.93], [0.185, 0.99], [0.001, 0.99]]), pants, 0, 0, 0, 0, 0, 0, 1.1, 1, 0.78);
  pel.add(cylG(0.2, 0.2, 0.05, 24), M.belt, 0, 0.975, 0, 0, 0, 0, 1.1, 1, 0.8);
  pel.add(geoRound(0.05, 0.04, 0.02, 0.006), M.accent, 0, 0.975, -0.162);
  if (sw) {
    pel.add(geoRound(0.06, 0.1, 0.07, 0.015), M.pouch, -0.205, 0.93, 0.02);       // подсумок/рация
    pel.add(geoRound(0.07, 0.095, 0.05, 0.015), M.pouchDk, 0.17, 0.93, -0.1);
  } else {
    pel.add(geoRound(0.07, 0.09, 0.06, 0.014), M.pouch, 0.2, 0.93, -0.03);
    pel.add(geoRound(0.05, 0.1, 0.045, 0.012), M.leather, -0.2, 0.92, -0.05);       // кобура
    pel.add(geoRound(0.03, 0.06, 0.03, 0.008), MATS.dark, -0.2, 0.99, -0.05);
  }
  pel.build(root);

  // ---------- торс ----------
  const torso = new THREE.Group(); root.add(torso);
  const t = new PB();
  t.add(latheG([[0.001, 0.93], [0.148, 0.93], [0.162, 1.0], [0.172, 1.1], [0.19, 1.22], [0.212, 1.33], [0.205, 1.4], [0.15, 1.447], [0.075, 1.47], [0.001, 1.47]]), shirt, 0, 0, 0, 0, 0, 0, 1.12, 1, 0.78);
  t.add(cylG(0.052, 0.058, 0.11, 14), skin, 0, 1.5, 0.0);                           // шея
  t.add(torG(0.066, 0.016, 8, 18), shirt, 0, 1.46, 0.0, Math.PI / 2, 0, 0, 1, 1.0, 1);   // воротник
  if (sw) {
    // бронежилет-плитоноска
    t.add(latheG([[0.001, 1.0], [0.18, 1.0], [0.192, 1.1], [0.208, 1.22], [0.228, 1.34], [0.22, 1.39], [0.001, 1.39]]), M.vest, 0, 0, 0, 0, 0, 0, 1.12, 1, 0.82);
    t.add(geoRound(0.27, 0.33, 0.055, 0.03), M.plate, 0, 1.225, -0.175);
    t.add(geoRound(0.27, 0.33, 0.055, 0.03), M.plate, 0, 1.235, 0.172);
    for (const sx of [-1, 1]) t.add(geoRound(0.07, 0.034, 0.3, 0.012), M.vest, sx * 0.135, 1.405, 0.0, 0, 0, sx * 0.1);   // лямки
    for (const x of [-0.095, 0, 0.095]) { t.add(geoRound(0.078, 0.105, 0.055, 0.014), M.pouch, x, 1.055, -0.2); t.add(geoRound(0.08, 0.036, 0.058, 0.012), M.pouchDk, x, 1.1, -0.202); }
    t.add(geoRound(0.15, 0.07, 0.04, 0.012), M.pouch, 0, 1.17, -0.215);               // админ-панель
    t.add(geoRound(0.052, 0.095, 0.038, 0.01), M.pouchDk, -0.17, 1.3, -0.15); t.add(cylG(0.004, 0.004, 0.16, 6), MATS.dark, -0.175, 1.43, -0.15);   // рация + антенна
    t.add(geoRound(0.03, 0.03, 0.012, 0.004), MATS.white, 0.12, 1.31, -0.205);         // нашивка
    t.add(geoRound(0.3, 0.3, 0.12, 0.03), M.pack, 0, 1.19, 0.255);                      // штурмовой рюкзак
    t.add(geoRound(0.24, 0.06, 0.125, 0.02), M.pouchDk, 0, 1.32, 0.255);
    t.add(geoRound(0.1, 0.12, 0.06, 0.016), M.pouch, 0.16, 1.1, 0.2);
  } else {
    // разгрузка + патронташ
    t.add(latheG([[0.001, 1.04], [0.176, 1.04], [0.186, 1.12], [0.2, 1.22], [0.22, 1.32], [0.214, 1.37], [0.001, 1.37]]), M.vest, 0, 0, 0, 0, 0, 0, 1.12, 1, 0.8);
    for (let i = 0; i < 4; i++) { t.add(geoRound(0.065, 0.13, 0.05, 0.014), M.pouch, -0.11 + i * 0.073, 1.14, -0.202); t.add(geoRound(0.067, 0.04, 0.052, 0.012), M.pouchDk, -0.11 + i * 0.073, 1.195, -0.204); }
    for (const sx of [-1, 1]) t.add(geoRound(0.05, 0.03, 0.27, 0.01), M.vest, sx * 0.14, 1.4, 0.0, 0, 0, sx * 0.08);
    const bx0 = -0.16, by0 = 1.36, bx1 = 0.16, by1 = 1.08, n = 11;
    t.add(geoRound(0.036, 0.46, 0.012, 0.004), M.leather, 0, 1.22, -0.2, 0, 0, Math.atan2(bx1 - bx0, by0 - by1) * -1 + 0.0);
    for (let i = 0; i < n; i++) { const f = i / (n - 1); t.add(cylG(0.011, 0.011, 0.045, 8), M.accent, bx0 + (bx1 - bx0) * f, by0 + (by1 - by0) * f, -0.213, 0, 0, 0.0); t.add(cylG(0.008, 0.011, 0.016, 8), M.leather, bx0 + (bx1 - bx0) * f, by0 + (by1 - by0) * f + 0.03, -0.213); }
    t.add(geoRound(0.28, 0.3, 0.13, 0.04), M.pack, 0, 1.2, 0.25);
    t.add(geoRound(0.22, 0.05, 0.12, 0.02), M.leather, 0, 1.06, 0.25);
    t.add(cylG(0.045, 0.045, 0.3, 12), M.pouchDk, 0, 1.36, 0.275, 0, 0, Math.PI / 2);     // скатка/спальник
  }
  t.build(torso);

  // ---------- голова ----------
  const head = new THREE.Group(); head.position.set(0, 1.58, 0); root.add(head);
  const h = new PB();
  h.add(sphG(0.099, 22, 16), skin, 0, 0.012, 0.004, 0, 0, 0, 0.96, 1.12, 1.06);          // череп
  h.add(sphG(0.073, 18, 12), skin, 0, -0.062, -0.022, 0, 0, 0, 1.0, 0.92, 1.0);           // челюсть
  h.add(sphG(0.034, 12, 8), skin, 0, -0.098, -0.056);                                     // подбородок
  for (const sx of [-1, 1]) { h.add(sphG(0.03, 10, 8), skin, sx * 0.058, -0.045, -0.072); h.add(sphG(0.026, 10, 8), skin, sx * 0.098, -0.012, 0.0, 0, 0, 0, 0.45, 1, 0.75); }
  h.add(sphG(0.022, 10, 8), skin, 0, -0.027, -0.104, 0, 0, 0, 0.8, 1.05, 1.35);           // нос
  h.add(capG(0.0065, 0.034, 3, 6), LIP, 0, -0.077, -0.089, 0, 0, Math.PI / 2);            // губы
  for (const sx of [-1, 1]) {
    h.add(sphG(0.0125, 8, 6), EYE_W, sx * 0.032, 0.002, -0.088); h.add(sphG(0.0068, 8, 6), EYE_I, sx * 0.032, 0.002, -0.099);
    h.add(geoRound(0.04, 0.009, 0.014, 0.004), hair, sx * 0.032, 0.026, -0.093, 0, 0, sx * -0.08);   // брови
  }
  const hv = variant;
  if (sw) {
    if (hv === 0 || hv === 1) {
      // баллистический шлем
      h.add(domeG(0.123, Math.PI * 0.6), M.helmet, 0, 0.022, 0.012, 0, 0, 0, 1.0, 0.98, 1.1);
      h.add(geoRound(0.012, 0.055, 0.1, 0.004), M.accent, 0.121, 0.012, -0.01); h.add(geoRound(0.012, 0.055, 0.1, 0.004), M.accent, -0.121, 0.012, -0.01);   // рельсы
      h.add(geoRound(0.055, 0.036, 0.036, 0.008), M.accent, 0, 0.08, -0.122);               // крепление NVG
      h.add(cylG(0.02, 0.02, 0.055, 12), MATS.dark, 0, 0.115, -0.125, Math.PI / 2 + 0.5, 0, 0);
      for (const sx of [-1, 1]) { h.add(limbG(0.005, 0.005, 0.1, 5), M.belt, sx * 0.1, -0.005, -0.045); h.add(cylG(0.043, 0.043, 0.032, 14), MATS.dark, sx * 0.112, -0.012, 0.01, 0, 0, Math.PI / 2); }  // ремешки + наушники
      h.add(torG(0.128, 0.01, 5, 24), M.belt, 0, 0.0, 0.005, Math.PI / 2, 0, 0, 1, 1.1, 1);   // нижний край
    }
    if (hv === 0) {
      h.add(geoRound(0.17, 0.045, 0.024, 0.014), MATS.glass, 0, 0.01, -0.098);              // тактические очки
      h.add(geoRound(0.178, 0.008, 0.026, 0.003), M.belt, 0, 0.033, -0.098);
      for (const sx of [-1, 1]) h.add(geoRound(0.006, 0.014, 0.08, 0.002), M.belt, sx * 0.088, 0.01, -0.058);
      h.add(cylG(0.089, 0.084, 0.085, 18), M.cloth, 0, -0.078, -0.012, 0, 0, 0, 1.0, 1, 1.06);   // маска-горловина
      h.add(capG(0.005, 0.08, 3, 6), MATS.dark, -0.112, -0.03, -0.04, 0.5, 0, 0.9); h.add(sphG(0.011, 8, 6), MATS.dark, -0.04, -0.08, -0.095);   // микрофон
    } else if (hv === 1) {
      h.add(sphG(0.106, 20, 14), M.cloth, 0, 0.0, 0.004, 0, 0, 0, 0.96, 1.18, 1.08);        // балаклава
      h.add(geoRound(0.12, 0.034, 0.014, 0.008), skin, 0, 0.002, -0.1);                      // прорезь для глаз
      for (const sx of [-1, 1]) { h.add(sphG(0.0125, 8, 6), EYE_W, sx * 0.032, 0.002, -0.098); h.add(sphG(0.0068, 8, 6), EYE_I, sx * 0.032, 0.002, -0.108); }
      h.add(geoRound(0.15, 0.052, 0.03, 0.016), MATS.glass, 0, 0.092, -0.108, -0.5, 0, 0);   // очки на шлеме
      h.add(torG(0.13, 0.008, 5, 24), M.belt, 0, 0.075, 0.0, Math.PI / 2, 0, 0, 1, 1.05, 1);
    } else if (hv === 2) {
      h.add(domeG(0.108, Math.PI * 0.5), M.cap, 0, 0.034, 0.004, 0, 0, 0, 1.0, 1.0, 1.08);    // кепка
      h.add(geoRound(0.13, 0.012, 0.1, 0.006), M.cap, 0, 0.034, -0.138, 0.12, 0, 0);
      h.add(geoRound(0.03, 0.02, 0.01, 0.003), MATS.white, 0, 0.065, -0.108);
      for (const sx of [-1, 1]) h.add(geoRound(0.054, 0.034, 0.012, 0.012), GLASS_DK, sx * 0.034, 0.002, -0.1);   // очки
      h.add(geoRound(0.02, 0.006, 0.01, 0.003), MATS.dark, 0, 0.012, -0.1);
      h.add(cylG(0.04, 0.04, 0.028, 12), MATS.dark, -0.108, -0.012, 0.012, 0, 0, Math.PI / 2); h.add(capG(0.005, 0.08, 3, 6), MATS.dark, -0.1, -0.03, -0.045, 0.6, 0, 0.7);
    } else {
      h.add(domeG(0.109, Math.PI * 0.55), M.cloth, 0, 0.03, 0.004, 0, 0, 0, 1.0, 1.05, 1.08); // шапка
      h.add(torG(0.105, 0.02, 6, 22), M.cloth, 0, 0.02, 0.004, Math.PI / 2, 0, 0, 1, 1.05, 1);
      h.add(cylG(0.089, 0.084, 0.085, 18), M.cloth, 0, -0.078, -0.012, 0, 0, 0, 1.0, 1, 1.06);
      for (const sx of [-1, 1]) h.add(geoRound(0.054, 0.034, 0.012, 0.012), GLASS_DK, sx * 0.034, 0.002, -0.1);
    }
  } else {
    if (hv === 0) {
      // чёрная балаклава + вязаная шапка
      h.add(sphG(0.106, 20, 14), M.cloth, 0, 0.0, 0.004, 0, 0, 0, 0.96, 1.18, 1.08);
      h.add(geoRound(0.12, 0.032, 0.014, 0.008), skin, 0, 0.004, -0.1);
      for (const sx of [-1, 1]) { h.add(sphG(0.0125, 8, 6), EYE_W, sx * 0.032, 0.004, -0.098); h.add(sphG(0.0068, 8, 6), EYE_I, sx * 0.032, 0.004, -0.108); h.add(geoRound(0.04, 0.012, 0.016, 0.005), M.cloth, sx * 0.032, 0.028, -0.103, 0, 0, sx * -0.1); }
      h.add(domeG(0.11, Math.PI * 0.45), M.cap, 0, 0.04, 0.004, 0, 0, 0, 1.0, 1.0, 1.08);
      h.add(torG(0.106, 0.018, 6, 22), M.cap, 0, 0.03, 0.004, Math.PI / 2, 0, 0, 1, 1.05, 1);
    } else if (hv === 1) {
      // шемаг на голове и лице
      const sh = M.shemagh[(rnd() * 2) | 0];
      h.add(sphG(0.107, 20, 14), sh, 0, 0.012, 0.01, 0, 0, 0, 0.98, 1.1, 1.12);
      h.add(cylG(0.095, 0.098, 0.1, 18), sh, 0, -0.07, -0.005, 0, 0, 0, 1.0, 1, 1.08);       // закрыта нижняя часть лица
      h.add(geoRound(0.2, 0.1, 0.07, 0.03), sh, 0, -0.1, 0.1, 0.25, 0, 0);                  // хвост на плечи
      h.add(torG(0.115, 0.012, 5, 24), M.cloth, 0, 0.055, 0.0, Math.PI / 2, 0, 0, 1, 1.1, 1);   // обруч-игаль
      for (const sx of [-1, 1]) h.add(geoRound(0.056, 0.034, 0.012, 0.012), GLASS_DK, sx * 0.034, 0.0, -0.103);
      h.add(geoRound(0.016, 0.006, 0.01, 0.003), MATS.dark, 0, 0.01, -0.103);
    } else if (hv === 2) {
      // бандана на лице + короткие волосы + очки
      h.add(domeG(0.104, Math.PI * 0.46), hair, 0, 0.034, 0.006, 0, 0, 0, 0.98, 1.05, 1.1);
      const bd = M.bandana[(rnd() * 2) | 0];
      h.add(cylG(0.093, 0.09, 0.075, 18), bd, 0, -0.062, -0.012, 0, 0, 0, 1.0, 1, 1.07);
      h.add(geoRound(0.04, 0.05, 0.02, 0.01), bd, 0, -0.1, -0.085, -0.3, 0, 0);
      h.add(torG(0.105, 0.014, 5, 24), bd, 0, 0.05, 0.004, Math.PI / 2, 0, 0, 1, 1.1, 1);
      for (const sx of [-1, 1]) { h.add(sphG(0.026, 12, 8), GLASS_DK, sx * 0.034, 0.002, -0.1, 0, 0, 0, 1.0, 0.8, 0.35); h.add(capG(0.003, 0.07, 3, 5), MATS.dark, sx * 0.09, 0.004, -0.058, Math.PI / 2, 0, 0); }
      h.add(geoRound(0.016, 0.005, 0.008, 0.002), MATS.dark, 0, 0.01, -0.104);
    } else {
      // капюшон + маска + очки
      h.add(sphG(0.127, 20, 14), shirt, 0, 0.005, 0.03, 0, 0, 0, 1.0, 1.04, 1.1);
      h.add(torG(0.088, 0.016, 6, 20), shirt, 0, 0.0, -0.075, 0.2, 0, 0, 1.0, 1.1, 0.4);
      h.add(cylG(0.088, 0.084, 0.08, 18), M.cloth, 0, -0.075, -0.012, 0, 0, 0, 1.0, 1, 1.06);
      for (const sx of [-1, 1]) h.add(geoRound(0.054, 0.034, 0.012, 0.012), GLASS_DK, sx * 0.034, 0.004, -0.1);
    }
  }
  h.build(head);

  // ---------- руки ----------
  const mkArm = sx => {
    const arm = new THREE.Group(); arm.position.set(sx * 0.31, 1.4, 0);
    const a = new PB();
    a.add(sphG(0.074, 14, 10), shirt, 0, 0.0, 0.0);
    a.add(limbG(0.064, 0.052, 0.33), shirt);
    if (sw) { a.add(geoRound(0.1, 0.09, 0.1, 0.03), M.pad, sx * 0.02, 0.025, 0.0); }                // наплечник
    a.build(arm);
    const el = new THREE.Group(); el.position.set(0, -0.33, 0); arm.add(el);
    const e = new PB();
    e.add(sphG(0.052, 12, 8), shirt);
    const fa = rolled ? skin : shirt;
    e.add(limbG(0.05, 0.04, 0.29), fa);
    if (rolled) e.add(torG(0.056, 0.012, 6, 16), shirt, 0, -0.01, 0, Math.PI / 2, 0, 0);             // закатанный манжет
    e.add(geoRound(0.09, 0.075, 0.045, 0.02), sw ? M.pad : M.pad, 0, -0.005, 0.052);                 // налокотник
    e.add(cylG(0.046, 0.044, 0.05, 12), M.glove, 0, -0.305, 0);                                      // манжета перчатки
    e.add(geoRound(0.085, 0.09, 0.052, 0.024), M.glove, 0, -0.355, -0.004);                          // ладонь
    for (let i = 0; i < 4; i++) e.add(capG(0.0105, 0.038, 3, 6), M.glove, -0.03 + i * 0.02, -0.415, -0.03, -0.9, 0, 0);   // пальцы
    e.add(capG(0.011, 0.04, 3, 6), M.glove, sx * -0.04, -0.36, -0.035, -0.5, 0, sx * 0.9);            // большой палец
    e.build(el);
    arm.userData.elbow = el; return arm;
  };
  const armR = mkArm(1), armL = mkArm(-1);
  root.add(armR, armL);

  const gun = gunClone('rifle'); root.add(gun);
  root.rotation.order = 'YXZ';
  root.userData = { hip, legL, legR, armR, armL, torso, head, gun, gunKind: 'rifle', team };
  botPose(root, { kind: 'rifle', pitch: 0 });
  root.traverse(o => { o.matrixAutoUpdate = true; if (o.isMesh) o.castShadow = Quality.level > 0; });
  return root;
}
// слегка скруглённый бокс для карманов (дешевле geoRound)
function rboxS(w, h, d, r) { return geoRound(w, h, d, r); }


// ---------- поза: оружие + двусоставный IK рук ----------
const ARM_UA = 0.33, ARM_FA = 0.36;
const _I = { d: new THREE.Vector3(), t: new THREE.Vector3(), p: new THREE.Vector3(), e: new THREE.Vector3(), u: new THREE.Vector3(), f: new THREE.Vector3(), n: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4(), v: new THREE.Vector3(), v2: new THREE.Vector3() };
function armIK(arm, target, pole) {
  const S = arm.position, I = _I;
  I.d.subVectors(target, S); let dist = I.d.length();
  if (dist < 1e-4) { I.d.set(0, 0, -1); dist = 0.3; } else I.d.multiplyScalar(1 / dist);
  dist = Math.min(Math.max(dist, 0.12), (ARM_UA + ARM_FA) * 0.997);
  I.t.copy(S).addScaledVector(I.d, dist);
  const a = (ARM_UA * ARM_UA - ARM_FA * ARM_FA + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, ARM_UA * ARM_UA - a * a));
  I.p.copy(pole); I.p.addScaledVector(I.d, -I.p.dot(I.d));
  if (I.p.lengthSq() < 1e-6) I.p.set(0, -1, 0); I.p.normalize();
  I.e.copy(S).addScaledVector(I.d, a).addScaledVector(I.p, h);
  I.u.subVectors(I.e, S).normalize();           // направление плеча
  I.f.subVectors(I.t, I.e).normalize();         // направление предплечья
  I.n.crossVectors(I.u, I.f);
  const s = I.n.length(), c = I.u.dot(I.f);
  if (s < 1e-4) I.n.crossVectors(I.p, I.u); // прямая рука
  I.n.normalize();
  const theta = Math.atan2(s, c);
  // базис: X = ось сгиба, Y = −плечо, Z = X×Y
  I.v.copy(I.u).negate();
  I.z.crossVectors(I.n, I.v);
  I.m.makeBasis(I.n, I.v, I.z);
  arm.quaternion.setFromRotationMatrix(I.m);
  arm.userData.elbow.rotation.set(theta, 0, 0);
}
const _POLE_R = new THREE.Vector3(0.45, -1, -0.05), _POLE_L = new THREE.Vector3(-0.45, -1, -0.05);
const _PIST = { pistol: 1, pistol2: 1, revolver: 1, mpistol: 1 };
const _PV = new THREE.Vector3(0, 1.4, 0), _TR = new THREE.Vector3(), _TL = new THREE.Vector3();
// o: { kind, pitch, bob, kick, knife, swing, nade }
function botPose(m, o) {
  const u = m.userData, g = u.gun, p = Math.max(-0.7, Math.min(0.7, (o.pitch || 0) * 0.7));
  const kind = o.kind || 'rifle', bob = o.bob || 0, kick = o.kick || 0;
  let bx, by, bz, sc, rx = p, rGrip, lGrip = null, lRest = null;
  if (o.knife) {
    bx = 0.16; by = 1.12 + bob * 0.4; bz = -0.36; sc = 1.0; rx = 0.45 - (o.swing || 0) * 1.3;
    bz -= (o.swing || 0) * 0.3; by -= (o.swing || 0) * 0.08;
    rGrip = _TR.set(0, 0, 0.06); lRest = _TL.set(-0.2, 1.0, -0.25);
  } else if (o.nade) {
    bx = 0.15; by = 1.27 + bob * 0.4; bz = -0.42; sc = 1.1; rx = 0;
    rGrip = _TR.set(0, -0.02, 0.0); lRest = _TL.set(-0.22, 1.0, -0.2);
  } else if (_PIST[kind]) {
    bx = 0.1; by = 1.22 + bob; bz = -0.4 + kick * 0.6; sc = 0.95;
    rGrip = _TR.set(0, -0.05, 0.03); lGrip = _TL.set(0.0, -0.065, -0.03);
  } else {
    const mz = g.userData.muzzleZ || -0.8;
    bx = 0.12; by = 1.22 + bob; bz = -0.3 + kick; sc = 0.8;
    rGrip = _TR.set(0, -0.045, 0.04); lGrip = _TL.set(0, -0.03, Math.max(-0.3, Math.min(-0.17, mz * 0.32)));
  }
  // поворот оружия вокруг оси плеч (pitch)
  const cp = Math.cos(rx), sp = Math.sin(rx), dy = by - _PV.y, dz = bz - _PV.z;
  const oy = (o.knife || o.nade) ? 0 : 1;
  if (oy) { g.position.set(bx, _PV.y + dy * cp - dz * sp, _PV.z + dy * sp + dz * cp); } else g.position.set(bx, by, bz);
  g.rotation.set(rx, 0, 0); g.scale.setScalar(sc); g.updateMatrix();
  const v = _I.v2;
  armIK(u.armR, v.copy(rGrip).applyMatrix4(g.matrix), _POLE_R);
  if (lGrip) armIK(u.armL, v.copy(lGrip).applyMatrix4(g.matrix), _POLE_L);
  else armIK(u.armL, lRest, _POLE_L);
  // дульная вспышка в корневых координатах
  if (u.flash) u.flash.position.set(0, 0.05, (g.userData.muzzleZ || -0.9)).applyMatrix4(g.matrix);
}
