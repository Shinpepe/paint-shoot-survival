import * as THREE from 'three';
/* 눈에 보이는 겉면. 탄이 닿는 곳을 찾고, 물감을 겉면 모양대로 잘라 붙인다.
   움직이는 덩어리는 저마다 따로 기억해서 물감이 함께 움직인다
   CELL 칸 크기(m) · LOW·HIGH 살펴보는 범위 · DEEP 물감이 스미는 깊이 · GAP 겉면에서 띄우는 정도 */
const CELL = 0.5, LOW = [-32, -12, -32], HIGH = [32, 20, 32], DEEP = 0.16, GAP = 0.006, NONE = [];
const V3 = THREE.Vector3, FRONT = new V3(0, 0, 1), _ray = new THREE.Ray(), _a = new V3(), _b = new V3(), _c = new V3(), _h = new V3(), _f = new V3(), _g = new V3(), _t = new V3(), _u = new V3(), _q = new THREE.Quaternion(), _k = new THREE.Color();
const from = [0, 0, 0], to = [0, 0, 0], r0 = [0, 0, 0], r1 = [0, 0, 0];

/* 세모들을 칸마다 나누어 적어 둔다 */
function grid(at, meshes) {
  let n = 0; for (const o of meshes) n += (o.geometry.index || o.geometry.attributes.position).count / 3;
  const A = new Float32Array(n * 9), two = new Uint8Array(n), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], mn = [0, 0, 0], mx = [0, 0, 0]; let c = 0;
  for (const o of meshes) {
    const p = o.geometry.attributes.position.array, ix = o.geometry.index ? o.geometry.index.array : null, m = ix ? ix.length : p.length / 3, d = o.material.side === THREE.DoubleSide ? 1 : 0;
    for (let i = 0; i < m; i += 3) {
      const q = c * 9; let out = false;
      for (let k = 0; k < 3; k++) { const v = (ix ? ix[i + k] : i + k) * 3; for (let j = 0; j < 3; j++) A[q + k * 3 + j] = p[v + j]; }
      for (let j = 0; j < 3; j++) { mn[j] = Math.min(A[q + j], A[q + 3 + j], A[q + 6 + j]); mx[j] = Math.max(A[q + j], A[q + 3 + j], A[q + 6 + j]); if (mx[j] < LOW[j] || mn[j] > HIGH[j]) out = true; }
      if (out) continue;
      for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], Math.max(LOW[j], mn[j])); hi[j] = Math.max(hi[j], Math.min(HIGH[j], mx[j])); }
      two[c++] = d;
    }
  }
  if (!c) return null;
  const P = A.slice(0, c * 9), dim = lo.map((v, j) => Math.floor((hi[j] - v) / CELL) + 1), start = new Uint32Array(dim[0] * dim[1] * dim[2] + 1);
  const each = f => {
    for (let t = 0; t < c; t++) {
      const q = t * 9;
      for (let j = 0; j < 3; j++) { r0[j] = Math.max(0, Math.floor((Math.min(P[q + j], P[q + 3 + j], P[q + 6 + j]) - lo[j]) / CELL)); r1[j] = Math.min(dim[j] - 1, Math.floor((Math.max(P[q + j], P[q + 3 + j], P[q + 6 + j]) - lo[j]) / CELL)); }
      for (let y = r0[1]; y <= r1[1]; y++) for (let z = r0[2]; z <= r1[2]; z++) for (let x = r0[0]; x <= r1[0]; x++) f((y * dim[2] + z) * dim[0] + x, t);
    }
  };
  each(i => { start[i + 1]++; }); for (let i = 1; i < start.length; i++) start[i] += start[i - 1];
  const next = start.slice(), list = new Uint32Array(start[start.length - 1]); each((i, t) => { list[next[i]++] = t; });
  return { at, P, two, lo, dim, start, list, mark: new Uint32Array(c), tick: 0, inv: new THREE.Matrix4(), max: hi[0] - lo[0] > 30 ? 12000 : 1500, ink: null };
}
/* 맵 하나의 겉면: 고정된 것 하나와 움직이는 덩어리들. 비치는 것(철망·그림·거미줄)은 뺀다 */
export function makeSkin(root) {
  const seen = g => g.children.filter(o => o.isMesh && !o.isInstancedMesh && !o.material.transparent);
  return [root, ...root.children.filter(o => o.isGroup)].map(g => { const L = seen(g); return L.length ? grid(g, L) : null; }).filter(Boolean);
}
/* from ~ to 상자에 걸친 세모들 */
function near(S) {
  const { lo, dim, start, list, mark } = S;
  for (let j = 0; j < 3; j++) { r0[j] = Math.max(0, Math.floor((from[j] - lo[j]) / CELL)); r1[j] = Math.min(dim[j] - 1, Math.floor((to[j] - lo[j]) / CELL)); if (r0[j] > r1[j]) return NONE; }
  const out = [], k = ++S.tick;
  for (let y = r0[1]; y <= r1[1]; y++) for (let z = r0[2]; z <= r1[2]; z++) for (let x = r0[0]; x <= r1[0]; x++) {
    const i = (y * dim[2] + z) * dim[0] + x; for (let e = start[i]; e < start[i + 1]; e++) { const t = list[e]; if (mark[t] !== k) { mark[t] = k; out.push(t); } }
  }
  return out;
}
const corners = (S, t) => { _a.fromArray(S.P, t * 9); _b.fromArray(S.P, t * 9 + 3); _c.fromArray(S.P, t * 9 + 6); };
const facing = () => _f.copy(_b).sub(_a).cross(_g.copy(_c).sub(_a));

