import * as THREE from 'three';
import { SOLIDS, SPAWNS, groundAt } from './solids.js';
import { play } from './sound.js';
/* 조작감 값: 콘솔에서 T.run = 8 처럼 바로 바꿔 볼 수 있다
   walk·run·low 빠르기(m/s) · accel·air 땅·공중 가속 · jump 뛰는 힘 · step 그냥 올라서는 턱(m) · sens 마우스 감도 */
export const T = { walk: 4.4, run: 7, low: 2.3, aim: 3, accel: 55, air: 14, gravity: 18, jump: 6.6, step: 0.35, grab: 0.16, stand: 1.75, crouch: 1.05, sens: 0.0022 };
/* 발소리 간격(m). 나와 상대가 같이 쓴다 */
export const STRIDE = { walk: 1.7, run: 2.3 };
const R = 0.32, EPS = 1e-4;
/* on 딛고 있는 상자 · lift·slip 화면이 덜컥거리지 않게 늦춰 따라가는 정도
   ship 타고 있는 배 · u 갑판 위 자리 · hop 갑판에서 뜬 높이 · sea 배의 빠르기 · daze 배에 치인 뒤 다시 치이지 않는 시간 */
export const me = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, h: T.stand, eye: 1.6, ground: true, air: 0, lift: 0, slip: { x: 0, z: 0 }, running: false, crouched: false, walked: 0, on: null, ship: null, u: 0, hop: 0, sea: { x: 0, y: 0 }, daze: 0 };

export function spawnMe(i = Math.floor(Math.random() * SPAWNS.length)) {
  const [x, z, y = groundAt(x, z)] = SPAWNS[i]; me.pos.set(x, y, z); me.vel.set(0, 0, 0); me.yaw = Math.atan2(x, z); me.pitch = 0; me.on = me.ship = null; me.daze = me.lift = me.slip.x = me.slip.z = 0;
}
export function look(dx, dy, zoom) { me.yaw -= dx * T.sens * zoom; me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - dy * T.sens * zoom)); }
/* 배(deck)는 여기서 빼고 아래에서 따로 다룬다 */
function hitAt(x, y, z, h, skip) {
  for (const s of SOLIDS) if (x + R > s.x0 && x - R < s.x1 && z + R > s.z0 && z - R < s.z1 && y < s.y1 - EPS && y + h > s.y0 + EPS && !(s.body && (s.body.deck || s.body === skip))) return s;
  return null;
}
/* 위에서 내려다볼 때 몸과 겹치는가 */
const over = s => me.pos.x + R > s.x0 && me.pos.x - R < s.x1 && me.pos.z + R > s.z0 && me.pos.z - R < s.z1;
/* 발밑의 낮은 턱들을 모두 올라선 자리. 너무 높으면 null */
function climb(max) {
  const p = me.pos; let y = p.y, top = null;
  for (let k = 0; k < 12; k++) { const s = hitAt(p.x, y, p.z, me.h); if (!s) return top; if (s.y1 - p.y > max) return null; y = s.y1; top = s; }
  return null;
}
/* 맵 안쪽 끝. 아무리 높이 뛰어도 여기를 넘지 못한다 (탄은 막지 않는다) */
const EDGE = 30 - R - EPS;
function slide(a, d) {
  if (!d) return;
  const p = me.pos; p[a] += d;
  if (Math.abs(p[a]) > EDGE) { p[a] = Math.sign(p[a]) * EDGE; me.vel[a] = 0; }
  const s = hitAt(p.x, p.y, p.z, me.h); if (!s) return;
  const c = me.ground ? climb(T.step) : Math.abs(me.vel.y) < 2 ? climb(T.grab) : null; if (c) { me.lift += c.y1 - p.y; p.y = c.y1; if (!me.ground) me.vel.y = 0; return; }
  p[a] = d > 0 ? s[a + '0'] - R - EPS : s[a + '1'] + R + EPS; me.vel[a] = 0;
}

