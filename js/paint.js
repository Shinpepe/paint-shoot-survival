import * as THREE from 'three';
import { SOLIDS, segBox } from './solids.js';
import { play } from './sound.js';
/* 날아가는 물감탄 · 튀는 방울 · 벽에 남는 자국 (오래된 것부터 지워진다) */
const V3 = THREE.Vector3, MAXB = 300, MAXD = 500, FRONT = new V3(0, 0, 1);
const shots = [], bits = []; let balls, decals, di = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new V3(), _p = new V3(), _d = new V3(), _n = new V3(), _c = new THREE.Color();
function splatTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#fff';
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  dot(64, 64, 26);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + Math.random() * 0.3, d = 22 + Math.random() * 32; dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 10 - d * 0.14); dot(64 + Math.cos(a) * d * 0.7, 64 + Math.sin(a) * d * 0.7, 7); }
  return new THREE.CanvasTexture(cv);
}
let looks;
export function buildPaint(scene) {
  const mark = { map: splatTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  /* [낮, 밤(스스로 빛난다)] */
  looks = [[new THREE.MeshStandardMaterial({ roughness: 0.2 }), new THREE.MeshStandardMaterial({ ...mark, roughness: 0.18 })], [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(mark)]];
  balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), looks[0][0], MAXB); decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), looks[0][1], MAXD);
  for (const m of [balls, decals]) { m.setColorAt(0, _c.set(0xffffff)); m.count = 0; m.frustumCulled = false; scene.add(m); }
}
export function glowPaint(on) { [balls.material, decals.material] = looks[on ? 1 : 0]; }
export function clearPaint() { shots.length = bits.length = 0; di = decals.count = balls.count = 0; }
/* off: 총구에서 나온 것처럼 보이게 하는 어긋남. 0.08초 동안 조준점 쪽으로 모인다 */
export function spawnShot(p, v, off, color, drop, by) { shots.push({ p: p.clone(), v: v.clone(), off: off.clone(), c: color, drop, by, t: 0 }); }
function splash(p, n, color) {
  for (let i = 0; i < 9 && bits.length < 200; i++) bits.push({ p: p.clone(), v: new V3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(4).addScaledVector(n, 2), s: 0.012 + Math.random() * 0.02, t: 0, c: color });
}
function decal(p, n, color) {
  const i = di; di = (di + 1) % MAXD; const s = 0.28 + Math.random() * 0.2;
  _q.setFromUnitVectors(FRONT, n).multiply(_r.setFromAxisAngle(FRONT, Math.random() * 6.283));
  decals.setMatrixAt(i, _m.compose(_p.copy(p).addScaledVector(n, 0.008), _q, _s.set(s, s, s))); decals.setColorAt(i, _c.set(color));
  decals.count = Math.max(decals.count, i + 1); decals.instanceMatrix.needsUpdate = decals.instanceColor.needsUpdate = true;
}
/* targets: [{ box, hit() }] */
export function updatePaint(dt, targets, eye) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const o = shots[i]; o.t += dt; o.v.y -= o.drop * dt; _d.copy(o.v).multiplyScalar(dt);
    let best = null, who = null, net = false, mov = false;
    for (const s of SOLIDS) { const h = segBox(o.p, _d, s); if (h && (!best || h.t < best.t)) { best = h; net = !!s.net; mov = !!s.move; } }
    if (_d.y < 0 && o.p.y + _d.y < 0) { const t = -o.p.y / _d.y; if (!best || t < best.t) { best = { t, n: 'y', s: 1 }; net = mov = false; } }
    for (const g of targets) { if (g.id && g.id === o.by) continue; const h = segBox(o.p, _d, g.box); if (h && (!best || h.t < best.t)) { best = h; who = g; } }
    if (best) {
      o.p.addScaledVector(_d, best.t); _n.set(0, 0, 0); _n[best.n] = best.s; splash(o.p, _n, o.c);
      if (who) who.hit(o); else { if (!net && !mov) decal(o.p, _n, o.c); play(net ? 'clink' : 'splat', 1 / (1 + o.p.distanceTo(eye) * 0.15)); }
      shots.splice(i, 1);
    } else { o.p.add(_d); if (o.t > 3) shots.splice(i, 1); }
  }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.v.y -= 12 * dt; b.p.addScaledVector(b.v, dt); if (b.t > 0.6 || b.p.y < 0) bits.splice(i, 1); }
  let n = 0; _q.identity();
  const put = (p, s, c) => { if (n >= MAXB) return; balls.setMatrixAt(n, _m.compose(p, _q, _s.set(s, s, s))); balls.setColorAt(n++, _c.set(c)); };
  for (const o of shots) put(_p.copy(o.p).addScaledVector(o.off, Math.max(0, 1 - o.t / 0.08)), 0.045, o.c);
  for (const b of bits) put(b.p, b.s, b.c);
  balls.count = n; balls.instanceMatrix.needsUpdate = balls.instanceColor.needsUpdate = true;
}