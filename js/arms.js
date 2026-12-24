import * as THREE from 'three';
import { rbox, ss, mix, smin, cap, around } from './shape.js';
import { makeToss } from './toss.js';
/* 1인칭 총과 손. 앞 = −z, 총의 원점 = 개머리판 끝(긴 총) · 손잡이 위(권총) */
const V3 = THREE.Vector3, Quat = THREE.Quaternion, PI = Math.PI, v3 = a => new V3(a[0], a[1], a[2]), eul = (x, y, z) => new Quat().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

/* ── 재질: 색은 팀 색을 따라 바뀐다 ── */
export function gunMats(color) {
  const S = (c, r, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  return { team: S(color, 0.78), paint: S(color, 0.22), white: S(0xf6f2ea, 0.38), dark: S(0x343a48, 0.5, 0.12), ring: S(0x343a48, 0.5, 0, { side: THREE.DoubleSide }), strap: S(0x2f3850, 0.75), steel: S(0x9aa2ad, 0.3, 0.7), glove: S(0x3a4460, 0.8), cream: S(0xfff6e6, 0.7), lens: S(0x2b6ea6, 0.3), clear: S(0xe6f2fa, 0.08, 0, { transparent: true, opacity: 0.28, depthWrite: false }) };
}
/* 같은 재질끼리 한 덩어리로 합쳐서 그리는 횟수를 줄인다 */
function bag(parent) {
  const L = new Map();
  return {
    put(geo, m, x = 0, y = 0, z = 0) { const g = geo.index ? geo.toNonIndexed() : geo; g.translate(x, y, z); let b = L.get(m); if (!b) L.set(m, b = { position: [], normal: [] }); for (const k in b) b[k].push(g.attributes[k].array); },
    bake() {
      L.forEach((b, m) => {
        const g = new THREE.BufferGeometry();
        for (const k in b) { const A = new Float32Array(b[k].reduce((n, a) => n + a.length, 0)); let o = 0; for (const a of b[k]) { A.set(a, o); o += a.length; } g.setAttribute(k, new THREE.BufferAttribute(A, 3)); }
        parent.add(new THREE.Mesh(g, m));
      });
    },
  };
}
/* 옆모습을 그려서 두께를 준다. 점 = [z, y] */
function side(pts, w, bv = 0.004, hole) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); if (hole) s.holes.push(new THREE.Path(hole.map(p => new THREE.Vector2(p[0], p[1]))));
  return new THREE.ExtrudeGeometry(s, { depth: w - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 3 }).translate(0, 0, -(w - 2 * bv) / 2).rotateY(-PI / 2);
}
const tube = (r, l, n = 28, r2 = r) => new THREE.CylinderGeometry(r, r2, l, n).rotateX(PI / 2);

