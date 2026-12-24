import * as THREE from 'three';
import { rbox, ss, mix, smin, smax, cap, mold } from './shape.js';
/* 캐릭터의 몸 모양. 한 번만 빚어서 모두가 같이 쓰고, 재질이 같은 것끼리 한 덩어리로 합친다
   HIP 골반 · CH 가슴이 굽는 곳 · SY 어깨 · HX 다리 간격 · TR 허벅지 굵기 · TL·SL 허벅지와 종아리 · ANK 발목 · UA·LA 위팔과 아래팔 */
export const HIP = 0.885, CH = 1, SY = 1.34, HEADY = 1.588, HX = 0.082, TR = 0.0845, TL = 0.385, SL = 0.36, ANK = 0.154, UA = 0.285, LA = 0.265, HS = 1.2;
/* 뼈 번호. 팔다리는 뼈 열 개가 이어진 관이다 */
export const B = { hip: 0, chest: 1, thL: 2, thR: 3, head: 4, neck: 5, footL: 6, footR: 7, legL: 8, legR: 18, armR: 28, armL: 38, all: 48 }, LINKS = 10;
const LEG = TR + TL + SL + 0.008, ARM = UA + LA - 0.012, PI = Math.PI, V3 = THREE.Vector3, M4 = THREE.Matrix4;
export function boneInverses() {
  const T = (x, y, z) => new M4().makeTranslation(x, y, z), L = [T(0, -HIP, 0), T(0, -CH, 0), T(HX, -HIP, 0), T(-HX, -HIP, 0), T(0, 0, 0), T(0, 0, 0), T(0, 0, 0), T(0, 0, 0)];
  for (const len of [LEG, LEG, ARM, ARM]) for (let k = 0; k < LINKS; k++) L.push(T(0, 0, -len * k / (LINKS - 1)));
  return L;
}
const ell = (x, y, z, c, r) => { const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2], k = Math.sqrt(X * X + Y * Y + Z * Z), q = Math.hypot(X / r[0], Y / r[1], Z / r[2]); return q < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k * (k - 1) / q; };

/* ── 옷 ── old: 허리를 줄이기 전 높이로 되돌려서 빚는다 */
const old = y => y < 0.935 ? y - 0.035 : y < 1.19 ? 0.9 + (y - 0.935) * (0.35 / 0.255) : y + 0.06;
const chest = (X, y, z) => { const x = Math.abs(X), d = cap(x * 0.89, y, z / 0.82, [0, 1, 0], [0, 1.28, 0], 0.155, 0.157) * 0.84; return smin(d, cap(x, y, z, [0, 1.43, 0.012], [0.158, 1.405, 0], 0.06, 0.066), 0.07); };
const core = (x, y, z) => {
  let d = smin(chest(x, y, z), Math.hypot(Math.abs(x) - 0.176, y - 1.4, z) - 0.077, 0.045); d = smin(d, cap(x, y, z, [0, 1.42, 0.02], [0, 1.47, 0.014], 0.085, 0.078), 0.03);
  if (y >= 1.04) return d; const pinch = 0.005 * Math.exp(-(((y - 0.872) / 0.01) ** 2)); return smin(d, smax((Math.hypot(x / 0.184, (z - 0.002) / 0.138) - 1) * 0.138 + pinch, Math.abs(y - 0.9) - 0.08, 0.045), 0.06);
};
const hoodie = (x, Y, z) => { const y = old(Y), rr = Math.hypot(x / 1.15, z - 0.035) - 0.094, hood = Math.hypot(rr, (y - 1.446 - (z - 0.035) * 0.42) * 0.95) - 0.037; return smax(smax(smin(core(x, y, z), hood, 0.025), 0.835 - y, 0.012), y - 1.505, 0.014); };
const vest = (x, Y, z) => { const y = old(Y); let d = core(x, y, z) - 0.0125; d = smax(d, -(Math.hypot(Math.abs(x) - 0.25, (y - 1.385) * 0.78, z) - 0.1), 0.02); d = smax(d, -cap(x, y, z, [0, 1.485, -0.09], [0, 1.6, 0], 0.085, 0.13), 0.02); return smax(smax(d, y - 1.485, 0.012), 0.966 - y, 0.016); };
export const bodyAt = (x, y, z) => Math.min(hoodie(x, y, z), vest(x, y, z));
/* 밑단은 앞쪽만 허벅지를 따라간다 */
const coatW = (x, Y, z) => { const y = old(Y), c = ss(0.95, 1.2, y), t = ss(0.965, 0.85, y) * ss(0.055, -0.075, z), s = ss(-0.06, 0.06, x); return [[B.chest, c], [B.hip, Math.max(0, 1 - c - t)], [B.thL, t * (1 - s)], [B.thR, t * s]]; };
/* 옷 겉면의 실제 자리와 기울기. dir −1 앞 · 1 뒤 */
const skinZ = (x, y, dir = -1) => { let z = dir * 0.34; for (let i = 0; i < 400; i++) { const d = bodyAt(x, y, z); if (d < 0.0006) break; z -= dir * Math.max(0.0005, d * 0.35); } return z; };

