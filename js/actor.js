import * as THREE from 'three';
import { GUNS } from './gun.js';
import { makeGun, gunMats, wrapHand, GRIP, FORE } from './arms.js';
import { bodyParts, bodyAt, boneInverses, B, LINKS, HIP, CH, SY, HEADY, HX, TR, TL, SL, ANK, UA, LA, HS } from './body.js';
import { ss, mix } from './shape.js';
import { groundAt } from './solids.js';
import { makeToss, nadeClock, tossBody } from './toss.js';
/* 상체를 숙이는 정도(rad): walk 걷기 · back 뒤로 걷기 · run 달리기 · crouch 앉기 */
export const LEAN = { walk: 0.13, back: 0.05, run: 0.3, crouch: 0.6 };
/* 캐릭터: 원점 = 발바닥, 앞 = −z. root → 다리 뼈들 · lean → up(머리 · 팔 · 총) */
const V3 = THREE.Vector3, Quat = THREE.Quaternion, PI = Math.PI, v3 = a => new V3(a[0], a[1], a[2]), ar = v => [v.x, v.y, v.z], eul = (x, y, z) => new Quat().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const ry = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
/* 두 마디 관절: 어깨 s 와 손 w 사이에서 pole 쪽으로 굽는 팔꿈치 자리 */
function bend(s, w, pole, a, b) {
  const d = sub(w, s), L = Math.max(0.06, Math.min(Math.hypot(...d), (a + b) * 0.985)), n = nrm(d), x = (a * a - b * b + L * L) / (2 * L), y = Math.sqrt(Math.max(0, a * a - x * x)), k = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
  return add(add(s, n, x), nrm(add(pole, n, -k)), y);
}
function tag(name) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'), font = s => { g.font = `700 ${s}px system-ui,"Malgun Gothic",sans-serif`; };
  /* 긴 이름은 이름표 안에 다 들어가도록 글자를 줄인다 */
  font(34); const w = g.measureText(name).width; if (w > 236) font(Math.floor(34 * 236 / w));
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(name, 128, 32); g.fillStyle = '#fff'; g.fillText(name, 128, 32);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(0.9, 0.225, 1); return s;
}

