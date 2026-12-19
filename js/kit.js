import * as THREE from 'three';
import { rbox } from './shape.js';
/* 맵을 짓는 도구 모음. 맵마다 begin 으로 시작하고, 다 놓은 뒤 bake 로 재질별로 합친다 */
export const PI = Math.PI, Q = PI / 2, V3 = THREE.Vector3, UP = new V3(0, 1, 0), FONT = '"Black Han Sans","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
export const rand = (a, b) => a + Math.random() * (b - a), mix = (a, b, t) => a + (b - a) * t;
const ONE = new V3(1, 1, 1), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _a = new V3();
/* 지금 짓는 맵: root 담는 곳 · solids 부딪히는 상자 · bulbs 작은 전구 자리 */
export let root, solids, bulbs;
let buckets, frame, zones, title, glow;
export function begin(r, name, light = 1) { root = r; title = name; glow = light; solids = []; bulbs = []; zones = []; buckets = new Map(); frame = null; }

/* ── 그림판 ── */
export function sheet(w, h, draw, wrap) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w); cv.height = Math.round(h); const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.redo = () => { g.save(); g.clearRect(0, 0, cv.width, cv.height); draw(g, cv.width, cv.height); g.restore(); t.needsUpdate = true; }; t.redo(); return t;
}
/* 글꼴이 늦게 오면 다시 그린다 */
export const lettered = (t, text) => { if (document.fonts) document.fonts.load('40px "Black Han Sans"', text).then(t.redo, () => {}); return t; };
/* u 를 주면 무늬가 u 미터마다 반복된다 */
export const mat = (o, u) => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o)); if (u) m.userData.u = u; return m; };
export const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

/* ── 놓기 ── */
export function put(geo, m, x, y, z, cast = true, ry = 0, rx = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo; _m.compose(_a.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), ONE); if (frame) _m.premultiply(frame); g.applyMatrix4(_m);
  const key = m.uuid + cast; let b = buckets.get(key); if (!b) buckets.set(key, b = { m, cast, position: [], normal: [], uv: [] });
  for (const k of ['position', 'normal', 'uv']) b[k].push(g.attributes[k].array);
}
export function bake(target = root) {
  buckets.forEach(b => {
    const g = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = new Float32Array(b[k].reduce((n, v) => n + v.length, 0)); let o = 0; for (const v of b[k]) { A.set(v, o); o += v.length; } g.setAttribute(k, new THREE.BufferAttribute(A, s)); }
    const o = new THREE.Mesh(g, b.m); o.castShadow = b.cast; o.receiveShadow = true; o.renderOrder = b.m.userData.order || 0; target.add(o);
  });
}
/* 따로 움직일 덩어리 (안쪽은 그 덩어리 기준 좌표) */
export function ride(x, y, z, fn) { const g = new THREE.Group(), kb = buckets, kf = frame; g.position.set(x, y, z); root.add(g); buckets = new Map(); frame = null; fn(); bake(g); buckets = kb; frame = kf; return g; }
/* 자리와 방향을 옮겨 놓고 그린다 (부딪히는 상자는 옮겨지지 않는다) */
export function place(x, y, z, ry, fn) { const k = frame, f = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), ONE); if (k) f.premultiply(k); frame = f; fn(); frame = k; }

