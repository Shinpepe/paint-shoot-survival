import * as THREE from 'three';
/* 모서리가 둥근 상자 (가운데가 원점). 모서리가 빛을 받아 훨씬 덜 밋밋하다 */
export function rbox(w, h, d, r = 0.04) {
  const b = Math.min(r * 0.6, w * 0.2, h * 0.2, d * 0.2), x = w / 2 - b, y = h / 2 - b, c = Math.min(r, x * 0.9, y * 0.9), s = new THREE.Shape();
  s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.quadraticCurveTo(x, -y, x, -y + c); s.lineTo(x, y - c); s.quadraticCurveTo(x, y, x - c, y);
  s.lineTo(-x + c, y); s.quadraticCurveTo(-x, y, -x, y - c); s.lineTo(-x, -y + c); s.quadraticCurveTo(-x, -y, -x + c, -y);
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, -(d - 2 * b) / 2);
}

/* 부드러운 모양 빚기 도구 */
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
export const cap = (x, y, z, a, b, ra, rb) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1e-9)));
  return Math.sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2) - (ra + (rb - ra) * t);
};
/* f < 0 인 곳을 s 간격으로 훑어 겉면을 만든다. weigh(x, y, z) → [[뼈, 무게], …] */
export function mold(f, lo, hi, s, weigh) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1), st = [1, n[0], n[0] * n[1]], N = st[2] * n[2], W = new Float32Array(N), id = new Int32Array(N).fill(-1), P = [], I = []; let c0 = 0;
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) W[c0++] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const Q = [0, 1, 2, 3, 4, 5, 6, 7].map(c => [c & 1, (c >> 1) & 1, c >> 2]), E = [];
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) if (Math.abs(Q[a][0] - Q[b][0]) + Math.abs(Q[a][1] - Q[b][1]) + Math.abs(Q[a][2] - Q[b][2]) === 1) E.push([a, b]);
  const off = Q.map(c => c[0] + c[1] * st[1] + c[2] * st[2]);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const q = i + j * st[1] + k * st[2]; let m = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E) { const u = W[q + off[a]], v = W[q + off[b]]; if ((u < 0) === (v < 0)) continue; const t = u / (u - v); x += mix(Q[a][0], Q[b][0], t); y += mix(Q[a][1], Q[b][1], t); z += mix(Q[a][2], Q[b][2], t); m++; }
    if (m) { id[q] = P.length / 3; P.push(lo[0] + (i + x / m) * s, lo[1] + (j + y / m) * s, lo[2] + (k + z / m) * s); }
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const q = i + j * st[1] + k * st[2];
    for (let u = 0; u < 3; u++) { const a = W[q] < 0; if (a === (W[q + st[u]] < 0)) continue; const v = st[(u + 1) % 3], w = st[(u + 2) % 3], p0 = id[q - v - w], p1 = id[q - w], p2 = id[q], p3 = id[q - v]; if (a) I.push(p0, p1, p2, p0, p2, p3); else I.push(p0, p2, p1, p0, p3, p2); }
  }
  const m = P.length / 3, No = new Float32Array(P.length), e = s * 0.35;
  for (let i = 0; i < m; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a, b, c, l;
    for (let r = 0; r < 2; r++) {
      a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); c = f(x, y, z + e) - f(x, y, z - e); l = Math.hypot(a, b, c) || 1;
      if (!r) { const d = Math.max(-s * 0.6, Math.min(s * 0.6, f(x, y, z) * 2 * e / l)); x -= a / l * d; y -= b / l * d; z -= c / l * d; }
    }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; No[i * 3] = a / l; No[i * 3 + 1] = b / l; No[i * 3 + 2] = c / l;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(No, 3)); g.setIndex(I);
  if (weigh) {
    const si = new Uint16Array(m * 4), sw = new Float32Array(m * 4); for (let i = 0; i < m; i++) weigh(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).forEach(([b, w], c) => { si[i * 4 + c] = b; sw[i * 4 + c] = w; });
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  return g;
}
/* 점들을 감싸는 범위 안에서 빚는다 */
export function around(f, pts, pad, s, weigh) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - pad); hi[i] = Math.max(hi[i], p[i] + pad); }
  return mold(f, lo, hi, s, weigh);
}