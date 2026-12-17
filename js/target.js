import * as THREE from 'three';
import { groundAt } from './map.js';
import { me } from './player.js';
/* 좌우로 움직이는 연습용 과녁. 2단계에서 친구로 바뀐다 */
const SPOTS = [[0, -5], [0, 5], [-10, -1], [10, 1], [-2, 12], [2, -12], [-17, -8], [17, 8], [17, -15], [-17, 15], [-9, 17], [9, -17]];
const list = []; let time = 0, onHit = () => {};
function place(t) {
  const free = SPOTS.filter(s => !list.some(o => o.spot === s) && Math.hypot(s[0] - me.pos.x, s[1] - me.pos.z) > 6);
  t.spot = free[Math.floor(Math.random() * free.length)]; t.y = groundAt(t.spot[0], t.spot[1]); t.ph = Math.random() * 6; t.down = 0;
}
export function buildTargets(scene, hit, n = 4) {
  onHit = hit;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.15, 6, 16), new THREE.MeshLambertMaterial({ color: 0x3f7fd0 }));
    m.position.y = 0.86; m.castShadow = true; g.add(m); scene.add(g);
    const t = { g, box: { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 }, spot: null, y: 0, ph: 0, down: 0 };
    t.hit = () => { if (t.down > 0) return; t.down = 3; onHit(); };
    list.push(t); place(t);
  }
}
export const targetList = () => list.filter(t => t.down <= 0);
export function updateTargets(dt) {
  time += dt;
  for (const t of list) {
    if (t.down > 0) { t.down -= dt; t.g.scale.setScalar(Math.max(0.001, 1 - (3 - t.down) / 0.2)); if (t.down > 0) continue; place(t); }
    const x = t.spot[0] + Math.sin(time * 1.3 + t.ph) * 1.2, z = t.spot[1], b = t.box;
    t.g.scale.setScalar(1); t.g.position.set(x, t.y, z);
    b.x0 = x - 0.3; b.x1 = x + 0.3; b.y0 = t.y; b.y1 = t.y + 1.75; b.z0 = z - 0.3; b.z1 = z + 0.3;
  }
}