/* ── 모양 ── */
export const scaleUV = (g, f) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) { const s = f(i); a.setXY(i, a.getX(i) * s[0], a.getY(i) * s[1]); } return g; };
export function box(m, x, y, z, w, h, d, cast = true, ry = 0, rx = 0, rz = 0) {
  const u = m.userData.u; if (!u) { put(rbox(w, h, d, 0.04), m, x, y, z, cast, ry, rx, rz); return; }
  const s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; put(scaleUV(new THREE.BoxGeometry(w, h, d), i => [s[i >> 2][0] / u, s[i >> 2][1] / u]), m, x, y, z, cast, ry, rx, rz);
}
/* S 부딪히는 상자만 · B 부딪히고 보이는 상자 (m 이 없으면 안 보인다) · C 가운데 자리와 크기로 */
export const S = (x0, x1, y0, y1, z0, z1) => { solids.push({ x0, x1, y0, y1, z0, z1 }); };
export function B(m, x0, x1, y0, y1, z0, z1) { S(x0, x1, y0, y1, z0, z1); if (m) box(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); }
export const C = (m, x, z, w, d, h, y = 0) => B(m, x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2);
/* 둥근 것은 네모 넷을 겹쳐서 부딪힌다 */
export const circ = (x, z, r, y0, y1) => { for (const a of [0.27, 0.62, 0.95, 1.3]) { const p = r * Math.cos(a), q = r * Math.sin(a); S(x - p, x + p, y0, y1, z - q, z + q); } };
export const tube = (m, r0, r1, h, x, y, z, ru = 1, rv = 1, n = 32, open = false) => put(scaleUV(new THREE.CylinderGeometry(r0, r1, h, n, 1, open), () => [ru, rv]), m, x, y, z);
export const cone = (m, r, h, x, y, z, ru = 8, n = 32, ry = 0) => put(scaleUV(new THREE.ConeGeometry(r, h, n), () => [ru, 1]), m, x, y, z, true, ry);
export const ball = (m, r, x, y, z) => put(new THREE.SphereGeometry(r, 18, 12), m, x, y, z);
export const ring = (m, R, r, x, y, z, rx = Q, ry = 0) => put(new THREE.TorusGeometry(R, r, 8, 56), m, x, y, z, true, ry, rx);
export function bar(m, a, b, r, r1 = r) { const p = new V3(...a), q = new V3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r1, r, d.length(), 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); p.add(q).multiplyScalar(0.5); put(g, m, p.x, p.y, p.z); }
/* 비스듬한 기둥: 토막마다 부딪히는 상자를 둔다 */
export function leg(m, a, b, r, n = 7) {
  bar(m, a, b, r); for (let i = 0; i < n; i++) { const L = [0, 1, 2].map(k => { const p = mix(a[k], b[k], i / n), q = mix(a[k], b[k], (i + 1) / n), e = k === 1 ? 0 : r * 0.9; return [Math.min(p, q) - e, Math.max(p, q) + e]; }); S(...L[0], ...L[1], ...L[2]); }
}
/* 벽에 붙는 그림 */
export const art = (m, w, h, x, y, z, ry, off = 0.013) => put(new THREE.PlaneGeometry(w, h), m, x + Math.sin(ry) * off, y, z + Math.cos(ry) * off, false, ry);
export function steps(m, ax, dir, s, lo, hi, n, rise = 0.3) { for (let i = 0; i < n; i++) { const a = s + dir * i * 0.42, b = a + dir * 0.42, p = Math.min(a, b), q = Math.max(a, b), h = rise * (i + 1); if (ax === 'x') B(m, p, q, 0, h, lo, hi); else B(m, lo, hi, 0, h, p, q); } }
/* 벽 한 줄. holes: [가운데, 폭, 아래, 위] */
export function row(m, ax, u0, u1, at, H, holes = []) {
  const P = (a, b, lo, hi) => { if (b - a < 0.01 || hi - lo < 0.01) return; if (ax) B(m, a, b, lo, hi, at - 0.15, at + 0.15); else B(m, at - 0.15, at + 0.15, lo, hi, a, b); };
  let u = u0; for (const [c, w, lo, hi] of holes) { P(u, c - w / 2, 0, H); P(c - w / 2, c + w / 2, 0, lo); P(c - w / 2, c + w / 2, hi, H); u = c + w / 2; } P(u, u1, 0, H);
}

/* ── 불빛과 검사 ── */
export const bulb = (x, y, z) => { const p = new V3(x, y, z); if (frame) p.applyMatrix4(frame); bulbs.push(p); };
export function lamp(x, y, z, c, power, far) { const l = new THREE.PointLight(c, power * glow, far, 2); l.position.set(x, y, z); root.add(l); }
/* 겹침 검사: 차지하는 자리를 적어 두고 마지막에 서로 견준다 */
export const zone = (name, x0, x1, z0, z1) => { zones.push([name, x0, x1, z0, z1]); };
export function check() { for (let i = 0; i < zones.length; i++) for (let j = 0; j < i; j++) { const a = zones[i], b = zones[j]; if (Math.min(a[2], b[2]) - Math.max(a[1], b[1]) > 0.02 && Math.min(a[4], b[4]) - Math.max(a[3], b[3]) > 0.02) console.warn(`[${title}] 겹침: ${a[0]} ↔ ${b[0]}`); } }