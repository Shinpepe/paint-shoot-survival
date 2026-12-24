import * as THREE from 'three';
import { wrapHand } from './arms.js';
import { ss } from './shape.js';
/* 1인칭과 3인칭이 함께 쓴다. gt 몸짓의 때: 0.6 들고 있기 · 1.32 핀 뽑힘 · 1.95 던질 자세 · 2.6 손을 떠남 */
const V3 = THREE.Vector3, Quat = THREE.Quaternion, PI = Math.PI, v3 = a => new V3(a[0], a[1], a[2]), ar = v => [v.x, v.y, v.z], UA = 0.285, LA = 0.265;
/* n: 0 총 · 1 수류탄 들기 · 2 당기기 · 3 낮게 당기기 · 4 던지기 · 5 낮게 던지기 */
export function nadeClock(gt, n, dt) { return n === 1 ? (gt > 0.6 ? 0.6 : Math.min(0.6, gt + dt * 1.5)) : n < 4 ? Math.min(1.95, Math.max(0.75, gt) + dt * 2.2) : Math.min(3.1, Math.max(2.3, gt) + dt * 1.4); }
const cocked = t => ss(1.5, 1.85, t) * (1 - ss(2.46, 2.58, t)), extra = t => ss(2.3, 2.45, t) * (1 - ss(2.47, 2.58, t)), thrown = t => ss(2.46, 2.63, t) * (1 - ss(2.78, 3.1, t));
/* 던질 때 상체: 비틀기와 젖히기 */
export function tossBody(t, low) { const c = cocked(t), x = extra(t), h = thrown(t); return { tw: -0.5 * c - 0.15 * x + 0.14 * h, ln: low ? -0.14 * c - 0.12 * x + 0.03 * h : 0.05 * c + 0.05 * x - 0.22 * h }; }

/* ── 수류탄 모양 ── */
const RING = new V3(-0.034, 0.06, 0); let G = null;
function geos() {
  if (G) return G; const HB = 0.041, nu = 48, nv = 32, P = [], I = [], bump = (x, w) => { const d = (x - Math.round(x)) / w; return Math.exp(-d * d); };
  for (let j = 0; j <= nv; j++) {
    const y = -HB * Math.cos(j / nv * PI), rim = Math.abs(y) >= HB * 0.9999 ? 0.014 : 0.0315 * Math.pow(1 - (y / HB) ** 2, 0.34);
    for (let i = 0; i <= nu; i++) { const a = i / nu * 2 * PI, d = Math.max(bump(i / nu * 8, 0.085), bump(y / HB * 2.1 + 0.5, 0.1)) * ss(HB, HB * 0.72, Math.abs(y)), r = j === 0 || j === nv ? 0 : rim - 0.0024 * d; P.push(Math.cos(a) * r, y, Math.sin(a) * r); if (i < nu && j < nv) { const k = j * (nu + 1) + i, l = k + nu + 1; I.push(k, l, k + 1, k + 1, l, l + 1); } }
  }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); body.setIndex(I); body.computeVertexNormals();
  const cyl = (a, b, h, y) => new THREE.CylinderGeometry(a, b, h, 24).translate(0, y, 0), hv = (t, r, x) => wrapHand(t, [0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, -1], r, null, [x, -0.004, 0.6]);
  return G = {
    parts: [['paint', body], ['dark', cyl(0.0165, 0.019, 0.005, 0.0395)], ['steel', cyl(0.0125, 0.0145, 0.012, 0.047)], ['dark', cyl(0.0115, 0.0125, 0.013, 0.0585)], ['dark', cyl(0.0085, 0.0115, 0.005, 0.067)]],
    lever: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.006, 0.0715], [0.009, 0.0715], [0.021, 0.066], [0.029, 0.052], [0.034, 0.032], [0.0355, 0.008], [0.0352, -0.016], [0.032, -0.034]].map(p => new V3(p[0], p[1], 0))), 24, 0.0032, 8).scale(1, 1, 1.9),
    ring: new THREE.TorusGeometry(0.0145, 0.0018, 8, 28), pin: new THREE.CylinderGeometry(0.0014, 0.0014, 0.034, 8).rotateZ(PI / 2).translate(0.03, 0, 0),
    hands: { ball: hv('right', 0.045, 0.06), fist: hv('right', 0.021, 0.036), open: hv('open', 0.045, 0.06) },
  };
}
const mesh = (g, m, p) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const pinRing = (p, S) => { const g = new THREE.Group(), K = geos(); mesh(K.ring, S.gold, g); mesh(K.pin, S.steel, g); p.add(g); return g; };
export function makeNade(S) {
  const g = new THREE.Group(), K = geos(); if (!S.gold) S.gold = new THREE.MeshStandardMaterial({ color: 0xf2bf3c, roughness: 0.3, metalness: 0.5 });
  for (const [k, geo] of K.parts) mesh(geo, S[k], g); const lever = mesh(K.lever, S.steel, g), pin = pinRing(g, S); pin.position.copy(RING); return { g, lever, pin };
}