/* 움직인 덩어리들의 지금 자리를 다시 잰다 */
export function aimSkin(skin) { for (const S of skin) { S.at.updateWorldMatrix(true, false); S.inv.copy(S.at.matrixWorld).invert(); } }
/* p 에서 dir 쪽으로 len 안에 처음 닿는 겉면: d 거리 · p·n 덩어리 기준 자리와 방향 · at·out 맵 기준 */
export function hitSkin(skin, p, dir, len) {
  let best = null, L = len;
  for (const S of skin) {
    const o = _ray.origin.copy(p).applyMatrix4(S.inv), d = _ray.direction.copy(dir).transformDirection(S.inv);
    ['x', 'y', 'z'].forEach((k, j) => { const e = o[k] + d[k] * L; from[j] = Math.min(o[k], e); to[j] = Math.max(o[k], e); });
    for (const t of near(S)) {
      corners(S, t); if (!_ray.intersectTriangle(_a, _b, _c, !S.two[t], _h)) continue;
      const q = _h.distanceTo(o); if (q >= L) continue;
      L = q; facing().normalize(); if (_f.dot(d) > 0) _f.negate(); best = { S, d: q, p: _h.clone(), n: _f.clone() };
    }
  }
  if (best) { best.at = best.p.clone().applyMatrix4(best.S.at.matrixWorld); best.out = best.n.clone().transformDirection(best.S.at.matrixWorld); }
  return best;
}

/* ── 물감 붙이기 ── */
function inkFor(S, material) {
  const g = new THREE.BufferGeometry(), N = S.max * 3, add = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(N * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
  const K = { pos: add('position', 3), nor: add('normal', 3), uv: add('uv', 2), col: add('color', 3), w: 0, top: 0, log: [], g };
  g.setDrawRange(0, 0); const o = new THREE.Mesh(g, material); o.frustumCulled = false; o.receiveShadow = true; S.at.add(o); return S.ink = K;
}
const touch = (a, s, n) => { a.addUpdateRange(s * 3 * a.itemSize, n * 3 * a.itemSize); a.needsUpdate = true; };
/* 가장 오래된 자국을 지운다 */
function fade(K) { const o = K.log.shift(); K.pos.array.fill(0, o.s * 9, (o.s + o.n) * 9); touch(K.pos, o.s, o.n); }
function clip(P, i, s, lim) {
  const out = [];
  for (let k = 0; k < P.length; k++) {
    const a = P[k], b = P[(k + 1) % P.length], x = s * a[i] - lim, y = s * b[i] - lim; if (x <= 0) out.push(a);
    if ((x < 0 && y > 0) || (x > 0 && y < 0)) { const t = x / (x - y); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
  }
  return out;
}
export function stick(hit, size, color, material) {
  const { S, p, n } = hit, h = size / 2, r = h * 1.42 + 0.02, a = Math.random() * 6.283, lim = [h, h, DEEP], V = [];
  _q.setFromUnitVectors(FRONT, n); _t.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(_q); _u.set(-Math.sin(a), Math.cos(a), 0).applyQuaternion(_q);
  ['x', 'y', 'z'].forEach((k, j) => { from[j] = p[k] - r; to[j] = p[k] + r; });
  for (const t of near(S)) {
    corners(S, t); if (facing().lengthSq() < 1e-14) continue; _f.normalize();
    let d = _f.dot(n), turn = false; if (d < 0 && S.two[t]) { _f.negate(); d = -d; turn = true; } if (d < 0.2) continue;
    let Q = [_a, _b, _c].map(v => { _g.copy(v).sub(p); return [_g.dot(_t), _g.dot(_u), _g.dot(n)]; });
    for (let i = 0; i < 3 && Q.length > 2; i++) for (const s of [-1, 1]) Q = clip(Q, i, s, lim[i]);
    if (Q.length < 3) continue; if (turn) Q.reverse();
    const put = q => { _g.copy(p).addScaledVector(_t, q[0]).addScaledVector(_u, q[1]).addScaledVector(n, q[2]).addScaledVector(_f, GAP); V.push(_g.x, _g.y, _g.z, _f.x, _f.y, _f.z, q[0] / size + 0.5, q[1] / size + 0.5); };
    for (let i = 1; i < Q.length - 1; i++) { put(Q[0]); put(Q[i]); put(Q[i + 1]); }
  }
  const m = Math.min(S.max, V.length / 24); if (!m) return;
  const K = S.ink || inkFor(S, material);
  if (K.w + m > S.max) { while (K.log.length && K.log[0].s >= K.w) fade(K); K.w = 0; }
  while (K.log.length && K.log[0].s >= K.w && K.log[0].s < K.w + m) fade(K);
  _k.set(color);
  for (let i = 0; i < m * 3; i++) { const v = i * 8, o = K.w * 3 + i; K.pos.setXYZ(o, V[v], V[v + 1], V[v + 2]); K.nor.setXYZ(o, V[v + 3], V[v + 4], V[v + 5]); K.uv.setXY(o, V[v + 6], V[v + 7]); K.col.setXYZ(o, _k.r, _k.g, _k.b); }
  for (const k of [K.pos, K.nor, K.uv, K.col]) touch(k, K.w, m);
  K.log.push({ s: K.w, n: m }); K.w += m; K.top = Math.max(K.top, K.w); K.g.setDrawRange(0, K.top * 3);
}
export function cleanSkin(skin) { for (const { ink: K } of skin) if (K) { K.log.length = K.w = K.top = 0; K.g.setDrawRange(0, 0); } }