/* ── 총 모양 ── GRIP 손잡이 위·아래 · FORE 왼손이 받치는 곳 [z, 굵기] */
export const LONG = [[0, -0.05, -0.287], [0, -0.155, -0.257]], GRIP = { rifle: LONG, sniper: LONG, pistol: [[0, -0.02, 0.004], [0, -0.13, 0.031]] }, FORE = { rifle: [-0.555, 0.027], sniper: [-0.56, 0.027] };
export function makeGun(kind, S) {
  const g = new THREE.Group(), mag = new THREE.Group(), bolt = new THREE.Group(), B = bag(g), Mg = bag(mag), Bo = bag(bolt), P = B.put; g.add(mag, bolt);
  const [a, b] = GRIP[kind], d = v3(a).sub(v3(b)), len = d.length(), mid = v3(a).add(v3(b)).multiplyScalar(0.5);
  P(new THREE.CapsuleGeometry(0.02, len - 0.012, 6, 20).scale(0.88, 1, 1.12).applyQuaternion(new Quat().setFromUnitVectors(new V3(0, 1, 0), d.normalize())), S.dark, mid.x, mid.y, mid.z);
  const guard = (y, z0, z1, h) => P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[y, z0], [y - h * 0.8, z0 - 0.004], [y - h, z0 - 0.016], [y - h, z1 + 0.012], [y - h * 0.75, z1 + 0.002], [y, z1]].map(q => new V3(0, q[0], q[1]))), 32, 0.0034, 8), S.dark);
  const ball = (B, r, x, y, z) => B.put(new THREE.SphereGeometry(r, 12, 8), S.paint, x, y, z), done = muz => { B.bake(); Mg.bake(); Bo.bake(); return { g, mag, bolt, home: mag.position.clone(), turn: mag.quaternion.clone(), muz }; };
  if (kind === 'pistol') {
    P(side([[0.05, -0.008], [0.05, 0.022], [0.04, 0.032], [-0.15, 0.032], [-0.162, 0.02], [-0.162, -0.008]], 0.031, 0.005), S.white); P(side([[0.045, -0.03], [0.045, -0.006], [-0.15, -0.006], [-0.15, -0.02], [-0.13, -0.03]], 0.028, 0.004), S.dark);
    for (let i = 0; i < 5; i++) P(rbox(0.0325, 0.026, 0.0035, 0.001), S.dark, 0, 0.013, 0.012 + i * 0.0075);
    P(rbox(0.0322, 0.007, 0.07, 0.002), S.paint, 0, 0.004, -0.09); P(tube(0.0085, 0.02), S.steel, 0, 0.012, -0.168); P(tube(0.0125, 0.02), S.paint, 0, 0.012, -0.186); P(rbox(0.004, 0.01, 0.012, 0.001), S.paint, 0, 0.037, -0.14);
    for (const x of [-0.009, 0.009]) P(rbox(0.005, 0.01, 0.008, 0.001), S.dark, x, 0.037, 0.034);
    guard(-0.026, -0.02, -0.079, 0.042); P(side([[-0.034, -0.026], [-0.03, -0.05], [-0.036, -0.054], [-0.044, -0.026]], 0.007, 0.0015), S.paint);
    P(new THREE.CapsuleGeometry(0.0105, 0.045, 6, 18).rotateX(PI / 2), S.clear, 0, -0.042, -0.118); for (let i = 0; i < 3; i++) ball(B, 0.0078, 0, -0.042, -0.1 - i * 0.017);
    mag.position.set(0, -0.137, 0.035); mag.rotation.x = -0.24; Mg.put(rbox(0.034, 0.012, 0.05, 0.005), S.paint); Mg.put(rbox(0.022, 0.09, 0.032, 0.005), S.steel, 0, 0.05, 0);
    return done([0, 0.012, -0.2]);
  }
  const sn = kind === 'sniper', y = 0.1, [fz, fr] = FORE[kind];
  P(side([[-0.165, -0.022], [-0.165, 0.02], [-0.18, 0.034], [-0.45, 0.034], [-0.47, 0.024], [-0.47, -0.022]], 0.044, 0.006), S.white); P(side([[-0.19, -0.056], [-0.175, -0.02], [-0.46, -0.02], [-0.46, -0.05], [-0.43, -0.058]], 0.036, 0.005), S.dark);
  for (let i = 0; i < 3; i++) P(rbox(0.0455, 0.006, 0.034, 0.002), S.dark, 0, 0.006, -0.235 - i * 0.05);
  P(rbox(0.0452, 0.006, 0.12, 0.002), S.paint, 0, -0.012, -0.39); P(rbox(0.02, 0.008, 0.3, 0.002), S.dark, 0, 0.038, -0.32); for (let i = 0; i < 14; i++) P(rbox(0.022, 0.006, 0.009, 0.0015), S.dark, 0, 0.044, -0.185 - i * 0.02);
  guard(-0.05, -0.302, -0.366, 0.042); P(side([[-0.318, -0.05], [-0.314, -0.074], [-0.32, -0.079], [-0.329, -0.05]], 0.007, 0.0015), S.paint);
  P(side(sn ? [[0, -0.11], [0, -0.014], [-0.075, -0.012], [-0.12, 0.016], [-0.172, 0.018], [-0.172, -0.028], [-0.12, -0.048], [-0.06, -0.11]] : [[0, -0.106], [0, -0.012], [-0.1, -0.01], [-0.14, 0.012], [-0.176, 0.012], [-0.176, -0.016], [-0.12, -0.032], [-0.045, -0.106]], 0.034, 0.007, sn ? [[-0.045, -0.088], [-0.045, -0.05], [-0.098, -0.046]] : [[-0.03, -0.08], [-0.03, -0.036], [-0.095, -0.032]]), sn ? S.white : S.dark);
  P(rbox(0.038, 0.104, 0.014, 0.012), S.strap, 0, -0.061, 0.003);
  P(tube(fr - 0.001, 0.19), S.dark, 0, 0, fz - 0.005); P(tube(fr + 0.0015, 0.012), S.white, 0, 0, -0.473); P(tube(fr + 0.0015, 0.01), S.paint, 0, 0, -0.652); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P(rbox(0.004, 0.008, 0.026, 0.002), S.strap, s * (fr - 0.001), 0.01, -0.5 - i * 0.04);
  if (sn) {
    P(tube(0.0125, 0.4, 24, 0.015), S.dark, 0, 0, -0.85); P(tube(0.019, 0.07), S.paint, 0, 0, -1.08); P(tube(0.0145, 0.02), S.dark, 0, 0, -1.125);
    P(tube(0.0165, 0.24), S.dark, 0, y, -0.42); P(tube(0.027, 0.07, 32, 0.021), S.dark, 0, y, -0.565); P(tube(0.023, 0.055, 32, 0.019), S.dark, 0, y, -0.29); P(tube(0.0235, 0.003), S.lens, 0, y, -0.601); P(tube(0.0195, 0.003), S.lens, 0, y, -0.262); P(tube(0.0275, 0.006), S.paint, 0, y, -0.595);
    P(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 20), S.dark, 0, y + 0.022, -0.42); P(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 20).rotateZ(PI / 2), S.dark, 0.022, y, -0.42); for (const z of [-0.35, -0.455]) P(rbox(0.024, 0.066, 0.018, 0.004), S.dark, 0, 0.066, z);
    bolt.position.set(0, 0.008, -0.25); Bo.put(tube(0.008, 0.08), S.steel, 0.016, 0.002, 0.02); Bo.put(new THREE.CylinderGeometry(0.0045, 0.0045, 0.045, 14).rotateZ(PI / 2 - 0.3), S.steel, 0.042, 0, 0); Bo.put(new THREE.SphereGeometry(0.0105, 16, 12), S.paint, 0.064, -0.007, 0);
  } else {
    P(tube(0.0115, 0.12), S.dark, 0, 0, -0.71); P(tube(0.017, 0.06), S.paint, 0, 0, -0.79); P(tube(0.0185, 0.012), S.dark, 0, 0, -0.826); P(rbox(0.026, 0.04, 0.06, 0.005), S.dark, 0, 0.062, -0.36);
    for (const z of [-0.375, -0.345]) P(new THREE.TorusGeometry(0.0205, 0.0045, 12, 36), S.dark, 0, y, z);
    P(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 36, 1, true).rotateX(PI / 2), S.ring, 0, y, -0.36);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2d2d })); dot.position.set(0, y, -0.369); g.add(dot);
  }
  const L = sn ? 0.075 : 0.14; mag.position.set(0, -0.052, -0.41); mag.rotation.x = sn ? 0 : 0.14;
  Mg.put(rbox(0.03, 0.02, 0.062, 0.005), S.dark, 0, -0.006, 0); Mg.put(rbox(0.028, L, 0.056, 0.01), S.clear, 0, -0.012 - L / 2, 0); Mg.put(rbox(0.032, 0.014, 0.062, 0.005), S.dark, 0, -0.016 - L, 0);
  for (let i = 0; i < Math.floor((L - 0.01) / 0.0165); i++) for (const s of [-1, 1]) ball(Mg, 0.0094, ((i % 2) - 0.5) * 0.004, -0.026 - i * 0.0165, s * 0.0125);
  return done([0, 0, sn ? -1.14 : -0.84]);
}

