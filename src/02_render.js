// ===================================================================
//  RENDER v2: сцена, PBR-материалы, тени, окружение, детальная карта
// ===================================================================
if (THREE.ColorManagement && 'legacyMode' in THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
const canvasEl = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.autoClear = false;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = THEME.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(new THREE.Color(THEME.fog[0]), THEME.fog[1], THEME.fog[2]);
const FOG_NEAR = THEME.fog[1], FOG_FAR = THEME.fog[2];
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 260);
camera.rotation.order = 'YXZ';
scene.add(camera);

const vScene = new THREE.Scene();
const vCamera = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
const vHemi = new THREE.HemisphereLight(0xffffff, 0x998877, 0.9); vScene.add(vHemi);
const vSun = new THREE.DirectionalLight(0xfff0dd, 2.2); vSun.position.set(0.5, 1, 0.8); vScene.add(vSun);
const vFill = new THREE.DirectionalLight(0xaaccff, 0.6); vFill.position.set(-0.8, 0.2, 0.4); vScene.add(vFill);

const hemi = new THREE.HemisphereLight(new THREE.Color(THEME.hemi[0]), new THREE.Color(THEME.hemi[1]), THEME.hemi[2]); scene.add(hemi);
const SUN_DIR = new THREE.Vector3(...THEME.sun.dir).normalize();
const sun = new THREE.DirectionalLight(new THREE.Color(THEME.sun.color), THEME.sun.int);
sun.position.copy(SUN_DIR).multiplyScalar(90);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const SH = 46; sun.shadow.camera.left = -SH; sun.shadow.camera.right = SH; sun.shadow.camera.top = SH; sun.shadow.camera.bottom = -SH;
sun.shadow.camera.near = 5; sun.shadow.camera.far = 220; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5;
scene.add(sun); scene.add(sun.target);
const muzzleLight = new THREE.PointLight(0xffc870, 0, 20, 2); scene.add(muzzleLight);

let Post = null;
const Quality = {
  level: 2,
  apply(l) {
    this.level = l;
    const pr = [1, 1.25, 1.5][l];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pr));
    renderer.shadowMap.enabled = l > 0;
    const sz = l === 2 ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    sun.castShadow = l > 0;
    if (Post) Post.setLevel(l);
    scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
    resize();
  }
};
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  vCamera.aspect = w / h; vCamera.updateProjectionMatrix();
  if (Post) Post.resize();
}
window.addEventListener('resize', resize); resize();

// ---------- ГСЧ с зерном (детали карты детерминированы) ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash2 = (a, b, s = 0) => { let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------- процедурные текстуры ----------
function makeTex(w, h, draw, repeat, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.encoding = THREE.sRGBEncoding;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}
function noiseFill(ctx, w, h, amp, mono = true) {
  const id = ctx.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amp;
    if (mono) { d[i] += n; d[i + 1] += n; d[i + 2] += n; } else { d[i] += (Math.random() - 0.5) * amp; d[i + 1] += (Math.random() - 0.5) * amp; d[i + 2] += (Math.random() - 0.5) * amp; }
  }
  ctx.putImageData(id, 0, 0);
}
function blotches(ctx, w, h, n, rMin, rMax, colFn) {
  for (let i = 0; i < n; i++) { ctx.fillStyle = colFn(); ctx.beginPath(); ctx.ellipse(rand(0, w), rand(0, h), rand(rMin, rMax), rand(rMin * 0.7, rMax * 0.8), rand(0, 3), 0, 6.3); ctx.fill(); }
}
// высотная карта: шум + швы
function heightTex(w, h, fn, repeat) {
  return makeTex(w, h, (ctx, W, H) => { ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); noiseFill(ctx, W, H, 10); fn && fn(ctx, W, H); }, repeat, false);
}


// цветокоррекция текстур карты под тему (снег, ночь, склад)
function gradeCanvas(ctx, w, h) {
  const g = THEME.grade; if (!g) return;
  if (g.sat === 1 && g.mul[0] === 1 && g.mul[1] === 1 && g.mul[2] === 1 && !g.add[0] && !g.add[1] && !g.add[2]) return;
  const id = ctx.getImageData(0, 0, w, h), d = id.data, s = g.sat, m = g.mul, a = g.add;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2], l = 0.299 * r + 0.587 * gg + 0.114 * b;
    const R = (l + (r - l) * s) * m[0] + a[0], G2 = (l + (gg - l) * s) * m[1] + a[1], B2 = (l + (b - l) * s) * m[2] + a[2];
    d[i] = R < 0 ? 0 : R > 255 ? 255 : R; d[i + 1] = G2 < 0 ? 0 : G2 > 255 ? 255 : G2; d[i + 2] = B2 < 0 ? 0 : B2 > 255 ? 255 : B2;
  }
  ctx.putImageData(id, 0, 0);
}
const mapTex = (w, h, draw, repeat) => makeTex(w, h, (ctx, W, H) => { draw(ctx, W, H); gradeCanvas(ctx, W, H); }, repeat);

