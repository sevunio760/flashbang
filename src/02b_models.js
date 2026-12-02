// ===================================================================
//  МОДЕЛИ v2: PBR-материалы, детальное оружие (с ролями для скинов),
//  вьюмодель с руками и анимациями, бойцы, эффекты, бомба
// ===================================================================
let SkinHook = null;   // подключается в 09_skins.js: {applyToGun(group, weaponId, opts)}

const stdM = (color, metal, rough, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, metalness: metal, roughness: rough, envMapIntensity: 1.0 }, extra || {}));
const woodTex = makeTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#7b5230'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { ctx.fillStyle = `rgba(${rand(40, 90) | 0},${rand(20, 40) | 0},8,${rand(0.12, 0.4)})`; ctx.fillRect(0, y, w, rand(1, 3)); }
  for (let i = 0; i < 6; i++) { ctx.strokeStyle = 'rgba(40,20,8,0.4)'; ctx.beginPath(); const y = rand(10, h - 10); ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.3, y + rand(-8, 8), w * 0.6, y + rand(-8, 8), w, y + rand(-4, 4)); ctx.stroke(); }
});
const polyTex = makeTex(128, 128, (ctx, w, h) => { ctx.fillStyle = '#26282b'; ctx.fillRect(0, 0, w, h); noiseFill(ctx, w, h, 9); });
const MATS = {
  metal: stdM(0x3a3e46, 0.7, 0.4), steel: stdM(0x9aa0a8, 0.85, 0.3), dark: stdM(0x1a1b1e, 0.1, 0.6), polymer: stdM(0xffffff, 0.05, 0.62, { map: polyTex }),
  wood: stdM(0xffffff, 0.0, 0.55, { map: woodTex }), blade: stdM(0xdde3e9, 1.0, 0.18), brass: stdM(0xc9a24b, 1.0, 0.3), red: stdM(0xb02020, 0.1, 0.5),
  glass: stdM(0x5aa0c8, 0.9, 0.04, { transparent: true, opacity: 0.55 }), redLens: stdM(0xff3030, 0.6, 0.1, { emissive: 0x401010, transparent: true, opacity: 0.8 }),
  skin: stdM(0xd9a77e, 0.0, 0.7), cloth: stdM(0x2b2c2e, 0.0, 0.95),
  gloveATK: stdM(0x5a4a34, 0.0, 0.85), gloveDEF: stdM(0x1c1f26, 0.0, 0.8),
  sleeveATK: stdM(0x9a4a1e, 0.0, 0.92), sleeveDEF: stdM(0x2a4a80, 0.0, 0.9, { map: texCamoDEF }),
  frag: stdM(0x4b5a34, 0.5, 0.5), flashG: stdM(0x8c9298, 0.8, 0.35), smokeG: stdM(0x45573f, 0.5, 0.45), white: stdM(0xdddddd, 0.0, 0.6),
};
// категория модели: звук, поведение, позы рук, масштаб UV
const KNIFE_KINDS = ['knife', 'bayonet', 'karambit', 'butterfly', 'flip', 'gut', 'hunter', 'stiletto', 'kukri', 'tanto', 'falchion', 'pushdagger', 'kris', 'tomahawk', 'trench', 'machete'];
const CAT = { pistol: 'pistol', pistol2: 'pistol', revolver: 'pistol', mpistol: 'pistol', smg: 'smg', smg2: 'smg', smg3: 'smg', rifle: 'rifle', rifle2: 'rifle', rifle3: 'rifle', lmg: 'lmg', sniper: 'sniper', sniper2: 'sniper', shotgun: 'shotgun', shotgun2: 'shotgun', frag: 'nade', flash: 'nade', smoke: 'nade' };
for (const k of KNIFE_KINDS) CAT[k] = 'knife';
const DEF_BODY = { pistol: 0x34373d, smg: 0x2f3237, rifle: 0x33373d, sniper: 0x3a3e44, shotgun: 0x2c2f34, lmg: 0x2e3136, knife: 0xc9ced4 };
const mkBody = kind => stdM(DEF_BODY[CAT[kind]] || 0x333333, 0.55, 0.42);
const mkFurn = kind => (kind === 'rifle' || kind === 'sniper' || kind === 'shotgun' || kind === 'rifle2' || kind === 'revolver' || kind === 'lmg') ? MATS.wood : MATS.polymer;

// ------ геометрические хелперы ------
const _gc = {};
function geoBox(w, h, d) { const k = 'b' + w + ',' + h + ',' + d; return _gc[k] || (_gc[k] = new THREE.BoxGeometry(w, h, d)); }
function geoCyl(r, len, seg) { const k = 'c' + r + ',' + len + ',' + seg; if (!_gc[k]) { const g = new THREE.CylinderGeometry(r, r, len, seg || 12); g.rotateX(Math.PI / 2); _gc[k] = g; } return _gc[k]; }
function part(g, geo, mat, role, x, y, z, rx, ry, rz) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
  m.userData.role = role || 'misc'; m.castShadow = false; g.add(m); return m;
}
// параллелепипед со скруглёнными рёбрами (для корпусов и накладок — ловит блики как настоящий металл)
function geoBevel(w, h, d) {
  const k = 'v' + w + ',' + h + ',' + d; if (_gc[k]) return _gc[k];
  const r = Math.min(0.0055, Math.min(w, h, d) * 0.2), sh = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  sh.moveTo(-a, -b); sh.lineTo(a, -b); sh.lineTo(a, b); sh.lineTo(-a, b); sh.lineTo(-a, -b);
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.0005, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -(d - 2 * r) / 2); return _gc[k] = g;
}
const B = (g, w, h, d, mat, role, x, y, z, rx, ry, rz) => part(g, (role === 'body' || role === 'furn' || role === 'mag' || (role === 'misc' && Math.min(w, h, d) >= 0.014)) ? geoBevel(w, h, d) : geoBox(w, h, d), mat, role, x, y, z, rx, ry, rz);
const C = (g, r, len, mat, role, x, y, z, seg) => part(g, geoCyl(r, len, seg), mat, role, x, y, z);
function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cyl(r, len, mat, x, y, z) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; }