/* ── 팔다리: 뼈 열 개에 이어 붙인 관 (z 방향으로 뻗는다). dome 이면 시작 쪽을 둥글게 막는다 ── */
const chain = (first, len) => (x, y, z) => { const f = Math.max(0, Math.min(1, z / len)) * (LINKS - 1), k = Math.min(LINKS - 2, Math.floor(f)); return [[first + k, 1 - f + k], [first + k + 1, f - k]]; };
function limb(len, wide, tail, dome) {
  const NR = 40, NS = 22, H = dome ? 8 : 0, P = [], I = [];
  for (let j = 0; j <= NR; j++) {
    const k = NR - j; let x, cut = 1; if (k < 5) { x = len - tail[k][0]; cut = tail[k][1]; } else if (j < H) { const a = (j + 0.15) / H * PI / 2; x = dome * (1 - Math.cos(a)); cut = Math.sin(a); } else x = dome + (j - H) / (NR - 5 - H) * (len - 0.05 - dome);
    const r = wide(x / len, len - x) * cut; for (let i = 0; i <= NS; i++) { const a = i / NS * 2 * PI; P.push(Math.cos(a) * r, Math.sin(a) * r, x); }
    if (j < NR) for (let i = 0; i < NS; i++) { const a = j * (NS + 1) + i, q = a + NS + 1; I.push(a, a + 1, q, a + 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal.array; for (let j = 0; j <= NR; j++) { const k = j * (NS + 1) * 3, l = k + NS * 3; for (let i = 0; i < 3; i++) N[k + i] = N[l + i] = (N[k + i] + N[l + i]) / 2; }
  return g;
}
const sleeveR = (f, z) => (f < 0.5 ? mix(0.076, 0.066, f * 2) : mix(0.066, 0.051, f * 2 - 1)) + 0.004 * Math.exp(-(((z - 0.058) / 0.02) ** 2)) - 0.005 * Math.exp(-(((z - 0.03) / 0.012) ** 2));
const pantR = (f, z) => (f < 0.56 ? mix(TR, 0.071, ss(0.12, 0.56, f)) : mix(0.071, 0.074, ss(0.56, 0.78, f))) + 0.004 * Math.exp(-(((z - 0.03) / 0.028) ** 2));

let made = null;
/* 재질 이름 → 합친 모양 */
export function bodyParts() {
  if (made) return made; const bins = {};
  /* w: 뼈 번호 · 무게 함수 · null(이미 있음) */
  const put = (key, geo, w, m) => {
    if (m) geo.applyMatrix4(m); const b = bins[key] || (bins[key] = { p: [], n: [], si: [], sw: [], ix: [], c: 0 }), p = geo.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    if (w === null) { si.set(geo.attributes.skinIndex.array); sw.set(geo.attributes.skinWeight.array); }
    else for (let i = 0; i < n; i++) if (typeof w === 'number') { si[i * 4] = w; sw[i * 4] = 1; } else w(p.getX(i), p.getY(i), p.getZ(i)).forEach(([a, v], c) => { si[i * 4 + c] = a; sw[i * 4 + c] = v; });
    const ix = geo.index ? geo.index.array : Array.from({ length: n }, (_, i) => i), I = new Uint32Array(ix.length); for (let i = 0; i < ix.length; i++) I[i] = ix[i] + b.c;
    b.p.push(p.array); b.n.push(geo.attributes.normal.array); b.si.push(si); b.sw.push(sw); b.ix.push(I); b.c += n;
  };
  const at = (x, y, z) => new M4().makeTranslation(x, y, z);
  put('team', mold(hoodie, [-0.32, 0.845, -0.26], [0.32, 1.48, 0.28], 0.0115, coatW), null); put('rig', mold(vest, [-0.27, 0.95, -0.23], [0.27, 1.46, 0.25], 0.0102, coatW), null);
  put('pants', mold((x, y, z) => smax(cap(x, y, z, [-HX, HIP, 0], [HX, HIP, 0], TR - 0.003, TR - 0.003), y - 0.945, 0.01), [-0.18, 0.785, -0.1], [0.18, 0.965, 0.1], 0.01), B.hip);
  for (const i of [-1, 1]) {
    const x = i * 0.058, y = 1.098, sx = Math.atan2(skinZ(x + 0.012, y) - skinZ(x - 0.012, y), 0.024), sy = Math.atan2(skinZ(x, y + 0.012) - skinZ(x, y - 0.012), 0.024);
    const m = new M4().compose(new V3(x, y, skinZ(x, y)), new THREE.Quaternion().setFromEuler(new THREE.Euler(sy, -sx, 0, 'YXZ')), new V3(1, 1, 1)), on = (a, b, c) => m.clone().multiply(at(a, b, c));
    put('strap', rbox(0.09, 0.072, 0.036, 0.016), B.chest, on(0, 0, -0.012)); put('rig', rbox(0.094, 0.029, 0.042, 0.013), B.chest, on(0, 0.029, -0.013)); put('cream', new THREE.SphereGeometry(0.008, 12, 8), B.chest, on(0, 0.025, -0.035));
  }
  const bz = skinZ(0, 1.2, 1); put('strap', rbox(0.2, 0.17, 0.062, 0.03), B.chest, at(0, 1.2, bz + 0.016));
  for (let i = -1; i < 2; i++) { const y = 1.16, z = bz + 0.044; put('clear', new THREE.CapsuleGeometry(0.027, 0.086, 6, 18), B.chest, at(i * 0.063, y, z)); put('paint', new THREE.CapsuleGeometry(0.0235, 0.056, 6, 16), B.chest, at(i * 0.063, y - 0.01, z)); put('cream', new THREE.CylinderGeometry(0.029, 0.029, 0.026, 20), B.chest, at(i * 0.063, y + 0.062, z)); }

  /* 신발: 원점 = 발바닥. 발목 공이 신발과 바지 사이를 메운다 */
  const shoe = mold((x, y, z) => smax(smax(smin(cap(x, y, z, [0, 0.135, 0.004], [0, 0.075, 0], 0.04, 0.05), ell(x, y, z, [0, 0.054, -0.066], [0.054, 0.05, 0.095]), 0.05), y - 0.145, 0.01), 0.032 - y, 0.008), [-0.075, 0.012, -0.185], [0.075, 0.165, 0.075], 0.0078);
  const sole = mold((x, y, z) => smax(Math.hypot(x, Math.max(0, -(z + 0.1)), Math.max(0, z - 0.006)) - 0.0595, Math.abs(y - 0.021) - 0.021, 0.014), [-0.08, -0.012, -0.18], [0.08, 0.055, 0.085], 0.008), big = new M4().makeScale(1.2, 1.2, 1.2);
  for (const [foot, leg] of [[B.footL, B.legL], [B.footR, B.legR]]) {
    put('shoe', shoe.clone(), foot, big); put('team', sole.clone(), foot, big); put('shoe', new THREE.SphereGeometry(0.0585, 20, 14), foot, at(0, ANK, 0));
    for (let k = 0; k < 2; k++) put('team', new THREE.CapsuleGeometry(0.0055, 0.034, 4, 10).rotateZ(PI / 2), foot, big.clone().multiply(at(0, 0.0985 - k * 0.0115, -0.058 - k * 0.024)));
    put('pants', limb(LEG, pantR, [[0, 0.8], [0.002, 0.9], [0.008, 0.97], [0.02, 1], [0.034, 1]], TR), chain(leg, LEG));
  }
  for (const a of [B.armR, B.armL]) { put('team', limb(ARM, sleeveR, [[0, 0.62], [0.002, 0.84], [0.008, 0.96], [0.02, 1], [0.034, 1.02]], 0), chain(a, ARM)); put('cream', new THREE.TorusGeometry(0.0575, 0.0062, 8, 28), chain(a, ARM), at(0, 0, ARM - 0.05)); }
  put('skin', new THREE.CapsuleGeometry(0.054, 0.08, 4, 18), B.neck);

  /* ── 머리 ── */
  const hs = new M4().makeScale(HS, HS, HS), hat = (key, f, lo, hi, s) => put(key, mold(f, lo, hi, s), B.head, hs);
  const sk = (x, y, z) => smin(ell(x, y, z, [0, 0.02, 0.006], [0.088, 0.1, 0.096]), ell(x, y, z, [0, -0.04, -0.016], [0.079, 0.066, 0.081]), 0.05);
  hat('skin', sk, [-0.105, -0.125, -0.115], [0.105, 0.13, 0.12], 0.0078); let nz = -0.16; for (let i = 0; i < 40; i++) { const d = sk(0, -0.034, nz); if (d < 0.0004) break; nz += Math.max(0.0004, d * 0.8); }
  put('skin', new THREE.SphereGeometry(0.0125, 16, 12).scale(1.1, 0.85, 0.9), B.head, hs.clone().multiply(at(0, -0.034, nz - 0.004)));
  const dome = (x, y, z, o = 0) => ell(x, y, z, [0, 0.03, 0.01], [0.118 + o, 0.122 + o, 0.127 + o]), edge = (y, z) => -(y + 0.44 * z + 0.006) / 1.09;
  hat('helm', (x, y, z) => { let d = smax(dome(x, y, z), edge(y, z), 0.018); d = smin(d, ell(Math.abs(x), y, z, [0.1025, -0.012, 0.016], [0.0215, 0.04, 0.04]), 0.028); return smin(d, smax(ell(x, y + x * x * 2.2, z, [0, 0.067, -0.118], [0.083, 0.0115, 0.05]), z + 0.06, 0.01), 0.02); }, [-0.14, -0.08, -0.185], [0.14, 0.17, 0.155], 0.0072);
  hat('cream', (x, y, z) => smax(smax(smax(dome(x, y, z, 0.0035), -dome(x, y, z, -0.006), 0.002), Math.abs(x) - 0.0185, 0.005), edge(y - 0.012, z), 0.006), [-0.035, -0.06, -0.135], [0.035, 0.17, 0.155], 0.006);
  hat('strap', (x, y, z) => smax(smax(dome(x, y, z, 0.0028), -dome(x, y, z, -0.004), 0.002), Math.abs(edge(y, z) + 0.0075) - 0.0045, 0.003), [-0.135, -0.08, -0.14], [0.135, 0.075, 0.155], 0.0055);
  const vis = (x, y, o) => (Math.pow(Math.pow(Math.abs(x / (0.079 + o)), 2.6) + Math.pow(Math.abs((y - 0.014) / (0.0335 + o)), 2.6), 1 / 2.6) - 1) * 0.034, gog = (x, y, z, o) => ell(x, y, z, [0, 0.008, -0.002], [0.1015 + o, 0.1 + o, 0.113 + o]);
  hat('lens', (x, y, z) => smax(smax(gog(x, y, z, 0.004), -gog(x, y, z, -0.012), 0.003), Math.max(vis(x, y, 0.001), z + 0.02), 0.005), [-0.12, -0.04, -0.135], [0.12, 0.065, 0], 0.0054);
  hat('cream', (x, y, z) => smax(smax(gog(x, y, z, 0.0088), -gog(x, y, z, -0.016), 0.004), Math.max(vis(x, y, 0.0095), -vis(x, y, -0.0005), z + 0.012), 0.0055), [-0.125, -0.05, -0.14], [0.125, 0.075, 0.012], 0.0054);
  hat('strap', (x, y, z) => smax(smax(dome(x, y, z, 0.0055), -dome(x, y, z, -0.004), 0.002), Math.max(Math.abs(y - 0.026 + z * 0.12) - 0.0115, -(z + 0.045)), 0.004), [-0.135, -0.015, -0.06], [0.135, 0.06, 0.15], 0.0056);
  const st = []; for (let i = 0; i <= 20; i++) { const a = (i / 20 * 2 - 1) * 1.62, dx = Math.sin(a), dy = -Math.cos(a); let r = 0.05; while (sk(dx * r, -0.02 + dy * r, -0.004) < 0.0025 && r < 0.14) r += 0.0005; st.push(new V3(dx * r, -0.02 + dy * r, -0.004)); }
  put('strap', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(st), 40, 0.0046, 6), B.head, hs);

  made = {};
  for (const key in bins) {
    const b = bins[key], g = new THREE.BufferGeometry(), join = (L, A) => { const o = new A(L.reduce((n, a) => n + a.length, 0)); let k = 0; for (const a of L) { o.set(a, k); k += a.length; } return o; };
    g.setAttribute('position', new THREE.BufferAttribute(join(b.p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(join(b.n, Float32Array), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(join(b.si, Uint16Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(join(b.sw, Float32Array), 4)); g.setIndex(new THREE.BufferAttribute(join(b.ix, Uint32Array), 1)); made[key] = g;
  }
  return made;
}