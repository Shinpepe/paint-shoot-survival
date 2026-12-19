import * as THREE from 'three';
import { SOLIDS, SPAWNS, groundAt } from './solids.js';
import { play } from './sound.js';
/* 조작감 값: 콘솔에서 T.run = 8 처럼 바로 바꿔 볼 수 있다
   walk·run·low 빠르기(m/s) · accel·air 땅·공중 가속 · jump 뛰는 힘 · step 그냥 올라서는 턱(m) · sens 마우스 감도 */
export const T = { walk: 4.4, run: 7, low: 2.3, aim: 3, accel: 55, air: 14, gravity: 18, jump: 6.6, step: 0.35, stand: 1.75, crouch: 1.15, sens: 0.0022 };
/* 발소리 간격(m). 나와 상대가 같이 쓴다 */
export const STRIDE = { walk: 1.7, run: 2.3 };
const R = 0.32, EPS = 1e-4;
export const me = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, h: T.stand, eye: 1.6, ground: true, air: 0, lift: 0, running: false, crouched: false, walked: 0, on: null };

export function spawnMe(i = Math.floor(Math.random() * SPAWNS.length)) {
  const [x, z] = SPAWNS[i]; me.pos.set(x, groundAt(x, z), z); me.vel.set(0, 0, 0); me.yaw = Math.atan2(x, z); me.pitch = 0; me.on = null;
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
/* 움직이는 것: 발판이면 실려 가고, 부딪히면 밀려난다. 깔리기 전에는 미리 옆으로 비켜 준다 */
function ride(dt) {
  const p = me.pos, on = me.on;
  if (on && on.move) { p.y += on.move.y; slide('x', on.move.x); slide('z', on.move.z); }
  for (const s of SOLIDS) {
    if (!s.move || (on && on.move === s.move) || p.x + R <= s.x0 || p.x - R >= s.x1 || p.z + R <= s.z0 || p.z - R >= s.z1) continue;
    const head = p.y + me.h, up = s.y1 - p.y;
    if (s.y0 >= head) { if (s.move.y < 0 && s.y0 < head + 0.7) slide('z', (p.z * 2 >= s.z0 + s.z1 ? 3 : -3) * dt); continue; }
    if (up <= EPS) continue;
    if (up <= 0.4 && !hitAt(p.x, s.y1, p.z, me.h)) { p.y = s.y1; me.lift += up; me.vel.y = 0; me.ground = true; me.on = s; break; }
    const out = [['x', s.x0 - R - EPS], ['x', s.x1 + R + EPS], ['z', s.z0 - R - EPS], ['z', s.z1 + R + EPS]].sort((a, b) => Math.abs(a[1] - p[a[0]]) - Math.abs(b[1] - p[b[0]]));
    const go = out.find(([a, v]) => { if (Math.abs(v) > EDGE) return false; const o = p[a]; p[a] = v; const hit = hitAt(p.x, p.y, p.z, me.h); p[a] = o; return !hit; }) || out[0];
    p[go[0]] = go[1];
  }
}
function step(dt, wx, wz, sp) {
  const v = me.vel, p = me.pos, was = me.ground;
  const ex = wx * sp - v.x, ez = wz * sp - v.z, e = Math.hypot(ex, ez), max = (me.ground ? T.accel : T.air) * dt, k = e > max ? max / e : 1;
  v.x += ex * k; v.z += ez * k;
  slide('x', v.x * dt); slide('z', v.z * dt);
  v.y -= T.gravity * dt; p.y += v.y * dt; me.ground = false;
  const s = hitAt(p.x, p.y, p.z, me.h);
  if (s) {
    /* 내려오는 천장에 눌리면 위로 튀지 않고 아래에 머문다 */
    if (v.y <= 0 && (s.y1 - p.y < 0.6 || p.y + me.h - s.y0 > 0.6)) { p.y = s.y1; me.ground = true; me.on = s; } else p.y = s.y0 - me.h - EPS;
    v.y = 0;
  } else if (was && v.y <= 0 && p.y > 0) {
    /* 낮은 턱은 떨어지지 않고 발을 붙여 내려간다 */
    let top = p.y <= T.step ? 0 : -1, on = null;
    for (const b of SOLIDS) if (p.x + R > b.x0 && p.x - R < b.x1 && p.z + R > b.z0 && p.z - R < b.z1 && b.y1 <= p.y + EPS && b.y1 > p.y - T.step && b.y1 > top) { top = b.y1; on = b; }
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
  if (!was && me.ground && me.air > 0.25) play('run', 1);
  if (me.ground) { me.walked += Math.hypot(p.x - x0, p.z - z0); if (me.walked > (me.running ? STRIDE.run : STRIDE.walk)) { me.walked = 0; play(me.running ? 'run' : 'step', me.crouched ? 0.15 : me.running ? 0.8 : 0.4); } }
  me.eye += (me.h - 0.15 - me.eye) * Math.min(1, dt * 14); me.lift *= Math.exp(-dt * 14);
  camera.position.set(p.x, p.y + me.eye - me.lift, p.z); camera.rotation.set(me.pitch, me.yaw, 0);
  camera.updateMatrixWorld();
}