// ------ оружие (смотрит в -Z, начало — рукоять) ------
function buildGun(kind) {
  const g = new THREE.Group(); let muzzleZ = -0.3; const body = mkBody(kind), furn = mkFurn(kind);
  const R = (...a) => B(g, ...a);
  switch (kind) {
    case 'pistol': {
      B(g, 0.032, 0.04, 0.2, body, 'body', 0, 0.082, -0.1);             // затвор
      B(g, 0.03, 0.03, 0.17, body, 'body', 0, 0.046, -0.085);           // рамка
      for (let i = 0; i < 6; i++) B(g, 0.035, 0.032, 0.006, MATS.dark, 'misc', 0, 0.082, -0.02 - i * 0.011);   // насечки
      B(g, 0.018, 0.012, 0.02, MATS.dark, 'misc', 0, 0.108, -0.2); B(g, 0.016, 0.014, 0.012, MATS.dark, 'misc', 0, 0.108, -0.01); // целик/мушка
      C(g, 0.009, 0.05, MATS.steel, 'misc', 0, 0.082, -0.215, 10);        // ствол
      B(g, 0.033, 0.1, 0.05, furn, 'furn', 0, -0.015, 0.02, 0.2, 0, 0);   // рукоять
      for (let i = 0; i < 4; i++) B(g, 0.036, 0.008, 0.045, MATS.dark, 'misc', 0, -0.045 + i * 0.016, 0.027 - i * 0.003, 0.2, 0, 0);
      const mag = B(g, 0.03, 0.02, 0.048, MATS.dark, 'mag', 0, -0.068, 0.034, 0.2, 0, 0); mag.userData.isMag = true;
      B(g, 0.006, 0.03, 0.05, MATS.dark, 'misc', 0, 0.02, -0.04); B(g, 0.006, 0.006, 0.05, MATS.dark, 'misc', 0, 0.007, -0.065);  // скоба
      B(g, 0.006, 0.02, 0.008, MATS.steel, 'misc', 0, 0.025, -0.03, 0.3, 0, 0);   // спуск
      B(g, 0.014, 0.012, 0.016, MATS.dark, 'misc', 0, 0.1, 0.0);          // курок
      muzzleZ = -0.245; break;
    }
    case 'smg': {
      B(g, 0.052, 0.07, 0.34, body, 'body', 0, 0.05, -0.12);
      B(g, 0.056, 0.03, 0.2, furn, 'furn', 0, 0.02, -0.2);
      C(g, 0.02, 0.2, MATS.metal, 'misc', 0, 0.055, -0.4, 14);          // кожух глушителя
      for (let i = 0; i < 6; i++) B(g, 0.046, 0.046, 0.004, MATS.dark, 'misc', 0, 0.055, -0.34 - i * 0.03);
      C(g, 0.009, 0.06, MATS.steel, 'misc', 0, 0.055, -0.52, 10);
      B(g, 0.02, 0.012, 0.3, MATS.dark, 'misc', 0, 0.092, -0.12);       // планка
      B(g, 0.008, 0.03, 0.01, MATS.dark, 'misc', 0, 0.11, -0.28); B(g, 0.016, 0.026, 0.01, MATS.dark, 'misc', 0, 0.108, 0.02);
      const mag = B(g, 0.03, 0.17, 0.05, MATS.dark, 'mag', 0, -0.07, -0.06, 0.12, 0, 0); mag.userData.isMag = true;
      B(g, 0.034, 0.1, 0.044, furn, 'furn', 0, -0.05, 0.04, 0.3, 0, 0);   // рукоять
      B(g, 0.036, 0.034, 0.05, furn, 'furn', 0, -0.025, -0.3);            // передняя рукоять-упор
      C(g, 0.006, 0.22, MATS.metal, 'misc', 0.012, 0.04, 0.16, 6); C(g, 0.006, 0.22, MATS.metal, 'misc', -0.012, 0.04, 0.16, 6);
      B(g, 0.03, 0.07, 0.014, MATS.dark, 'misc', 0, 0.035, 0.275);         // затыльник
      B(g, 0.018, 0.016, 0.034, MATS.steel, 'misc', 0.03, 0.06, -0.02);    // рукоять затвора
      B(g, 0.006, 0.03, 0.05, MATS.dark, 'misc', 0, -0.0, -0.01);
      muzzleZ = -0.56; break;
    }
    case 'rifle': {
      B(g, 0.05, 0.07, 0.24, body, 'body', 0, -0.0, -0.05);                // нижняя ствольная коробка
      B(g, 0.052, 0.066, 0.32, body, 'body', 0, 0.066, -0.12);              // верхняя
      B(g, 0.022, 0.012, 0.34, MATS.dark, 'misc', 0, 0.105, -0.12);
      for (let i = 0; i < 9; i++) B(g, 0.026, 0.008, 0.008, MATS.dark, 'misc', 0, 0.112, -0.26 + i * 0.03);
      B(g, 0.064, 0.07, 0.3, furn, 'furn', 0, 0.05, -0.43);                  // цевьё
      for (let i = 0; i < 5; i++) { B(g, 0.066, 0.016, 0.03, MATS.dark, 'misc', 0, 0.05, -0.32 - i * 0.055); }
      C(g, 0.012, 0.2, MATS.metal, 'misc', 0, 0.058, -0.68, 12); C(g, 0.017, 0.05, MATS.dark, 'misc', 0, 0.058, -0.79, 12);
      for (let i = 0; i < 3; i++) B(g, 0.036, 0.004, 0.008, MATS.metal, 'misc', 0, 0.058, -0.775 - i * 0.016);
      B(g, 0.012, 0.045, 0.014, MATS.dark, 'misc', 0, 0.098, -0.68); B(g, 0.02, 0.018, 0.02, MATS.dark, 'misc', 0, 0.082, -0.68);   // мушка
      B(g, 0.018, 0.032, 0.03, MATS.dark, 'misc', 0, 0.13, 0.0);                                                                     // целик
      B(g, 0.044, 0.05, 0.1, MATS.dark, 'misc', 0, 0.143, -0.22); B(g, 0.036, 0.036, 0.004, MATS.redLens, 'misc', 0, 0.143, -0.272); B(g, 0.01, 0.01, 0.004, MATS.red, 'misc', 0, 0.143, -0.274);
      const mag = B(g, 0.036, 0.15, 0.056, MATS.dark, 'mag', 0, -0.1, -0.12, 0.2, 0, 0); mag.userData.isMag = true;
      B(g, 0.036, 0.1, 0.046, furn.map ? MATS.polymer : furn, 'furn', 0, -0.07, 0.045, 0.32, 0, 0);
      B(g, 0.007, 0.032, 0.07, MATS.dark, 'misc', 0, -0.026, -0.03); B(g, 0.007, 0.007, 0.07, MATS.dark, 'misc', 0, -0.044, -0.0);
      B(g, 0.008, 0.024, 0.01, MATS.steel, 'misc', 0, -0.012, -0.015, 0.3, 0, 0);
      C(g, 0.018, 0.16, MATS.metal, 'misc', 0, 0.03, 0.16, 10);                 // буферная трубка
      B(g, 0.044, 0.1, 0.2, furn, 'furn', 0, 0.01, 0.32);                       // приклад
      B(g, 0.046, 0.115, 0.016, MATS.dark, 'misc', 0, 0.005, 0.425);
      B(g, 0.014, 0.018, 0.034, MATS.steel, 'misc', 0.034, 0.075, -0.02);        // рукоять затвора
      B(g, 0.02, 0.024, 0.034, MATS.dark, 'misc', 0.03, 0.062, -0.01);           // окно выброса
      muzzleZ = -0.83; break;
    }
    case 'sniper': {
      B(g, 0.052, 0.078, 0.34, body, 'body', 0, 0.05, -0.08);
      B(g, 0.056, 0.06, 0.34, furn, 'furn', 0, 0.018, -0.46);              // ложе
      C(g, 0.013, 0.56, MATS.metal, 'misc', 0, 0.062, -0.74, 12); C(g, 0.019, 0.1, MATS.dark, 'misc', 0, 0.062, -1.03, 12);
      for (let i = 0; i < 4; i++) B(g, 0.04, 0.005, 0.01, MATS.metal, 'misc', 0, 0.062, -1.0 - i * 0.02);
      C(g, 0.034, 0.34, MATS.dark, 'misc', 0, 0.15, -0.1, 16);                // оптика
      C(g, 0.044, 0.07, MATS.dark, 'misc', 0, 0.15, -0.3, 16); C(g, 0.026, 0.06, MATS.dark, 'misc', 0, 0.15, 0.1, 14);
      C(g, 0.04, 0.004, MATS.glass, 'misc', 0, 0.15, -0.337, 16); C(g, 0.022, 0.004, MATS.glass, 'misc', 0, 0.15, 0.131, 12);
      B(g, 0.016, 0.06, 0.03, MATS.metal, 'misc', 0, 0.1, -0.2); B(g, 0.016, 0.06, 0.03, MATS.metal, 'misc', 0, 0.1, 0.0);
      B(g, 0.03, 0.03, 0.018, MATS.dark, 'misc', 0, 0.15, -0.1);
      B(g, 0.014, 0.01, 0.07, MATS.dark, 'misc', 0.034, 0.085, 0.04, 0, 0, 0.0); C(g, 0.006, 0.07, MATS.steel, 'misc', 0.04, 0.085, 0.04, 8); part(g, new THREE.SphereGeometry(0.014, 10, 8), MATS.dark, 'misc', 0.04, 0.085, 0.085);
      const mag = B(g, 0.03, 0.06, 0.07, MATS.dark, 'mag', 0, -0.05, -0.04); mag.userData.isMag = true;
      B(g, 0.036, 0.1, 0.044, furn, 'furn', 0, -0.065, 0.05, 0.3, 0, 0);
      B(g, 0.05, 0.12, 0.34, furn, 'furn', 0, 0.01, 0.3);               // приклад
      B(g, 0.05, 0.03, 0.14, furn, 'furn', 0, 0.075, 0.38);            // щёчка
      B(g, 0.05, 0.13, 0.02, MATS.dark, 'misc', 0, 0.01, 0.475);
      B(g, 0.05, 0.022, 0.04, MATS.dark, 'misc', 0, 0.04, -0.65);   // крепление сошек
      for (const sx of [-1, 1]) { C(g, 0.006, 0.14, MATS.dark, 'misc', sx * 0.03, -0.02, -0.65, 6).rotation.set(0.25, 0, sx * 0.2); }   // сошки
      B(g, 0.007, 0.03, 0.08, MATS.dark, 'misc', 0, -0.02, 0.0);
      muzzleZ = -1.1; break;
    }
    case 'shotgun': {
      C(g, 0.019, 0.76, MATS.metal, 'misc', 0, 0.065, -0.42, 14);                 // ствол
      C(g, 0.017, 0.62, MATS.dark, 'misc', 0, 0.02, -0.35, 14);                   // магазинная трубка
      C(g, 0.021, 0.02, MATS.steel, 'misc', 0, 0.02, -0.04, 12);
      B(g, 0.008, 0.012, 0.008, MATS.steel, 'misc', 0, 0.087, -0.78);           // мушка
      B(g, 0.01, 0.006, 0.7, MATS.dark, 'misc', 0, 0.088, -0.4);                // планка
      B(g, 0.07, 0.056, 0.22, furn, 'furn', 0, 0.015, -0.32);                   // помпа
      for (let i = 0; i < 6; i++) B(g, 0.074, 0.058, 0.007, MATS.dark, 'misc', 0, 0.015, -0.24 - i * 0.034);
      B(g, 0.052, 0.09, 0.22, body, 'body', 0, 0.05, -0.0);                      // ствольная коробка
      B(g, 0.012, 0.03, 0.06, MATS.dark, 'misc', 0.028, 0.05, -0.02);            // окно выброса
      B(g, 0.04, 0.06, 0.04, furn, 'furn', 0, -0.07, 0.04, 0.3, 0, 0);          // пистолетная рукоять
      B(g, 0.007, 0.03, 0.07, MATS.dark, 'misc', 0, -0.03, -0.04);
      B(g, 0.046, 0.1, 0.3, furn, 'furn', 0, 0.005, 0.3, 0.05, 0, 0);           // приклад
      B(g, 0.05, 0.12, 0.018, MATS.dark, 'misc', 0, -0.0, 0.46);
      const mag = B(g, 0.01, 0.01, 0.01, MATS.dark, 'mag', 0, 0, 0); mag.visible = false; mag.userData.isMag = true;
      muzzleZ = -0.82; break;
    }
    case 'knife': {
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.2, 0); sh.lineTo(0.235, 0.012); sh.lineTo(0.21, 0.03); sh.lineTo(0.0, 0.03); sh.lineTo(0, 0);
      const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 });
      const bl = new THREE.Mesh(bg, MATS.blade); bl.rotation.set(0, Math.PI / 2, 0); bl.position.set(-0.0025, -0.012, 0); bl.userData.role = 'body'; g.add(bl);
      B(g, 0.016, 0.03, 0.02, MATS.steel, 'misc', 0, 0.0, 0.0);
      B(g, 0.022, 0.034, 0.1, MATS.dark, 'furn', 0, -0.003, 0.058);
      for (let i = 0; i < 3; i++) C(g, 0.0035, 0.025, MATS.brass, 'misc', 0, -0.003, 0.03 + i * 0.03, 8).rotation.set(0, 0, Math.PI / 2);
      part(g, new THREE.SphereGeometry(0.014, 10, 8), MATS.steel, 'misc', 0, -0.003, 0.112);
      // воздушная заточка
      B(g, 0.004, 0.003, 0.17, MATS.steel, 'misc', 0, 0.012, -0.12);
      muzzleZ = -0.3; break;
    }
    default: { const f = GUN_BUILDERS[kind]; if (f) muzzleZ = f(g, body, furn) || muzzleZ; break; }
    case 'frag': {
      const b = part(g, new THREE.SphereGeometry(0.045, 16, 12), MATS.frag, 'misc', 0, 0, 0); b.scale.set(1, 1.18, 1);
      for (let i = 0; i < 4; i++) { const r = part(g, new THREE.TorusGeometry(0.044, 0.003, 6, 20), MATS.dark, 'misc', 0, -0.03 + i * 0.022, 0); r.rotation.x = Math.PI / 2; r.scale.set(1, 1, 1); }
      C(g, 0.016, 0.03, MATS.steel, 'misc', 0, 0.06, 0, 10).rotation.x = Math.PI / 2 * 0;
      const lev = B(g, 0.012, 0.075, 0.016, MATS.steel, 'misc', 0.03, 0.045, 0); lev.rotation.z = -0.15;
      part(g, new THREE.TorusGeometry(0.014, 0.0025, 6, 14), MATS.steel, 'misc', -0.02, 0.07, 0.0);
      muzzleZ = -0.05; break;
    }
    case 'flash': {
      C(g, 0.03, 0.125, MATS.flashG, 'misc', 0, 0, 0, 16).rotation.x = Math.PI / 2;
      for (const y of [-0.03, 0.03]) { const r = part(g, new THREE.CylinderGeometry(0.0315, 0.0315, 0.014, 16), MATS.dark, 'misc', 0, y, 0); }
      part(g, new THREE.CylinderGeometry(0.02, 0.03, 0.02, 16), MATS.steel, 'misc', 0, 0.072, 0);
      const lev = B(g, 0.01, 0.07, 0.014, MATS.steel, 'misc', 0.028, 0.045, 0); lev.rotation.z = -0.1;
      part(g, new THREE.TorusGeometry(0.013, 0.0025, 6, 14), MATS.steel, 'misc', -0.015, 0.08, 0);
      muzzleZ = -0.05; break;
    }
    case 'smoke': {
      part(g, new THREE.CylinderGeometry(0.03, 0.03, 0.14, 16), MATS.smokeG, 'misc', 0, 0, 0);
      part(g, new THREE.CylinderGeometry(0.0315, 0.0315, 0.02, 16), MATS.white, 'misc', 0, 0.02, 0);
      part(g, new THREE.CylinderGeometry(0.02, 0.03, 0.02, 16), MATS.steel, 'misc', 0, 0.08, 0);
      const lev = B(g, 0.01, 0.08, 0.014, MATS.steel, 'misc', 0.028, 0.05, 0); lev.rotation.z = -0.1;
      part(g, new THREE.TorusGeometry(0.013, 0.0025, 6, 14), MATS.steel, 'misc', -0.015, 0.09, 0);
      muzzleZ = -0.05; break;
    }
  }
  g.userData.muzzleZ = muzzleZ; g.userData.kind = kind;
  bakeGunUV(g, kind);
  return g;
}
// разворачиваем UV в системе координат оружия, чтобы узор скина шёл непрерывно вдоль ствола
const UV_K = { pistol: 3.6, smg: 2.2, rifle: 1.4, sniper: 1.1, shotgun: 1.4, lmg: 1.3, knife: 4.4 };
function bakeGunUV(g, kind) {
  const k = UV_K[CAT[kind]]; if (!k) return;
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  g.children.forEach(m => {
    if (!m.isMesh || (m.userData.role !== 'body' && m.userData.role !== 'furn')) return;
    m.updateMatrix(); nm.getNormalMatrix(m.matrix);
    const geo = m.geometry.clone(), pos = geo.attributes.position, nor = geo.attributes.normal;
    const uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrix); n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); let u, w;
      if (ax >= ay && ax >= az) { u = v.z; w = v.y; } else if (ay >= az) { u = v.z; w = v.x; } else { u = v.x; w = v.y; }
      uv.setXY(i, u * k + 0.5, w * k + 0.5);
    }
    geo.setAttribute('uv', uv); m.geometry = geo;
  });
}
// кэш шаблонов для ботов (клонируются, геометрия общая)
const _gunTpl = {};
function gunClone(kind) { if (!_gunTpl[kind]) _gunTpl[kind] = buildGun(kind); const c = _gunTpl[kind].clone(true); c.userData.muzzleZ = _gunTpl[kind].userData.muzzleZ; c.userData.kind = kind; return c; }
const GUN_BUILDERS = {};   // новые модели регистрируются в 02c_arsenal.js