/* ── 움직이는 것 ── */
const shift = (a, to) => { me.slip[a] += to - me.pos[a]; me.pos[a] = to; };
const board = c => { me.lift += c.y1 - me.pos.y; me.pos.y = c.y1; me.vel.y = 0; me.ground = true; me.on = c; };
/* 흔들리는 배: 올라타기 · 실려 가기 · 치이기 */
const seat = (D, u) => D[Math.max(0, Math.min(D.length - 1, Math.round(u / 0.442) + 9))];
function sail(dt) {
  const p = me.pos, v = me.vel; let D = null; for (const s of SOLIDS) if (s.body && s.body.deck) { D = s.body; break; }
  if (me.ship && me.ship !== D) me.ship = null;
  me.daze = Math.max(0, me.daze - dt); if (!D) return;
  if (me.ship) {
    const q = D.where(me.u); if (dt > 0) { me.sea.x = (q.x - p.x) / dt; me.sea.y = (q.y + me.hop - p.y) / dt; }
    p.x = q.x; p.y = q.y + me.hop; return;
  }
  const off = Math.abs(p.z - D.z); if (me.daze > 0 || off >= D.half + R) return;
  const u = D.seek(p.x), q = D.where(u);
  if (off < D.half + 0.2 && Math.abs(q.x - p.x) < 0.8 && p.y <= q.y && p.y >= q.y - 0.6) {
    shift('x', q.x); me.lift += q.y - p.y; p.y = q.y; v.y = 0; v.x *= 0.3; me.ship = D; me.u = u; me.hop = me.sea.x = me.sea.y = 0; me.ground = true; me.on = seat(D, u); play('step', 0.8); return;
  }
  /* 치이면 배가 지나는 길 옆으로 한 번만 튕겨 나간다 */
  const b = D.find(s => over(s) && p.y < s.y1 - EPS && p.y + me.h > s.y0 + EPS);
  if (b) { v.set((Math.sign(b.move.x) || 1) * 3, 4, p.z >= D.z ? 7 : -7); me.ground = false; me.on = null; me.air = 1; me.daze = 0.9; play('run', 1.2); }
}
/* 갑판 딛기. 배에서 벗어나면 false */
function tread(was) {
  const D = me.ship, p = me.pos, v = me.vel;
  if (Math.abs(p.z - D.z) > D.half + 0.3) { me.ship = me.on = null; v.x += me.sea.x; v.y += me.sea.y; me.daze = 0.6; return false; }
  const u = D.seek(p.x), q = D.where(u), up = q.y - p.y; p.x = q.x; me.on = seat(D, u);
  if (v.y <= 0 && (up >= 0 || (was && up > -0.5))) { if (Math.abs(up) > 0.1) me.lift += up; p.y = q.y; v.y = 0; me.ground = true; }
  return true;
}
/* 발판이면 실려 가고, 부딪히면 밀려난다. 천천히 내려오는 것에는 깔리기 전에 비켜 준다 */
function ride(dt) {
  sail(dt); if (me.ship) return;
  const p = me.pos, v = me.vel, on = me.on;
  if (on && on.move) {
    if (me.ground || on.body.some(over)) {
      const x = p.x, z = p.z; p.x += on.move.x; p.y += on.move.y; p.z += on.move.z;
      if (Math.abs(p.x) > EDGE || Math.abs(p.z) > EDGE || hitAt(p.x, p.y, p.z, me.h, on.body)) { p.x = x; p.z = z; }
      if (me.ground || v.y <= 0) { const c = climb(0.6); if (c) board(c); }
    } else { if (dt > 0) { v.x += on.move.x / dt; v.y += on.move.y / dt; v.z += on.move.z / dt; } me.on = null; }
  }
  for (const s of SOLIDS) {
    if (!s.move || s.body.deck || !over(s) || (me.on && me.on.body === s.body)) continue;
    const head = p.y + me.h;
    if (s.y0 >= head) { if (s.move.y < 0 && s.y0 < head + 0.7) slide('z', (p.z * 2 >= s.z0 + s.z1 ? 3 : -3) * dt); continue; }
    if (p.y >= s.y1 - EPS) continue;
    const c = climb(0.4); if (c && c.move) { board(c); break; }
    const out = [['x', s.x0 - R - EPS], ['x', s.x1 + R + EPS], ['z', s.z0 - R - EPS], ['z', s.z1 + R + EPS]].sort((a, b) => Math.abs(a[1] - p[a[0]]) - Math.abs(b[1] - p[b[0]]));
    const go = out.find(([a, to]) => Math.abs(to) <= EDGE && !hitAt(a === 'x' ? to : p.x, p.y, a === 'z' ? to : p.z, me.h)) || out[0];
    shift(go[0], go[1]);
  }
}

