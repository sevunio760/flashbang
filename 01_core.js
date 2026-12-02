// ===================================================================
//  CORE: константы, карта, сетка, лучи, поиск пути, столкновения
// ===================================================================
const CELL = 2;                       // размер клетки, м
const H_WALL = 6, H_CRATE = 2.0, H_LOW = 1.0;
const GRID_H = MAP_ROWS.length, GRID_W = MAP_ROWS[0].length;
const WORLD_W = GRID_W * CELL, WORLD_H = GRID_H * CELL;

const hgrid = new Float32Array(GRID_W * GRID_H);   // высота препятствия в клетке (0 = свободно)
const nearWall = new Uint8Array(GRID_W * GRID_H);
const spawnsATK = [], spawnsDEF = [];
const SITES = { A: null, B: null };

const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const DEG = Math.PI / 180;

(function parseMap() {
  for (let r = 0; r < GRID_H; r++) {
    for (let c = 0; c < GRID_W; c++) {
      const ch = MAP_ROWS[r][c];
      let h = 0;
      if (ch === '#') h = H_WALL; else if (ch === 'c') h = H_CRATE; else if (ch === 'l') h = H_LOW;
      hgrid[r * GRID_W + c] = h;
      const p = { x: (c + 0.5) * CELL, z: (r + 0.5) * CELL, r, c };
      if (ch === 'T') spawnsATK.push(p);
      else if (ch === 'C') spawnsDEF.push(p);
      else if (ch === 'A') SITES.A = p;
      else if (ch === 'B') SITES.B = p;
    }
  }
  for (let r = 0; r < GRID_H; r++) for (let c = 0; c < GRID_W; c++) {
    if (hgrid[r * GRID_W + c] > 0) continue;
    let nw = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (cellH(r + dr, c + dc) > 0) nw = 1;
    nearWall[r * GRID_W + c] = nw;
  }
})();

function cellH(r, c) {
  if (r < 0 || c < 0 || r >= GRID_H || c >= GRID_W) return H_WALL;
  return hgrid[r * GRID_W + c];
}
const cellOf = v => Math.floor(v / CELL);
const isOpen = (r, c) => cellH(r, c) === 0;

// ---------- луч по сетке с учётом высоты (3D DDA) ----------
const RC = { t: 0, nx: 0, ny: 0, nz: 0, hit: false, kind: 0 }; // kind: 1 стена, 2 пол, 3 верх препятствия
function raycastWorld(ox, oy, oz, dx, dy, dz, maxDist) {
  // dx,dy,dz — единичный вектор
  RC.hit = false; RC.t = maxDist; RC.kind = 0; RC.nx = RC.ny = RC.nz = 0;
  let floorT = Infinity;
  if (dy < -1e-6) floorT = -oy / dy;
  let r = cellOf(oz), c = cellOf(ox);
  const stepC = dx > 0 ? 1 : -1, stepR = dz > 0 ? 1 : -1;
  const tDeltaX = Math.abs(dx) > 1e-9 ? Math.abs(CELL / dx) : Infinity;
  const tDeltaZ = Math.abs(dz) > 1e-9 ? Math.abs(CELL / dz) : Infinity;
  let tMaxX = Math.abs(dx) > 1e-9 ? ((dx > 0 ? (c + 1) * CELL - ox : ox - c * CELL) / Math.abs(dx)) : Infinity;
  let tMaxZ = Math.abs(dz) > 1e-9 ? ((dz > 0 ? (r + 1) * CELL - oz : oz - r * CELL) / Math.abs(dz)) : Infinity;
  let tEnter = 0, nx = 0, nz = 0;
  let guard = 0;
  while (guard++ < 400) {
    const h = cellH(r, c);
    if (h > 0) {
      const tExit = Math.min(tMaxX, tMaxZ);
      const yEnter = oy + dy * tEnter;
      if (yEnter < h) {            // вошли сбоку
        if (tEnter <= maxDist && tEnter < floorT) { RC.hit = true; RC.t = tEnter; RC.kind = 1; RC.nx = nx; RC.nz = nz; return true; }
        break;
      } else if (dy < 0) {          // летим над препятствием вниз — может упасть на верх
        const tTop = (h - oy) / dy;
        if (tTop >= tEnter && tTop <= tExit && tTop <= maxDist && tTop < floorT) { RC.hit = true; RC.t = tTop; RC.kind = 3; RC.ny = 1; return true; }
      }
    }
    const tNext = Math.min(tMaxX, tMaxZ);
    if (tNext > maxDist || tNext > floorT) break;
    if (tMaxX < tMaxZ) { c += stepC; tEnter = tMaxX; tMaxX += tDeltaX; nx = -stepC; nz = 0; }
    else { r += stepR; tEnter = tMaxZ; tMaxZ += tDeltaZ; nz = -stepR; nx = 0; }
  }
  if (floorT <= maxDist && floorT > 0) { RC.hit = true; RC.t = floorT; RC.kind = 2; RC.ny = 1; return true; }
  return false;
}