/* ── 총과 손 한 벌 ── BASE 조준할 때 총 자리 · REST 쓰러져 가슴에 얹은 자리 · POLE0·POLE1 들고 있을 때와 누웠을 때 팔꿈치가 향하는 쪽 */
const SHO = [[0.176, SY, 0], [-0.176, SY, 0]], WR = 0.09, BASE = { rifle: [0.098, 1.45, -0.07], sniper: [0.098, 1.45, -0.07], pistol: [0, 1.525, -0.49] }, SIGHT = { rifle: 0.1, sniper: 0.1, pistol: 0.042 };
const BACK = { rifle: 0.02, pistol: 0.016, sniper: 0.045 }, FLIP = { rifle: 0.03, pistol: 0.14, sniper: 0.05 };
const POLE0 = { long: [[0.75, -0.62, 0.12], [-0.35, -0.92, 0.05]], pistol: [[0.75, -0.62, 0.12], [-0.6, -0.78, 0.1]] }, POLE1 = { long: [[0.9, -0.45, 0.45], [-1, -0.55, 0.35]], pistol: [[1, -0.5, 0.35], [-1, -0.5, 0.35]] };
const up0 = nrm([0.37, 0.93, 0]), back0 = nrm([0.93, -0.37, 0]), REST = { long: { p: new V3(0.42, 1.092, -0.222), q: new Quat().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(0, 0, -1), v3(up0), v3(back0))) }, pistol: { p: new V3(0, 1.2, -0.33), q: eul(-1.22, 0, 0) } };
const kits = {}, PTS = []; for (const x of [-0.018, 0.018]) for (const [y, z] of [[-0.108, 0.01], [-0.06, 0.01], [-0.012, 0.01], [-0.108, -0.05], [-0.012, -0.06], [-0.05, -0.12], [0.015, -0.16], [-0.055, -0.2]]) PTS.push(new V3(x, y, z));
/* 총마다 처음 쓸 때 한 번만 빚는다 */
function kitFor(kind) {
  if (kits[kind]) return kits[kind];
  const long = kind !== 'pistol', k = long ? 'long' : 'pistol', T = gunMats(0xffffff), names = new Map(Object.entries(T).map(([n, m]) => [m, n])), gun = makeGun(kind, T), [a, b] = GRIP[kind], axis = nrm(sub(a, b)), c = add(b, sub(a, b), 0.5), X = [1, 0, 0], fwd = nrm([0, axis[2], -axis[1]]);
  const BASEDEG = { under: [-104, 0.002, 0.015], over: [196, -0.012, 0.014], right: [-18, -0.004, 0.015] };
  const hand = (type, c, a, u, v, rho, trigger, s, pole) => {
    const [deg, h, r] = BASEDEG[type], t = deg * PI / 180, base = [0, 1, 2].map(i => c[i] + a[i] * h + (u[i] * Math.cos(t) + v[i] * Math.sin(t)) * (rho + r)); let e = add(base, [0, -0.2, 0.2]);
    for (let i = 0; i < 10; i++) e = bend(s, add(base, nrm(sub(e, base)), WR), pole, UA, LA);
    const H = wrapHand(type, c, a, u, v, rho, trigger, e), p = H.geo.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    /* 손가락은 총에 붙어 있고, 손목 쪽만 돌아간다 */
    for (let i = 0; i < n; i++) { const f = ss(0.05, 0.75, (p.getX(i) * H.back.x + p.getY(i) * H.back.y + p.getZ(i) * H.back.z + WR) / WR); si[i * 4 + 1] = 1; sw[i * 4] = 1 - f; sw[i * 4 + 1] = f; }
    H.geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); H.geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); H.base = v3(base); return H;
  };
  const pair = (sh, P) => [hand('right', c, axis, X, fwd, 0.0345, long ? [0, -0.066, -0.334] : [0, -0.043, -0.05], sh[0], P[0]), long ? hand('under', [0, 0, FORE[kind][0]], [0, 0, -1], X, [0, 1, 0], FORE[kind][1] + 0.0125, null, sh[1], P[1]) : hand('over', add(c, axis, -0.004), axis, X, fwd, 0.0595, null, sh[1], P[1])];
  const sh = SHO.map(s => sub(ry(s, long ? -0.7 : 0), BASE[kind])), R = REST[k], iq = R.q.clone().invert(), hold = pair(sh, POLE0[k]), laid = pair(SHO.map(s => ar(v3(s).sub(R.p).applyQuaternion(iq))), POLE1[k].map(p => ar(v3(p).applyQuaternion(iq))));
  const m = kind === 'rifle' ? ['over', [0, -0.128, -0.421], nrm([0, 1, 0.14]), X, nrm([0, 0.14, -1]), 0.045] : kind === 'sniper' ? ['over', [0, -0.112, -0.41], [0, 1, 0], X, [0, 0, -1], 0.045] : ['over', [0, -0.168, 0.043], axis, X, fwd, 0.036];
  return kits[kind] = { gun, names, hold, laid, m: hand(...m, null, sh[1], POLE0[k][1]) };
}
/* 모양은 같이 쓰고 재질만 바꿔 끼운다 */
function dup(o, S, names) { const c = o.isMesh ? new THREE.Mesh(o.geometry, S[names.get(o.material)] || o.material) : new THREE.Group(); c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.castShadow = c.receiveShadow = o.isMesh && c.material !== S.clear; for (const k of o.children) c.add(dup(k, S, names)); return c; }
function wear(H, S, parent) {
  const o = new THREE.SkinnedMesh(H.geo, S.glove), a = new THREE.Bone(), b = new THREE.Bone(); b.position.copy(H.back).multiplyScalar(-WR); o.add(a, b); o.updateMatrixWorld(true); o.bind(new THREE.Skeleton([a, b])); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; parent.add(o); return { H, o, b };
}

