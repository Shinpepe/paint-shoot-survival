import * as THREE from 'three';
import { me } from './player.js';
import { gun } from './gun.js';
import { gunMats } from './arms.js';
import { makeNade, nadeClock } from './toss.js';
import { SOLIDS, segBox } from './solids.js';
import { readyWalls, wallHit, paintBurst } from './paint.js';
import { play, playAt } from './sound.js';
/* fuse 터지기까지(초) · high·low 높게·낮게 던지는 빠르기(m/s) · up·upLow 위로 띄우는 정도 · radius 맞는 거리(m) · trail 보이는 궤적(m) · bounce 튀는 정도 · grip·wall 바닥·벽에 튈 때 남는 빠르기 · roll 구를 때 느려지는 정도 */
export const NADE = { fuse: 3, high: 18, low: 10, up: 0.28, upLow: 0.2, radius: 3, trail: 8, gravity: 18, bounce: 0.26, grip: 0.4, wall: 0.74, roll: 7 };
/* have 남은 개수 · n 몸짓 번호(toss.js) · cook 쿠킹한 시간(−1 이면 아님) */
export const nade = { have: 1, n: 0, gt: 0, low: false, cook: -1, go: false, ask: false };
/* main.js 가 채운다. toss 던졌다 · burst 내 것이 터졌다 */
export const nadeHooks = { toss() {}, burst() {} };
const V3 = THREE.Vector3, R = 0.045, STEP = 1 / 60, balls = [], mats = new Map(), _d = new V3(), _n = new V3(), _p = new V3(), _v = new V3(), _m = new THREE.Matrix4(); let scene, camera, dots;
export function buildNades(s, c) { scene = s; camera = c; dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }), 24); dots.count = 0; dots.frustumCulled = false; scene.add(dots); }

/* ── 손에 든 동안 ── */
const share = () => { me.nade = nade.n ? { gt: nade.gt, low: nade.low, lever: nade.cook < 0 } : null; me.nadeN = nade.n; };
const off = () => { Object.assign(nade, { n: 0, gt: 0, cook: -1, go: false, ask: false }); if (dots) dots.count = 0; share(); };
export function stopNade() { if (nade.n) off(); }
export function resetNade() { nade.have = 1; off(); }
export function pickNade() { if (!nade.have || nade.n || me.down > 0) return; off(); nade.n = 1; gun.reloadT = 0; play('click'); share(); }
export function putNade() { if (nade.n && nade.n < 4 && nade.cook < 0) { off(); play('click'); } }
export function pressNade() { if (nade.n === 1) { nade.n = nade.low ? 3 : 2; nade.go = nade.ask = false; } }
export function letNade() { if (nade.n === 2 || nade.n === 3) nade.go = true; }
export function flipNade() { if (!nade.n || nade.n > 3) return; nade.low = !nade.low; if (nade.n > 1) nade.n = nade.low ? 3 : 2; play('click', 0.6); }
export function cancelNade() { if ((nade.n === 2 || nade.n === 3) && nade.cook < 0) { nade.n = 1; nade.gt = 0.6; nade.go = nade.ask = false; dots.count = 0; share(); } }
export function cookNade() { if ((nade.n === 2 || nade.n === 3) && nade.cook < 0) nade.ask = true; }
export const cookLeft = () => nade.n && nade.have && nade.cook >= 0 ? Math.max(0, NADE.fuse - nade.cook) : null;
/* 던지는 자리와 빠르기. 벽에 붙어 있으면 눈앞에서 던진다 */
function aim(p, v) {
  const lo = nade.low; _d.set(0.2, lo ? -0.45 : 0.04, -0.45).applyQuaternion(camera.quaternion); const L = _d.length(), h = wallHit(camera.position, _n.copy(_d).normalize(), L + R);
  p.copy(camera.position); if (!h) p.add(_d); v.set(0, lo ? NADE.upLow : NADE.up, -1).normalize().applyQuaternion(camera.quaternion).multiplyScalar(lo ? NADE.low : NADE.high);
}
export function updateNade(dt, by, color) {
  if (!nade.n) { share(); return; } const was = nade.gt; nade.gt = nadeClock(nade.gt, nade.n, dt);
  if (was < 1.32 && nade.gt >= 1.32) play('pin'); const set = nade.gt >= 1.95; if (nade.n < 4 && set && nade.ask && nade.cook < 0) { nade.cook = 0; play('clink'); }
  if (nade.cook >= 0 && nade.have) {
    const c = Math.floor(nade.cook * 2); nade.cook += dt; if (Math.floor(nade.cook * 2) !== c) play('click', nade.cook > 2 ? 1.6 : 0.9);
    if (nade.cook >= NADE.fuse) { nade.have = 0; const p = new V3(0.2, -0.05, -0.3).applyQuaternion(camera.quaternion).add(camera.position); off(); boom(p, color); nadeHooks.burst(p); return; }
  }
  if (nade.n < 4 && set && nade.go) nade.n = nade.low ? 5 : 4;
  if (nade.n > 3 && nade.gt >= 2.6 && nade.have) { nade.have = 0; readyWalls(); const p = new V3(), v = new V3(), left = NADE.fuse - Math.max(0, nade.cook); aim(p, v); flyNade(p, v, left, color, by, true); nadeHooks.toss(p, v, left); play('toss'); }
  if (nade.n > 3 && nade.gt >= 3) { off(); return; }
  share();
}
/* 궤적: 던질 자세일 때 앞부분만 점으로 보여 준다 */
function trail() {
  let k = 0; if (nade.n > 1 && nade.n < 4 && nade.gt > 1.5) {
    aim(_p, _v); let run = 0, next = 0.7;
    while (run < NADE.trail && k < 24) { _v.y -= NADE.gravity * STEP; const L = _v.length() * STEP; if (wallHit(_p, _n.copy(_v).normalize(), L + R)) break; _p.addScaledVector(_v, STEP); run += L; if (run >= next) { dots.setMatrixAt(k++, _m.makeTranslation(_p.x, _p.y, _p.z)); next += 0.34; } if (_p.y < R) break; }
  }
  dots.count = k; dots.instanceMatrix.needsUpdate = true;
}

