import * as THREE from 'three';
/* 캐릭터의 몸 모양: 둥근 덩어리를 부드럽게 이어 한 장의 옷으로 빚는다. 한 번만 만들어 모두가 같이 쓴다 */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const ell = (x, y, z, c, r) => { const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2], k = Math.sqrt(X * X + Y * Y + Z * Z), q = Math.hypot(X / r[0], Y / r[1], Z / r[2]); return q < 1e-6 ? -Math.min(...r) : k * (k - 1) / q; };
const cap = (x, y, z, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return Math.sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2) - (ra + (rb - ra) * t); };
/* f < 0 인 곳을 s 간격으로 훑어 겉면을 만든다. weigh(x, y, z) → [[뼈, 무게], …] */
function mold(f, lo, hi, s, weigh) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1), st = [1, n[0], n[0] * n[1]], N = st[2] * n[2], V = new Float32Array(N), id = new Int32Array(N).fill(-1), P = [], I = [];
  for (let k = 0, q = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) V[q++] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const C = [0, 1, 2, 3, 4, 5, 6, 7].map(c => [c & 1, c >> 1 & 1, c >> 2]), E = [];
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) if (C[a].reduce((t, v, i) => t + Math.abs(v - C[b][i]), 0) === 1) E.push([a, b]);
  const off = C.map(c => c[0] + c[1] * st[1] + c[2] * st[2]);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const q = i + j * st[1] + k * st[2]; let m = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E) { const u = V[q + off[a]], v = V[q + off[b]]; if ((u < 0) === (v < 0)) continue; const t = u / (u - v); x += mix(C[a][0], C[b][0], t); y += mix(C[a][1], C[b][1], t); z += mix(C[a][2], C[b][2], t); m++; }
    if (m) { id[q] = P.length / 3; P.push(lo[0] + (i + x / m) * s, lo[1] + (j + y / m) * s, lo[2] + (k + z / m) * s); }
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const q = i + j * st[1] + k * st[2];
    for (let u = 0; u < 3; u++) { const a = V[q] < 0; if (a === (V[q + st[u]] < 0)) continue; const v = st[(u + 1) % 3], w = st[(u + 2) % 3], A = id[q - v - w], B = id[q - w], D = id[q], F = id[q - v]; if (a) I.push(A, B, D, A, D, F); else I.push(A, D, B, A, F, D); }
  }
  /* 점을 겉면에 딱 붙이고 부드러운 방향을 구한다 */
  const M = P.length / 3, Q = new Float32Array(P.length), e = 0.002;
  for (let i = 0; i < M; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz, L;
    for (let r = 0; r < 3; r++) { gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e); gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e); gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e); L = gx * gx + gy * gy + gz * gz || 1; if (r < 2) { const d = Math.max(-s * 0.6, Math.min(s * 0.6, f(x, y, z) / L)); x -= gx * d; y -= gy * d; z -= gz * d; } }
    L = Math.sqrt(L); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; Q[i * 3] = gx / L; Q[i * 3 + 1] = gy / L; Q[i * 3 + 2] = gz / L;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setIndex(I);
  if (weigh) {
    const si = new Uint16Array(M * 4), sw = new Float32Array(M * 4); for (let i = 0; i < M; i++) weigh(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).forEach(([b, w], c) => { si[i * 4 + c] = b; sw[i * 4 + c] = w; });
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  return g;
}
/* 뼈 번호: actor.js 의 뼈 순서와 같다. 왼다리·오른다리 */
const HIP = 0, BODY = 1, AIM = 2, TH = [3, 6], SH = [4, 7], FT = [5, 8], UA = [9, 11], FA = [10, 12];
/* 어깨 · 팔꿈치 · 손목 (R 오른팔, L 왼팔) */
export const SR = [0.185, 1.31, 0], SL = [-0.185, 1.31, 0]; let ER, WR, EL, WL;
/* 팔 자세: 긴 총(소총·저격총)과 권총. 오른 팔꿈치 · 오른 손목 · 왼 팔꿈치 · 왼 손목 */
export const ARM = { long: [[0.285, 1.075, -0.06], [0.118, 1.172, -0.205], [-0.105, 1.165, -0.21], [0.035, 1.197, -0.42]], pistol: [[0.158, 1.195, -0.228], [0.018, 1.272, -0.455], [-0.19, 1.18, -0.228], [-0.07, 1.265, -0.455]] };
function armsFor(pistol) { [ER, WR, EL, WL] = ARM[pistol ? 'pistol' : 'long']; }
const torso = (x, y, z) => smin(cap(x, y, z / 0.74, [0, 0.95, 0], [0, 1.25, 0], 0.16, 0.17) * 0.8, cap(Math.abs(x), y, z, [0, 1.395, 0.01], [0.165, 1.325, 0], 0.052, 0.06), 0.06);
const arm = (x, y, z, S, E, W) => smin(cap(x, y, z, S, E, 0.07, 0.054), cap(x, y, z, E, W, 0.054, 0.041), 0.025), arms = (x, y, z) => Math.min(arm(x, y, z, SR, ER, WR), arm(x, y, z, SL, EL, WL));
const dist = (x, y, z, p) => Math.hypot(x - p[0], y - p[1], z - p[2]), nearS = (x, y, z) => Math.min(dist(x, y, z, SR), dist(x, y, z, SL));
/* 몸통과 소매를 따로 빚는다. 어깨 끝이 같은 자리의 둥근 공이라 팔이 돌아도 옷감이 늘어나지 않는다 */
const jacket = (x, y, z) => {
  let d = smin(torso(x, y, z), dist(Math.abs(x), y, z, SR) - 0.066, 0.04); d += 0.0035 * Math.sin(y * 85 + x * 9) * ss(1.06, 0.95, y);
  d = smin(d, cap(x, y, z, [0, 1.4, 0.01], [0, 1.45, 0.006], 0.08, 0.075), 0.025); return smax(smax(d, y - 1.452, 0.014), 0.888 - y, 0.014);
};
const sleeve = (x, y, z) => { const e = Math.min(dist(x, y, z, ER), dist(x, y, z, EL)); return arms(x, y, z) + 0.0035 * Math.sin(e * 88) * Math.exp(-e * 11); };
/* 팔꿈치를 지난 정도(m). 위팔과 아래팔 뼈를 부드럽게 나눈다 */
const past = (x, y, z, S, E, W) => { const a = dist(...E, S), b = dist(...W, E), n = [0, 1, 2].map(i => (E[i] - S[i]) / a + (W[i] - E[i]) / b), l = Math.hypot(...n); return ((x - E[0]) * n[0] + (y - E[1]) * n[1] + (z - E[2]) * n[2]) / l; };
const sleeveW = (x, y, z) => { const i = arm(x, y, z, SR, ER, WR) < arm(x, y, z, SL, EL, WL) ? 0 : 1, f = ss(-0.05, 0.05, i ? past(x, y, z, SL, EL, WL) : past(x, y, z, SR, ER, WR)); return [[UA[i], 1 - f], [FA[i], f]]; };
const vest = (x, y, z) => { let d = torso(x, y, z) - 0.017; d = smax(d, -(arms(x, y, z) - 0.016), 0.02); d = smax(d, -cap(x, y, z, [0, 1.36, -0.05], [0, 1.6, 0], 0.085, 0.12), 0.02); return smax(d, 0.99 - y, 0.018); };
const pants = (X, y, z) => {
  const x = Math.abs(X); let d = smin(cap(x, y, z, [0.086, 0.84, 0.002], [0.1, 0.445, -0.006], 0.083, 0.061), cap(x, y, z, [0.1, 0.445, -0.006], [0.1, 0.14, 0.004], 0.061, 0.054), 0.03);
  d = smin(d, ell(x, y, z, [0.1, 0.33, 0.02], [0.052, 0.12, 0.05]), 0.04); d = smin(d, ell(x, y, z, [0, 0.9, 0.004], [0.15, 0.115, 0.112]), 0.05);
  return d + 0.0045 * Math.sin(y * 92 + z * 14) * ss(0.32, 0.2, y) + 0.003 * Math.sin(y * 100) * Math.exp(-Math.abs(y - 0.45) * 18) * ss(0, 0.04, z);
};
const pantsW = (x, y) => { const t = ss(0.94, 0.8, y), s = ss(-0.03, 0.03, x), k = ss(0.505, 0.385, y), i = x < 0 ? 0 : 1; return k > 0 ? [[TH[i], 1 - k], [SH[i], k]] : [[HIP, 1 - t], [TH[0], t * (1 - s)], [TH[1], t * s]]; };
const boots = (X, y, z) => { const x = Math.abs(X), d = smin(cap(x, y, z, [0.1, 0.2, 0.004], [0.1, 0.075, 0.002], 0.068, 0.06), ell(x, y, z, [0.1, 0.05, -0.058], [0.057, 0.058, 0.128]), 0.06); return smax(smax(d, y - 0.2, 0.016), 0.018 - y, 0.008); };
const sole = (X, y, z) => { const x = Math.abs(X), d = Math.min(ell(x, 0, z, [0.1, 0, -0.056], [0.064, 1, 0.137]), Math.hypot(x - 0.1, z) - 0.065); return smax(d, Math.abs(y - 0.016) - 0.016, 0.01); };
const bootW = (x, y) => { const i = x < 0 ? 0 : 1, t = ss(0.16, 0.08, y); return [[SH[i], 1 - t], [FT[i], t]]; };
const pads = (X, y, z) => Math.max(ell(Math.abs(X), y, z, [0.1, 0.448, -0.05], [0.052, 0.068, 0.034]), z + 0.03), padW = x => { const i = x < 0 ? 0 : 1; return [[TH[i], 0.5], [SH[i], 0.5]]; };
/* 손가락이 총을 감싼다 */
const fingers = (x, y, z, L, d) => { for (const p of L) for (let i = 0; i < p.length - 1; i++) d = smin(d, cap(x, y, z, p[i], p[i + 1], 0.0145, 0.0135), 0.012); return d; };
const FR = [0, 1, 2, 3].map(i => [[0.135, 1.222 - i * 0.024, -0.272], [0.12, 1.22 - i * 0.024, -0.31], [0.084, 1.22 - i * 0.024, -0.312], [0.07, 1.222 - i * 0.024, -0.285]]).concat([[[0.12, 1.232, -0.235], [0.078, 1.238, -0.25], [0.068, 1.228, -0.285]]]);
const FL = [0, 1, 2, 3].map(i => [[0.095, 1.212, -0.443 - i * 0.025], [0.134, 1.224, -0.445 - i * 0.025], [0.141, 1.264, -0.447 - i * 0.025]]).concat([[[0.06, 1.215, -0.445], [0.056, 1.268, -0.475]]]);
const gloveR = (x, y, z) => smin(fingers(x, y, z, FR, ell(x, y, z, [0.124, 1.188, -0.258], [0.03, 0.05, 0.042])), cap(x, y, z, [0.137, 1.161, -0.188], [0.12, 1.178, -0.228], 0.05, 0.036), 0.03);
const gloveL = (x, y, z) => smin(fingers(x, y, z, FL, ell(x, y, z, [0.084, 1.212, -0.478], [0.046, 0.024, 0.055])), cap(x, y, z, [0.02, 1.193, -0.398], [0.055, 1.205, -0.445], 0.05, 0.034), 0.03);
/* 권총: 왼손이 오른손을 감싼다 */
const FP = [0, 1, 2, 3].map(i => 1.31 - i * 0.024).map(y => [[-0.045, y, -0.525], [-0.02, y, -0.59], [0.03, y, -0.588], [0.047, y, -0.568]]).concat([[[-0.045, 1.325, -0.51], [-0.035, 1.335, -0.56]]]);
const gloveP = (x, y, z) => smin(fingers(x, y, z, FP, ell(x, y, z, [-0.05, 1.28, -0.515], [0.026, 0.046, 0.042])), cap(x, y, z, [-0.077, 1.261, -0.44], [-0.058, 1.272, -0.49], 0.05, 0.034), 0.03);
/* 머리 (원점 = 머리 가운데) */
const skull = (x, y, z) => smin(smin(ell(x, y, z, [0, 0.005, 0], [0.134, 0.15, 0.138]), ell(x, y, z, [0, -0.06, -0.026], [0.098, 0.092, 0.1]), 0.06), ell(x, y, z, [0, -0.03, -0.142], [0.014, 0.014, 0.014]), 0.022);
const helmet = (x, y, z) => { let d = smax(ell(x, y, z, [0, 0.02, 0.012], [0.166, 0.168, 0.178]), -(y + 0.44 * z) / 1.09, 0.022); d = smin(d, ell(x, y, z, [0, 0.082, -0.166], [0.112, 0.013, 0.062]), 0.03); return smin(d, ell(Math.abs(x), y, z, [0.142, -0.028, 0.018], [0.028, 0.062, 0.052]), 0.035); };
const stripe = (x, y, z) => smax(smax(ell(x, y, z, [0, 0.02, 0.012], [0.172, 0.174, 0.184]), Math.abs(x) - 0.024, 0.008), -(y + 0.44 * z - 0.03) / 1.09, 0.008);
const frame = (x, y, z) => smax(smax(skull(x, y, z) - 0.02, Math.abs(y - 0.008) - 0.042, 0.02), z + 0.02, 0.01);
const lens = (x, y, z) => smax(smax(skull(x, y * 0.6, z) - 0.029, Math.abs(y - 0.008) - 0.03, 0.02), Math.max(Math.abs(x) - 0.092, z + 0.06), 0.02);
function strap() { const C = []; for (let i = 0; i <= 12; i++) { const a = -1.35 + i / 12 * 2.7; C.push(new THREE.Vector3(Math.sin(a) * 0.132, -0.03 - Math.cos(a) * 0.129, -0.004 - Math.cos(a) * 0.03)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(C), 40, 0.006, 8); }

let G = null;
const one = b => () => [[b, 1]], wearSleeve = () => mold(sleeve, [-0.29, 1, -0.53], [0.37, 1.41, 0.1], 0.0115, sleeveW), wearVest = () => mold(vest, [-0.23, 0.95, -0.18], [0.23, 1.48, 0.18], 0.0105, one(BODY));
export function bodyGeos(kind) {
  if (!G) {
    armsFor(false);
    G = {
      jacket: mold(jacket, [-0.29, 0.86, -0.18], [0.29, 1.48, 0.18], 0.0115, one(BODY)), sleeve: wearSleeve(), vest: wearVest(), pants: mold(pants, [-0.22, 0.05, -0.15], [0.22, 1.05, 0.15], 0.0115, pantsW),
      boots: mold(boots, [-0.19, -0.02, -0.21], [0.19, 0.24, 0.1], 0.009, bootW), sole: mold(sole, [-0.19, -0.03, -0.22], [0.19, 0.06, 0.1], 0.008, bootW), pads: mold(pads, [-0.17, 0.36, -0.11], [0.17, 0.54, 0], 0.009, padW),
      gloveR: mold(gloveR, [0.03, 1.08, -0.35], [0.21, 1.28, -0.12], 0.0055, one(AIM)), gloveL: mold(gloveL, [-0.05, 1.12, -0.56], [0.18, 1.3, -0.33], 0.0055, one(AIM)),
      neck: new THREE.CylinderGeometry(0.054, 0.06, 0.17, 24), skull: mold(skull, [-0.17, -0.19, -0.2], [0.17, 0.2, 0.18], 0.009), helmet: mold(helmet, [-0.21, -0.14, -0.26], [0.21, 0.23, 0.23], 0.009), stripe: mold(stripe, [-0.06, -0.12, -0.2], [0.06, 0.23, 0.23], 0.008),
      frame: mold(frame, [-0.18, -0.06, -0.19], [0.18, 0.08, 0.02], 0.0075), lens: mold(lens, [-0.13, -0.05, -0.2], [0.13, 0.065, -0.03], 0.0065), strap: strap(),
    };
  }
  /* 권총 자세는 처음 고를 때 한 번만 빚는다 */
  if (kind === 'pistol' && !G.sleeveP) { armsFor(true); G.sleeveP = wearSleeve(); G.vestP = wearVest(); G.gloveRP = G.gloveR.clone().translate(-0.1, 0.1, -0.25); G.gloveLP = mold(gloveP, [-0.15, 1.18, -0.63], [0.09, 1.37, -0.37], 0.0055, one(AIM)); armsFor(false); }
  return G;
}