export function makeActor(color, name, kind = 'rifle') {
  const P = bodyParts(), Kt = kitFor(kind), S = gunMats(color), M = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), root = new THREE.Group(), lean = new THREE.Group(), up = new THREE.Group(), gear = new THREE.Group(), bones = Array.from({ length: B.all }, () => new THREE.Bone());
  Object.assign(S, { helm: M(color, 0.4), pants: M(0x5b6a92, 0.9), rig: M(0x3d4866, 0.85), shoe: M(0xfffaf0, 0.65), skin: M(0xf8cfac, 0.62) }); S.lens.roughness = 0.5; S.lens.envMapIntensity = 0.3;
  root.rotation.order = 'YXZ'; root.add(lean); lean.add(up); up.position.y = -CH; up.add(gear); bones.forEach((b, i) => { (i === B.head || i === B.neck || i >= B.armR ? up : root).add(b); });
  const sk = new THREE.Skeleton(bones, boneInverses()); for (const k in P) { const o = new THREE.SkinnedMesh(P[k], S[k]); o.castShadow = k !== 'clear'; o.receiveShadow = true; o.frustumCulled = false; root.add(o); o.bind(sk, new THREE.Matrix4()); }
  const gun = dup(Kt.gun.g, S, Kt.names); gear.add(gun);
  const A = { root, lean, up, gear, bones, sk, S, kind, Kt, mag: gun.children[0], bolt: gun.children[1], hold: Kt.hold.map(h => wear(h, S, gear)), laid: Kt.laid.map(h => wear(h, S, gear)), m: wear(Kt.m, S, gear), tag: null,
    x: null, z: 0, v: 0, vx: 0, vz: 0, dx: 0, dz: -1, move: 0, run: 0, carry: 0, sit: 0, air: 0, fly: 0, dip: 0, dipV: 0, aim: 0, ph: 0, hy: 0, tw: kind === 'pistol' ? 0 : -0.7, tw0: 0, ln: 0, roll: 0, push: 0, kick: 0, since: 9, rel: 0, ik: 0, el: [null, null], time: Math.random() * 6 };
  Object.assign(A, { toss: makeToss(up, S, false), n: 0, gt: 0 });
  if (name) { A.tag = tag(name); root.add(A.tag); }
  return A;
}
/* 쐈다: 총이 밀리고, 저격총은 노리쇠를 당긴다 */
export function actorShot(A) { A.kick = 1; A.since = 0; }

