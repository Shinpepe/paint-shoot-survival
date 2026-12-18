import { groundAt } from './map.js';
import { me } from './player.js';
import { makeActor, poseActor } from './actor.js';
/* 혼자 연습용 과녁: 좌우로 움직이는 캐릭터 */
export const SPOTS = [[0, -6], [0, 5], [-13, -23.7], [-26, -23.8], [13.5, -21], [24, -14.8], [22, 5.5], [17, 13], [12, 22], [-20, 18], [-23, 28.5], [-24, 2.5], [6, -6.7]];
const list = []; let time = 0, on = true;
function place(t) {
  const free = SPOTS.filter(s => !list.some(o => o.spot === s) && Math.hypot(s[0] - me.pos.x, s[1] - me.pos.z) > 6);
  t.spot = free[Math.floor(Math.random() * free.length)]; t.y = groundAt(t.spot[0], t.spot[1]); t.ph = Math.random() * 6; t.down = 0;
}
export function buildTargets(scene, hit, n = 4) {
  for (let i = 0; i < n; i++) {
    const t = { A: makeActor(0x2f9bff), box: {}, spot: null, y: 0, ph: 0, down: 0 }; t.hit = () => { if (t.down <= 0) { t.down = 3; hit(); } };
    scene.add(t.A.root); list.push(t); place(t);
  }
}
export function showTargets(v) { on = v; list.forEach(t => { t.A.root.visible = v; }); }
export const targetList = () => on ? list.filter(t => t.down <= 0) : [];
export function updateTargets(dt) {
  if (!on) return; time += dt;
  for (const t of list) {
    if (t.down > 0) { t.down -= dt; if (t.down <= 0) place(t); }
    const x = t.down > 0 ? t.x : t.spot[0] + Math.sin(time * 1.3 + t.ph) * 1.2, z = t.spot[1]; t.x = x;
    poseActor(t.A, { x, y: t.y, z, yaw: Math.atan2(x - me.pos.x, z - me.pos.z), pitch: 0, crouch: false, ground: true, run: false, down: t.down, safe: 0 }, dt);
    Object.assign(t.box, { x0: x - 0.3, x1: x + 0.3, y0: t.y, y1: t.y + 1.75, z0: z - 0.3, z1: z + 0.3 });
  }
}

export function moveTargets() { list.forEach(t => { t.spot = null; }); list.forEach(place); }