const texWall = mapTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#c4ad84'; ctx.fillRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,240,210,0.10)'); g.addColorStop(1, 'rgba(70,50,30,0.14)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, 70, 14, 70, () => `rgba(${rand(120, 160) | 0},${rand(100, 130) | 0},${rand(70, 95) | 0},${rand(0.03, 0.09)})`);
  noiseFill(ctx, w, h, 16);
  // облупленная штукатурка (мягкие пятна кирпича)
  for (let i = 0; i < 7; i++) { const x = rand(0, w), y = rand(0, h), r = rand(18, 50); const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, 'rgba(140,100,75,0.38)'); g.addColorStop(0.6, 'rgba(150,110,80,0.18)'); g.addColorStop(1, 'rgba(150,110,80,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  ctx.strokeStyle = 'rgba(80,60,40,0.42)'; ctx.lineWidth = 2.5;
  for (let y = 0; y <= h; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  for (let row = 0; row < 4; row++) for (let x = (row % 2) * 128; x < w + 128; x += 256) { ctx.beginPath(); ctx.moveTo(x, row * 128); ctx.lineTo(x, row * 128 + 128); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(50,35,25,0.5)'; ctx.lineWidth = 1.2;
  for (let k = 0; k < 6; k++) { let x = rand(0, w), y = rand(0, h); ctx.beginPath(); ctx.moveTo(x, y); for (let s = 0; s < 9; s++) { x += rand(-16, 16); y += rand(6, 22); ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.fillStyle = 'rgba(40,30,20,0.12)'; for (let k = 0; k < 14; k++) { const x = rand(0, w); ctx.fillRect(x, 0, rand(2, 6), rand(60, 260)); } // потёки
});
const bumpWall = heightTex(512, 512, (ctx, w, h) => {
  ctx.strokeStyle = '#303030'; ctx.lineWidth = 5;
  for (let y = 0; y <= h; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  for (let row = 0; row < 4; row++) for (let x = (row % 2) * 128; x < w + 128; x += 256) { ctx.beginPath(); ctx.moveTo(x, row * 128); ctx.lineTo(x, row * 128 + 128); ctx.stroke(); }
});
const texCrate = mapTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#8c6438'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { ctx.fillStyle = `rgba(${rand(30, 70) | 0},${rand(15, 35) | 0},8,0.32)`; ctx.fillRect(x, 0, 3, h); ctx.fillStyle = `rgba(255,220,160,${rand(0.03, 0.12)})`; ctx.fillRect(x + 5, 0, rand(8, 20), h); for (let k = 0; k < 4; k++) { ctx.fillStyle = 'rgba(40,22,8,0.35)'; ctx.beginPath(); ctx.ellipse(x + rand(6, 26), rand(0, h), 2, rand(5, 14), 0, 0, 6.3); ctx.fill(); } }
  noiseFill(ctx, w, h, 26);
  ctx.strokeStyle = '#4a3016'; ctx.lineWidth = 16; ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(w - 16, h - 16); ctx.moveTo(w - 16, 16); ctx.lineTo(16, h - 16); ctx.stroke();
  ctx.fillStyle = '#26262a'; for (const [x, y] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20], [w / 2, h / 2]]) { ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.3); ctx.fill(); ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(x - 1, y - 1, 2, 0, 6.3); ctx.fill(); ctx.fillStyle = '#26262a'; }
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.font = 'bold 20px Arial'; ctx.fillText('ХРУПКОЕ', 70, 60); ctx.fillText('▲▲', 108, 235);
});
const bumpCrate = heightTex(256, 256, (ctx, w, h) => { ctx.strokeStyle = '#d0d0d0'; ctx.lineWidth = 16; ctx.strokeRect(8, 8, w - 16, h - 16); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(w - 16, h - 16); ctx.moveTo(w - 16, 16); ctx.lineTo(16, h - 16); ctx.stroke(); for (let x = 0; x < w; x += 32) { ctx.fillStyle = '#505050'; ctx.fillRect(x, 0, 3, h); } });
const texContainer = makeTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, 0, 4, h); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 4, 0, 4, h); }
  blotches(ctx, w, h, 40, 6, 36, () => `rgba(${rand(80, 140) | 0},${rand(40, 70) | 0},${rand(10, 30) | 0},${rand(0.08, 0.25)})`);
  noiseFill(ctx, w, h, 24);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = 'bold 18px Arial'; ctx.fillText('CNTR 4478', 20, 34); ctx.fillText('MAX 24000 KG', 20, h - 18);
});
const bumpContainer = heightTex(256, 256, (ctx, w, h) => { for (let x = 0; x < w; x += 16) { ctx.fillStyle = '#e0e0e0'; ctx.fillRect(x, 0, 8, h); ctx.fillStyle = '#202020'; ctx.fillRect(x + 8, 0, 8, h); } });
const texLow = mapTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#9d9c96'; ctx.fillRect(0, 0, w, h);
  noiseFill(ctx, w, h, 16); blotches(ctx, w, h, 30, 8, 30, () => `rgba(60,55,45,${rand(0.05, 0.2)})`);
  ctx.fillStyle = '#d6b020'; ctx.fillRect(0, 30, w, 44);
  ctx.fillStyle = '#1d1d1d'; for (let x = -40; x < w + 40; x += 56) { ctx.beginPath(); ctx.moveTo(x, 74); ctx.lineTo(x + 28, 74); ctx.lineTo(x + 56, 30); ctx.lineTo(x + 28, 30); ctx.fill(); }
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, w - 4, h - 4);
});
const bumpLow = heightTex(256, 256, null);
const texSand = mapTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#b7a67c'; ctx.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const x = c * 86 + (r % 2) * 40 - 20, y = r * 64 + 6; ctx.fillStyle = `rgb(${rand(160, 195) | 0},${rand(140, 170) | 0},${rand(100, 130) | 0})`; ctx.beginPath(); ctx.ellipse(x + 43, y + 30, 46, 28, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = 'rgba(60,45,25,0.6)'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = 'rgba(60,45,25,0.35)'; ctx.beginPath(); ctx.moveTo(x + 20, y + 28); ctx.lineTo(x + 66, y + 28); ctx.stroke(); }
  noiseFill(ctx, w, h, 34);
});
const bumpSand = heightTex(256, 256, (ctx, w, h) => { for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const x = c * 86 + (r % 2) * 40 - 20, y = r * 64 + 6; const g = ctx.createRadialGradient(x + 43, y + 30, 4, x + 43, y + 30, 40); g.addColorStop(0, '#f0f0f0'); g.addColorStop(1, '#303030'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x + 43, y + 30, 46, 28, 0, 0, 6.3); ctx.fill(); } });
const texFloor = mapTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#b3a07a'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, 120, 8, 52, () => `rgba(${rand(90, 150) | 0},${rand(80, 115) | 0},${rand(50, 85) | 0},${rand(0.05, 0.14)})`);
  noiseFill(ctx, w, h, 18);
  for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(${rand(60, 110) | 0},${rand(50, 90) | 0},40,${rand(0.1, 0.25)})`; ctx.fillRect(rand(0, w), rand(0, h), rand(1, 3), rand(1, 3)); } // галька
  ctx.strokeStyle = 'rgba(70,55,35,0.45)'; ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, w, h); ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
}, [WORLD_W / 8, WORLD_H / 8]);
const bumpFloor = heightTex(512, 512, (ctx, w, h) => { ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 5; ctx.strokeRect(0, 0, w, h); ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke(); for (let i = 0; i < 400; i++) { ctx.fillStyle = Math.random() < 0.5 ? '#b0b0b0' : '#505050'; ctx.fillRect(rand(0, w), rand(0, h), 3, 3); } }, [WORLD_W / 8, WORLD_H / 8]);
const texConcrete = mapTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#8f8d87'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, 100, 10, 70, () => `rgba(${rand(50, 110) | 0},${rand(50, 105) | 0},${rand(45, 95) | 0},${rand(0.05, 0.16)})`);
  noiseFill(ctx, w, h, 18);
  ctx.strokeStyle = 'rgba(30,30,28,0.55)'; ctx.lineWidth = 3; ctx.strokeRect(0, 0, w, h); ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(25,25,22,0.5)'; ctx.lineWidth = 1.3; for (let k = 0; k < 5; k++) { let x = rand(0, w), y = rand(0, h); ctx.beginPath(); ctx.moveTo(x, y); for (let s = 0; s < 8; s++) { x += rand(-18, 18); y += rand(-18, 18); ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.fillStyle = 'rgba(20,20,20,0.18)'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(rand(0, w), rand(0, h), rand(14, 50), rand(8, 26), rand(0, 3), 0, 6.3); ctx.fill(); }
}, [1, 1]);
const texTile = mapTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#9a8f78'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = rand(-14, 14); ctx.fillStyle = `rgb(${176 + v | 0},${162 + v | 0},${130 + v | 0})`; ctx.fillRect(x * 128 + 4, y * 128 + 4, 120, 120); }
  noiseFill(ctx, w, h, 28); blotches(ctx, w, h, 70, 8, 40, () => `rgba(60,50,35,${rand(0.04, 0.14)})`);
  ctx.strokeStyle = 'rgba(40,30,20,0.55)'; ctx.lineWidth = 6; for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, h); ctx.moveTo(0, i * 128); ctx.lineTo(w, i * 128); ctx.stroke(); }
}, [1, 1]);
const texTop = mapTex(128, 128, (ctx, w, h) => { ctx.fillStyle = '#85806f'; ctx.fillRect(0, 0, w, h); noiseFill(ctx, w, h, 30); blotches(ctx, w, h, 20, 6, 24, () => 'rgba(40,40,35,0.12)'); });
const texBarrel = makeTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, 22, 4, 22, () => `rgba(${rand(90, 150) | 0},${rand(40, 70) | 0},10,${rand(0.15, 0.4)})`);
  noiseFill(ctx, w, h, 28);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; for (const y of [10, 62, 118]) ctx.fillRect(0, y, w, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.font = 'bold 20px Arial'; ctx.fillText('ОГНЕОПАСНО', 8, 40);
});
const texMetalDark = makeTex(64, 64, (ctx, w, h) => { ctx.fillStyle = '#6a6c70'; ctx.fillRect(0, 0, w, h); noiseFill(ctx, w, h, 28); });

// камуфляж и одежда бойцов
function camoTex(cols, scale) {
  return makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = cols[0]; ctx.fillRect(0, 0, w, h);
    for (let l = 1; l < cols.length; l++) { ctx.fillStyle = cols[l]; for (let i = 0; i < 38; i++) { ctx.beginPath(); ctx.ellipse(rand(0, w), rand(0, h), rand(8, 30) * scale, rand(6, 22) * scale, rand(0, 3), 0, 6.3); ctx.fill(); } }
    noiseFill(ctx, w, h, 22);
  });
}
const texCamoATK = camoTex(['#8b7a55', '#6a6040', '#a79672', '#4c4630'], 1.0);
const texCamoDEF = camoTex(['#2e3b55', '#232c40', '#3b4a6a', '#1a2133'], 0.8);
const texPantsATK = camoTex(['#6e6244', '#554b34', '#80724f'], 0.9);
const texPantsDEF = camoTex(['#262d3d', '#1c2230', '#303a50'], 0.8);

// ---------- декаль-текстуры ----------
function signTex(text, fg, bg, w = 512, h = 192, sub) {
  return makeTex(w, h, (ctx, W, H) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    noiseFill(ctx, W, H, 18);
    ctx.fillStyle = fg; ctx.font = `900 ${sub ? H * 0.5 : H * 0.62}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, W / 2, sub ? H * 0.42 : H * 0.52);
    if (sub) { ctx.font = `700 ${H * 0.18}px Arial`; ctx.fillText(sub, W / 2, H * 0.84); }
    ctx.strokeStyle = fg; ctx.lineWidth = 8; ctx.strokeRect(10, 10, W - 20, H - 20);
    blotches(ctx, W, H, 25, 4, 20, () => `rgba(60,40,20,${rand(0.08, 0.3)})`);
  });
}
function paintedLetter(letter) {
  return makeTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = 'rgba(245,205,50,0.92)'; ctx.font = '900 230px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter, w / 2, h / 2 + 10);
    // облупленность
    ctx.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(0,0,0,${rand(0.1, 0.6)})`; ctx.fillRect(rand(0, w), rand(0, h), rand(2, 10), rand(1, 6)); } ctx.globalCompositeOperation = 'source-over';
  });
}
const texWindows = [0, 1, 2].map(v => makeTex(128, 192, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#3a2a1c'; ctx.beginPath(); ctx.moveTo(8, h - 8); ctx.lineTo(8, 70); ctx.arc(w / 2, 70, w / 2 - 8, Math.PI, 0); ctx.lineTo(w - 8, h - 8); ctx.closePath(); ctx.fill();
  const gl = ctx.createLinearGradient(0, 0, 0, h); gl.addColorStop(0, '#16222e'); gl.addColorStop(1, '#070a10');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.moveTo(18, h - 18); ctx.lineTo(18, 70); ctx.arc(w / 2, 70, w / 2 - 18, Math.PI, 0); ctx.lineTo(w - 18, h - 18); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4b3825'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w / 2, 20); ctx.lineTo(w / 2, h - 18); ctx.moveTo(18, 110); ctx.lineTo(w - 18, 110); ctx.stroke();
  if (v === 1) { ctx.fillStyle = '#6a4a2c'; for (let y = 24; y < h - 20; y += 16) ctx.fillRect(18, y, w - 36, 9); }          // жалюзи
  if (v === 2) { ctx.strokeStyle = '#222'; ctx.lineWidth = 3; for (let x = 28; x < w - 20; x += 16) { ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, h - 20); ctx.stroke(); } } // решётка
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(22, 90, 30, 70);
}));
const texDoors = [0, 1].map(v => makeTex(128, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const top = v === 0 ? 70 : 20;
  ctx.fillStyle = '#6e5a42'; ctx.beginPath(); ctx.moveTo(4, h - 2); ctx.lineTo(4, top); if (v === 0) ctx.arc(w / 2, top, w / 2 - 4, Math.PI, 0); else ctx.lineTo(w - 4, top); ctx.lineTo(w - 4, h - 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = v === 0 ? '#5a3c22' : '#3c4a52'; ctx.beginPath(); ctx.moveTo(14, h - 2); ctx.lineTo(14, top + 4); if (v === 0) ctx.arc(w / 2, top + 4, w / 2 - 14, Math.PI, 0); else ctx.lineTo(w - 14, top + 4); ctx.lineTo(w - 14, h - 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; for (let x = 24; x < w - 14; x += 16) { ctx.beginPath(); ctx.moveTo(x, top + 10); ctx.lineTo(x, h - 2); ctx.stroke(); }
  if (v === 0) { ctx.fillStyle = '#1c1612'; for (const y of [110, 170, 225]) ctx.fillRect(14, y, w - 28, 6); ctx.fillStyle = '#c8a050'; ctx.beginPath(); ctx.arc(w - 30, 150, 4, 0, 6.3); ctx.fill(); }
  else { ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (const y of [60, 120, 190]) ctx.fillRect(14, y, w - 28, 3); ctx.fillStyle = '#d0d4d8'; ctx.fillRect(w - 34, 140, 14, 6); }
  const sh = ctx.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(0,0,0,0.25)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh; ctx.fillRect(4, top, w - 8, 60);
}));
const texStains = [0, 1, 2].map(v => makeTex(128, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  for (let k = 0; k < 8 + v * 3; k++) { const x = rand(10, w - 10), len = rand(60, 240), wd = rand(3, 14); const g = ctx.createLinearGradient(0, 0, 0, len); g.addColorStop(0, 'rgba(40,28,15,0.0)'); g.addColorStop(0.2, `rgba(40,28,15,${rand(0.15, 0.35)})`); g.addColorStop(1, 'rgba(40,28,15,0)'); ctx.fillStyle = g; ctx.fillRect(x, 0, wd, len); }
}));
const texMarks = makeTex(256, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h); ctx.strokeStyle = 'rgba(20,20,20,0.75)'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(40, 190); ctx.lineTo(210, 190); ctx.moveTo(165, 150); ctx.lineTo(210, 190); ctx.lineTo(165, 230); ctx.stroke();
  ctx.strokeStyle = 'rgba(180,40,30,0.7)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(60, 40); ctx.lineTo(120, 100); ctx.moveTo(120, 40); ctx.lineTo(60, 100); ctx.stroke();
});
const texOil = makeTex(128, 128, (ctx, w, h) => { ctx.clearRect(0, 0, w, h); for (let k = 0; k < 3; k++) { const g = ctx.createRadialGradient(64, 64, 4, 64, 64, rand(30, 60)); g.addColorStop(0, 'rgba(15,12,8,0.55)'); g.addColorStop(1, 'rgba(15,12,8,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); } });
const texCrack = makeTex(256, 256, (ctx, w, h) => { ctx.clearRect(0, 0, w, h); ctx.strokeStyle = 'rgba(30,22,14,0.65)'; ctx.lineWidth = 2; for (let b = 0; b < 4; b++) { let x = 128, y = 128; ctx.beginPath(); ctx.moveTo(x, y); for (let s = 0; s < 8; s++) { x += rand(-24, 24); y += rand(-24, 24); ctx.lineTo(x, y); } ctx.stroke(); } });
const texTrack = makeTex(128, 512, (ctx, w, h) => { ctx.clearRect(0, 0, w, h); for (const x of [30, 98]) { for (let y = 0; y < h; y += 10) { ctx.fillStyle = `rgba(50,38,22,${rand(0.12, 0.28)})`; ctx.fillRect(x - 8, y, 16, 6); } } });
function decalTexture(letter, color, bg) {
  return makeTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = bg; ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = color; ctx.lineWidth = 10; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.setLineDash([22, 18]); ctx.lineWidth = 6; ctx.strokeRect(26, 26, w - 52, h - 52); ctx.setLineDash([]);
    ctx.fillStyle = color; ctx.font = 'bold 150px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter, w / 2, h / 2 + 8);
  });
}

// ---------- батчи декалей ----------
class DecalBatch {
  constructor(tex, opts = {}) { this.tex = tex; this.pos = []; this.uv = []; this.nor = []; this.col = []; this.opts = opts; }
  quad(cx, cy, cz, nx, nz, w, h, flip, tint = 1) {
    // вертикальный квад на стене, нормаль (nx,0,nz)
    const rx = nz, rz = -nx;     // «вправо» вдоль стены
    const hw = w / 2, hh = h / 2;
    const P = [[cx - rx * hw, cy - hh, cz - rz * hw], [cx + rx * hw, cy - hh, cz + rz * hw], [cx + rx * hw, cy + hh, cz + rz * hw], [cx - rx * hw, cy + hh, cz - rz * hw]];
    const U = flip ? [[1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.pos.push(P[i][0], P[i][1], P[i][2]); this.uv.push(U[i][0], U[i][1]); this.nor.push(nx, 0, nz); this.col.push(tint, tint, tint); }
  }
  floorQuad(cx, cz, w, d, rot, y = 0.012, tint = 1) {
    const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hd = d / 2;
    const L = [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]], U = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { const x = L[i][0] * c - L[i][1] * s, z = L[i][0] * s + L[i][1] * c; this.pos.push(cx + x, y, cz + z); this.uv.push(U[i][0], U[i][1]); this.nor.push(0, 1, 0); this.col.push(tint, tint, tint); }
  }
  build() {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const m = new THREE.MeshStandardMaterial({ map: this.tex, transparent: true, depthWrite: false, vertexColors: true, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: this.opts.floor ? -3 : -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = 2; return mesh;
  }
}


// мировой шум для деталей материалов: вариации альбедо, грязь у основания, лужи на полу
const DETAIL_GLSL = `
float h31(vec3 p){ p = fract(p*0.3183099+vec3(0.1,0.2,0.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
function enhanceMat(mat, mode, wet) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    let fr = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + DETAIL_GLSL);
    if (mode === 'floor') {
      fr = fr.replace('#include <map_fragment>', `#include <map_fragment>
        float nA = vn3(vWP*vec3(0.9,0.9,0.9)), nB = vn3(vWP*3.1), nC = vn3(vWP*9.0);
        diffuseColor.rgb *= 0.86 + 0.28*(nA*0.5+nB*0.3+nC*0.2);
        float pud = 0.0;
        ${wet > 0 ? `pud = smoothstep(0.60 - ${wet.toFixed(2)}*0.2, 0.68 - ${wet.toFixed(2)}*0.2, vn3(vWP*vec3(0.42,0.42,0.42))*0.75 + nB*0.25); diffuseColor.rgb *= mix(1.0, 0.62, pud);` : ''}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.05, pud);');
    } else {
      fr = fr.replace('#include <map_fragment>', `#include <map_fragment>
        float nA = vn3(vWP*0.8), nB = vn3(vWP*3.3), nC = vn3(vWP*12.0);
        float grime = smoothstep(0.0, 1.3, vWP.y);
        diffuseColor.rgb *= (0.8 + 0.4*(nA*0.5+nB*0.3+nC*0.2)) * mix(0.66, 1.0, grime);`);
    }
    sh.fragmentShader = fr;
  };
  mat.customProgramCacheKey = () => 'mapdetail_' + mode + '_' + wet;
  return mat;
}

// ---------- геометрия карты ----------
let MAP_ROOT = null;
function buildMapMeshes() {
  const mk = (map, bump, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ map, bumpMap: bump, bumpScale: THEME.bump, vertexColors: true, roughness: 0.93, metalness: 0.0, envMapIntensity: THEME.env }, o));
  const sets = {
    wall: { pos: [], nor: [], uv: [], col: [], mat: enhanceMat(mk(texWall, bumpWall), 'wall', 0) },
    crate: { pos: [], nor: [], uv: [], col: [], mat: enhanceMat(mk(texCrate, bumpCrate), 'wall', 0) },
    cont: { pos: [], nor: [], uv: [], col: [], mat: mk(texContainer, bumpContainer, { roughness: 0.55, metalness: 0.55, envMapIntensity: 1.0 }) },
    low: { pos: [], nor: [], uv: [], col: [], mat: enhanceMat(mk(texLow, bumpLow), 'wall', 0) },
    sand: { pos: [], nor: [], uv: [], col: [], mat: enhanceMat(mk(texSand, bumpSand, { roughness: 1 }), 'wall', 0) },
    top: { pos: [], nor: [], uv: [], col: [], mat: mk(texTop, null) },
  };
  function pushQuad(set, verts, n, uvs, shades, tint) {
    const s = sets[set];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      s.pos.push(verts[i][0], verts[i][1], verts[i][2]); s.nor.push(n[0], n[1], n[2]); s.uv.push(uvs[i][0], uvs[i][1]);
      const k = shades[i]; if (tint) s.col.push(k * tint[0], k * tint[1], k * tint[2]); else s.col.push(k, k, k);
    }
  }
  const shadeAt = (y, h) => lerp(0.55, 1.0, clamp(y / Math.min(h, 2.6), 0, 1));
  const CONT_TINTS = THEME.cont;
  const barrels = [], FACES = [];
  for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
    const h = hgrid[r * GRID_W + c];
    if (h <= 0) continue;
    let set = h >= H_WALL ? 'wall' : (h >= H_CRATE ? 'crate' : 'low');
    let tint = null;
    const hv = hash2(r, c, 7);
    if (set === 'crate') { if (hv < 0.3) { set = 'cont'; tint = CONT_TINTS[Math.floor(hash2(r, c, 3) * CONT_TINTS.length)]; } else if (hv < 0.5) { barrels.push({ r, c }); set = null; } }
    else if (set === 'low' && hv < 0.45) set = 'sand';
    const x0 = c * CELL, x1 = x0 + CELL, z0 = r * CELL, z1 = z0 + CELL;
    if (set === null) { // бочки: только крышка-невидимка не нужна
      continue;
    }
    const sides = [
      { dr: -1, dc: 0, n: [0, 0, -1], a: [x1, z0], b: [x0, z0], along: 'x' },
      { dr: 1, dc: 0, n: [0, 0, 1], a: [x0, z1], b: [x1, z1], along: 'x' },
      { dr: 0, dc: -1, n: [-1, 0, 0], a: [x0, z0], b: [x0, z1], along: 'z' },
      { dr: 0, dc: 1, n: [1, 0, 0], a: [x1, z1], b: [x1, z0], along: 'z' },
    ];
    sides.forEach((s, si) => {
      const nh = cellH(r + s.dr, c + s.dc);
      if (nh >= h) return;
      const y0 = nh, y1 = h;
      const verts = [[s.a[0], y0, s.a[1]], [s.b[0], y0, s.b[1]], [s.b[0], y1, s.b[1]], [s.a[0], y1, s.a[1]]];
      let uvs;
      if (set === 'wall') {
        const u0 = (s.along === 'x' ? s.a[0] : s.a[1]) / 4, u1 = (s.along === 'x' ? s.b[0] : s.b[1]) / 4;
        uvs = [[u0, y0 / 4], [u1, y0 / 4], [u1, y1 / 4], [u0, y1 / 4]];
        if (nh === 0) FACES.push({ r, c, si, n: s.n, a: s.a, b: s.b });
      } else uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
      pushQuad(set, verts, s.n, uvs, [shadeAt(y0, h), shadeAt(y0, h), shadeAt(y1, h), shadeAt(y1, h)], tint);
    });
    pushQuad(set === 'wall' ? 'top' : 'top', [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1, 1], null);
  }
  const group = new THREE.Group();
  for (const k in sets) {
    const s = sets[k]; if (!s.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3));
    const m = new THREE.Mesh(g, s.mat); m.castShadow = true; m.receiveShadow = true; group.add(m);
  }
  // пол
  const floorMat = new THREE.MeshStandardMaterial({ map: texFloor, bumpMap: bumpFloor, bumpScale: 0.7, color: 0xb8b0a0, roughness: THEME.floorRough, metalness: THEME.floorRough < 0.5 ? 0.15 : 0, envMapIntensity: THEME.floorRough < 0.5 ? THEME.env : 0.4 });
  enhanceMat(floorMat, 'floor', THEME.wet || 0);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, WORLD_H), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(WORLD_W / 2, 0, WORLD_H / 2); floor.receiveShadow = true; group.add(floor);

  // зоны покрытия пола: бетон (спавны, коридоры), плитка (сайты)
  const zone = (r0, r1, c0, c1, tex, tiles) => {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(((c1 - c0 + 1) * CELL) / 4, ((r1 - r0 + 1) * CELL) / 4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry((c1 - c0 + 1) * CELL, (r1 - r0 + 1) * CELL), new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    m.rotation.x = -Math.PI / 2; m.position.set((c0 + (c1 - c0 + 1) / 2) * CELL, 0.004, (r0 + (r1 - r0 + 1) / 2) * CELL); m.receiveShadow = true; group.add(m);
  };
  const ZT = { concrete: texConcrete, tile: texTile }; for (const z of MAP.zones) zone(z[0], z[1], z[2], z[3], ZT[z[4]] || texConcrete);

  // метки зон
  const decalMesh = (p, size, tex) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.02, p.z); group.add(m); };
  decalMesh(SITES.A, 11, decalTexture('A', '#ffd23c', 'rgba(255,200,40,0.16)'));
  decalMesh(SITES.B, 11, decalTexture('B', '#ffd23c', 'rgba(255,200,40,0.16)'));
  const cen = arr => ({ x: arr.reduce((s, p) => s + p.x, 0) / arr.length, z: arr.reduce((s, p) => s + p.z, 0) / arr.length });
  decalMesh(cen(spawnsATK), 16, decalTexture('⚑', '#ff9a3c', 'rgba(255,140,40,0.14)'));
  decalMesh(cen(spawnsDEF), 16, decalTexture('⚑', '#4aa3ff', 'rgba(60,150,255,0.14)'));

  // ----- детали стен -----
  const rngD = mulberry32(1337);
  const DECO = THEME.deco || {}, doorB = texDoors.map(t => new DecalBatch(t));
  const windowsB = texWindows.map(t => new DecalBatch(t)), stainB = texStains.map(t => new DecalBatch(t)), marksB = new DecalBatch(texMarks);
  const lamps = [], pipes = [];
  const faceLen = f => Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  for (const f of FACES) {
    const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2, nx = f.n[0], nz = f.n[2];
    const px = mx + nx * 0.012, pz = mz + nz * 0.012;
    const hv = hash2(f.r, f.c, f.si + 11);
    if (hv < 0.13) windowsB[Math.floor(hash2(f.r, f.c, 5) * 3)].quad(px, 3.7, pz, nx, nz, 1.15, 1.7, hash2(f.r, f.c, 2) < 0.5);
    else if (hv < 0.3) stainB[Math.floor(hash2(f.r, f.c, 9) * 3)].quad(px, 4.4, pz, nx, nz, 1.6, 3.2, hash2(f.r, f.c, 4) < 0.5);
    else if (hv < 0.34) marksB.quad(px, 1.5, pz, nx, nz, 1.2, 1.2, false);
    else if (DECO.doors && hv < 0.42) doorB[hash2(f.r, f.c, 6) < 0.5 ? 0 : 1].quad(px, 1.25, pz, nx, nz, 1.25, 2.5, false);
    // лампы
    if (hash2(f.r, f.c, f.si + 21) < (THEME.lamp.rate || 0.085)) lamps.push({ x: mx + nx * 0.14, y: 3.9, z: mz + nz * 0.14, nx, nz });
    // трубы: линии по wall-line
    const lineKey = (f.si < 2) ? Math.round(mz / CELL) * 3 + f.si : Math.round(mx / CELL) * 5 + f.si;
    if (hash2(lineKey, f.si, 77) < 0.2) pipes.push({ x: mx + nx * 0.13, y: 4.5, z: mz + nz * 0.13, along: f.si < 2 ? 'x' : 'z' });
  }
  [...windowsB, ...stainB, marksB, ...doorB].forEach(b => { const m = b.build(); if (m) group.add(m); });
  // трубы
  if (pipes.length) {
    const pg = new THREE.CylinderGeometry(0.07, 0.07, CELL, 8); pg.rotateZ(Math.PI / 2);
    const pm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0x5b4a3a, metalness: 0.7, roughness: 0.55, envMapIntensity: 0.9 }), pipes.length);
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion();
    pipes.forEach((p, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.along === 'x' ? 0 : Math.PI / 2); mt.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(1, 1, 1)); pm.setMatrixAt(i, mt); });
    pm.castShadow = true; pm.receiveShadow = true; group.add(pm);
  }
  // лампы (светящиеся корпуса + ореол) — цвета и яркость из темы карты
  if (lamps.length) {
    const LAMP = THEME.lamp, lcols = LAMP.color.map(h => new THREE.Color(h));
    const lg = new THREE.BoxGeometry(0.34, 0.16, 0.12);
    const lm = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ color: 0xffffff }), lamps.length);
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), pts = [], cols = [], cc = new THREE.Color();
    lamps.forEach((l, i) => {
      const lc = lcols[Math.floor(hash2(Math.round(l.x * 3), Math.round(l.z * 3), 61) * lcols.length)];
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(l.nx, l.nz)); mt.compose(new THREE.Vector3(l.x, l.y, l.z), q, new THREE.Vector3(1, 1, 1)); lm.setMatrixAt(i, mt);
      lm.setColorAt(i, cc.copy(lc).multiplyScalar(LAMP.int * 0.55)); pts.push(l.x + l.nx * 0.1, l.y, l.z + l.nz * 0.1); cols.push(lc.r, lc.g, lc.b);
    });
    group.add(lm);
    const glowTex = makeTex(64, 64, (ctx, w, h) => { const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.3, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); });
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const gl = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, size: LAMP.glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: true }));
    group.add(gl);
  }
  // ----- настенные детали: плинтус, щитки, вентиляция, огнетушители, кабель-каналы -----
  {
    const T = { base: [], panel: [], vent: [], ext: [], cond: [] };
    for (const f of FACES) {
      const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2, nx = f.n[0], nz = f.n[2], tx = -nz, tz = nx;
      const rot = Math.atan2(nx, nz), hv = hash2(f.r, f.c, f.si + 11);
      const h1 = hash2(f.r, f.c, f.si + 101), h2 = hash2(f.r, f.c, f.si + 131), h3 = hash2(f.r, f.c, f.si + 151);
      const off = (h2 - 0.5) * 0.9;
      T.base.push({ x: mx + nx * 0.024, y: 0.13, z: mz + nz * 0.024, rot });
      if (h1 < 0.075) T.panel.push({ x: mx + nx * 0.07 + tx * off, y: 1.35 + h3 * 0.25, z: mz + nz * 0.07 + tz * off, rot, k: h3 });
      else if (h1 < 0.14 && hv >= 0.13) T.vent.push({ x: mx + nx * 0.11 + tx * off * 0.5, y: 2.85 + h3 * 0.3, z: mz + nz * 0.11 + tz * off * 0.5, rot, k: h3 });
      else if (h1 < 0.17) T.ext.push({ x: mx + nx * 0.1 + tx * off * 0.8, y: 1.05, z: mz + nz * 0.1 + tz * off * 0.8, rot });
      else if (h1 < 0.26) T.cond.push({ x: mx + nx * 0.05 + tx * (0.78 * (h2 < 0.5 ? -1 : 1)), y: 2.2, z: mz + nz * 0.05 + tz * (0.78 * (h2 < 0.5 ? -1 : 1)), rot });
    }
    const mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), cc = new THREE.Color();
    const place = (inst, i, o, sc) => { qq.setFromAxisAngle(UP, o.rot); mt.compose(v3.set(o.x, o.y, o.z), qq, sc || one); inst.setMatrixAt(i, mt); };
    const addInst = (geo, mat, arr, fn) => { if (!arr.length) return; const m = new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((o, i) => { place(m, i, o); if (fn) fn(m, i, o); }); m.castShadow = false; m.receiveShadow = true; group.add(m); return m; };
    const trimCol = THEME.cont && THEME.cont[0] ? 0x34373c : 0x34373c;
    // плинтус: тёмная полоса у основания стен
    addInst(new THREE.BoxGeometry(CELL, 0.26, 0.05), new THREE.MeshStandardMaterial({ color: trimCol, roughness: 0.8, metalness: 0.1, envMapIntensity: 0.3 }), T.base);
    // электрощитки: корпус + индикатор
    const panelG = new THREE.BoxGeometry(0.5, 0.7, 0.12), ledG = new THREE.BoxGeometry(0.05, 0.05, 0.02);
    addInst(panelG, new THREE.MeshStandardMaterial({ color: 0x6b7279, roughness: 0.5, metalness: 0.65, envMapIntensity: 0.8 }), T.panel);
    const lcols = THEME.lamp.color.map(h => new THREE.Color(h));
    const leds = T.panel.map(o => ({ x: o.x + Math.sin(o.rot) * 0.065 + Math.cos(o.rot) * 0.15, y: o.y + 0.22, z: o.z + Math.cos(o.rot) * 0.065 - Math.sin(o.rot) * 0.15, rot: o.rot, k: o.k }));
    const ledM = addInst(ledG, new THREE.MeshBasicMaterial({ color: 0xffffff }), leds, (m, i, o) => m.setColorAt(i, cc.setHex(o.k < 0.5 ? 0x2cff6a : 0xff3a2a).multiplyScalar(1.3)));
    // вентиляционные решётки
    const ventTex = makeTex(128, 64, (ctx, w, h) => { ctx.fillStyle = '#5a6068'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#2a2d32'; ctx.fillRect(6, 6, w - 12, h - 12); for (let i = 0; i < 7; i++) { ctx.fillStyle = '#80868e'; ctx.fillRect(8, 9 + i * 7.4, w - 16, 3.4); ctx.fillStyle = '#14161a'; ctx.fillRect(8, 12.4 + i * 7.4, w - 16, 3); } ctx.strokeStyle = '#3a3e44'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, w - 3, h - 3); });
    const ventMat = new THREE.MeshStandardMaterial({ map: ventTex, roughness: 0.55, metalness: 0.55, envMapIntensity: 0.7 });
    addInst(new THREE.BoxGeometry(0.9, 0.46, 0.22), ventMat, T.vent);
    // огнетушители
    addInst(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xc42a22, roughness: 0.4, metalness: 0.4, envMapIntensity: 0.9 }), T.ext);
    const extTop = T.ext.map(o => ({ x: o.x, y: o.y + 0.25, z: o.z, rot: o.rot }));
    addInst(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.5, metalness: 0.6 }), extTop);
    // кабель-каналы: вертикальные
    addInst(new THREE.BoxGeometry(0.09, 4.4, 0.07), new THREE.MeshStandardMaterial({ color: 0x4a4e55, roughness: 0.6, metalness: 0.5, envMapIntensity: 0.6 }), T.cond);
  }
  // ----- карнизы, провода над улицей, растительность -----
  {
    const mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    if (DECO.cornice) {
      const arr = [];
      for (const f of FACES) { const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2; arr.push({ x: mx + f.n[0] * 0.13, z: mz + f.n[2] * 0.13, rot: Math.atan2(f.n[0], f.n[2]) }); }
      const ui = new THREE.Color(THEME.ui.wall).multiplyScalar(1.05);
      const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL + 0.02, 0.22, 0.34), new THREE.MeshStandardMaterial({ color: ui, roughness: 0.95, metalness: 0, envMapIntensity: 0.4 }), arr.length);
      const cm2 = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL + 0.02, 0.1, 0.42), new THREE.MeshStandardMaterial({ color: ui.clone().multiplyScalar(0.8), roughness: 0.95, metalness: 0, envMapIntensity: 0.4 }), arr.length);
      arr.forEach((o, i) => { qq.setFromAxisAngle(UP, o.rot); mt.compose(v3.set(o.x, H_WALL - 0.16, o.z), qq, one); cm.setMatrixAt(i, mt); mt.compose(v3.set(o.x + Math.sin(o.rot) * 0.04, H_WALL - 0.34, o.z + Math.cos(o.rot) * 0.04), qq, one); cm2.setMatrixAt(i, mt); });
      cm.castShadow = cm2.castShadow = true; cm.receiveShadow = cm2.receiveShadow = true; group.add(cm, cm2);
    }
    if (DECO.cables) {
      const rc = mulberry32(4242), pos = [], nor = [], idx = []; let vbase = 0;
      const addCable = (x0, y0, z0, x1, y1, z1, sag) => {
        const N = 14, R = 0.017, SEG = 5, pts = [];
        for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new THREE.Vector3(lerp(x0, x1, t), lerp(y0, y1, t) - sag * 4 * t * (1 - t), lerp(z0, z1, t))); }
        const curve = new THREE.CatmullRomCurve3(pts), tg = new THREE.TubeGeometry(curve, N * 2, R, SEG, false);
        const p = tg.attributes.position.array, n = tg.attributes.normal.array, ix = tg.index.array;
        for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
        for (let i = 0; i < ix.length; i++) idx.push(ix[i] + vbase);
        vbase += p.length / 3; tg.dispose();
      };
      const isW = (r, c) => hgrid[r * GRID_W + c] >= H_WALL, isO = (r, c) => hgrid[r * GRID_W + c] === 0;
      for (let r = 2; r < GRID_H - 2; r++) { // вдоль x
        let c = 0; while (c < GRID_W) {
          if (!isW(r, c)) { c++; continue; }
          let e = c + 1; while (e < GRID_W && isO(r, e)) e++;
          if (e < GRID_W && isW(r, e) && e - c - 1 >= 3 && e - c - 1 <= 9 && rc() < 0.16) {
            const zc = (r + 0.5) * CELL + (rc() - 0.5) * 1.1, ya = 4.7 + rc() * 0.9, yb = ya + (rc() - 0.5) * 0.5;
            addCable((c + 1) * CELL + 0.02, ya, zc, e * CELL - 0.02, yb, zc + (rc() - 0.5) * 0.5, 0.25 + rc() * 0.3);
            if (rc() < 0.6) addCable((c + 1) * CELL + 0.02, ya - 0.18, zc + 0.28, e * CELL - 0.02, yb - 0.12, zc + 0.22, 0.2 + rc() * 0.3);
          }
          c = Math.max(e, c + 1);
        }
      }
      for (let c = 2; c < GRID_W - 2; c++) { // вдоль z
        let r = 0; while (r < GRID_H) {
          if (!isW(r, c)) { r++; continue; }
          let e = r + 1; while (e < GRID_H && isO(e, c)) e++;
          if (e < GRID_H && isW(e, c) && e - r - 1 >= 3 && e - r - 1 <= 9 && rc() < 0.16) {
            const xc = (c + 0.5) * CELL + (rc() - 0.5) * 1.1, ya = 4.9 + rc() * 0.8, yb = ya + (rc() - 0.5) * 0.5;
            addCable(xc, ya, (r + 1) * CELL + 0.02, xc + (rc() - 0.5) * 0.5, yb, e * CELL - 0.02, 0.25 + rc() * 0.3);
          }
          r = Math.max(e, r + 1);
        }
      }
      if (pos.length) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.6, metalness: 0.3 })); m.castShadow = true; group.add(m);
      }
    }
    if (DECO.plants) {
      const leafTex = (kind) => makeTex(128, 256, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h); const rr = mulberry32(kind * 91 + 7);
        const greens = ['#3f5a24', '#4d6b2e', '#5f7f35', '#2f4a1c', '#6e8a3c'];
        if (kind === 0) { // плющ: ветви с листьями, свисающие сверху
          ctx.strokeStyle = '#3a2c1a'; ctx.lineWidth = 2;
          for (let b = 0; b < 4; b++) { let x = 20 + b * 30 + rr() * 14, y = 0; ctx.beginPath(); ctx.moveTo(x, y); while (y < h * (0.5 + rr() * 0.5)) { x += (rr() - 0.5) * 8; y += 12; ctx.lineTo(x, y); const lf = () => { ctx.fillStyle = greens[(rr() * greens.length) | 0]; ctx.save(); ctx.translate(x + (rr() - 0.5) * 16, y + (rr() - 0.5) * 6); ctx.rotate((rr() - 0.5) * 2.4); ctx.beginPath(); ctx.ellipse(0, 0, 9 + rr() * 5, 5 + rr() * 3, 0, 0, 6.3); ctx.fill(); ctx.restore(); }; lf(); lf(); } ctx.stroke(); }
        } else { // папоротник/куст: веер из длинных листьев снизу
          for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + (rr() - 0.5) * 2.0, L = 90 + rr() * 110, x0 = w / 2, y0 = h; ctx.strokeStyle = greens[(rr() * greens.length) | 0]; ctx.lineWidth = 3 + rr() * 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + Math.cos(a) * L * 0.5, y0 + Math.sin(a) * L * 0.7, x0 + Math.cos(a) * L + (rr() - 0.5) * 20, y0 + Math.sin(a) * L + 20); ctx.stroke(); for (let k = 1; k < 8; k++) { const t = k / 8, px = x0 + Math.cos(a) * L * t * 0.85, py = y0 + Math.sin(a) * L * t * 0.85 + 8 * t; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 11 * (1 - t * 0.5), py + 3); ctx.moveTo(px, py); ctx.lineTo(px + 11 * (1 - t * 0.5), py + 3); ctx.stroke(); } }
        }
      });
      const mkLeafMat = t => new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, metalness: 0, envMapIntensity: 0.4 });
      const ivy = [], ferns = [];
      for (const f of FACES) {
        const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2, nx = f.n[0], nz = f.n[2], tx = -nz, tz = nx, rot = Math.atan2(nx, nz);
        const h1 = hash2(f.r, f.c, f.si + 301), h2 = hash2(f.r, f.c, f.si + 311);
        if (h1 < 0.09) ivy.push({ x: mx + nx * 0.035 + tx * (h2 - 0.5) * 0.9, y: 4.3 - h2 * 0.5, z: mz + nz * 0.035 + tz * (h2 - 0.5) * 0.9, rot, sx: 1.1 + h2 * 0.5, sy: 2.4 + h1 * 6 });
        else if (h1 < 0.17) ferns.push({ x: mx + nx * 0.28 + tx * (h2 - 0.5) * 1.0, y: 0.52, z: mz + nz * 0.28 + tz * (h2 - 0.5) * 1.0, rot: rot + (h2 - 0.5) * 0.6, s: 0.9 + h2 * 0.7 });
      }
      const place = (inst, arr, fn) => { arr.forEach((o, i) => { fn(o, i); inst.setMatrixAt(i, mt); }); inst.receiveShadow = true; group.add(inst); };
      if (ivy.length) place(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mkLeafMat(leafTex(0)), ivy.length), ivy, o => { qq.setFromAxisAngle(UP, o.rot); mt.compose(v3.set(o.x, o.y, o.z), qq, new THREE.Vector3(o.sx, Math.min(o.sy, 3.2), 1)); });
      if (ferns.length) { // два пересечённых квада
        const fm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mkLeafMat(leafTex(1)), ferns.length * 2);
        ferns.forEach((o, i) => { for (let k = 0; k < 2; k++) { qq.setFromAxisAngle(UP, o.rot + k * 1.2); mt.compose(v3.set(o.x, o.y * o.s, o.z), qq, new THREE.Vector3(1.1 * o.s, 1.05 * o.s, 1)); fm.setMatrixAt(i * 2 + k, mt); } });
        fm.receiveShadow = true; group.add(fm);
      }
    }
  }
  // бочки
  if (barrels.length) {
    const bg = new THREE.CylinderGeometry(0.4, 0.4, 1.0, 14), bm = new THREE.MeshStandardMaterial({ map: texBarrel, roughness: 0.5, metalness: 0.6, envMapIntensity: 1.0 });
    const BC = [0xb23a2a, 0x2f5fa8, 0x3f7a42, 0xb59b2e, 0x777777];
    const inst = new THREE.InstancedMesh(bg, bm, barrels.length * 8);
    let i = 0; const mt = new THREE.Matrix4(), col = new THREE.Color();
    for (const b of barrels) {
      const cx = (b.c + 0.5) * CELL, cz = (b.r + 0.5) * CELL;
      for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) for (let lv = 0; lv < 2; lv++) {
        mt.compose(new THREE.Vector3(cx + ox, 0.5 + lv, cz + oz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rngD() * 6), new THREE.Vector3(1, 1, 1));
        inst.setMatrixAt(i, mt); inst.setColorAt(i, col.setHex(BC[Math.floor(hash2(b.r, b.c, lv * 3 + (ox > 0 ? 1 : 0) + (oz > 0 ? 2 : 0)) * BC.length)])); i++;
      }
    }
    inst.castShadow = true; inst.receiveShadow = true; group.add(inst);
  }
  // контактное затенение: мягкие тёмные полосы на полу у основания стен и ящиков
  {
    const pos = [], col = [], ext = 1.15;
    for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
      const h = hgrid[r * GRID_W + c]; if (h <= 0) continue;
      const x0 = c * CELL, x1 = x0 + CELL, z0 = r * CELL, z1 = z0 + CELL, a0 = 0.48 * Math.min(1, 0.45 + h / 4);
      const sd = [[-1, 0, [x1, z0], [x0, z0], 0, -1], [1, 0, [x0, z1], [x1, z1], 0, 1], [0, -1, [x0, z0], [x0, z1], -1, 0], [0, 1, [x1, z1], [x1, z0], 1, 0]];
      for (const [dr, dc, A, B_, nx, nz] of sd) {
        if (cellH(r + dr, c + dc) > 0) continue;
        const y = 0.014, ax = A[0] + nx * ext, az = A[1] + nz * ext, bx = B_[0] + nx * ext, bz = B_[1] + nz * ext;
        pos.push(A[0], y, A[1], B_[0], y, B_[1], bx, y, bz, A[0], y, A[1], bx, y, bz, ax, y, az);
        col.push(0, 0, 0, a0, 0, 0, 0, a0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        // порядок цветов: A,B (у стены) = a0, остальные 0
        const k = col.length - 24; col[k + 3] = a0; col[k + 7] = a0; col[k + 11] = 0; col[k + 15] = a0; col[k + 19] = 0; col[k + 23] = 0;
      }
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }));
      m.renderOrder = 1; group.add(m);
    }
  }
  // неоновые вывески (ночной город)
  if (THEME.neon) {
    const bars = [], cl = THEME.lamp.color.map(h => new THREE.Color(h));
    for (const f of FACES) {
      const hv = hash2(f.r, f.c, f.si + 91); if (hv > THEME.neon) continue;
      const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2, nx = f.n[0], nz = f.n[2], kind = Math.floor(hash2(f.r, f.c, f.si + 92) * 3);
      bars.push({ x: mx + nx * 0.05, z: mz + nz * 0.05, nx, nz, kind, y: kind === 0 ? 3.1 : kind === 1 ? 2.2 + hash2(f.r, f.c, 93) * 2 : 3.3, col: cl[Math.floor(hash2(f.r, f.c, f.si + 94) * cl.length)] });
    }
    if (bars.length) {
      const geos = [new THREE.BoxGeometry(0.08, 2.4, 0.05), new THREE.BoxGeometry(1.5, 0.12, 0.05), new THREE.BoxGeometry(0.9, 0.5, 0.04)];
      const meshes = geos.map((g, k) => new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff }), bars.filter(b => b.kind === k).length || 1));
      const idx = [0, 0, 0], mt = new THREE.Matrix4(), q = new THREE.Quaternion(), cc = new THREE.Color(), glowP = [], glowC = [];
      for (const b of bars) {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(b.nx, b.nz)); mt.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(1, 1, 1));
        meshes[b.kind].setMatrixAt(idx[b.kind], mt); meshes[b.kind].setColorAt(idx[b.kind], cc.copy(b.col).multiplyScalar(THEME.lamp.int * 0.6)); idx[b.kind]++;
        glowP.push(b.x + b.nx * 0.12, b.y, b.z + b.nz * 0.12); glowC.push(b.col.r, b.col.g, b.col.b);
      }
      meshes.forEach((m, k) => { m.count = idx[k]; if (idx[k]) group.add(m); });
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glowP, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(glowC, 3));
      const gtex = makeTex(64, 64, (ctx, w, h) => { const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(0.4, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); });
      group.add(new THREE.Points(gg, new THREE.PointsMaterial({ map: gtex, size: 3.4, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: true, opacity: 0.8 })));
    }
  }
  // таблички и покраска сайтов
  const signs = [
    { tex: paintedLetter('A'), at: [SITES.A.x, 4.0, SITES.A.z], n: [0, 1], w: 3.4, h: 3.4 },
    { tex: paintedLetter('B'), at: [SITES.B.x, 4.0, SITES.B.z], n: [0, 1], w: 3.4, h: 3.4 },
  ];
  for (const sg of MAP.signs) signs.push({ tex: signTex(sg.text, sg.fg, sg.bg, 512, 160), at: [(sg.rc[1] + 0.5) * CELL, sg.y, (sg.rc[0] + 0.5) * CELL], n: [0, 1], w: sg.w, h: sg.h });
  // подберём стены для табличек: вместо точных координат ищем ближайшую грань
  signs.forEach(s => {
    let best = null, bd = 1e9;
    for (const f of FACES) { const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2; const d = Math.hypot(mx - s.at[0], mz - s.at[2]); if (d < bd) { bd = d; best = f; } }
    if (!best) return;
    const mx = (best.a[0] + best.b[0]) / 2, mz = (best.a[1] + best.b[1]) / 2;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshStandardMaterial({ map: s.tex, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.position.set(mx + best.n[0] * 0.02, s.at[1], mz + best.n[2] * 0.02); m.rotation.y = Math.atan2(best.n[0], best.n[2]); group.add(m);
  });
  // потолки (проходы)
  const ceilMat = new THREE.MeshStandardMaterial({ map: texConcrete.clone(), color: 0x9a9690, emissive: 0x1d2024, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.3 });
  ceilMat.map.needsUpdate = true;
  const ceil = (r0, r1, c0, c1, y = 4.4) => {
    const w = (c1 - c0 + 1) * CELL, d = (r1 - r0 + 1) * CELL;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), ceilMat); m.position.set((c0 + (c1 - c0 + 1) / 2) * CELL, y + 0.2, (r0 + (r1 - r0 + 1) / 2) * CELL);
    m.castShadow = true; m.receiveShadow = true; group.add(m);
    // световые панели
    for (let k = 0; k < Math.max(1, Math.floor(d / 6)); k++) {
      const lp = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.4, w - 1), 0.05, 0.5), new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffeec0, emissiveIntensity: 2.4 }));
      lp.position.set(m.position.x, y - 0.03, m.position.z - d / 2 + (k + 0.5) * (d / Math.max(1, Math.floor(d / 6)))); group.add(lp);
    }
  };
  for (const c of MAP.ceilings) ceil(c[0], c[1], c[2], c[3]);
  // декали пола
  const oilB = new DecalBatch(texOil, { floor: true }), crackB = new DecalBatch(texCrack, { floor: true }), trackB = new DecalBatch(texTrack, { floor: true });
  for (let r = 1; r < GRID_H - 1; r++) for (let c = 1; c < GRID_W - 1; c++) {
    if (hgrid[r * GRID_W + c] > 0) continue;
    const hv = hash2(r, c, 41), x = (c + 0.5) * CELL + (hash2(r, c, 1) - 0.5) * 1.2, z = (r + 0.5) * CELL + (hash2(r, c, 2) - 0.5) * 1.2;
    if (hv < 0.025) oilB.floorQuad(x, z, rand(1.4, 2.8), rand(1.4, 2.8), rand(0, 6));
    else if (hv < 0.06) crackB.floorQuad(x, z, rand(2, 3.6), rand(2, 3.6), rand(0, 6));
    else if (hv < 0.085) trackB.floorQuad(x, z, 1.2, 4.8, [0, 1.5708][Math.floor(hash2(r, c, 6) * 2)] + rand(-0.15, 0.15));
  }
  [oilB, crackB, trackB].forEach(b => { const m = b.build(); if (m) group.add(m); });
  return group;
}

// небо + окружение: процедурная текстура неба (градиент, облака, ореол солнца, звёзды)
const hexRGB = h => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi, 5), b = hash2(xi + 1, yi, 5), c = hash2(xi, yi + 1, 5), d = hash2(xi + 1, yi + 1, 5); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm2 = (x, y) => (vnoise(x, y) * 0.5 + vnoise(x * 2, y * 2) * 0.25 + vnoise(x * 4, y * 4) * 0.125 + vnoise(x * 8, y * 8) * 0.0625) / 0.9375;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SkyBuild = {
  tex: null,
  texture() {
    if (this.tex) return this.tex;
    const W = 1024, H = 512, sd = SUN_DIR, T = THEME;
    const top = hexRGB(T.sky[0]), mid = hexRGB(T.sky[1]), hor = hexRGB(T.sky[2]), gnd = hexRGB(T.sky[3]), sc = hexRGB(T.sun.color), cc = hexRGB(T.cloudCol);
    const night = T.stars > 0, gk = night ? 0.45 : 1;
    this.tex = makeTex(W, H, (ctx, w, h) => {
      const img = ctx.createImageData(W, H), d = img.data;
      for (let y = 0; y < H; y++) {
        const phi = (0.5 - (y + 0.5) / H) * Math.PI, cp = Math.cos(phi), dy = Math.sin(phi);
        for (let x = 0; x < W; x++) {
          const th = (x + 0.5) / W * Math.PI * 2, dx = -Math.cos(th) * cp, dz = Math.sin(th) * cp;
          let r, g, b;
          if (dy > 0) {
            const k1 = Math.min(1, dy * 3.2), k2 = clamp((dy - 0.15) * 1.5, 0, 1);
            r = hor[0] + (mid[0] - hor[0]) * k1; g = hor[1] + (mid[1] - hor[1]) * k1; b = hor[2] + (mid[2] - hor[2]) * k1;
            r += (top[0] - r) * k2; g += (top[1] - g) * k2; b += (top[2] - b) * k2;
          } else { const k = clamp(-dy * 3, 0, 1); r = hor[0] + (gnd[0] - hor[0]) * k; g = hor[1] + (gnd[1] - hor[1]) * k; b = hor[2] + (gnd[2] - hor[2]) * k; }
          const dd = Math.max(0, dx * sd.x + dy * sd.y + dz * sd.z);
          const glow = (Math.pow(dd, 5) * 0.16 + Math.pow(dd, 60) * 0.6) * gk;
          if (dy > 0.015 && T.clouds > 0) {
            const q = 1 / (dy + 0.22), px = dx * q * 1.5 + 11.3, pz = dz * q * 2.3 + 4.1;
            const n = fbm2(px, pz), thr = 0.62 - T.clouds * 0.3;
            let c = smooth(thr, thr + 0.2, n) * smooth(0.015, 0.14, dy) * 0.92;
            if (c > 0.002) {
              const shade = 1 - 0.38 * smooth(thr, thr + 0.45, n), silver = Math.pow(dd, 8) * 0.55 * gk;
              r += (cc[0] * shade + sc[0] * silver - r) * c; g += (cc[1] * shade + sc[1] * silver - g) * c; b += (cc[2] * shade + sc[2] * silver - b) * c;
            }
          }
          r += sc[0] * glow; g += sc[1] * glow; b += sc[2] * glow;
          const i = (y * W + x) * 4; d[i] = r > 255 ? 255 : r; d[i + 1] = g > 255 ? 255 : g; d[i + 2] = b > 255 ? 255 : b; d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      if (night) {
        const rg = mulberry32(777);
        for (let i = 0; i < 1100; i++) {
          const dy = 0.04 + Math.pow(rg(), 0.8) * 0.96, phi = Math.asin(dy), y = (0.5 - phi / Math.PI) * H, x = rg() * W, a = 0.25 + rg() * 0.75, s2 = rg() < 0.08 ? 2 : 1;
          ctx.fillStyle = `rgba(${200 + rg() * 55 | 0},${210 + rg() * 45 | 0},255,${a})`; ctx.fillRect(x, y, s2 * (1 + (1 - dy) * 1.2), s2);
        }
      }
    });
    return this.tex;
  },
  make(env) {
    const geo = new THREE.SphereGeometry(200, 48, 24);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.texture(), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: true }));
    const night = THEME.stars > 0;
    const sunTex = makeTex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
      if (night) { g.addColorStop(0, 'rgba(240,246,255,1)'); g.addColorStop(0.2, 'rgba(210,226,255,0.95)'); g.addColorStop(0.28, 'rgba(160,190,255,0.35)'); g.addColorStop(1, 'rgba(120,160,255,0)'); }
      else { g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(0.15, 'rgba(255,242,200,0.95)'); g.addColorStop(1, 'rgba(255,230,160,0)'); }
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true, toneMapped: false }));
    const k = env ? 2 : (night ? 2.6 : 7); spr.material.color.setRGB(k, k, k);
    const sz = night ? 34 : 70; spr.scale.set(sz, sz, 1); spr.position.copy(SUN_DIR).multiplyScalar(180); m.add(spr);
    return m;
  }
};
const sky = SkyBuild.make(); sky.renderOrder = -10; scene.add(sky);
function makeEnvMap(rend) {
  const pm = new THREE.PMREMGenerator(rend);
  const s = new THREE.Scene(); const dome = SkyBuild.make(true); s.add(dome);
  const rt = pm.fromScene(s, 0.02, 0.1, 1000); pm.dispose(); return rt.texture;
}
scene.environment = makeEnvMap(renderer); vScene.environment = scene.environment;

MAP_ROOT = buildMapMeshes(); scene.add(MAP_ROOT);

// пыль в воздухе
const Dust = (() => {
  const N = 140, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), vel = [];
  for (let i = 0; i < N; i++) { pos[i * 3] = rand(-14, 14); pos[i * 3 + 1] = rand(0.2, 6); pos[i * 3 + 2] = rand(-14, 14); vel.push([rand(-0.15, 0.15), rand(-0.03, 0.08), rand(-0.15, 0.15)]); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = makeTex(32, 32, (ctx, w, h) => { const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, 'rgba(255,245,220,0.9)'); g.addColorStop(1, 'rgba(255,245,220,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); });
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, size: 0.09, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  pts.frustumCulled = false; scene.add(pts);
  return { pts, pos, vel, N, update(dt, cx, cy, cz) {
    for (let i = 0; i < N; i++) {
      pos[i * 3] += vel[i][0] * dt; pos[i * 3 + 1] += vel[i][1] * dt; pos[i * 3 + 2] += vel[i][2] * dt;
      for (let k = 0; k < 3; k++) { const c = k === 0 ? cx : (k === 1 ? 3 : cz), r = k === 1 ? 3.2 : 14; if (pos[i * 3 + k] > c + r) pos[i * 3 + k] -= 2 * r; else if (pos[i * 3 + k] < c - r) pos[i * 3 + k] += 2 * r; }
    }
    geo.attributes.position.needsUpdate = true;
  } };
})();

if (THEME.weather !== 'dust') Dust.pts.visible = false;
// погода: снег / дождь вокруг камеры
const Weather = (() => {
  const kind = THEME.weather;
  if (kind === 'snow') {
    const N = 700, R = 17, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = rand(-R, R); pos[i * 3 + 1] = rand(0, 12); pos[i * 3 + 2] = rand(-R, R); ph[i] = rand(0, 6.28); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const tex = makeTex(32, 32, (ctx, w, h) => { const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); });
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, size: 0.13, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true, fog: true }));
    pts.frustumCulled = false; scene.add(pts); let t = 0;
    return { update(dt, cx, cy, cz) {
      t += dt;
      for (let i = 0; i < N; i++) {
        pos[i * 3 + 1] -= (0.9 + (i % 5) * 0.12) * dt; pos[i * 3] += Math.sin(t * 0.7 + ph[i]) * 0.35 * dt + 0.25 * dt; pos[i * 3 + 2] += Math.cos(t * 0.6 + ph[i]) * 0.3 * dt;
        if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] += 12;
        for (const k of [0, 2]) { const c = k === 0 ? cx : cz; if (pos[i * 3 + k] > c + R) pos[i * 3 + k] -= 2 * R; else if (pos[i * 3 + k] < c - R) pos[i * 3 + k] += 2 * R; }
      }
      geo.attributes.position.needsUpdate = true;
    } };
  }
  if (kind === 'rain') {
    const N = 520, R = 16, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), P = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { P[i * 3] = rand(-R, R); P[i * 3 + 1] = rand(0, 14); P[i * 3 + 2] = rand(-R, R); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ls = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xb8ceff, transparent: true, opacity: 0.32, depthWrite: false, fog: true }));
    ls.frustumCulled = false; scene.add(ls);
    return { update(dt, cx, cy, cz) {
      for (let i = 0; i < N; i++) {
        P[i * 3 + 1] -= (17 + (i % 7)) * dt; P[i * 3] += 2.2 * dt;
        if (P[i * 3 + 1] < 0) { P[i * 3 + 1] += 14; }
        for (const k of [0, 2]) { const c = k === 0 ? cx : cz; if (P[i * 3 + k] > c + R) P[i * 3 + k] -= 2 * R; else if (P[i * 3 + k] < c - R) P[i * 3 + k] += 2 * R; }
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z; pos[i * 6 + 3] = x - 0.06; pos[i * 6 + 4] = y + 0.62; pos[i * 6 + 5] = z;
      }
      geo.attributes.position.needsUpdate = true;
    } };
  }
  return { update() {} };
})();