function step(dt, wx, wz, sp) {
  const v = me.vel, p = me.pos, was = me.ground;
  const ex = wx * sp - v.x, ez = wz * sp - v.z, e = Math.hypot(ex, ez), max = (me.ground ? T.accel : T.air) * dt, k = e > max ? max / e : 1;
  v.x += ex * k; v.z += ez * k;
  slide('x', v.x * dt); slide('z', v.z * dt);
  v.y -= T.gravity * dt; p.y += v.y * dt; me.ground = false;
  if (me.ship && tread(was)) return;
  const s = hitAt(p.x, p.y, p.z, me.h);
  if (s) {
    /* 내려오는 천장에 눌리면 위로 튀지 않고 아래에 머문다 */
    if (v.y <= 0 && (s.y1 - p.y < 0.6 || p.y + me.h - s.y0 > 0.6)) { p.y = s.y1; me.ground = true; me.on = s; const c = climb(T.step); if (c) { p.y = c.y1; me.on = c; } }
    else p.y = s.y0 - me.h - EPS;
    v.y = 0;
  } else if (was && v.y <= 0 && p.y > 0) {
    /* 낮은 턱은 떨어지지 않고 발을 붙여 내려간다 */
    let top = p.y <= T.step ? 0 : -1, on = null;
    for (const b of SOLIDS) if (over(b) && b.y1 <= p.y + EPS && b.y1 > p.y - T.step && b.y1 > top && !(b.body && b.body.deck)) { top = b.y1; on = b; }
    if (top >= 0) { me.lift -= p.y - top; p.y = top; v.y = 0; me.ground = true; me.on = on; }
  }
  if (p.y <= 0) { p.y = 0; if (v.y < 0) v.y = 0; me.ground = true; me.on = null; }
}
export function updatePlayer(dt, keys, camera, aiming) {
  const p = me.pos; ride(dt); let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
  me.crouched = !!keys.KeyC || (me.crouched && !!hitAt(p.x, p.y, p.z, T.stand)); me.h = me.crouched ? T.crouch : T.stand;
  me.running = !!(keys.ShiftLeft || keys.ShiftRight) && mz < 0 && !me.crouched && !aiming;
  const sp = me.crouched ? T.low : me.running ? T.run : aiming ? T.aim : T.walk, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
  /* 발이 떨어진 직후 0.1초까지는 뛸 수 있다 */
  me.air = me.ground ? 0 : me.air + dt;
  if (keys.Space && me.air < 0.1 && me.vel.y <= 0.01) { me.vel.y = T.jump; me.ground = false; me.air = 1; play('step', 0.6); }
  const x0 = p.x, z0 = p.z, was = me.ground, n = Math.max(1, Math.ceil(dt / 0.01));
  for (let i = 0; i < n; i++) step(dt / n, mx * c + mz * s, -mx * s + mz * c, sp);
  if (me.ship) { me.u = me.ship.seek(p.x); me.hop = p.y - me.ship.where(me.u).y; }
  /* 통통 쿠션: 밟으면 튀어 오른다 */
  if (me.ground && me.on && me.on.bounce) { me.vel.y = me.on.bounce; me.ground = false; me.air = 1; if (me.on.boing) me.on.boing(); me.on = null; play('run', 1.3); }
  if (!was && me.ground && me.air > 0.25) play('run', 1);
  if (me.ground) { me.walked += Math.hypot(p.x - x0, p.z - z0); if (me.walked > (me.running ? STRIDE.run : STRIDE.walk)) { me.walked = 0; play(me.running ? 'run' : 'step', me.crouched ? 0.15 : me.running ? 0.8 : 0.4); } }
  const calm = Math.exp(-dt * 14); me.eye += (me.h - 0.15 - me.eye) * Math.min(1, dt * 14); me.lift *= calm; me.slip.x *= calm; me.slip.z *= calm;
  camera.position.set(p.x - me.slip.x, p.y + me.eye - me.lift, p.z - me.slip.z); camera.rotation.set(me.pitch, me.yaw, 0);
  camera.updateMatrixWorld();
}