/* ── 날아가는 동안 ── */
export function flyNade(p, v, left, color, by, mine = false) {
  if (!mats.has(color)) mats.set(color, gunMats(color)); const N = makeNade(mats.get(color)); N.pin.visible = N.lever.visible = false; N.g.position.copy(p); scene.add(N.g);
  balls.push({ p: p.clone(), old: p.clone(), v: v.clone(), t: left, c: color, by, mine, m: N.g, acc: 0, spin: 9 });
}
export function clearNades() { for (const b of balls) b.m.removeFromParent(); balls.length = 0; if (dots) dots.count = 0; }
function bounce(b, n) {
  const k = b.v.dot(n); if (k >= 0) return; const hard = k < -1, floor = n.y > 0.6;
  b.v.addScaledVector(n, -k).multiplyScalar(hard ? (floor ? NADE.grip : NADE.wall) : Math.exp(-(floor ? NADE.roll : 2.5) * STEP));
  if (hard) { b.v.addScaledVector(n, -k * NADE.bounce); playAt('clink', b.p, Math.min(1.5, -k * 0.2)); } else if (floor && b.v.length() < 0.3) b.v.set(0, 0, 0);
  b.spin = b.v.length() * 0.8;
}
function step(b) {
  b.old.copy(b.p); b.v.y -= NADE.gravity * STEP; const L = b.v.length() * STEP; if (L < 1e-6) return; _n.copy(b.v).normalize(); const h = wallHit(b.p, _n, L + R); let best = h ? h.d / (L + R) : Infinity, q = null; _d.copy(_n).multiplyScalar(L + R);
  for (const s of SOLIDS) if (s.net) { const g = segBox(b.p, _d, s); if (g && g.t < best) { best = g.t; q = g; } }
  if (best === Infinity) b.p.addScaledVector(b.v, STEP);
  else if (q) { b.p.addScaledVector(_d, q.t); _n.set(0, 0, 0); _n[q.n] = q.s; b.p.addScaledVector(_n, R); bounce(b, _n); }
  else { b.p.copy(h.at).addScaledVector(h.out, R); bounce(b, h.out); }
  if (b.p.y < R) { b.p.y = R; bounce(b, _n.set(0, 1, 0)); }
}
function boom(p, color) { paintBurst(p, color); playAt('burst', p, 2.4); }
/* 다른 사람 것은 던진 사람이 터졌다고 알려 준 자리에서 터진다 */
export function endNade(by, p, color) { const i = balls.findIndex(b => b.by === by && !b.mine); if (i >= 0) { balls[i].m.removeFromParent(); balls.splice(i, 1); } boom(p, color); }
export function updateNades(dt) {
  if (balls.length || nade.n > 1) readyWalls(); trail();
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i]; b.t -= dt; b.acc += dt; while (b.acc >= STEP) { step(b); b.acc -= STEP; }
    b.m.position.lerpVectors(b.old, b.p, b.acc / STEP); b.m.rotation.x -= b.spin * dt; b.m.rotation.z += b.spin * 0.4 * dt;
    if (b.t <= (b.mine ? 0 : -0.8)) { b.m.removeFromParent(); balls.splice(i, 1); boom(b.p, b.c); if (b.mine) nadeHooks.burst(b.p); }
  }
}