// ------ руки ------
function makeHand(gloveMat) {
  const h = new THREE.Group();
  const palm = new THREE.Mesh(geoRound(0.074, 0.036, 0.088, 0.014), gloveMat); h.add(palm);
  const knuck = new THREE.Mesh(geoRound(0.07, 0.014, 0.022, 0.006), MATS.dark); knuck.position.set(0, 0.022, -0.04); h.add(knuck);   // накладка на костяшки
  for (let i = 0; i < 4; i++) {
    const L = i === 1 || i === 2 ? 0.05 : 0.042;
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, L, 3, 7), gloveMat); f.position.set(-0.027 + i * 0.018, -0.012, -0.074); f.rotation.x = Math.PI / 2 - 0.45; h.add(f);
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, 0.022, 3, 6), gloveMat); tip.position.set(-0.027 + i * 0.018, -0.034, -0.1); tip.rotation.x = Math.PI / 2 - 1.1; h.add(tip);
  }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.04, 3, 7), gloveMat); th.position.set(0.045, 0.002, -0.028); th.rotation.set(Math.PI / 2 - 0.25, 0, -0.7); h.add(th);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.05, 14), MATS.dark); cuff.position.set(0, 0.0, 0.07); cuff.rotation.x = Math.PI / 2; h.add(cuff);
  h.userData.cuff = cuff;
  return h;
}
function limbBetween(mesh, a, b) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5); mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}
const _armGeo = new THREE.CylinderGeometry(0.043, 0.058, 1, 16);