/* ── 장갑: 손가락이 축 a 를 감싼다. right 손잡이 · under 아래에서 받치기 · over 왼쪽에서 감싸기 ── */
const GAP = 0.0228, LA = 0.265;
export function wrapHand(type, c, a, u, v, rho, trigger, E) {
  const pt = (deg, h, r = rho) => { const t = deg * PI / 180, ct = Math.cos(t) * r, st = Math.sin(t) * r; return [0, 1, 2].map(i => c[i] + a[i] * h + u[i] * ct + v[i] * st); };
  const base = type === 'under' ? pt(-104, 0.002, rho + 0.015) : type === 'over' ? pt(196, -0.012, rho + 0.014) : pt(-18, -0.004, rho + 0.015), back = nrm(sub(E, base)), w = add(base, back, 0.09), F = [], B = [];
  if (type === 'open') {
    for (let i = 0; i < 4; i++) { const h = 0.034 - i * GAP; F.push([pt(14, h), add(pt(40, h * 1.12), v, 0.03), add(pt(62, h * 1.3), v, 0.058)]); }
    for (let i = 0; i < 4; i++) B.push([w, pt(6, 0.032 - i * GAP * 0.95, rho + 0.007), 0.025, 0.0195]); B.push([w, pt(-42, 0.004, rho + 0.011), 0.026, 0.024]);
    F.push([pt(-50, 0.014, rho + 0.01), pt(-64, 0.05, rho + 0.012), add(pt(-60, 0.078, rho + 0.012), v, 0.02)]);
  } else if (type === 'ball') {
    /* 수류탄: 손가락과 엄지 사이를 벌려서 쥔다 */
    [[0.04, 112], [0.045, 122], [0.0445, 118], [0.038, 104]].forEach(([r, d], i) => F.push([0, 0.28, 0.55, 0.8, 1].map(t => pt(14 + (d - 14) * t, 0.03 - i * GAP, r))));
    for (let i = 0; i < 4; i++) B.push([w, pt(6, 0.028 - i * GAP * 0.95, rho + 0.007), 0.025, 0.0195]); B.push([w, pt(-42, 0.004, rho + 0.011), 0.026, 0.024]);
    F.push([pt(-54, 0.008, rho + 0.011), pt(-84, 0.024, rho + 0.008), pt(-118, 0.03, rho + 0.001)]);
  } else if (type === 'right') {
    F.push(trigger ? [pt(12, 0.034, rho + 0.005), pt(52, 0.04, rho + 0.008), trigger] : [16, 58, 100, 142, 176].map(d => pt(d, 0.034)));
    for (let i = 0; i < 3; i++) F.push([16, 58, 100, 142, 180].map(d => pt(d, 0.0105 - i * GAP)));
    for (let i = 0; i < 4; i++) B.push([w, pt(6, 0.032 - i * GAP * 0.95, rho + 0.007), 0.025, 0.0195]); B.push([w, pt(-42, 0.004, rho + 0.011), 0.026, 0.024]);
    F.push([pt(-58, 0.012, rho + 0.012), pt(-98, 0.037, rho + 0.01), pt(-140, 0.042, rho + 0.007), pt(-170, 0.04, rho + 0.005)]);
  } else if (type === 'under') {
    for (let i = 0; i < 4; i++) F.push([-84, -46, -8, 30, 58].map((d, j) => pt(d, 0.034 - i * GAP + j * 0.0045)));
    for (let i = 0; i < 4; i++) B.push([w, pt(-92, 0.034 - i * GAP * 0.95, rho + 0.007), 0.025, 0.0195]); B.push([w, pt(-128, -0.012, rho + 0.011), 0.026, 0.022]);
    F.push([pt(-132, 0.002, rho + 0.012), pt(-168, 0.033, rho + 0.009), pt(-194, 0.054, rho + 0.005)]);
  } else {
    for (let i = 0; i < 4; i++) F.push([166, 128, 90, 52, 20].map(d => pt(d, -0.002 - i * GAP)));
    for (let i = 0; i < 4; i++) B.push([w, pt(176, -0.002 - i * GAP * 0.95, rho + 0.006), 0.025, 0.0195]); B.push([w, pt(214, -0.005, rho + 0.008), 0.026, 0.022]);
    F.push([pt(208, 0.012, rho + 0.006), pt(182, 0.038, rho - 0.002), pt(150, 0.049, rho - 0.007)]);
  }
  const end = add(w, back, 0.055), thumb = F.length - 1;
  const f = (x, y, z) => {
    let d = cap(x, y, z, w, end, 0.031, 0.033), q0 = 1; for (const b of B) d = smin(d, cap(x, y, z, b[0], b[1], b[2], b[3]), 0.02);
    F.forEach((q, n) => { let g = 1; const r = n === thumb ? 0.0158 : 0.0136; for (let i = 0; i < q.length - 1; i++) g = smin(g, cap(x, y, z, q[i], q[i + 1], r - i * 0.0003, r - (i + 1) * 0.0003), 0.008); q0 = smin(q0, g, 0.005); });
    return smin(d, q0, 0.016);
  };
  return { geo: around(f, [...F.flat(), w, end], 0.045, type === 'ball' ? 0.005 : 0.0062).translate(-w[0], -w[1], -w[2]), w: v3(w), back: v3(back) };
}