/* ── 쓰러지는 몸짓 ── body: 때, 골반 높이, 골반 앞뒤, 골반 기울기, 가슴 기울기, 고개 · foot: 때, 앞뒤, 발목 높이, 발끝 */
const FALL = {
  body: [[0, 0.882, 0.01, 0, 0, 0], [0.12, 0.86, 0.04, 0.05, 0.2, 0.25], [0.4, 0.6, 0.2, 0.05, -0.15, -0.1], [0.64, 0.2, 0.4, 0.35, 0.15, -0.35], [0.95, 0.18, 0.5, 1.32, 1.42, 0.1], [1.08, 0.2, 0.5, 1.28, 1.38, 0.2], [1.26, 0.18, 0.5, 1.32, 1.45, 0.35]],
  foot: [[[0, -0.08, 0.154, 0], [0.4, -0.1, 0.154, 0], [0.65, -0.25, 0.2, 0.5], [0.86, -0.2, 0.34, 0.9], [1.12, -0.19, 0.125, 1.1]], [[0, 0.1, 0.154, 0], [0.4, 0.02, 0.154, -0.1], [0.65, -0.06, 0.16, 0.1], [0.9, -0.02, 0.26, 0.3], [1.14, -0.04, 0.154, 0]]],
};
function curve(R, t) {
  let i = 0; while (i < R.length - 2 && t > R[i + 1][0]) i++; const a = R[i], b = R[i + 1], h = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / h)), u2 = u * u, u3 = u2 * u, o = [];
  const tan = (k, j) => { if (k <= 0 || k >= R.length - 1) return 0; const p = (R[k][j] - R[k - 1][j]) / (R[k][0] - R[k - 1][0]), q = (R[k + 1][j] - R[k][j]) / (R[k + 1][0] - R[k][0]); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
  for (let j = 1; j < a.length; j++) o.push((2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * h * tan(i, j) + (-2 * u3 + 3 * u2) * b[j] + (u3 - u2) * h * tan(i + 1, j));
  return o;
}
/* ── 발 ── foot 뒤꿈치부터 딛기 · footB 뒤로 걸을 때 앞꿈치부터 딛기. 땅에 닿은 동안은 바닥과 함께 뒤로 간다 */
function foot(p, h, lift, duty) {
  p = (p % 1 + 1) % 1; if (p < duty) { const u = p / duty, k = ss(0.66, 1, u); return { z: mix(-h, h, u), y: 0.055 * k, r: 0.24 * (1 - ss(0, 0.18, u)) - 0.55 * k }; }
  const u = (p - duty) / (1 - duty), s = u * u * (3 - 2 * u); return { z: mix(h, -h, s), y: 0.055 * (1 - u) + lift * Math.sin(PI * Math.min(1, u * 1.08)) * (1 - 0.25 * u), r: mix(-0.65, 0.24, ss(0.05, 0.85, u)) };
}
function footB(p, lift, duty) {
  p = (p % 1 + 1) % 1; if (p < duty) { const u = p / duty, a = 1 - ss(0, 0.3, u); return { y: 0.05 * a, r: -0.45 * a + 0.16 * ss(0.75, 1, u) }; }
  const u = (p - duty) / (1 - duty); return { y: 0.05 * u + lift * 0.8 * Math.sin(PI * u), r: mix(0.16, -0.45, ss(0.1, 0.9, u)) };
}
/* 뼈 열 개를 s → e → end 로 휘는 선 위에 늘어놓는다 */
const PT = Array.from({ length: 20 }, () => new V3()), LN = new Float32Array(20), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _n = new V3(), _t = new V3(), _q = new Quat(), _m = new THREE.Matrix4();
function along(x, out) { let i = 1; while (i < 19 && LN[i] < x) i++; return out.lerpVectors(PT[i - 1], PT[i], Math.max(0, Math.min(1, (x - LN[i - 1]) / Math.max(1e-6, LN[i] - LN[i - 1])))); }
function setLimb(bones, first, s, e, end, round) {
  const l1 = e.distanceTo(s), l2 = e.distanceTo(end), p1 = _a.lerpVectors(e, s, Math.min(round / l1, 0.45)), p2 = _b.lerpVectors(e, end, Math.min(round / l2, 0.45)); let n = 0;
  for (let i = 0; i < 5; i++) PT[n++].lerpVectors(s, p1, i / 5); for (let i = 0; i < 10; i++) { const u = i / 9, v = 1 - u; PT[n++].copy(p1).multiplyScalar(v * v).addScaledVector(e, 2 * v * u).addScaledVector(p2, u * u); } for (let i = 1; i <= 5; i++) PT[n++].lerpVectors(p2, end, i / 5);
  for (let i = 1; i < 20; i++) LN[i] = LN[i - 1] + PT[i].distanceTo(PT[i - 1]);
  const L = LN[19]; _t.copy(e).sub(s).normalize(); _n.set(0, 0, 1); if (Math.abs(_t.z) > 0.9) _n.set(0, 1, 0); _n.addScaledVector(_t, -_n.dot(_t)).normalize();
  for (let k = 0; k < LINKS; k++) {
    const x = L * k / (LINKS - 1), b = bones[first + k]; along(Math.min(L, x + 0.012), _c).sub(along(Math.max(0, x - 0.012), _d)).normalize(); _n.applyQuaternion(_q.setFromUnitVectors(_t, _c)); _t.copy(_c); _n.addScaledVector(_t, -_n.dot(_t)).normalize();
    along(x, b.position); b.quaternion.setFromRotationMatrix(_m.makeBasis(_n, _d.crossVectors(_t, _n), _t));
  }
}

/* S: { x, y, z, yaw, pitch, crouch, ground, run, aim, rel 재장전 0~1, down 남은 탈락 시간, safe 무적, low 총 내리기 0~1, cheer 총 치켜들기 0~1, look [끄덕임, 좌우] }. 발이 땅에 닿는 순간 true */
export function poseActor(A, S, dt) {
  const go = (a, b, s) => a + (b - a) * Math.min(1, dt * s), long = A.kind !== 'pistol', bn = A.bones, t = S.down > 0 ? 3 - S.down : -1, F = t >= 0 ? curve(FALL.body, t) : null, fw = F ? ss(0, 0.16, t) : 0; A.time += dt;
  /* 움직임: 지난번 자리와 견줘서 몸 기준 방향과 빠르기를 구한다 */
  const wx = A.x === null ? 0 : S.x - A.x - (S.mx || 0), wz = A.x === null ? 0 : S.z - A.z - (S.mz || 0), dist = Math.hypot(wx, wz), ok = dist < 2 && dt > 0 && !F, cy = Math.cos(S.yaw), sy = Math.sin(S.yaw); A.x = S.x; A.z = S.z;
  A.vx = go(A.vx, ok ? (wx * cy - wz * sy) / dt : 0, 12); A.vz = go(A.vz, ok ? (wx * sy + wz * cy) / dt : 0, 12); A.v = Math.hypot(A.vx, A.vz);
  A.move = go(A.move, S.ground && !F ? Math.min(1, A.v / 1.6) : 0, 12); if (A.v > 0.3) { const s = A.move < 0.15 ? 60 : 12; A.dx = go(A.dx, A.vx / A.v, s); A.dz = go(A.dz, A.vz / A.v, s); }
  /* 재장전은 시작만 받고, 그 뒤는 여기서 부드럽게 이어 간다 */
  A.rel = !F && S.rel > 0 ? (A.rel ? Math.min(0.999, A.rel + dt / GUNS[A.kind].reload) : S.rel) : 0; A.since += dt; A.kick *= Math.exp(-dt * (A.kind === 'sniper' ? 8 : 16));
  const nk = F ? 0 : S.nade || 0; A.gt = nk ? nadeClock(A.n ? A.gt : 0, nk, dt) : 0; A.n = nk; const under = nk === 3 || nk === 5, tb = nk ? tossBody(A.gt, under) : null;
  const low = S.low || 0, cheer = S.cheer || 0, rel = A.rel, dx = A.dx, dz = A.dz; A.run = go(A.run, S.run && !F ? 1 : 0, 9); A.carry = go(A.carry, S.run && !F && !rel && A.since > 0.35 ? 1 : 0, 9); A.sit = go(A.sit, S.crouch && !F ? 1 : 0, 11); A.aim = go(A.aim, S.aim && !rel && !F ? 1 : 0, 13);
  if (S.ground) { if (A.fly > 0.25) A.dipV = -1.9; A.fly = 0; } else A.fly += dt; for (let r = dt; r > 1e-6; r -= 0.008) { const h = Math.min(r, 0.008); A.dipV += (-210 * A.dip - 21 * A.dipV) * h; A.dip += A.dipV * h; } A.air = go(A.air, !S.ground && !F ? 1 : 0, 14);
  const { move: mv, run, carry, sit, air, aim } = A, step = mv * (1 - air);

  /* ── 다리 ── 골반을 가는 방향으로 틀어서 옆으로 갈 때 두 발이 부딪히지 않는다 */
  let want = 0; if (mv > 0.05 && !F) { const yf = Math.atan2(-dx, -dz), yb = yf > 0 ? yf - PI : yf + PI, cost = (c, b) => Math.abs(c) + (long && c > 0.1 ? 0.4 : 0) + (b ? 0.1 : 0); want = (cost(yf, 0) <= cost(yb, 1) ? yf : yb) * 0.62 * Math.min(1, mv * 1.2); } A.hy = go(A.hy, want, 9);
  const hy = A.hy, fore = -dx * Math.sin(hy) - dz * Math.cos(hy), bk = ss(0.3, -0.3, fore), H = mix(mix(0.34, 0.37, run), 0.18, sit) * (1 - 0.2 * Math.abs(dx) - 0.15 * Math.max(0, dz)), lift = mix(mix(0.13, 0.27, run), 0.07, sit), duty = mix(mix(0.36, 0.34, run), 0.6, sit), was = Math.floor(A.ph * 2);
  if (ok && S.ground) A.ph += dist / (2 * H / duty) * (1 - air); const ph = A.ph, wave = Math.sin(ph * 2 * PI);
  const hipY = mix(mix(0.882, mix(0.814, 0.79, run), mv * (1 - air)), 0.38, sit) - Math.cos(ph * 4 * PI) * mix(0.012, 0.028, run) * step * (1 - sit) + A.dip, yaw = wave * mix(0.06, 0.12, run) * step * (fore < 0 ? -1 : 1), hq = eul(0, hy - yaw * 0.6, wave * 0.03 * step), hp = new V3(wave * 0.012 * step, hipY, 0.01 + 0.16 * sit);
  if (F) { hp.lerp(new V3(0, F[0], F[1]), fw); hq.slerp(eul(F[2], 0, 0), fw); } bn[B.hip].position.copy(hp); bn[B.hip].quaternion.copy(hq);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, f = foot(ph + i * 0.5, H, lift, duty), fb = footB(ph + i * 0.5, lift, duty), fr = mix(f.r, fb.r, bk) * mix(0.5, 1, Math.min(1, Math.abs(fore))), sz = i ? mix(0.1, 0.19, sit) : mix(-0.08, -0.18, sit), b = ry([s * mix(mix(0.118, 0.1, mv), 0.15, sit), 0, sz * (1 - mv)], hy);
    const P = new V3(b[0] - dx * f.z * mv, ANK + mix(i ? 0.075 * sit : 0, mix(f.y, fb.y, bk), mv), b[2] - dz * f.z * mv + 0.005 + 0.015 * sit); let r = mix(i ? -0.85 * sit : 0, fr, mv), pole = ry([s * mix(0.1, 0.3, sit), 0.05, -1], hy);
    if (air > 0.001) { const a = ry([s * 0.11, 0, i ? 0.22 : -0.1], hy); P.lerp(new V3(a[0], hipY - (i ? 0.54 : 0.4) * (1 - 0.45 * sit), a[2]), air); r = mix(r, -0.45, air); }
    if (F) { const k = curve(FALL.foot[i], t), u = ss(0.4, 0.9, t); P.lerp(new V3(s * mix(0.12, 0.16, ss(0.6, 1.1, t)), k[1], k[0]), fw); r = mix(r, k[2], fw); pole = add(pole.map(v => v * (1 - u)), [s * 0.3, 1, -0.25], u); }
    const J = new V3(s * HX, 0, 0).applyQuaternion(hq).add(hp), K = v3(bend(ar(J), ar(P), pole, TL, SL)), d = P.clone().sub(K).normalize(), th = bn[B.thL + i], ft = bn[B.footL + i]; P.copy(K).addScaledVector(d, SL);
    /* 발목은 정강이에서 46도까지만 꺾인다 */
    const kn = ry([K.x - P.x, K.y - P.y, K.z - P.z], -hy), rk = Math.atan2(kn[2], kn[1]); r = Math.max(rk - 0.8, Math.min(rk + 0.8, r));
    const td = K.clone().sub(J).normalize(); th.position.copy(J); th.quaternion.setFromUnitVectors(new V3(0, -1, 0), td).multiply(eul(0, hy, 0)); setLimb(bn, i ? B.legR : B.legL, J.clone().addScaledVector(td, -TR), K, P.clone().addScaledVector(d, 0.008), 0.1);
    ft.quaternion.copy(eul(0, hy + mix(i ? -0.3 * (1 - 0.6 * sit) : 0.12, s * -0.06, mv), 0)).multiply(eul(r, 0, 0)); ft.position.copy(P).add(new V3(0, -ANK, 0).applyQuaternion(ft.quaternion));
  }

  /* ── 상체 ── */
  if (F) A.tw = A.tw0 * (1 - ss(0, 0.6, t)); else A.tw0 = A.tw = go(A.tw, tb ? tb.tw : long ? mix(-0.7, -0.3, carry) : 0, nk > 3 ? 30 : 10);
  A.ln = go(A.ln, mix(mv * (dz < 0 ? -LEAN.walk * dz : -LEAN.back * dz), LEAN.run, run * mv) + LEAN.crouch * sit + 0.05 * aim, 9); A.roll = go(A.roll, -dx * 0.06 * step, 8);
  let ln = -A.ln + (long ? 0.03 * A.kick : 0) + A.dip * 0.8 + (tb ? tb.ln : 0); if (F) ln = mix(ln, F[3], fw);
  const tws = A.tw + yaw * 0.9, cp = new V3(0, CH - HIP, 0).applyQuaternion(hq).add(hp), lq = eul(ln, 0, F ? 0 : A.roll); bn[B.chest].position.copy(cp); bn[B.chest].quaternion.copy(lq).multiply(eul(0, tws, 0)); A.lean.position.copy(cp); A.lean.quaternion.copy(lq);
  const pitch = F ? 0 : S.pitch - ln * 0.9;

  /* ── 총 ── */
  const kind = A.kind, name = long ? 'long' : 'pistol', ready = 1 - aim, pos = v3(BASE[kind]), q = new Quat(); pos.addScaledVector(new V3(long ? 0.012 : 0, long ? -0.085 : -0.12, long ? 0.01 : 0.05), ready * (1 - carry)); q.copy(eul(-0.06 * ready, 0, 0));
  if (carry > 0.001) { pos.lerp(long ? new V3(0.215, 1.325, -0.03) : new V3(0.06, 1.21, -0.36), carry); q.slerp(long ? eul(-0.36, 0.52, 0.25) : eul(-0.75, 0.3, 0.1), carry); }
  const pv = new V3(0.1, 1.37, 0), pq = eul(pitch * (1 - carry * 0.7) - 0.5 * low + 0.95 * cheer, 0, 0); pos.sub(pv).applyQuaternion(pq).add(pv); q.premultiply(pq); pos.y += 0.07 * cheer;
  pos.x += wave * 0.008 * step; pos.y += Math.sin(ph * 4 * PI + 0.6) * mix(0.006, 0.014, run) * step + Math.sin(A.time * 1.7) * 0.002 * (1 - air) * (1 - fw);
  const lr = rel ? ss(0.02, 0.16, rel) * (1 - ss(0.84, 1, rel)) : 0; q.multiply(eul(FLIP[kind] * A.kick + 0.1 * lr, 0.06 * lr, (long ? -0.2 : -0.28) * lr)); pos.add(new V3(0, 0, BACK[kind] * A.kick).applyQuaternion(q));
  /* 개머리판이 몸에 묻히면 앞으로 밀어낸다 */
  if (long) { let need = Math.max(0, A.push - 0.02); const f = new V3(0, 0, -1).applyQuaternion(q), p0 = pos.clone(); for (let i = 0; i < 4; i++) { pos.copy(p0).addScaledVector(f, need); let d = 1; for (const p of PTS) { _a.copy(p).applyQuaternion(q).add(pos); const r = ry(ar(_a), -A.tw); d = Math.min(d, bodyAt(r[0], r[1], r[2])); } if (d >= -0.003) break; need += -0.001 - d; } A.push += (Math.min(need, 0.22) - A.push) * Math.min(1, dt * 20); pos.copy(p0).addScaledVector(f, A.push); }
  const u = F ? ss(0.06, 0.62, t) : 0; if (F) { const j = Math.sin(PI * ss(0, 0.62, t)), R = REST[name]; pos.lerp(R.p, u); q.slerp(R.q, u); pos.y += 0.04 * j; pos.z -= 0.07 * j + 0.02 * Math.sin(PI * ss(0.96, 1.22, t)); }
  A.gear.position.copy(pos); A.gear.quaternion.copy(q);

  /* ── 팔 ── ik: 팔꿈치를 새로 푸는 정도. 재장전할 때는 손이 총에서 떨어진다 */
  const inv = q.clone().invert(), W = v => v.clone().applyQuaternion(q).add(pos), Lo = v => v.clone().sub(pos).applyQuaternion(inv), laid = u > 0.5; A.ik = go(A.ik, F || rel ? 0 : Math.max(Math.min(1, low), Math.min(1, cheer), ss(0.25, 0.8, Math.abs(pitch)) * (1 - carry)), 12); const k = F ? Math.max(A.ik, ss(0, 0.2, t)) : A.ik;
  const reach = rel ? ss(0, 0.13, rel) * (1 - ss(0.82, 0.97, rel)) : 0, out = rel ? ss(0.17, 0.35, rel) * (1 - ss(0.54, 0.74, rel)) : 0, seat = rel ? Math.sin(PI * ss(0.73, 0.82, rel)) : 0, arc = Math.sin(PI * reach);
  const bo = kind === 'sniper' && !rel && !F ? Math.max(0, Math.min(1, (A.since - 0.22) / 0.74)) : 0, bw = ss(0, 0.2, bo) * (1 - ss(0.8, 1, bo)), up1 = ss(0.2, 0.32, bo) * (1 - ss(0.68, 0.8, bo)), pull = ss(0.34, 0.48, bo) * (1 - ss(0.52, 0.66, bo));
  A.m.o.visible = false;
  for (let i = 0; i < 2; i++) {
    const s = v3(ry(SHO[i], tws)), h0 = A.hold[i]; let h = laid ? A.laid[i] : h0, e, w, off = null, free = 0; h0.o.visible = A.laid[i].o.visible = false;
    if (i && rel) { off = h0.H.w.clone().lerp(A.m.H.w, reach).addScaledVector(long ? new V3(-0.16, -0.28, 0.2) : new V3(-0.1, -0.32, 0.12), out).addScaledVector(new V3(-0.05, -0.045, 0), arc * (1 - out)); off.y += 0.006 * seat; free = Math.max(out, arc * 0.8); if (reach > 0.5) h = A.m; }
    else if (!i && bw > 0) { off = h0.H.w.clone().addScaledVector(new V3(0.062 + 0.004 * up1, 0.088 + 0.035 * up1, 0.035 + 0.075 * pull), bw); free = bw * 0.6; }
    const reachOut = e => { const d = e.clone().sub(s), n = d.length(); return s.clone().addScaledVector(d.normalize(), Math.max(0.2, Math.min(0.335, n))); };
    h.o.visible = true; h.o.quaternion.identity(); h.b.quaternion.identity(); h.o.position.copy(off || h.H.w);
    if (off) {
      w = W(off); e = W(off.clone().addScaledVector(h.H.back, LA)); e.lerp(v3(bend(ar(s), ar(w), POLE0[name][i], UA, LA)), free).sub(w).normalize().multiplyScalar(LA).add(w); e = reachOut(e);
      h.o.quaternion.slerp(new Quat().setFromUnitVectors(h.H.back, Lo(e).sub(off).normalize()), free);
    } else {
      w = W(h.H.w); e = reachOut(W(h0.H.w.clone().addScaledVector(h0.H.back, LA)));
      if (k > 0.001) {
        const b = W(h0.H.base), pole = POLE0[name][i].map((v, j) => mix(v, POLE1[name][i][j], u)), n0 = h0.H.back.clone().applyQuaternion(q); let n = n0.clone(), g = null;
        for (let j = 0; j < 8; j++) { g = v3(bend(ar(s), ar(b.clone().addScaledVector(n, WR)), pole, UA, LA)); n = g.clone().sub(b).normalize(); }
        e.lerp(g, k); if (A.el[i]) e = A.el[i].clone().lerp(e, Math.min(1, dt * 32)); n = n0.lerp(e.clone().sub(b).normalize(), k).normalize(); w = b.addScaledVector(n, WR); h.b.quaternion.setFromUnitVectors(h.H.back, n.clone().applyQuaternion(inv).normalize());
      }
    }
    A.el[i] = e.clone(); setLimb(bn, i ? B.armL : B.armR, s, e, w.clone().addScaledVector(e.clone().sub(w).normalize(), 0.012), 0.11);
  }
  const G = A.Kt.gun; A.mag.visible = !(rel > 0.42 && rel < 0.47); A.mag.position.copy(G.home); A.mag.quaternion.copy(G.turn);
  if (out > 0) { A.mag.position.sub(A.m.H.w).applyQuaternion(A.m.o.quaternion).add(A.m.o.position); A.mag.quaternion.premultiply(A.m.o.quaternion); } else A.mag.position.y += 0.006 * seat;
  if (kind === 'sniper') { A.bolt.rotation.z = 0.95 * up1; A.bolt.position.z = -0.25 + 0.075 * pull; }
  A.gear.visible = !nk; if (nk) { A.toss.root.rotation.y = tws; A.toss.pose(A.gt, under, new V3(wave * 0.008 * step, Math.sin(ph * 4 * PI + 0.6) * 0.008 * step, 0)).forEach((a, i) => { const [s, e, w] = a.map(p => v3(ry(ar(p), tws))); setLimb(bn, i ? B.armL : B.armR, s, e, w.clone().addScaledVector(e.clone().sub(w).normalize(), 0.012), 0.11); A.el[i] = e; }); } else A.toss.hide();
  /* ── 머리 ── 조준하면 눈을 조준기에 맞춘다 */
  const hb = bn[B.head], nb = bn[B.neck], look = S.look || [0, 0], hd = new Quat().setFromEuler(new THREE.Euler(mix(Math.max(-0.8, Math.min(0.8, pitch)) + look[0], F ? F[4] : 0, fw), look[1] * (1 - fw), (long ? -0.32 : 0) * aim + (F ? 0.18 * ss(0.25, 1.05, t) : 0), 'YXZ')), nq = new V3(0, -0.1, 0.02);
  hb.quaternion.copy(hd); hb.position.set(0, HEADY - 0.05 * sit, -0.025 - 0.03 * A.ln + (F ? 0.115 * ss(0.72, 1.12, t) : 0)).sub(nq).add(nq.applyQuaternion(hd));
  if (aim > 0.001) { const eye = new V3(long ? 0.043 : 0, 0.016, -0.1).multiplyScalar(HS).applyQuaternion(hd), d = new V3(0, SIGHT[kind], long ? -0.13 : 0.33).applyQuaternion(q).add(pos).sub(eye).sub(hb.position); if (d.length() > 0.17) d.setLength(0.17); hb.position.addScaledVector(d, aim); }
  const n0 = new V3(0, 1.36, 0.012), nd = new V3(0, -0.07, 0.018).applyQuaternion(hd).add(hb.position).sub(n0); nb.position.copy(n0).addScaledVector(nd, 0.5); nb.scale.y = Math.max(0.7, nd.length() / 0.15); nb.quaternion.setFromUnitVectors(new V3(0, 1, 0), nd.normalize());

  /* 공중에서 맞으면 땅까지 떨어진다 */
  let y = S.y; if (F) { const g = groundAt(S.x, S.z, S.y + 0.1); if (g < y) y = Math.max(g, y - 9 * t * t); }
  A.root.position.set(S.x, y, S.z); A.root.rotation.set(0, S.yaw, 0); A.root.visible = F ? t < 2.8 : !(S.safe > 0 && Math.floor(S.safe * 10) % 2); if (A.tag) { A.tag.position.y = hp.y + 1.1; A.tag.visible = !F; }
  return S.ground && Math.floor(A.ph * 2) !== was;
}
/* 모양은 모두가 같이 쓰니 지우지 않는다 */
export function dropActor(A) { A.root.removeFromParent(); A.sk.dispose(); for (const h of [...A.hold, ...A.laid, A.m]) h.o.skeleton.dispose(); for (const k in A.S) A.S[k].dispose(); if (A.tag) { A.tag.material.map.dispose(); A.tag.material.dispose(); } }