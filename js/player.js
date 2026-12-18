import * as THREE from 'three';
import { SOLIDS, SPAWNS, groundAt } from './solids.js';
import { play } from './sound.js';
/* 조작감 값: 콘솔에서 T.run = 8 처럼 바로 바꿔 볼 수 있다
   walk·run·low 빠르기(m/s) · accel·air 땅·공중 가속 · jump 뛰는 힘 · step 그냥 올라서는 턱(m) · sens 마우스 감도 */
export const T = { walk: 4.4, run: 7, low: 2.3, aim: 3, accel: 55, air: 14, gravity: 18, jump: 6.6, step: 0.35, stand: 1.75, crouch: 1.15, sens: 0.0022 };
/* 발소리 간격(m). 나와 상대가 같이 쓴다 */
export const STRIDE = { walk: 1.7, run: 2.3 };
const R = 0.32, EPS = 1e-4;
export const me = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, h: T.stand, eye: 1.6, ground: true, air: 0, lift: 0, running: false, crouched: false, walked: 0 };

export function spawnMe(i = Math.floor(Math.random() * SPAWNS.length)) {
  const [x, z] = SPAWNS[i]; me.pos.set(x, groundAt(x, z), z); me.vel.set(0, 0, 0); me.yaw = Math.atan2(x, z); me.pitch = 0;
}
export function look(dx, dy, zoom) { me.yaw -= dx * T.sens * zoom; me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - dy * T.sens * zoom)); }
function hitAt(x, y, z, h) {
  for (const s of SOLIDS) if (x + R > s.x0 && x - R < s.x1 && z + R > s.z0 && z - R < s.z1 && y < s.y1 - EPS && y + h > s.y0 + EPS) return s;
  return null;
}
/* 맵 안쪽 끝. 아무리 높이 뛰어도 여기를 넘지 못한다 (탄은 막지 않는다) */
const EDGE = 30 - R - EPS;
function slide(a, d) {
  if (!d) return;
  const p = me.pos; p[a] += d;
  if (Math.abs(p[a]) > EDGE) { p[a] = Math.sign(p[a]) * EDGE; me.vel[a] = 0; }
  const s = hitAt(p.x, p.y, p.z, me.h); if (!s) return;
  const up = s.y1 - p.y;
  if (me.ground && up <= T.step && !hitAt(p.x, s.y1, p.z, me.h)) { p.y = s.y1; me.lift += up; return; }
  p[a] = d > 0 ? s[a + '0'] - R - EPS : s[a + '1'] + R + EPS; me.vel[a] = 0;
}
function step(dt, wx, wz, sp) {
  const v = me.vel, p = me.pos, was = me.ground;
  const ex = wx * sp - v.x, ez = wz * sp - v.z, e = Math.hypot(ex, ez), max = (me.ground ? T.accel : T.air) * dt, k = e > max ? max / e : 1;
  v.x += ex * k; v.z += ez * k;
  slide('x', v.x * dt); slide('z', v.z * dt);
  v.y -= T.gravity * dt; p.y += v.y * dt; me.ground = false;
  const s = hitAt(p.x, p.y, p.z, me.h);
  if (s) { if (v.y <= 0) { p.y = s.y1; me.ground = true; } else p.y = s.y0 - me.h - EPS; v.y = 0; }
  else if (was && v.y <= 0 && p.y > 0) {
    /* 낮은 턱은 떨어지지 않고 발을 붙여 내려간다 */
    let top = p.y <= T.step ? 0 : -1;
    for (const b of SOLIDS) if (p.x + R > b.x0 && p.x - R < b.x1 && p.z + R > b.z0 && p.z - R < b.z1 && b.y1 <= p.y + EPS && b.y1 > p.y - T.step) top = Math.max(top, b.y1);
    if (top >= 0) { me.lift -= p.y - top; p.y = top; v.y = 0; me.ground = true; }
  }
  if (p.y <= 0) { p.y = 0; if (v.y < 0) v.y = 0; me.ground = true; }
}
export function updatePlayer(dt, keys, camera, aiming) {
  const p = me.pos; let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
  me.crouched = !!keys.KeyC || (me.crouched && !!hitAt(p.x, p.y, p.z, T.stand)); me.h = me.crouched ? T.crouch : T.stand;
  me.running = !!(keys.ShiftLeft || keys.ShiftRight) && mz < 0 && !me.crouched && !aiming;
  const sp = me.crouched ? T.low : me.running ? T.run : aiming ? T.aim : T.walk, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
  /* 발이 떨어진 직후 0.1초까지는 뛸 수 있다 */
  me.air = me.ground ? 0 : me.air + dt;
  if (keys.Space && me.air < 0.1 && me.vel.y <= 0.01) { me.vel.y = T.jump; me.ground = false; me.air = 1; play('step', 0.6); }
  const x0 = p.x, z0 = p.z, was = me.ground, n = Math.max(1, Math.ceil(dt / 0.01));
  for (let i = 0; i < n; i++) step(dt / n, mx * c + mz * s, -mx * s + mz * c, sp);
  if (!was && me.ground && me.air > 0.25) play('run', 1);
  if (me.ground) { me.walked += Math.hypot(p.x - x0, p.z - z0); if (me.walked > (me.running ? STRIDE.run : STRIDE.walk)) { me.walked = 0; play(me.running ? 'run' : 'step', me.crouched ? 0.15 : me.running ? 0.8 : 0.4); } }
  me.eye += (me.h - 0.15 - me.eye) * Math.min(1, dt * 14); me.lift *= Math.exp(-dt * 14);
  camera.position.set(p.x, p.y + me.eye - me.lift, p.z); camera.rotation.set(me.pitch, me.yaw, 0);
  camera.updateMatrixWorld();
}