/* ── 소매: 어깨 → 팔꿈치 → 손목을 잇는 부드러운 관 ── */
const NR = 40, NS = 22, TAIL = [[0, 0.62], [0.002, 0.84], [0.008, 0.96], [0.02, 1], [0.034, 1.02]];
function makeSleeve(parent, S) {
  const P = new Float32Array((NR + 1) * (NS + 1) * 3), I = []; for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) { const k = j * (NS + 1) + i, q = k + NS + 1; I.push(k, k + 1, q, k + 1, q + 1, q); }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3), na = new THREE.BufferAttribute(new Float32Array(P.length), 3); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setIndex(I);
  const o = new THREE.Mesh(g, S.team), cuff = new THREE.Mesh(new THREE.TorusGeometry(0.0575, 0.0062, 10, 32), S.cream), Z = new V3(0, 0, 1), n = new V3(), b = new V3(), t = new V3(), q = new Quat(); o.frustumCulled = false; parent.add(o, cuff);
  const wide = (f, z) => (f < 0.5 ? mix(0.076, 0.066, f * 2) : mix(0.066, 0.051, f * 2 - 1)) + 0.004 * Math.exp(-(((z - 0.058) / 0.02) ** 2)) - 0.005 * Math.exp(-(((z - 0.03) / 0.012) ** 2));
  return (s, e, w) => {
    const back = e.clone().sub(w).normalize(), end = w.clone().addScaledVector(back, 0.012), d1 = e.clone().sub(s), l1 = d1.length(), l2 = e.distanceTo(end); d1.normalize();
    const p1 = e.clone().addScaledVector(d1, -Math.min(0.11, l1 * 0.45)), p2 = e.clone().addScaledVector(back, -Math.min(0.11, l2 * 0.45)), pts = [], len = [0];
    for (let i = 0; i < 6; i++) pts.push(s.clone().lerp(p1, i / 6)); for (let i = 0; i <= 12; i++) { const u = i / 12, v = 1 - u; pts.push(p1.clone().multiplyScalar(v * v).addScaledVector(e, 2 * v * u).addScaledVector(p2, u * u)); } for (let i = 1; i <= 8; i++) pts.push(p2.clone().lerp(end, i / 8));
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const L = len[len.length - 1], at = x => { let i = 1; while (i < pts.length - 1 && len[i] < x) i++; return pts[i - 1].clone().lerp(pts[i], Math.max(0, Math.min(1, (x - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1])))); };
    t.copy(d1); n.set(0, 0, 1); if (Math.abs(n.dot(t)) > 0.9) n.set(0, 1, 0); n.addScaledVector(t, -n.dot(t)).normalize();
    for (let j = 0; j <= NR; j++) {
      const k = NR - j, x = k < 5 ? L - TAIL[k][0] : j / (NR - 5) * (L - 0.05), c = at(x), nt = at(Math.min(L, x + 0.004)).sub(at(Math.max(0, x - 0.004))).normalize();
      q.setFromUnitVectors(t, nt); n.applyQuaternion(q); t.copy(nt); n.addScaledVector(t, -n.dot(t)).normalize(); b.crossVectors(t, n); const r = wide(x / L, L - x) * (k < 5 ? TAIL[k][1] : 1);
      for (let i = 0; i <= NS; i++) { const a = i / NS * 2 * PI, cn = Math.cos(a) * r, sn = Math.sin(a) * r, h = (j * (NS + 1) + i) * 3; P[h] = c.x + n.x * cn + b.x * sn; P[h + 1] = c.y + n.y * cn + b.y * sn; P[h + 2] = c.z + n.z * cn + b.z * sn; }
    }
    pa.needsUpdate = true; g.computeVertexNormals(); const A = na.array; for (let j = 0; j <= NR; j++) { const k = j * (NS + 1) * 3, l = k + NS * 3; for (let i = 0; i < 3; i++) A[k + i] = A[l + i] = (A[k + i] + A[l + i]) / 2; } na.needsUpdate = true;
    cuff.position.copy(end).addScaledVector(back, 0.05); cuff.quaternion.setFromUnitVectors(Z, back);
  };
}