const flashTex = makeTex(128, 128, (ctx, w, h) => {
  const g = ctx.createRadialGradient(64, 64, 3, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.18, 'rgba(255,220,120,0.95)'); g.addColorStop(0.5, 'rgba(255,150,40,0.45)'); g.addColorStop(1, 'rgba(255,100,10,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,235,170,0.95)';
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.2, l = rand(40, 62), wd = rand(2.5, 5); ctx.save(); ctx.translate(64, 64); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -wd); ctx.lineTo(l, 0); ctx.lineTo(0, wd); ctx.fill(); ctx.restore(); }
}, null);

// ------ вьюмодель ------
const HOLD = {   // позиции кистей в системе оружия: r — правая (рукоять), l — левая (цевьё), lm — левая у магазина
  pistol: { r: [0, -0.03, 0.025], l: [-0.03, -0.05, 0.03], lm: [0, -0.14, 0.04], two: true },
  smg: { r: [0, -0.04, 0.045], l: [0, -0.015, -0.3], lm: [0, -0.15, -0.06] },
  rifle: { r: [0, -0.06, 0.05], l: [0, 0.01, -0.45], lm: [0, -0.18, -0.12] },
  sniper: { r: [0, -0.06, 0.05], l: [0, 0.0, -0.44], lm: [0, -0.1, -0.04] },
  shotgun: { r: [0, -0.06, 0.04], l: [0, -0.005, -0.32], lm: [0, -0.1, 0.0] },
  knife: { r: [0, -0.003, 0.06], l: null },
  frag: { r: [0, -0.03, 0.0], l: null }, flash: { r: [0, -0.03, 0.0], l: null }, smoke: { r: [0, -0.03, 0.0], l: null },
};
const VM_SCALE = { pistol: 1.2, knife: 2.0, frag: 1.8, flash: 1.8, smoke: 1.8, smg: 1.1 };
// ------ анимации ножей: доставание с вращением и длинный осмотр ------
const _ks = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const _keo = v => 1 - Math.pow(1 - Math.min(1, Math.max(0, v)), 3);
const TAU = Math.PI * 2;
const KNIFE_STYLE = { karambit: 'ring', butterfly: 'fan', tomahawk: 'heavy', machete: 'heavy', falchion: 'heavy', kukri: 'heavy', pushdagger: 'flip' };
const KNIFE_DUR = { ring: { draw: 1.25, insp: 5.6 }, fan: { draw: 1.25, insp: 5.2 }, heavy: { draw: 0.8, insp: 3.6 }, flip: { draw: 1.0, insp: 4.2 } };
const KNIFE_PIVOT = { ring: [0, -0.016, 0.125], def: [0, -0.003, 0.06] };
const knifeStyle = k => KNIFE_STYLE[k] || 'flip';
// возвращает вращение ножа вокруг оси хвата {rx,ry,rz}, смещение кисти к кольцу hb и сдвиг/поворот корня
function knifePose(style, mode, t) {
  const o = { rx: 0, ry: 0, rz: 0, hb: 0, m: 0, px: 0, py: 0, pz: 0, rrx: 0, rry: 0, rrz: 0 };
  if (mode === 'draw') {
    if (style === 'ring') {
      o.rx = -2 * TAU * (1 - Math.pow(1 - t, 2.4)); o.hb = _ks(0, 0.1, t) * (1 - _ks(0.85, 1, t));
      o.rrz = 0.25 * Math.sin(Math.PI * t * 2) * (1 - t); o.m = _ks(0, 0.12, t) * (1 - _ks(0.8, 1, t));
    } else if (style === 'fan') {
      o.rz = 2 * TAU * _keo(t); o.rx = -TAU * _ks(0.1, 0.9, t); o.m = _ks(0, 0.12, t) * (1 - _ks(0.8, 1, t));
    } else if (style === 'heavy') {
      const k = 1 - _keo(t); o.rx = 0.7 * k; o.rz = -0.5 * k; o.rry = -0.4 * k;
    } else {
      o.rx = -TAU * _keo(t / 0.85); o.m = _ks(0, 0.12, t) * (1 - _ks(0.7, 0.95, t));
    }
    return o;
  }
  const e = _ks(0, 0.1, t) * (1 - _ks(0.92, 1, t));
  o.m = e; o.rry = 0.3 * e; o.rrz = 0.12 * e; o.rrx = 0.1 * e;
  if (style === 'ring') {
    const A = _ks(0.08, 0.4, t), B = _ks(0.46, 0.62, t), C = _ks(0.66, 0.93, t);
    o.rx = -TAU * (3 * A - 2 * C); o.rz = TAU * C + 0.6 * Math.sin(Math.PI * B); o.ry = 0.8 * Math.sin(Math.PI * B);
    o.hb = _ks(0.04, 0.1, t) * (1 - _ks(0.93, 0.99, t));
  } else if (style === 'fan') {
    const A = _ks(0.08, 0.38, t), B = _ks(0.44, 0.56, t), C = _ks(0.6, 0.92, t);
    o.rz = TAU * 3 * A; o.rx = -TAU * 2 * C; o.ry = 0.9 * Math.sin(Math.PI * B);
    o.rry = 0.7 * e; o.rrx = -0.55 * e;
  } else if (style === 'heavy') {
    const A = _ks(0.1, 0.9, t); o.rrx = -0.4 * e; o.rry = 0.5 * e;
    o.ry = 1.1 * Math.sin(Math.PI * A); o.rz = 0.8 * Math.sin(Math.PI * 2 * _ks(0.2, 0.8, t)); o.rx = -TAU * _ks(0.55, 0.85, t) + 0.3 * Math.sin(Math.PI * A);
  } else {
    const A = _ks(0.1, 0.42, t), B = _ks(0.5, 0.9, t);
    o.rx = -TAU * A; o.rz = TAU * B; o.ry = 0.9 * Math.sin(Math.PI * _ks(0.45, 0.95, t));
  }
  return o;
}
const _kq = new THREE.Quaternion(), _ke = new THREE.Euler(), _kp = new THREE.Vector3(), _kr = new THREE.Vector3();
const View = {
  root: new THREE.Group(), pivot: new THREE.Group(), items: {}, current: null, flash: null, kick: 0, recoilKick: 0, bob: 0, drawT: 0, inspectT: 0, throwT: 0, team: 'def', reloadAnim: 0,
  init() {
    vScene.add(this.root); this.root.scale.setScalar(0.5); this.root.add(this.pivot);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
    this.flash.visible = false; this.flash.renderOrder = 10; this.pivot.add(this.flash);
  },
  makeItem(k) {
    const holder = new THREE.Group(), gun = buildGun(k), hold = gun.userData.hold || HOLD[CAT[k]] || HOLD.rifle;
    holder.add(gun);
    const glove = this.team === 'atk' ? MATS.gloveATK : MATS.gloveDEF, sleeve = this.team === 'atk' ? MATS.sleeveATK : MATS.sleeveDEF;
    const rh = makeHand(glove), lh = hold.l ? makeHand(glove) : null;
    rh.position.set(...hold.r); holder.add(rh);
    if (lh) { lh.position.set(...hold.l); lh.rotation.set(0.0, 0, 0); if (k === 'pistol') { lh.rotation.z = 0.0; } holder.add(lh); }
    const ra = new THREE.Mesh(_armGeo, sleeve), la = lh ? new THREE.Mesh(_armGeo, sleeve) : null;
    holder.add(ra); if (la) holder.add(la);
    const it = { k, cat: CAT[k], noMag: !!gun.userData.noMag, holder, gun, rh, lh, ra, la, hold, mag: gun.children.find(c => c.userData.isMag) || null, magBase: null, lhIdle: hold.l ? new THREE.Vector3(...hold.l) : null };
    if (it.mag) it.magBase = it.mag.position.clone();
    const vs = gun.userData.vmScale || VM_SCALE[k] || VM_SCALE[CAT[k]] || 1; holder.scale.setScalar(vs); it.vs = vs;
    holder.visible = false; this.pivot.add(holder); this.layoutArms(it);
    return it;
  },
  layoutArms(it) {
    const ax = this.armExtra || 0, rS = new THREE.Vector3(0.12, -0.4 - 0.5 * ax, 0.7 + 1.3 * ax), lS = new THREE.Vector3(-0.28, -0.45, 0.62);
    limbBetween(it.ra, rS, it.rh.position.clone().add(new THREE.Vector3(0, -0.005, 0.07)));
    it.rh.rotation.x = -0.15;
    if (it.la) { limbBetween(it.la, lS, it.lh.position.clone().add(new THREE.Vector3(0, -0.005, 0.06))); this.orientHand(it); }
  },
  orientHand(it) { if (!it.lh) return; const d = new THREE.Vector3().subVectors(it.lh.position, new THREE.Vector3(-0.28, -0.45, 0.62)); it.lh.rotation.set(Math.atan2(-d.y, -d.z) * 0.6, Math.atan2(d.x, -d.z) * 0.4 * -1, 0); },
  ensure(k) { return this.items[k] || (this.items[k] = this.makeItem(k)); },
  show(kind) {
    this.stale = false;
    if (CAT[kind] === 'knife' && SkinHook && SkinHook.knifeKind) kind = SkinHook.knifeKind();
    if (!CAT[kind]) kind = 'pistol';
    this.ensure(kind);
    for (const k in this.items) this.items[k].holder.visible = (k === kind);
    this.current = kind; this.drawT = 0.4; this.inspectT = 0; this.throwT = 0; this.kT = 0;
    const it = this.items[kind]; this.flash.position.set(0, 0.06, it.gun.userData.muzzleZ - 0.03);
    if (SkinHook) SkinHook.applyView(kind);
  },
  setTeam(team) {
    this.team = team;
    const glove = team === 'atk' ? MATS.gloveATK : MATS.gloveDEF, sleeve = team === 'atk' ? MATS.sleeveATK : MATS.sleeveDEF;
    for (const k in this.items) { const it = this.items[k]; it.ra.material = sleeve; if (it.la) it.la.material = sleeve; for (const h of [it.rh, it.lh]) if (h) h.traverse(o => { if (o.isMesh && o !== h.userData.cuff) o.material = glove; }); }
  },
  inspect() { if (this.inspectT <= 0 && (this.drawT <= 0 || CAT[this.current] === 'knife')) { this.inspectT = 1e-3; if (CAT[this.current] === 'knife') this.kT = 99; } },
  update(dt, st) {
    const it = this.items[this.current]; if (!it) return;
    this.bob += dt * (6 + st.moving * 6) * (st.moving > 0.05 ? 1 : 0.3);
    const bx = Math.sin(this.bob) * 0.009 * st.moving, by = Math.abs(Math.cos(this.bob)) * 0.011 * st.moving;
    this.recoilKick = lerp(this.recoilKick, st.kick, 1 - Math.pow(0.0005, dt));
    this.drawT = Math.max(0, this.drawT - dt);
    const draw = this.drawT / 0.4, dE = draw * draw;
    let rx = 0, ry = 0, rz = 0, px = 0, py = 0, pz = 0;
    // перезарядка
    const p = st.reloading;
    if (it.cat === 'knife') it.holder.position.set(-0.012, 0.035, -0.03); else it.holder.position.set(0, 0, 0);
    if (it.mag) it.mag.position.copy(it.magBase), it.mag.visible = !it.noMag;
    if (it.lh) { it.lh.position.copy(it.lhIdle); }
    if (p >= 0 && it.cat !== 'knife' && it.cat !== 'nade') {
      const k = Math.sin(Math.min(1, p) * Math.PI), sm = x => x * x * (3 - 2 * x), ss = (a, b, v) => sm(clamp((v - a) / (b - a), 0, 1));
      py = -0.07 * k; rx = -0.35 * k; rz = 0.22 * k; ry = 0.18 * k;
      if (it.lh && it.mag && !it.noMag) {
        const lm = new THREE.Vector3(...it.hold.lm), idle = it.lhIdle;
        const toMag = ss(0.0, 0.2, p) - ss(0.7, 0.92, p);
        const pos = idle.clone().lerp(lm, toMag);
        const drop = ss(0.2, 0.42, p), rise = ss(0.48, 0.68, p);
        pos.y -= 0.0; it.lh.position.copy(pos);
        // магазин: уходит вниз с рукой и возвращается
        it.mag.position.copy(it.magBase); it.mag.position.y -= 0.28 * drop * (1 - rise) + (1 - rise) * (p > 0.45 ? 0.0 : 0);
        if (p > 0.22 && p < 0.46) it.mag.visible = false; else it.mag.visible = true;
        if (p >= 0.46) it.mag.position.y = it.magBase.y - 0.28 * (1 - rise);
        if (p > 0.46 && p < 0.7) it.lh.position.lerp(lm.clone().add(new THREE.Vector3(0, -0.05 * (1 - rise), 0)), 0.5);
      } else if (it.lh && it.noMag) {
        const pump = Math.sin(clamp(p * 4, 0, 1) * Math.PI) * (p < 0.9 ? 1 : 0); it.lh.position.z = it.lhIdle.z + 0.1 * Math.sin(p * Math.PI * 6) * k;
      }
      if (it.lh) this.layoutLeft(it);
    } else if (it.lh) this.layoutLeft(it);
    // инспекция
    let ko = null;
    if (it.cat === 'knife') ko = this.knifeAnim(it, dt, st, p);
    else if (this.inspectT > 0) {
      this.inspectT += dt / 2.4; const t = this.inspectT;
      if (t >= 1 || st.kick > 0.4 || p >= 0) this.inspectT = 0;
      else { const e = Math.sin(t * Math.PI), s2 = Math.sin(t * Math.PI * 2); px = -0.12 * e; py = 0.06 * e; pz = 0.1 * e; ry += (it.cat === 'knife' ? 1.3 : 0.9) * s2 * e + 0.5 * e; rz += 0.7 * Math.sin(t * Math.PI * 3) * e * 0.6; rx += 0.25 * e + 0.35 * Math.sin(t * Math.PI * 4) * e * 0.4; if (it.lh) { it.lh.position.x += 0.06 * e; this.layoutLeft(it); } }
    }
    // бросок гранаты
    if (st.throwing > 0) { const t = st.throwing; rx += -0.9 * Math.sin(Math.min(1, t) * Math.PI) * (t < 0.5 ? 0.6 : 1.2); py += 0.12 * Math.sin(t * Math.PI); pz += -0.18 * Math.sin(t * Math.PI); }
    if (ko) { px += ko.px; py += ko.py; pz += ko.pz; rx += ko.rrx; ry += ko.rry; rz += ko.rrz; }
    const baseX = 0.18, baseY = -0.135, baseZ = -0.36;
    this.root.position.set(baseX + bx + px, baseY + by + py - dE * 0.3, baseZ + this.recoilKick * 0.07 + dE * 0.1 + pz);
    if (ko && ko.m > 0.001) {
      const S = it.holder.scale.x, hp = it.holder.position, P = ko.P, m = ko.m;
      this.root.position.x = lerp(this.root.position.x, 0.08 - (hp.x + P[0] * S), m);
      this.root.position.y = lerp(this.root.position.y, -0.09 - (hp.y + P[1] * S), m);
      this.root.position.z = lerp(this.root.position.z, -0.44 - (hp.z + P[2] * S), m);
    }
    this.root.rotation.set(rx + this.recoilKick * 0.07 + dE * 0.9, ry, rz);
    this.root.visible = !st.hide && !st.scoped;
    if (st.knifeSwing > 0) { const s = Math.sin(st.knifeSwing * Math.PI); this.root.rotation.x -= s * 0.9; this.root.rotation.y += s * 0.7; this.root.position.z -= s * 0.15; this.root.position.x -= s * 0.1; }
    this.flash.visible = st.flash > 0 && !st.scoped && it.cat !== 'knife'; if (this.flash.visible) { this.flash.rotation.z = Math.random() * 6; const s = 0.6 + Math.random() * 0.7; this.flash.scale.set(s, s, 1); }
  },
  // вращение ножа вокруг хвата: доставание (draw) и осмотр (inspect)
  knifeAnim(it, dt, st, reloadP) {
    const kind = this.current, style = knifeStyle(kind), D = KNIFE_DUR[style], gun = it.gun;
    const P = style === 'ring' ? KNIFE_PIVOT.ring : KNIFE_PIVOT.def;
    let o = null;
    if (st.knifeSwing > 0 || st.kick > 0.4) { this.inspectT = 0; this.kT = 99; }
    if (this.inspectT > 0) {
      this.inspectT += dt / D.insp;
      if (this.inspectT >= 1) this.inspectT = 0; else o = knifePose(style, 'insp', this.inspectT);
    } else if (this.kT < D.draw) {
      this.kT += dt; if (this.kT < D.draw) o = knifePose(style, 'draw', this.kT / D.draw);
    }
    if (!o) {
      if (gun.userData.kSpin) { gun.position.set(0, 0, 0); gun.quaternion.identity(); gun.userData.kSpin = false; it.holder.scale.setScalar(it.vs); if (it.rh) { it.rh.position.set(...it.hold.r); this.layoutArms(it); } }
      return null;
    }
    _kq.setFromEuler(_ke.set(o.rx + o.rrx, o.ry + o.rry, o.rz + o.rrz)); o.rrx = o.rry = o.rrz = 0; _kr.set(P[0], P[1], P[2]).applyQuaternion(_kq); gun.position.set(P[0] - _kr.x, P[1] - _kr.y, P[2] - _kr.z); gun.quaternion.copy(_kq); gun.userData.kSpin = true;
    // кисть тянется к кольцу керамбита
    const hr = it.hold.r, rp = KNIFE_PIVOT.ring;
    it.rh.position.set(lerp(hr[0], rp[0], o.hb), lerp(hr[1], rp[1] - 0.012, o.hb), lerp(hr[2], rp[2] - 0.015, o.hb));
    it.holder.scale.setScalar(it.vs * (1 - 0.22 * o.m)); this.armExtra = o.m * 0.35; this.layoutArms(it); this.armExtra = 0; o.P = P;
    return o;
  },
  layoutLeft(it) { const lS = new THREE.Vector3(-0.28, -0.45, 0.62); limbBetween(it.la, lS, it.lh.position.clone().add(new THREE.Vector3(0, -0.005, 0.06))); this.orientHand(it); },
};
View.init();

