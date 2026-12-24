import * as THREE from 'three';
import { SOLIDS, segBox } from './solids.js';
import { aimSkin, hitSkin, stick, cleanSkin } from './skin.js';
import { play } from './sound.js';
/* 날아가는 물감탄 · 튀는 방울 · 겉면에 남는 자국 (오래된 것부터 지워진다) */
const V3 = THREE.Vector3, MAXB = 300;
const shots = [], bits = []; let balls, looks, wet, skin = [];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3(), _p = new V3(), _d = new V3(), _n = new V3(), _c = new THREE.Color();
function splatTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#fff';
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  dot(64, 64, 26);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + Math.random() * 0.3, d = 22 + Math.random() * 32; dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 10 - d * 0.14); dot(64 + Math.cos(a) * d * 0.7, 64 + Math.sin(a) * d * 0.7, 7); }
  return new THREE.CanvasTexture(cv);
}
export function buildPaint(scene) {
  const mark = { map: splatTex(), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  /* [낮, 밤(스스로 빛난다)] */
  looks = [[new THREE.MeshStandardMaterial({ roughness: 0.2 }), new THREE.MeshStandardMaterial({ ...mark, roughness: 0.18 })], [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(mark)]];
  balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), looks[0][0], MAXB); wet = looks[0][1];
  balls.setColorAt(0, _c.set(0xffffff)); balls.count = 0; balls.frustumCulled = false; scene.add(balls);
}
export function glowPaint(on) { [balls.material, wet] = looks[on ? 1 : 0]; }
export function clearPaint() { shots.length = bits.length = jobs.length = 0; balls.count = 0; cleanSkin(skin); }
/* 지금 맵의 겉면 (maps.js 가 바꿔 넣는다) */
export function setSkin(s) { skin = s; }
/* off: 총구에서 나온 것처럼 보이게 하는 어긋남. 0.08초 동안 조준점 쪽으로 모인다 · run 날아온 거리 */
export function spawnShot(p, v, off, color, drop, by) { shots.push({ p: p.clone(), v: v.clone(), off: off.clone(), c: color, drop, by, t: 0, run: 0 }); }
const jobs = [];
export const readyWalls = () => aimSkin(skin), wallHit = (p, dir, len) => hitSkin(skin, p, dir, len);
export function paintBurst(p, color) {
  const o = p.clone(); o.y += 0.1; const any = () => new V3(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize();
  for (let i = 0; i < 70 && bits.length < 240; i++) bits.push({ p: o.clone(), v: any().multiplyScalar(2 + Math.random() * 7), s: 0.02 + Math.random() * 0.045, t: 0, c: color });
  for (let i = 0; i < 34; i++) jobs.push({ p: o, d: any(), c: color });
}
function splash(p, n, color) {
  for (let i = 0; i < 9 && bits.length < 200; i++) bits.push({ p: p.clone(), v: new V3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(4).addScaledVector(n, 2), s: 0.012 + Math.random() * 0.02, t: 0, c: color });
}
/* targets: [{ box, hit() }] */
export function updatePaint(dt, targets, eye) {
  if (dt <= 0) return;
  if (shots.length || jobs.length) aimSkin(skin);
  for (let i = 0; i < 6 && jobs.length; i++) { const j = jobs.pop(), h = hitSkin(skin, j.p, j.d, 3); if (h) stick(h, 0.9 - 0.18 * h.d + Math.random() * 0.25, j.c, wet); }
  for (let i = shots.length - 1; i >= 0; i--) {
    const o = shots[i]; o.t += dt; o.v.y -= o.drop * dt; _d.copy(o.v).multiplyScalar(dt); const L = _d.length(); _n.copy(_d).divideScalar(L);
    /* 벽과 물건은 보이는 겉면에, 철망과 사람은 상자에 맞는다. 다가오는 놀이기구를 놓치지 않게 조금 뒤에서부터 본다 */
    let best = Infinity, box = null, spot = null, who = null; const back = Math.min(0.2, o.run), h = hitSkin(skin, _p.copy(o.p).addScaledVector(_n, -back), _n, L + back);
    if (h) { best = Math.max(0, (h.d - back) / L); spot = h; }
    for (const s of SOLIDS) if (s.net) { const q = segBox(o.p, _d, s); if (q && q.t < best) { best = q.t; box = q; spot = null; } }
    for (const g of targets) { if (g.id && g.id === o.by) continue; const q = segBox(o.p, _d, g.box); if (q && q.t < best) { best = q.t; box = q; spot = null; who = g; } }
    if (best < Infinity) {
      if (spot) { o.p.copy(spot.at); _n.copy(spot.out); } else { o.p.addScaledVector(_d, best); _n.set(0, 0, 0); _n[box.n] = box.s; }
      splash(o.p, _n, o.c);
      if (who) who.hit(o); else { if (spot) stick(spot, 0.28 + Math.random() * 0.2, o.c, wet); play(spot ? 'splat' : 'clink', 1 / (1 + o.p.distanceTo(eye) * 0.15)); }
      shots.splice(i, 1);
    } else { o.p.add(_d); o.run += L; if (o.t > 3 || o.p.y < -1) shots.splice(i, 1); }
  }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.v.y -= 12 * dt; b.p.addScaledVector(b.v, dt); if (b.t > 0.6 || b.p.y < 0) bits.splice(i, 1); }
  let n = 0; _q.identity();
  const put = (p, s, c) => { if (n >= MAXB) return; balls.setMatrixAt(n, _m.compose(p, _q, _s.set(s, s, s))); balls.setColorAt(n++, _c.set(c)); };
  for (const o of shots) put(_p.copy(o.p).addScaledVector(o.off, Math.max(0, 1 - o.t / 0.08)), 0.045, o.c);
  for (const b of bits) put(b.p, b.s, b.c);
  balls.count = n; balls.instanceMatrix.needsUpdate = balls.instanceColor.needsUpdate = true;
}