/* ── 1인칭 화면 ──
   HIP 평소 자리 · ADS 조준할 때 옮기는 만큼 · ELB 팔꿈치 자리 [오른쪽, 왼쪽] · BACK 뒤로 밀림 · FLIP 들림
   SCALE 눈을 중심으로 줄인다. 보이는 크기는 같고 벽을 덜 뚫는다 */
const HIP = { rifle: [0.15, -0.145, -0.13], sniper: [0.15, -0.145, -0.13], pistol: [0.095, -0.105, -0.5] }, ADS = { rifle: [-0.15, 0.045, -0.02], sniper: [-0.15, 0.045, -0.02], pistol: [-0.095, 0.063, 0.02] };
const ELB = { long: [[0.31, -0.38, -0.17], [-0.1, -0.41, -0.42]], pistol: [[0.27, -0.37, -0.24], [-0.17, -0.35, -0.27]] }, BACK = { rifle: 0.032, pistol: 0.026, sniper: 0.072 }, FLIP = { rifle: 0.03, pistol: 0.14, sniper: 0.05 }, SCALE = 0.5;
export function makeView(camera, color) {
  const root = new THREE.Group(), S = gunMats(color), sleeves = [makeSleeve(root, S), makeSleeve(root, S)], K = {}; root.scale.setScalar(SCALE); camera.add(root);
  const toss = makeToss(root, S, true);
  let kind = null, runK = 0, moveK = 0, airK = 0, ph = 0, time = 0, air = 0, dip = 0, dipV = 0;
  function build(k) {
    const long = k !== 'pistol', gear = new THREE.Group(), G = makeGun(k, S), [a, b] = GRIP[k], axis = nrm(sub(a, b)), c = add(b, sub(a, b), 0.5), X = [1, 0, 0], fwd = nrm([0, axis[2], -axis[1]]), E = ELB[long ? 'long' : 'pistol'].map(e => sub(e, HIP[k])); root.add(gear); gear.add(G.g);
    const hand = (...q) => { const h = wrapHand(...q); h.o = new THREE.Mesh(h.geo, S.glove); gear.add(h.o); return h; };
    const r = hand('right', c, axis, X, fwd, 0.0345, long ? [0, -0.066, -0.334] : [0, -0.043, -0.05], E[0]);
    const l = long ? hand('under', [0, 0, FORE[k][0]], [0, 0, -1], X, [0, 1, 0], FORE[k][1] + 0.0125, null, E[1]) : hand('over', add(c, axis, -0.004), axis, X, fwd, 0.0595, null, E[1]);
    const m = k === 'rifle' ? hand('over', [0, -0.128, -0.421], nrm([0, 1, 0.14]), X, nrm([0, 0.14, -1]), 0.045, null, E[1]) : k === 'sniper' ? hand('over', [0, -0.112, -0.41], [0, 1, 0], X, [0, 0, -1], 0.045, null, E[1]) : hand('over', [0, -0.168, 0.043], axis, X, fwd, 0.036, null, E[1]);
    const muzzle = new THREE.Object3D(); muzzle.position.set(...G.muz); gear.add(muzzle); return { ...G, gear, r, l, m, muzzle, long };
  }
  /* q: rel 재장전 0~1 (0 이면 아님) · aim · kick · since 쏜 뒤 지난 시간 · run · ground · speed */
  function pose(q, dt) {
    const A = K[kind], long = A.long, go = (a, b, s) => a + (b - a) * Math.min(1, dt * s), { rel, aim } = q; time += dt;
    if (q.ground) { if (air > 0.25) dipV = -1.9; air = 0; } else air += dt;
    for (let r = dt; r > 1e-6; r -= 0.008) { const h = Math.min(r, 0.008); dipV += (-210 * dip - 21 * dipV) * h; dip += dipV * h; }
    const fast = ss(5, 6.5, q.speed); airK = go(airK, q.ground ? 0 : 1, 13); moveK = go(moveK, q.ground ? Math.min(1, q.speed / 4) : 0, 10); runK = go(runK, q.run && !rel && q.since > 0.35 ? 1 : 0, 10); if (q.ground) ph += q.speed * dt / mix(1.89, 2.18, fast);
    A.gear.visible = !q.nade;
    if (q.nade) { const s = Math.sin(ph * 2 * PI); toss.pose(q.nade.gt, q.nade.low, new V3(s * 0.009 * moveK, -Math.abs(s) * 0.01 * moveK + Math.sin(time * 1.7) * 0.002 + dip * 0.35 + 0.012 * airK, 0), q.nade.lever).forEach((a, i) => sleeves[i](...a)); return; }
    toss.hide();
    const sn = Math.sin(ph * 2 * PI), calm = 1 - 0.85 * aim, pos = v3(HIP[kind]).addScaledVector(v3(ADS[kind]), aim), rot = eul(0, 0.02 * (1 - aim), 0).slerp(eul(long ? -0.38 : -0.5, long ? 0.5 : 0.35, long ? 0.3 : 0.2), runK);
    pos.x += sn * 0.009 * moveK * calm; pos.y += (-Math.abs(sn) * mix(0.008, 0.016, fast) * moveK + Math.sin(time * 1.7) * 0.002 + dip * 0.35 + 0.012 * airK) * calm; pos.addScaledVector(new V3(long ? 0.07 : 0.03, long ? -0.05 : -0.09, long ? -0.02 : 0.06), runK);
    const low = rel ? ss(0.02, 0.16, rel) * (1 - ss(0.84, 1, rel)) : 0; rot.multiply(eul(FLIP[kind] * q.kick + 0.1 * low, 0.06 * low, (long ? -0.2 : -0.28) * low)); pos.add(new V3(0, 0, BACK[kind] * q.kick).applyQuaternion(rot)); pos.x -= 0.02 * low; pos.y += 0.02 * low;
    A.gear.position.copy(pos); A.gear.quaternion.copy(rot); const inv = rot.clone().invert(), W = v => v.clone().applyQuaternion(rot).add(pos), Lo = v => v.clone().sub(pos).applyQuaternion(inv);
    /* free: 손이 총에서 떨어진 정도. 떨어지면 팔꿈치가 제자리 쪽으로 돌아온다 */
    const arm = (i, h, w, free) => {
      const ww = W(w), e = W(w.clone().addScaledVector(h.back, LA));
      if (free > 0) { const f = v3(ELB[long ? 'long' : 'pistol'][i]).add(new V3(-0.02, -0.12, 0.1)).sub(ww).normalize().multiplyScalar(LA).add(ww); e.lerp(f, free).sub(ww).normalize().multiplyScalar(LA).add(ww); }
      h.o.visible = true; h.o.position.copy(w); h.o.quaternion.identity().slerp(new Quat().setFromUnitVectors(h.back, Lo(e).sub(w).normalize()), free);
      sleeves[i](e.clone().add(new V3(i ? -0.13 : 0.13, -0.5, 0.85).normalize().multiplyScalar(0.28)), e, ww);
    };
    /* 재장전: 왼손이 탄창을 빼서 새것으로 갈아 끼운다 */
    const reach = rel ? ss(0, 0.13, rel) * (1 - ss(0.82, 0.97, rel)) : 0, out = rel ? ss(0.17, 0.35, rel) * (1 - ss(0.54, 0.74, rel)) : 0, seat = rel ? Math.sin(PI * ss(0.73, 0.82, rel)) : 0, arc = Math.sin(PI * reach);
    const h = reach > 0.5 ? A.m : A.l, w = A.l.w.clone().lerp(A.m.w, reach).addScaledVector(new V3(long ? -0.13 : -0.12, long ? -0.32 : -0.28, long ? 0.12 : 0.1), out).addScaledVector(new V3(-0.05, -0.045, 0), arc * (1 - out)); w.y += 0.006 * seat;
    A.l.o.visible = A.m.o.visible = false; arm(1, h, w, Math.max(out, arc * 0.8));
    A.mag.visible = !(rel > 0.42 && rel < 0.47); A.mag.position.copy(A.home); A.mag.quaternion.copy(A.turn);
    if (out > 0) { A.mag.position.sub(A.m.w).applyQuaternion(A.m.o.quaternion).add(w); A.mag.quaternion.premultiply(A.m.o.quaternion); } else A.mag.position.y += 0.006 * seat;
    /* 저격총: 쏘고 나서 노리쇠를 당긴다 */
    const b = kind === 'sniper' && !rel ? Math.max(0, Math.min(1, (q.since - 0.22) / 0.74)) : 0, bw = ss(0, 0.2, b) * (1 - ss(0.8, 1, b)), lift = ss(0.2, 0.32, b) * (1 - ss(0.68, 0.8, b)), pull = ss(0.34, 0.48, b) * (1 - ss(0.52, 0.66, b)), wr = A.r.w.clone();
    if (kind === 'sniper') { A.bolt.rotation.z = 0.95 * lift; A.bolt.position.z = -0.25 + 0.075 * pull; wr.addScaledVector(new V3(0.062 + 0.004 * lift, 0.088 + 0.035 * lift, 0.035 + 0.075 * pull), bw); }
    arm(0, A.r, wr, bw * 0.6);
  }
  return {
    root, pose, get muzzle() { return K[kind].muzzle; },
    /* 총마다 처음 고를 때 한 번만 빚는다 */
    use(k) { if (!K[k]) K[k] = build(k); kind = k; for (const n in K) K[n].gear.visible = n === k; },
    paint(c) { S.team.color.set(c); S.paint.color.set(c); },
  };
}