// ------ модель бойца: см. 02e_chars.js ------
function setBotGun(model, kind) {
  const u = model.userData;
  if (u.gunKind === kind) return;
  model.remove(u.gun);
  const g = gunClone(kind); g.scale.setScalar(kind === 'frag' || kind === 'flash' || kind === 'smoke' ? 1.2 : 0.95); g.position.set(0.2, 1.12, -0.18);
  if (kind === 'frag' || kind === 'flash' || kind === 'smoke') g.position.set(0.22, 1.25, -0.35);
  g.traverse(o => { if (o.isMesh) o.castShadow = Quality.level > 0; });
  model.add(g); u.gun = g; u.gunKind = kind;
  if (SkinHook && u.skinned !== false) SkinHook.applyBot(model, kind);
}

// ------ эффекты ------
const dotTex = makeTex(32, 32, (ctx, w, h) => { const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); });
const holeTex = makeTex(64, 64, (ctx, w, h) => { const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 28); g.addColorStop(0, 'rgba(10,8,6,0.98)'); g.addColorStop(0.35, 'rgba(25,20,15,0.8)'); g.addColorStop(0.7, 'rgba(60,50,40,0.3)'); g.addColorStop(1, 'rgba(25,20,15,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(30,25,20,0.5)'; for (let i = 0; i < 6; i++) { const a = rand(0, 6.3); ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(32 + Math.cos(a) * rand(14, 30), 32 + Math.sin(a) * rand(14, 30)); ctx.stroke(); } });
const smokeTexP = makeTex(128, 128, (ctx, w, h) => { for (let i = 0; i < 9; i++) { const x = rand(40, 88), y = rand(40, 88), r = rand(24, 46); const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); } }, null);
const FX = {
  sparks: [], tracers: [], holes: [], shells: [], holeIdx: 0, tracerIdx: 0, shellIdx: 0,
  init() {
    for (let i = 0; i < 160; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, depthWrite: false, color: 0xffffff }));
      s.visible = false; s.userData = { life: 0, max: 1, v: new THREE.Vector3(), g: 8, size: 0.1, grow: 0 }; scene.add(s); this.sparks.push(s);
    }
    const tg = new THREE.BoxGeometry(0.02, 0.02, 1); tg.translate(0, 0, -0.5);
    for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xffe8a0, transparent: true, opacity: 0.8, depthWrite: false, fog: false })); m.visible = false; m.userData = { life: 0 }; scene.add(m); this.tracers.push(m); }
    const hg = new THREE.PlaneGeometry(0.2, 0.2);
    for (let i = 0; i < 80; i++) { const m = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.visible = false; scene.add(m); this.holes.push(m); }
    const sg = new THREE.CylinderGeometry(0.0085, 0.0085, 0.04, 8); sg.rotateZ(Math.PI / 2);
    for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(sg, MATS.brass); m.visible = false; m.userData = { life: 0, v: new THREE.Vector3(), w: new THREE.Vector3(), rest: false }; scene.add(m); this.shells.push(m); }
  },
  spark(x, y, z, vx, vy, vz, color, size, life, grav, grow, tex) {
    const s = this.sparks.find(q => !q.visible); if (!s) return null;
    s.visible = true; s.position.set(x, y, z); s.material.color.setHex(color); s.material.opacity = 1; s.material.map = tex || dotTex; s.material.rotation = 0;
    const u = s.userData; u.life = life; u.max = life; u.v.set(vx, vy, vz); u.g = grav; u.size = size; u.grow = grow || 0; s.scale.set(size, size, 1); return s;
  },
  impact(p, n, kind) {
    if (kind === 'blood') {
      for (let i = 0; i < 9; i++) this.spark(p.x, p.y, p.z, rand(-1.6, 1.6) + n.x * 2, rand(-0.5, 2.2), rand(-1.6, 1.6) + n.z * 2, 0xa01010, rand(0.06, 0.16), rand(0.3, 0.6), 7);
      this.spark(p.x, p.y, p.z, 0, 0.2, 0, 0x701010, 0.35, 0.3, -1, 1.5);
    } else {
      for (let i = 0; i < 7; i++) this.spark(p.x + n.x * 0.05, p.y + n.y * 0.05, p.z + n.z * 0.05, rand(-1.2, 1.2) + n.x * 2.6, rand(-0.3, 2.4) + n.y * 2.6, rand(-1.2, 1.2) + n.z * 2.6, pick([0xffe0a0, 0xffc870, 0xd8c8a0]), rand(0.03, 0.08), rand(0.2, 0.5), 8);
      for (let i = 0; i < 3; i++) this.spark(p.x + n.x * 0.08, p.y + n.y * 0.08, p.z + n.z * 0.08, rand(-0.3, 0.3) + n.x * 0.5, 0.4 + rand(0, 0.4), rand(-0.3, 0.3) + n.z * 0.5, 0xcfc4a8, rand(0.35, 0.6), rand(0.5, 0.9), -0.15, 1.2, smokeTexP);
      const h = this.holes[this.holeIdx++ % this.holes.length];
      h.visible = true; h.position.set(p.x + n.x * 0.012, p.y + n.y * 0.012, p.z + n.z * 0.012);
      h.lookAt(p.x + n.x, p.y + n.y, p.z + n.z); h.rotateZ(Math.random() * 6); h.scale.setScalar(rand(0.8, 1.2));
    }
  },
  tracer(from, to) {
    const m = this.tracers[this.tracerIdx++ % this.tracers.length];
    const d = from.distanceTo(to); if (d < 1) return;
    m.visible = true; m.position.copy(from); m.lookAt(to); m.scale.set(1, 1, d * 0.6 > 7 ? 7 : d * 0.6);
    m.userData.life = 0.07; m.material.opacity = 0.8;
  },
  shell(x, y, z, rx, rz, kind) {
    const s = this.shells[this.shellIdx++ % this.shells.length]; s.visible = true; s.userData.life = 4; s.userData.rest = false;
    s.material = kind === 'shotgun' ? MATS.red : MATS.brass; s.scale.set(kind === 'shotgun' ? 1.8 : (kind === 'sniper' ? 1.6 : (kind === 'pistol' || kind === 'smg' ? 0.9 : 1)), 1, kind === 'shotgun' ? 1.8 : 1);
    s.position.set(x, y, z); const k = rand(1.6, 2.6); s.userData.v.set(rx * k + rand(-0.3, 0.3), rand(1.4, 2.4), rz * k + rand(-0.3, 0.3)); s.userData.w.set(rand(-20, 20), rand(-20, 20), rand(-20, 20));
  },
  update(dt) {
    for (const s of this.sparks) {
      if (!s.visible) continue; const u = s.userData; u.life -= dt;
      if (u.life <= 0) { s.visible = false; continue; }
      u.v.y -= u.g * dt; s.position.addScaledVector(u.v, dt);
      if (s.position.y < 0.02 && u.g > 0) { s.position.y = 0.02; u.v.multiplyScalar(0.3); }
      const k = u.life / u.max; s.material.opacity = k * (u.grow ? 0.55 : 1); const sz = u.grow ? u.size * (1 + u.grow * (1 - k)) : u.size * (0.5 + 0.5 * k); s.scale.set(sz, sz, 1);
    }
    for (const t of this.tracers) { if (!t.visible) continue; t.userData.life -= dt; t.material.opacity = Math.max(0, t.userData.life / 0.07) * 0.8; if (t.userData.life <= 0) t.visible = false; }
    for (const s of this.shells) {
      if (!s.visible) continue; const u = s.userData; u.life -= dt; if (u.life <= 0) { s.visible = false; continue; }
      if (u.rest) continue;
      u.v.y -= 9.8 * dt; s.position.addScaledVector(u.v, dt); s.rotation.x += u.w.x * dt; s.rotation.y += u.w.y * dt; s.rotation.z += u.w.z * dt;
      if (s.position.y < 0.012) { s.position.y = 0.012; if (Math.abs(u.v.y) > 0.8) { u.v.y *= -0.35; u.v.x *= 0.5; u.v.z *= 0.5; u.w.multiplyScalar(0.5); if (SFX.shellDrop && Math.random() < 0.5) SFX.shellDrop(s.position.x, s.position.z); } else { u.rest = true; s.rotation.set(0, s.rotation.y, 0); } }
    }
    muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 40);
  },
  clearHoles() { for (const h of this.holes) h.visible = false; for (const s of this.shells) s.visible = false; }
};
FX.init();