/* ── 몸짓 ── [때, 손목 자리, 손등 쪽, 팔꿈치 쪽]. rl 은 낮게 던지기 */
const BODY = {
  sr: [0.176, 1.34, 0], sl: [-0.176, 1.34, 0],
  r: [[0, 0.17, 1.05, -0.22, 1, 0.3, 0, 0.6, -0.8, 0.3], [0.3, 0.14, 1.19, -0.28, 1, 0.35, 0.05, 0.6, -0.8, 0.3], [0.9, 0.14, 1.19, -0.28, 1, 0.35, 0.05, 0.6, -0.8, 0.3], [1.15, 0.08, 1.25, -0.3, 1, 0.3, 0.1, 0.7, -0.7, 0.2], [1.5, 0.08, 1.25, -0.3, 1, 0.3, 0.1, 0.7, -0.7, 0.2], [1.85, 0.4, 1.58, 0.03, 0.6, 0, 0.8, 0.9, -0.45, 0.25], [2.3, 0.4, 1.58, 0.03, 0.6, 0, 0.8, 0.9, -0.45, 0.25], [2.45, 0.39, 1.63, 0.13, 0.25, -0.15, 1, 0.8, -0.55, 0.1], [2.6, 0.29, 1.66, -0.3, 0.08, 1, 0.25, 0.35, -0.92, -0.05], [2.78, 0.25, 1.19, -0.42, 0.05, 0.9, -0.35, 0.35, -0.92, 0.1], [3.15, 0.17, 1.05, -0.22, 1, 0.3, 0, 0.6, -0.8, 0.3]],
  l: [[0, -0.17, 1.05, -0.22, -0.8, 0.5, 0, -0.6, -0.8, 0.3], [0.3, -0.12, 1.13, -0.28, -0.7, 0.65, 0, -0.6, -0.8, 0.3], [0.9, -0.12, 1.13, -0.28, -0.7, 0.65, 0, -0.6, -0.8, 0.3], [1.85, -0.19, 1.39, -0.45, -0.4, 0.9, 0, -0.7, -0.7, 0.1], [2.3, -0.19, 1.39, -0.45, -0.4, 0.9, 0, -0.7, -0.7, 0.1], [2.6, -0.29, 1.1, -0.06, -0.9, 0.3, 0, -0.7, -0.3, 0.6], [3.15, -0.17, 1.05, -0.22, -0.8, 0.5, 0, -0.6, -0.8, 0.3]],
};
BODY.rl = [...BODY.r.slice(0, 5), [1.85, 0.32, 0.96, 0.2, 0.8, -0.2, 0.6, 0.6, -0.2, 1], [2.3, 0.32, 0.96, 0.2, 0.8, -0.2, 0.6, 0.6, -0.2, 1], [2.45, 0.33, 0.98, 0.3, 0.75, -0.3, 0.6, 0.6, -0.2, 1], [2.6, 0.25, 1.07, -0.41, 0.5, -0.75, 0.35, 0.6, -0.6, 0.4], [2.78, 0.21, 1.34, -0.42, 0.6, -0.4, -0.6, 0.6, -0.75, 0.1], BODY.r[10]];
const EYES = {
  first: true, sr: [0.19, -0.29, 0.04], sl: [-0.19, -0.29, 0.04],
  r: [[0, 0.2, -0.5, -0.2, 1, 0.3, 0, 0.6, -0.8, 0.2], [0.3, 0.15, -0.18, -0.38, 1, 0.35, 0.05, 0.6, -0.8, 0.2], [0.9, 0.15, -0.18, -0.38, 1, 0.35, 0.05, 0.6, -0.8, 0.2], [1.15, 0.085, -0.145, -0.36, 1, 0.3, 0.1, 0.7, -0.7, 0.2], [1.5, 0.085, -0.145, -0.36, 1, 0.3, 0.1, 0.7, -0.7, 0.2], [1.85, 0.24, -0.05, -0.31, 0.8, 0.1, 0.6, 0.75, -0.65, 0.1], [2.3, 0.24, -0.05, -0.31, 0.8, 0.1, 0.6, 0.75, -0.65, 0.1], [2.45, 0.28, 0.06, -0.08, 0.3, -0.1, 1, 0.6, -0.75, 0.1], [2.6, 0.18, 0.04, -0.47, 0.08, 1, 0.2, 0.25, -0.95, 0.05], [2.78, 0.16, -0.2, -0.48, 0.05, 0.95, -0.3, 0.25, -0.95, 0.1], [3.15, 0.18, -0.56, -0.22, 0.5, 0.8, 0, 0.5, -0.85, 0.2]],
  l: [[0, -0.2, -0.5, -0.2, -0.8, 0.5, 0, -0.6, -0.8, 0.1], [0.3, -0.18, -0.3, -0.35, -0.7, 0.65, 0, -0.6, -0.8, 0.1], [0.9, -0.18, -0.3, -0.35, -0.7, 0.65, 0, -0.6, -0.8, 0.1], [1.85, -0.18, -0.18, -0.45, -0.4, 0.9, 0, -0.7, -0.7, 0.1], [2.3, -0.18, -0.18, -0.45, -0.4, 0.9, 0, -0.7, -0.7, 0.1], [2.6, -0.24, -0.34, -0.2, -0.85, 0.5, 0, -0.7, -0.5, 0.4], [3.15, -0.2, -0.55, -0.2, -0.8, 0.5, 0, -0.6, -0.8, 0.1]],
};
EYES.rl = [...EYES.r.slice(0, 5), [1.85, 0.25, -0.27, -0.35, 0.95, 0.1, 0.3, 0.7, -0.6, 0.4], [2.3, 0.25, -0.27, -0.35, 0.95, 0.1, 0.3, 0.7, -0.6, 0.4], [2.45, 0.29, -0.42, -0.16, 0.8, -0.3, 0.6, 0.7, -0.4, 0.6], [2.6, 0.18, -0.24, -0.47, 0.6, -0.7, 0.3, 0.6, -0.7, 0.2], [2.78, 0.15, -0.07, -0.47, 0.7, -0.4, -0.5, 0.6, -0.75, 0.1], EYES.r[10]];
function sample(R, t) {
  let i = 0; while (i < R.length - 2 && t > R[i + 1][0]) i++; const a = R[i], b = R[i + 1], h = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / h)), u2 = u * u, u3 = u2 * u, same = (p, q) => p[1] === q[1] && p[2] === q[2] && p[3] === q[3];
  const tan = k => (k <= 0 || k >= R.length - 1 || same(R[k], R[k + 1]) || same(R[k], R[k - 1])) ? null : [R[k - 1], R[k + 1]], ta = tan(i), tb = tan(i + 1), sl = (q, j) => q ? (q[1][j] - q[0][j]) / (q[1][0] - q[0][0]) : 0, o = [];
  for (let j = 1; j < 10; j++) o.push((2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * h * sl(ta, j) + (-2 * u3 + 3 * u2) * b[j] + (u3 - u2) * h * sl(tb, j));
  return { p: o.slice(0, 3), b: new V3(o[3], o[4], o[5]), e: o.slice(6) };
}
function elbow(s, w, pole) {
  const d = w.clone().sub(s), L = Math.max(0.06, Math.min(d.length(), (UA + LA) * 0.985)), x = (UA * UA - LA * LA + L * L) / (2 * L), y = Math.sqrt(Math.max(0, UA * UA - x * x)); d.normalize();
  const o = v3(pole); o.addScaledVector(d, -o.dot(d)).normalize(); return s.clone().addScaledVector(d, x).addScaledVector(o, y);
}
const _m = new THREE.Matrix4();
/* first: 1인칭이면 true. pose 는 팔 두 개의 [어깨, 팔꿈치, 손목]을 돌려준다 */
export function makeToss(parent, S, first) {
  const K = geos(), Q = first ? EYES : BODY, root = new THREE.Group(), nade = makeNade(S), hold = new THREE.Group(), ring = new THREE.Group(), hands = { r: {}, l: {} }; parent.add(root); root.add(hold, ring); hold.add(nade.g); pinRing(ring, S).rotation.y = PI; root.visible = false;
  for (const s of ['r', 'l']) for (const n in K.hands) { const o = new THREE.Group(), i = new THREE.Group(); if (s === 'l') i.scale.x = -1; o.add(i); root.add(o); mesh(K.hands[n].geo, S.glove, i); hands[s][n] = o; }
  const place = (o, n, w, e, b, left) => {
    const z = e.clone().sub(w).normalize(), x = b.clone().multiplyScalar(left ? -1 : 1); x.addScaledVector(z, -x.dot(z)).normalize(); const q = new Quat().setFromRotationMatrix(_m.makeBasis(x, new V3().crossVectors(z, x), z)), c = K.hands[n].w.clone(); if (left) c.x *= -1;
    o.quaternion.copy(q); o.position.copy(w); return { q, c: w.clone().sub(c.applyQuaternion(q)) };
  };
  if (first) root.traverse(o => { o.castShadow = o.receiveShadow = false; });
  return {
    root, hide() { root.visible = false; },
    pose(t, low, sway, lever = true) {
      root.visible = true; for (const s in hands) for (const n in hands[s]) hands[s][n].visible = false;
      const c = cocked(t), x = extra(t), h = thrown(t), sr = v3(Q.sr), sl = v3(Q.sl); if (Q.first) { sr.z += 0.05 * c + 0.05 * x - 0.17 * h; sr.y += 0.03 * h; sl.z += -0.05 * c + 0.08 * h; }
      const a = sample(low ? Q.rl : Q.r, t), wr = v3(a.p).add(sway), er = elbow(sr, wr, a.e); wr.sub(er).setLength(LA).add(er); const rn = t < 2.6 ? 'ball' : t < 2.95 ? 'open' : 'fist'; hands.r[rn].visible = true; place(hands.r[rn], rn, wr, er, a.b, false);
      hold.visible = t < 2.6; hold.position.copy(place(hold, 'ball', wr, er, a.b, false).c); nade.pin.visible = t < 1.32; nade.lever.visible = lever;
      /* 왼손이 핀을 잡아 뽑는다 */
      const b = sample(Q.l, t), w = ss(0.88, 1.15, t) * (1 - ss(1.5, 1.85, t)), home = v3(b.p).add(sway), wl = home.clone(), back = b.b.clone().lerp(new V3(-0.35, 0.85, 0.4), w), ln = t < 0.3 || t > 1.8 ? 'open' : 'fist', lo = hands.l[ln]; let el = elbow(sl, wl, b.e), lp = place(lo, ln, wl, el, back, true);
      if (w > 0) { const goal = RING.clone().applyQuaternion(hold.quaternion).add(hold.position).addScaledVector(new V3(-0.12, -0.04, 0.06), ss(1.31, 1.46, t)); for (let i = 0; i < 4; i++) { const to = goal.clone().add(wl).sub(lp.c); wl.copy(home).lerp(to, w); el = elbow(sl, wl, b.e); wl.sub(el).setLength(LA).add(el); lp = place(lo, ln, wl, el, back, true); } }
      lo.visible = true; ring.visible = t >= 1.32 && t < 1.72; ring.position.copy(lp.c); ring.quaternion.copy(lp.q); return [[sr, er, wr], [sl, el, wl]];
    },
  };
}