function hasLOS(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const d = Math.hypot(dx, dy, dz);
  if (d < 0.01) return true;
  raycastWorld(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05);
  if (RC.hit) return false;
  return !(SMOKE_LIST.length && smokeBlocks(ax, ay, az, bx, by, bz));
}
const SMOKE_LIST = [];
function smokeBlocks(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L2 = dx * dx + dy * dy + dz * dz || 1;
  for (const s of SMOKE_LIST) {
    if (s.t < 1.0) continue;
    const cx = s.x, cy = s.y + 1.7, cz = s.z;
    let t = ((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = ax + dx * t - cx, py = ay + dy * t - cy, pz = az + dz * t - cz;
    if (px * px + py * py + pz * pz < (s.r * 0.78) * (s.r * 0.78)) return true;
  }
  return false;
}

// ---------- проверка круга на пересечение с препятствиями ----------
function circleHitsSolid(x, z, rad) {
  const r0 = cellOf(z - rad), r1 = cellOf(z + rad), c0 = cellOf(x - rad), c1 = cellOf(x + rad);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (cellH(r, c) > 0) {
      const cx = clamp(x, c * CELL, (c + 1) * CELL), cz = clamp(z, r * CELL, (r + 1) * CELL);
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < rad * rad) return true;
    }
  }
  return false;
}
function segmentFree(x0, z0, x1, z1, rad) {
  const d = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.ceil(d / 0.35));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (circleHitsSolid(lerp(x0, x1, t), lerp(z0, z1, t), rad)) return false;
  }
  return true;
}
function resolveCircle(a, rad) {
  for (let it = 0; it < 2; it++) {
    const r0 = cellOf(a.z - rad), r1 = cellOf(a.z + rad), c0 = cellOf(a.x - rad), c1 = cellOf(a.x + rad);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (cellH(r, c) <= 0) continue;
      const minx = c * CELL, maxx = minx + CELL, minz = r * CELL, maxz = minz + CELL;
      const cx = clamp(a.x, minx, maxx), cz = clamp(a.z, minz, maxz);
      let dx = a.x - cx, dz = a.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rad * rad) continue;
      if (d2 < 1e-8) {   // центр внутри клетки — выталкиваем по ближайшей грани
        const l = a.x - minx, rr = maxx - a.x, u = a.z - minz, dn = maxz - a.z;
        const m = Math.min(l, rr, u, dn);
        if (m === l) a.x = minx - rad; else if (m === rr) a.x = maxx + rad; else if (m === u) a.z = minz - rad; else a.z = maxz + rad;
      } else {
        const d = Math.sqrt(d2), push = rad - d;
        a.x += dx / d * push; a.z += dz / d * push;
      }
    }
  }
}

// ---------- A* ----------
class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n, f) {
    const a = this.a; a.push({ n, f }); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        let l = 2 * i + 1, r = l + 1, m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top.n;
  }
}
function nearestOpen(r, c) {
  if (isOpen(r, c)) return [r, c];
  for (let rad = 1; rad < 6; rad++)
    for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++)
      if (isOpen(r + dr, c + dc)) return [r + dr, c + dc];
  return [r, c];
}
const _g = new Float32Array(GRID_W * GRID_H), _from = new Int32Array(GRID_W * GRID_H), _closed = new Uint8Array(GRID_W * GRID_H);
function findPath(sx, sz, gx, gz) {
  let [sr, sc] = nearestOpen(cellOf(sz), cellOf(sx));
  let [gr, gc] = nearestOpen(cellOf(gz), cellOf(gx));
  const W = GRID_W, start = sr * W + sc, goal = gr * W + gc;
  if (start === goal) return [{ x: gx, z: gz }];
  _g.fill(1e9); _from.fill(-1); _closed.fill(0);
  const open = new MinHeap();
  _g[start] = 0; open.push(start, 0);
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let found = false, iter = 0;
  while (open.size && iter++ < 5000) {
    const cur = open.pop();
    if (_closed[cur]) continue;
    _closed[cur] = 1;
    if (cur === goal) { found = true; break; }
    const cr = (cur / W) | 0, cc = cur - cr * W;
    for (const [dr, dc, cost] of D) {
      const nr = cr + dr, nc = cc + dc;
      if (!isOpen(nr, nc)) continue;
      if (dr !== 0 && dc !== 0 && (!isOpen(cr + dr, cc) || !isOpen(cr, cc + dc))) continue;
      const ni = nr * W + nc;
      if (_closed[ni]) continue;
      const ng = _g[cur] + cost + (nearWall[ni] ? 0.7 : 0);
      if (ng < _g[ni]) {
        _g[ni] = ng; _from[ni] = cur;
        const hx = Math.abs(nc - gc), hz = Math.abs(nr - gr);
        open.push(ni, ng + (hx + hz) + (1.414 - 2) * Math.min(hx, hz));
      }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let n = goal; n !== -1 && n !== start; n = _from[n]) cells.push(n);
  cells.reverse();
  let pts = cells.map(n => ({ x: ((n % W) + 0.5) * CELL, z: (((n / W) | 0) + 0.5) * CELL }));
  // спрямление пути
  const out = [];
  let cx = sx, cz = sz, i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !segmentFree(cx, cz, pts[j].x, pts[j].z, 0.5)) j--;
    out.push(pts[j]); cx = pts[j].x; cz = pts[j].z; i = j + 1;
  }
  return out;
}

// ---------- прочие помощники карты ----------
function randomOpenCellNear(x, z, rMin, rMax, needLOSto, tries = 40) {
  const cr = cellOf(z), cc = cellOf(x);
  for (let i = 0; i < tries; i++) {
    const ang = Math.random() * Math.PI * 2, rad = rand(rMin, rMax);
    const r = Math.round(cr + Math.sin(ang) * rad), c = Math.round(cc + Math.cos(ang) * rad);
    if (!isOpen(r, c)) continue;
    const px = (c + 0.5) * CELL, pz = (r + 0.5) * CELL;
    if (needLOSto && !hasLOS(px, 1.4, pz, needLOSto.x, 1.2, needLOSto.z)) continue;
    return { x: px, z: pz };
  }
  return { x: x, z: z };
}