// ------ бомба ------
const bombModel = (() => {
  const g = new THREE.Group();
  const bodyM = stdM(0x3a3f33, 0.4, 0.55), dark = stdM(0x1b1d1a, 0.3, 0.6);
  g.add(box(0.5, 0.2, 0.32, bodyM, 0, 0.1, 0)); g.add(box(0.52, 0.03, 0.34, dark, 0, 0.215, 0));
  for (const x of [-0.2, 0.2]) g.add(box(0.04, 0.2, 0.34, dark, x, 0.1, 0));
  const scr = document.createElement('canvas'); scr.width = 128; scr.height = 48; const sctx = scr.getContext('2d'); const stex = new THREE.CanvasTexture(scr);
  const paint = txt => { sctx.fillStyle = '#080a06'; sctx.fillRect(0, 0, 128, 48); sctx.fillStyle = '#ff3020'; sctx.font = 'bold 36px monospace'; sctx.textAlign = 'center'; sctx.textBaseline = 'middle'; sctx.fillText(txt, 64, 26); stex.needsUpdate = true; };
  paint('--:--');
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.075), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false })); screen.rotation.x = -Math.PI / 2; screen.position.set(-0.04, 0.232, 0.0); g.add(screen);
  g.add(box(0.1, 0.02, 0.1, stdM(0x777777, 0.8, 0.3), 0.15, 0.23, 0.0));
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false })); led.position.set(0.15, 0.25, 0); g.add(led);
  for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 14, Math.PI), stdM([0xc02020, 0x2060c0, 0xd0c020, 0x30a030][i], 0, 0.7)); w.position.set(-0.1 + i * 0.07, 0.22, 0.14); w.rotation.set(0, 0, 0); g.add(w); }
  const lit = new THREE.PointLight(0xff3020, 0, 7, 2); lit.position.set(0.15, 0.4, 0); g.add(lit);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  g.userData = { led, lit, paint, lastTxt: '' };
  g.userData.display = txt => { if (txt !== g.userData.lastTxt) { g.userData.lastTxt = txt; paint(txt); } };
  g.visible = false; scene.add(g); return g;
})();
