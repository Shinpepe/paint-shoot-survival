import * as THREE from 'three';
import { rbox } from './shape.js';
/* 노을 놀이공원 60×60m. 북서 대관람차 · 북동 바이킹 · 남동 귀신의 집 · 남서 부스 골목 · 서 찻잔 · 동 범퍼카 · 가운데 회전목마 (x+ 동쪽, z+ 남쪽)
   sun 햇빛 · sky 하늘빛 · env 은은한 반사 · lamp 전등 밝기 */
export const DUSK = { sun: 2.7, sky: 0.85, env: 0.6, lamp: 1 };
const PI = Math.PI, Q = PI / 2, V3 = THREE.Vector3, ONE = new V3(1, 1, 1), UP = new V3(0, 1, 0);
const rand = (a, b) => a + Math.random() * (b - a), mix = (a, b, t) => a + (b - a) * t;
const FONT = '"Black Han Sans","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _a = new V3(), _b = new V3();
let root, solids, buckets, frame, bulbs, zones, M;

/* ── 그림판 ── */
function sheet(w, h, draw, wrap) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w); cv.height = Math.round(h); const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.redo = () => { g.save(); g.clearRect(0, 0, cv.width, cv.height); draw(g, cv.width, cv.height); g.restore(); t.needsUpdate = true; }; t.redo(); return t;
}
/* 글꼴이 늦게 오면 다시 그린다 */
const lettered = (t, text) => { if (document.fonts) document.fonts.load('40px "Black Han Sans"', text).then(t.redo, () => {}); return t; };
const mat = (o, u) => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o)); if (u) m.userData.u = u; return m; };
const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.55 ? `rgba(40,25,35,${a})` : `rgba(255,250,235,${a})`; g.fillRect(rand(0, w), rand(0, h), rand(1, 4), rand(1, 4)); } };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

/* ── 세우기 도구 ── */
function put(geo, m, x, y, z, cast = true, ry = 0, rx = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo; _m.compose(_a.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), ONE); if (frame) _m.premultiply(frame); g.applyMatrix4(_m);
  const key = m.uuid + cast; let b = buckets.get(key); if (!b) buckets.set(key, b = { m, cast, position: [], normal: [], uv: [] });
  for (const k of ['position', 'normal', 'uv']) b[k].push(g.attributes[k].array);
}
function bake(target) {
  buckets.forEach(b => {
    const g = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = new Float32Array(b[k].reduce((n, v) => n + v.length, 0)); let o = 0; for (const v of b[k]) { A.set(v, o); o += v.length; } g.setAttribute(k, new THREE.BufferAttribute(A, s)); }
    const o = new THREE.Mesh(g, b.m); o.castShadow = b.cast; o.receiveShadow = true; target.add(o);
  });
}
/* 따로 움직일 덩어리 (안쪽은 그 덩어리 기준 좌표) */
function ride(x, y, z, fn) { const g = new THREE.Group(), kb = buckets, kf = frame; g.position.set(x, y, z); root.add(g); buckets = new Map(); frame = null; fn(); bake(g); buckets = kb; frame = kf; return g; }
/* 자리와 방향을 옮겨 놓고 그린다 (부딪히는 상자는 옮겨지지 않는다) */
function place(x, y, z, ry, fn) { const k = frame, f = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), ONE); if (k) f.premultiply(k); frame = f; fn(); frame = k; }
const scaleUV = (g, f) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) { const s = f(i); a.setXY(i, a.getX(i) * s[0], a.getY(i) * s[1]); } return g; };
function box(m, x, y, z, w, h, d, cast = true, ry = 0, rx = 0, rz = 0) {
  const u = m.userData.u; if (!u) { put(rbox(w, h, d, 0.04), m, x, y, z, cast, ry, rx, rz); return; }
  const s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; put(scaleUV(new THREE.BoxGeometry(w, h, d), i => [s[i >> 2][0] / u, s[i >> 2][1] / u]), m, x, y, z, cast, ry, rx, rz);
}
const S = (x0, x1, y0, y1, z0, z1) => { solids.push({ x0, x1, y0, y1, z0, z1 }); };
function B(m, x0, x1, y0, y1, z0, z1) { S(x0, x1, y0, y1, z0, z1); box(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); }
const C = (m, x, z, w, d, h, y = 0) => B(m, x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2);
/* 둥근 것은 네모 넷을 겹쳐서 부딪힌다 */
const circ = (x, z, r, y0, y1) => { for (const a of [0.27, 0.62, 0.95, 1.3]) { const p = r * Math.cos(a), q = r * Math.sin(a); S(x - p, x + p, y0, y1, z - q, z + q); } };
const tube = (m, r0, r1, h, x, y, z, ru = 1, rv = 1, n = 32, open = false) => put(scaleUV(new THREE.CylinderGeometry(r0, r1, h, n, 1, open), () => [ru, rv]), m, x, y, z);
const cone = (m, r, h, x, y, z, ru = 8, n = 32, ry = 0) => put(scaleUV(new THREE.ConeGeometry(r, h, n), () => [ru, 1]), m, x, y, z, true, ry);
const ball = (m, r, x, y, z) => put(new THREE.SphereGeometry(r, 18, 12), m, x, y, z);
const ring = (m, R, r, x, y, z, rx = Q, ry = 0) => put(new THREE.TorusGeometry(R, r, 8, 56), m, x, y, z, true, ry, rx);
function bar(m, a, b, r, r1 = r) { const p = new V3(...a), q = new V3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r1, r, d.length(), 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); p.add(q).multiplyScalar(0.5); put(g, m, p.x, p.y, p.z); }
/* 비스듬한 기둥: 토막마다 부딪히는 상자를 둔다 */
function leg(m, a, b, r, n = 7) {
  bar(m, a, b, r); for (let i = 0; i < n; i++) { const L = [0, 1, 2].map(k => { const p = mix(a[k], b[k], i / n), q = mix(a[k], b[k], (i + 1) / n), e = k === 1 ? 0 : r * 0.9; return [Math.min(p, q) - e, Math.max(p, q) + e]; }); S(...L[0], ...L[1], ...L[2]); }
}
const art = (m, w, h, x, y, z, ry, off = 0.014) => put(new THREE.PlaneGeometry(w, h), m, x + Math.sin(ry) * off, y, z + Math.cos(ry) * off, false, ry);
function steps(m, ax, dir, s, lo, hi, n, rise = 0.3) { for (let i = 0; i < n; i++) { const a = s + dir * i * 0.42, b = a + dir * 0.42, p = Math.min(a, b), q = Math.max(a, b), h = rise * (i + 1); if (ax === 'x') B(m, p, q, 0, h, lo, hi); else B(m, lo, hi, 0, h, p, q); } }
/* 벽 한 줄. holes: [가운데, 폭, 아래, 위] */
function row(m, ax, u0, u1, at, H, holes = []) {
  const P = (a, b, lo, hi) => { if (b - a < 0.01 || hi - lo < 0.01) return; if (ax) B(m, a, b, lo, hi, at - 0.15, at + 0.15); else B(m, at - 0.15, at + 0.15, lo, hi, a, b); };
  let u = u0; for (const [c, w, lo, hi] of holes) { P(u, c - w / 2, 0, H); P(c - w / 2, c + w / 2, 0, lo); P(c - w / 2, c + w / 2, hi, H); u = c + w / 2; } P(u, u1, 0, H);
}
const bulb = (x, y, z) => { const p = new V3(x, y, z); if (frame) p.applyMatrix4(frame); bulbs.push(p); };
function string(a, b, sag = 0.6) {
  const A = new V3(...a), D = new V3(...b), n = Math.round(A.distanceTo(D) / 0.7), P = []; for (let i = 0; i <= n; i++) { const u = i / n, p = A.clone().lerp(D, u); p.y -= sag * 4 * u * (1 - u); P.push(p); if (i && i < n) bulb(p.x, p.y - 0.08, p.z); }
  root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), M.wire));
}
function lamp(x, y, z, c, power, far) { const l = new THREE.PointLight(c, power * DUSK.lamp, far, 2); l.position.set(x, y, z); root.add(l); }
/* 겹침 검사: 차지하는 자리를 적어 두고 마지막에 서로 견준다 */
const zone = (name, x0, x1, z0, z1) => { zones.push([name, x0, x1, z0, z1]); };
function check() { for (let i = 0; i < zones.length; i++) for (let j = 0; j < i; j++) { const a = zones[i], b = zones[j]; if (Math.min(a[2], b[2]) - Math.max(a[1], b[1]) > 0.02 && Math.min(a[4], b[4]) - Math.max(a[3], b[3]) > 0.02) console.warn(`[놀이공원] 겹침: ${a[0]} ↔ ${b[0]}`); } }
function sign(text, c, w, h, x, y, z, ry, lights = true) {
  const t = lettered(sheet(w * 120, h * 120, (g, W, H) => {
    g.fillStyle = c; g.fillRect(0, 0, W, H); g.strokeStyle = '#f3dca4'; g.lineWidth = H * 0.05; g.strokeRect(H * 0.09, H * 0.09, W - H * 0.18, H * 0.82);
    let s = H * 0.6; g.font = `400 ${s}px ${FONT}`; const k = g.measureText(text).width, L = W - H * 0.5; if (k > L) g.font = `400 ${s *= L / k}px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(20,10,30,.5)'; g.fillText(text, W / 2 + 3, H / 2 + 6); g.fillStyle = '#fff3d8'; g.fillText(text, W / 2, H / 2 + 2);
  }), text), m = mat({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.6 });
  place(x, y, z, ry, () => {
    put(rbox(w + 0.14, h + 0.14, 0.1, 0.04), M.gold, 0, 0, 0); put(new THREE.PlaneGeometry(w, h), m, 0, 0, 0.06, false);
    if (lights) { const n = Math.round(w / 0.38), k = Math.max(1, Math.round(h / 0.38)); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) bulb(-w / 2 + w * i / n, s * (h / 2 + 0.04), 0.07); for (let i = 1; i < k; i++) for (const s of [-1, 1]) bulb(s * (w / 2 + 0.04), -h / 2 + h * i / k, 0.07); }
  });
}

/* ── 재질 ── */
function materials() {
  const board = sheet(512, 512, (g, w, h) => {
    for (let i = 0; i < 6; i++) { const y = i * h / 6, H = h / 6; g.fillStyle = `hsl(35,7%,${rand(82, 96)}%)`; g.fillRect(0, y, w, H); g.strokeStyle = 'rgba(70,45,35,.12)'; g.lineWidth = 2; for (let k = 0; k < 7; k++) { const v = y + rand(8, H - 6); g.beginPath(); g.moveTo(0, v); g.bezierCurveTo(w * 0.3, v + rand(-6, 6), w * 0.7, v + rand(-6, 6), w, v); g.stroke(); } g.fillStyle = 'rgba(35,20,30,.5)'; g.fillRect(0, y, w, 4); const x = rand(70, w - 70); g.fillRect(x, y, 3, H); for (const e of [-12, 14]) for (const v of [18, H - 14]) dot(g, x + e, y + v, 3, 'rgba(45,30,30,.5)'); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(120,85,60,${rand(0.1, 0.3)})`; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(4, 20), rand(2, 6), 0, 0, 7); g.fill(); } speck(g, w, h, 2200, 0.06);
  }, true);
  const wall = sheet(512, 512, (g, w, h) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); for (let i = 0; i < 50; i++) { const x = rand(0, w), y = rand(0, h), r = rand(30, 110), a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, 'rgba(120,90,90,.08)'); a.addColorStop(1, 'rgba(120,90,90,0)'); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); } speck(g, w, h, 3500, 0.05); }, true);
  const slab = sheet(512, 512, (g, w, h) => { for (let r = 0; r < 4; r++) for (let i = -1; i < 3; i++) { const x = i * 256 + (r % 2) * 128; g.fillStyle = `hsl(32,10%,${rand(76, 88)}%)`; g.fillRect(x, r * 128, 256, 128); g.strokeStyle = 'rgba(60,45,55,.4)'; g.lineWidth = 5; g.strokeRect(x, r * 128, 256, 128); } speck(g, w, h, 4000, 0.07); }, true);
  const T = (map, color, u, o) => mat(Object.assign({ map, color }, o), u), P = (color, roughness = 0.6, o) => mat(Object.assign({ color, roughness }, o));
  const stripe = c => mat({ map: sheet(128, 64, (g, w, h) => { g.fillStyle = '#f5ecdc'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w / 2, h); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, 3, h); g.fillRect(w / 2, 0, 3, h); speck(g, w, h, 160, 0.05); }, true), side: THREE.DoubleSide }, 0.8);
  const shine = (w, h, draw, e = 0.6) => { const t = sheet(w, h, draw); return mat({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: e, roughness: 0.5 }); }, TOY = ['#5fa8a0', '#8b7cc4', '#e2c070', '#a35c78', '#7f9fc4', '#efe4cf'];
  /* 인형: 귀가 있는 동그란 친구들 */
  const toy = (g, x, y, r, c) => { dot(g, x - r * 0.62, y - r * 0.75, r * 0.36, c); dot(g, x + r * 0.62, y - r * 0.75, r * 0.36, c); dot(g, x, y, r, c); dot(g, x, y + r * 0.3, r * 0.45, 'rgba(255,250,235,.8)'); for (const s of [-1, 1]) dot(g, x + s * r * 0.36, y - r * 0.12, r * 0.12, '#2a2338'); dot(g, x, y + r * 0.16, r * 0.12, '#2a2338'); };
  M = {
    cream: T(wall, 0xeee2cf, 2.4), lilac: T(wall, 0xb9aed6, 2.4), mint: T(wall, 0xa9cfc6, 2.4), teal: T(board, 0x4d9c96, 1.8), violet: T(board, 0x7867ae, 1.8), plum: T(board, 0x87495f, 1.8), navy: T(board, 0x474f7c, 1.8), wood: T(board, 0xb08358, 1.6), stone: T(slab, 0xd3cac2, 1.6),
    white: P(0xf4ecde), gold: P(0xdcb25a, 0.35, { metalness: 0.35 }), dark: P(0x37324a, 0.75), metal: P(0x7b7f92, 0.4, { metalness: 0.4 }), roof: P(0x6b6480, 0.9), rubber: P(0x26232e, 0.9), bark: P(0x7c5a46, 0.95), water: P(0x68b6c6, 0.08), cTeal: P(0x3f928c, 0.35), cViolet: P(0x7563b4, 0.35), cPlum: P(0x8b4562, 0.35), cNavy: P(0x414b80, 0.35),
    sV: stripe('#7563b4'), sT: stripe('#3f928c'), sP: stripe('#8b4562'), sN: stripe('#414b80'), lit: new THREE.MeshBasicMaterial({ color: 0xffdf9c }), wire: new THREE.LineBasicMaterial({ color: 0x2c2638 }),
    leaf: T(sheet(256, 256, (g, w, h) => { g.fillStyle = '#5f8f58'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = `hsl(${rand(78, 122)},34%,${rand(28, 54)}%)`; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(3, 7), rand(2, 4), rand(0, 3), 0, 7); g.fill(); } }, true), 0xffffff, 1.2),
    check: T(sheet(256, 256, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = (i + (i >> 1)) % 2 ? '#8d95a8' : '#5c6280'; g.fillRect(i % 2 * 128, (i >> 1) * 128, 128, 128); } g.strokeStyle = 'rgba(25,20,35,.22)'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(20, 90), 0, rand(0.6, 2)); g.stroke(); } speck(g, w, h, 900, 0.07); }, true), 0xffffff, 2, { roughness: 0.45 }),
    mirror: P(0xd9e4ec, 0.05, { metalness: 0.9 }), win: shine(128, 160, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#ffe2a0'); a.addColorStop(1, '#d98f55'); g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,60,60,.45)'; g.fillRect(0, 0, w * 0.2, h); g.fillRect(w * 0.8, 0, w * 0.2, h); g.fillStyle = '#f4ecde'; g.fillRect(w / 2 - 4, 0, 8, h); g.fillRect(0, h * 0.42, w, 8); }, 0.5),
    front: shine(768, 336, (g, w, h) => { g.fillStyle = '#46395c'; g.fillRect(0, 0, w, h); for (const x of [18, w / 2 + 88]) { const L = w / 2 - 106, a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#ffe3a4'); a.addColorStop(1, '#b87452'); g.fillStyle = a; g.fillRect(x, 24, L, h - 76); for (const y of [142, 250]) { g.fillStyle = '#5b4038'; g.fillRect(x, y, L, 9); for (let i = 0; i < 5; i++) toy(g, x + 32 + i * (L - 60) / 4, y - 27, 24, TOY[(i + (y >> 5)) % 6]); } g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x + 40, h - 52); g.lineTo(x + 150, 24); g.lineTo(x + 205, 24); g.lineTo(x + 95, h - 52); g.fill(); } g.fillStyle = '#2f9088'; g.fillRect(w / 2 - 72, 24, 144, h - 24); g.fillStyle = '#ffdc98'; g.fillRect(w / 2 - 50, 48, 100, 150); dot(g, w / 2 + 52, 226, 8, '#e2c070'); }, 0.4),
    prize: shine(720, 300, (g, w, h) => { g.fillStyle = '#544070'; g.fillRect(0, 0, w, h); for (let r = 0; r < 3; r++) { for (let i = 0; i < 9; i++) toy(g, 48 + i * 78, 54 + r * 98, 30, TOY[(i * 2 + r) % 6]); g.fillStyle = '#d8b56a'; g.fillRect(0, 88 + r * 98, w, 9); } }, 0.35),
    curtain: T(sheet(512, 256, (g, w, h) => { for (let i = 0; i < 16; i++) { const a = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0); a.addColorStop(0, '#4d2540'); a.addColorStop(0.5, '#96506e'); a.addColorStop(1, '#4d2540'); g.fillStyle = a; g.fillRect(i * 32, 0, 32, h); } }, true), 0xffffff),
    ghost: shine(640, 384, (g, w, h) => {
      g.fillStyle = '#3a2f5c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) dot(g, rand(0, w), rand(0, h), rand(1, 3), 'rgba(255,240,200,.6)'); g.fillStyle = '#efe8f6'; g.beginPath(); g.moveTo(130, h); g.bezierCurveTo(110, 40, 250, 20, 320, 20); g.bezierCurveTo(390, 20, 530, 40, 510, h); g.closePath(); g.fill();
      for (const s of [-1, 1]) { g.fillStyle = '#2a2140'; g.beginPath(); g.ellipse(320 + s * 72, 170, 38, 56, s * 0.15, 0, 7); g.fill(); dot(g, 320 + s * 72, 160, 12, '#8ff0d0'); g.fillStyle = 'rgba(160,110,190,.5)'; g.beginPath(); g.ellipse(320 + s * 130, 240, 26, 15, 0, 0, 7); g.fill(); } g.fillStyle = '#2a2140'; g.beginPath(); g.moveTo(230, 262); g.quadraticCurveTo(320, 310, 410, 262); g.quadraticCurveTo(320, 400, 230, 262); g.fill(); g.fillStyle = '#efe8f6'; for (const x of [282, 340]) g.fillRect(x, 284, 20, 24);
    }, 0.4),
    clock: shine(256, 256, (g, w) => { dot(g, 128, 128, 126, '#dcb25a'); dot(g, 128, 128, 112, '#fff3d6'); g.strokeStyle = '#3a3150'; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i * PI / 6; g.lineWidth = i % 3 ? 5 : 11; g.beginPath(); g.moveTo(128 + Math.sin(a) * 88, 128 - Math.cos(a) * 88); g.lineTo(128 + Math.sin(a) * 102, 128 - Math.cos(a) * 102); g.stroke(); } for (const [a, l, k] of [[3.4, 50, 13], [1.2, 78, 8]]) { g.lineWidth = k; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); } dot(g, 128, 128, 10, '#3a3150'); }, 0.5),
  };
  M.leaf2 = T(M.leaf.map, 0xe4c878, 1.2);
}

/* ── 놀이기구 ── */
function horse(m, trim) {
  put(new THREE.CapsuleGeometry(0.2, 0.5, 6, 16).rotateX(Q), m, 0, 0, 0); ball(m, 0.225, 0, 0.02, 0.27); ball(m, 0.23, 0, 0.02, -0.28); bar(m, [0, 0.08, 0.34], [0, 0.56, 0.6], 0.14, 0.085); bar(m, [0, 0.6, 0.56], [0, 0.42, 0.88], 0.1, 0.065); ball(m, 0.1, 0, 0.59, 0.58); ball(m, 0.068, 0, 0.42, 0.88);
  for (const s of [-1, 1]) {
    put(new THREE.ConeGeometry(0.032, 0.12, 8), m, s * 0.05, 0.73, 0.55); ball(M.dark, 0.017, s * 0.083, 0.58, 0.67);
    for (const p of [[[0.11, -0.1, 0.3], [0.11, -0.3, 0.52], [0.11, -0.52, 0.4]], [[0.11, -0.1, -0.3], [0.11, -0.34, -0.46], [0.11, -0.56, -0.36]]]) { const q = p.map(v => [v[0] * s, v[1], v[2]]); bar(m, q[0], q[1], 0.065, 0.042); bar(m, q[1], q[2], 0.042, 0.036); ball(m, 0.044, ...q[1]); put(rbox(0.09, 0.07, 0.11, 0.02), trim, q[2][0], q[2][1], q[2][2]); }
  }
  for (let i = 0; i < 6; i++) ball(trim, 0.055, 0, 0.24 + i * 0.08, 0.28 + i * 0.045); bar(trim, [0, 0.1, -0.46], [0, -0.1, -0.6], 0.05, 0.07); bar(trim, [0, -0.1, -0.6], [0, -0.36, -0.58], 0.07, 0.02);
  put(rbox(0.44, 0.2, 0.46, 0.05), trim, 0, 0.08, 0); put(rbox(0.3, 0.09, 0.36, 0.04), M.cPlum, 0, 0.23, 0); put(rbox(0.28, 0.16, 0.07, 0.03), M.cPlum, 0, 0.29, -0.18); ring(M.gold, 0.085, 0.012, 0, 0.5, 0.76, 0.5);
}
/* 회전목마. lap 한 바퀴 도는 초 · bob 말이 오르내리는 폭(m) */
export const MERRY = { z: -2, lap: 22, bob: 0.18 };
function carousel() {
  const Z = MERRY.z; zone('회전목마', -5.7, 5.7, Z - 5.7, Z + 5.7); tube(M.wood, 5, 5.1, 0.3, 0, 0.15, Z, 6, 6, 64); ring(M.gold, 5.03, 0.05, 0, 0.27, Z); circ(0, Z, 5, 0, 0.3);
  const spot = i => ({ a: i * PI / 6, r: i % 2 ? 3.95 : 2.55 });
  /* 기둥 · 지붕 · 봉 */
  const top = ride(0, 0, Z, () => {
    tube(M.cream, 1, 1.05, 4.2, 0, 2.4, 0, 1, 1, 8); for (const y of [0.45, 2.75, 4.3]) tube(M.gold, 1.1, 1.1, 0.12, 0, y, 0, 1, 1, 8);
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * PI / 4; art(M.mirror, 0.56, 1.8, Math.sin(a) * 0.95, 1.62, Math.cos(a) * 0.95, a); art(i % 2 ? M.cTeal : M.cViolet, 0.6, 1.1, Math.sin(a) * 0.93, 3.5, Math.cos(a) * 0.93, a); }
    tube(M.wood, 5.5, 5.5, 0.06, 0, 4.5, 0, 6, 6, 48); tube(M.sV, 5.6, 5.6, 0.5, 0, 4.75, 0, 16, 1, 48, true); for (const y of [4.5, 5]) ring(M.gold, 5.6, 0.05, 0, y, 0); cone(M.sV, 5.85, 2.1, 0, 6.05, 0, 16, 48); ball(M.gold, 0.26, 0, 7.2, 0); cone(M.gold, 0.1, 0.5, 0, 7.6, 0, 1, 12);
    for (let i = 0; i < 12; i++) { const { a, r } = spot(i); bar(M.gold, [Math.cos(a) * r, 0.3, Math.sin(a) * r], [Math.cos(a) * r, 4.5, Math.sin(a) * r], 0.03); }
  });
  /* 말은 네 마리씩 세 무리로 나누어 번갈아 오르내린다 */
  const herds = [0, 1, 2].map(k => ride(0, 0, Z, () => { for (let i = k; i < 12; i += 3) { const { a, r } = spot(i); place(Math.cos(a) * r, 1.36, Math.sin(a) * r, -a, () => horse([M.white, M.cTeal, M.cNavy, M.white][i % 4], i % 2 ? M.gold : M.cViolet)); } }));
  /* 말 한 마리를 앞 · 가운데 · 뒤 상자로 나눈다 */
  const horses = []; for (let i = 0; i < 12; i++) {
    const boxes = [-0.42, 0, 0.42].map((off, j) => { S(0, 0, 1, 1, Z, Z); return Object.assign(solids[solids.length - 1], { off, move: new V3(), at: new V3(0, 1, Z), key: 200 + i * 3 + j }); });
    boxes.forEach(s => { s.body = boxes; }); horses.push({ ...spot(i), k: i % 3, boxes });
  }
  S(-0.95, 0.95, 0.3, 4.5, Z - 0.95, Z + 0.95); circ(0, Z, 5.6, 4.45, 5); circ(0, Z, 4, 5, 5.8); circ(0, Z, 2, 5.8, 6.8); for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI; bulb(Math.cos(a) * 5.68, 4.5, Z + Math.sin(a) * 5.68); } lamp(0, 3.6, Z, 0xffca85, 26, 13); return { top, herds, horses };
}
export const WHEEL = { x: -18, y: 8.8, z: -20, r: 6.2, n: 8, lap: 40 };
function ferris() {
  const { x, y, z, r, n } = WHEEL, paint = [M.cViolet, M.cTeal, M.cPlum, M.cNavy]; zone('대관람차', x - r - 1.1, x + r + 1.1, z - 2.5, z + 2.5);
  tube(M.gold, 0.62, 0.62, 0.02, x, 0.31, z);
  B(M.stone, x - 4.5, x + 4.5, 0, 0.3, z - 2.4, z + 2.4); for (const t of [-1, 1]) { for (const s of [-1, 1]) leg(M.white, [x + s * 3.6, 0.3, z + t * 2.1], [x, y, z + t * 1.7], 0.18); bar(M.gold, [x - 2, 4.05, z + t * 1.92], [x + 2, 4.05, z + t * 1.92], 0.07); }
  bar(M.gold, [x, y, z - 1.95], [x, y, z + 1.95], 0.28); for (const t of [-1, 1]) put(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 8).rotateX(Q), M.gold, x, y, z + t * 1.98);
  const wheel = ride(x, y, z, () => {
    for (const t of [-1.15, 1.15]) { ring(M.white, r, 0.09, 0, 0, t, 0); ring(M.cViolet, r * 0.66, 0.06, 0, 0, t, 0); for (let i = 0; i < n * 2; i++) { const a = i / n * PI; bar(i % 2 ? M.gold : M.white, [0, 0, t], [Math.cos(a) * r, Math.sin(a) * r, t], 0.04); } for (let i = 0; i < 40; i++) { const a = i / 20 * PI; ball(M.lit, 0.06, Math.cos(a) * (r + 0.1), Math.sin(a) * (r + 0.1), t); } }
    for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; bar(M.gold, [Math.cos(a) * r, Math.sin(a) * r, -1.15], [Math.cos(a) * r, Math.sin(a) * r, 1.15], 0.06); }
  });
  /* 관람차 칸: 원점 = 매달린 축. 동서 쪽이 열려 있다 */
  const pods = []; for (let i = 0; i < n; i++) {
    const a = i / n * 2 * PI, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, m = paint[i % 4], move = new V3(), from = solids.length;
    pods.push(ride(px, py, z, () => {
      box(M.wood, 0, -2.21, 0, 2, 0.12, 1.9); for (const s of [-1, 1]) { put(rbox(2, 0.42, 0.07, 0.03), m, 0, -1.94, s * 0.91); box(M.gold, 0, -1.72, s * 0.91, 2.04, 0.05, 0.09); put(new THREE.CircleGeometry(0.14, 20), M.gold, 0, -1.94, s * 0.95, false, s > 0 ? 0 : PI); for (const t of [-1, 1]) bar(M.white, [s * 0.95, -2.15, t * 0.9], [s * 0.95, -0.25, t * 0.9], 0.03); }
      put(rbox(2.16, 0.1, 2.04, 0.04), M.white, 0, -0.24, 0); cone(m, 1.45, 0.5, 0, 0.06, 0, 1, 4, PI / 4); ball(M.gold, 0.1, 0, 0.36, 0);
    })); S(px - 1, px + 1, py - 2.27, py - 2.15, z - 0.95, z + 0.95); for (const s of [-1, 1]) S(px - 1, px + 1, py - 2.15, py - 1.72, z + s * 0.91 - 0.04, z + s * 0.91 + 0.04); S(px - 1.05, px + 1.05, py - 0.3, py + 0.2, z - 1, z + 1);
    const boxes = solids.slice(from); boxes.forEach(s => Object.assign(s, { move, body: boxes, key: i + 1, at: pods[i].position })); Object.assign(pods[i].userData, { a, move, boxes });
  }
  rails('x', -23, -19.6, -16.3); rails('x', -16.4, -13, -16.3); sign('대관람차', '#5b4c94', 2.4, 0.6, -21.3, 1.75, -16.3, 0); return { wheel, pods };
}
export const SHIP = { x: 19, y: 9, z: -18.5, arc: 0.85, lap: 6 };
function viking() {
  const { x, y, z } = SHIP; zone('바이킹이 흔들리는 곳', x - 7.1, x + 7.1, z - 2.9, z + 2.9); for (const t of [-1, 1]) for (const s of [-1, 1]) { leg(M.cTeal, [x + s * 4.4, 0, z + t * 2.5], [x, y, z + t * 2.1], 0.2); C(M.stone, x + s * 4.4, z + t * 2.5, 0.7, 0.7, 0.25); }
  for (const t of [-1, 1]) bar(M.white, [x - 1.5, y - 3.1, z + t * 2.24], [x + 1.5, y - 3.1, z + t * 2.24], 0.08); bar(M.gold, [x, y, z - 2.4], [x, y, z + 2.4], 0.24); for (const t of [-1, 1]) ball(M.gold, 0.34, x, y, z + t * 2.45);
  const g = ride(x, y, z, () => {
    const s = new THREE.Shape(); s.moveTo(-4.3, -5.5); s.quadraticCurveTo(-3.2, -8.1, -1.6, -8.1); s.lineTo(1.6, -8.1); s.quadraticCurveTo(3.2, -8.1, 4.3, -5.5); s.lineTo(3.8, -5.6); s.quadraticCurveTo(2.9, -7, 1.8, -7); s.lineTo(-1.8, -7); s.quadraticCurveTo(-2.9, -7, -3.8, -5.6); s.closePath();
    put(scaleUV(new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -1), () => [0.6, 0.6]), M.wood, 0, 0, 0);
    for (const t of [-1, 1]) {
      for (const e of [-1, 1]) { bar(M.white, [0, 0, t * 1.7], [e * 2.5, -6.7, t * 1.02], 0.07); bar(M.gold, [e * 1.8, -6.95, t * 1.06], [e * 3, -6.55, t * 1.06], 0.05); bar(M.gold, [e * 3, -6.55, t * 1.06], [e * 4.1, -5.55, t * 1.06], 0.05); } bar(M.gold, [-1.8, -6.95, t * 1.06], [1.8, -6.95, t * 1.06], 0.05);
      for (let i = -2; i <= 2; i++) { put(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 24).rotateX(Q), [M.cTeal, M.cPlum, M.cViolet][(i + 2) % 3], i * 0.86, -7.5, t * 1.08); put(new THREE.SphereGeometry(0.09, 12, 8), M.gold, i * 0.86, -7.5, t * 1.13); }
    }
    for (const bx of [-1.4, 0, 1.4]) { put(rbox(0.36, 0.38, 1.7, 0.06), M.cNavy, bx, -6.8, 0); box(M.gold, bx, -6.4, 0, 0.06, 0.06, 1.8); }
    /* 양끝의 새 머리 장식 */
    for (const e of [-1, 1]) { bar(M.cTeal, [e * 4, -5.6, 0], [e * 4.35, -4.7, 0], 0.22, 0.15); ball(M.cTeal, 0.27, e * 4.4, -4.5, 0); put(new THREE.ConeGeometry(0.12, 0.4, 12), M.gold, e * 4.75, -4.52, 0, true, 0, 0, -e * Q); for (const t of [-1, 1]) ball(M.white, 0.06, e * 4.5, -4.4, t * 0.21); for (let i = 0; i < 3; i++) put(new THREE.ConeGeometry(0.06, 0.28, 8), M.gold, e * (4.3 - i * 0.1), -4.14 - i * 0.1, 0); }
  });
  /* 배를 잘게 나눈 상자들. 흔들릴 때마다 자리를 다시 잡는다 */
  const hull = []; for (let i = 0; i < 19; i++) {
    const lx = (i - 9) * 0.442, a = Math.abs(lx), u = Math.max(0, (a - 1.8) / 2), w = Math.max(0, (a - 1.6) / 2.7); S(x, x, 1, 1, z - 1.05, z + 1.05);
    hull.push(Object.assign(solids[solids.length - 1], { move: new V3(), at: new V3(x, y, z), key: 100 + i, body: hull, lx, top: Math.min(-5.45, -7 + 1.4 * u * u + (i === 6 || i === 9 || i === 12 ? 0.34 : 0)), low: -8.1 + 2.6 * w * w }));
  }
  /* 갑판: where 배 위의 자리 u 가 지금 있는 곳 · seek 그 x 에 있는 자리 (양끝 2.7m 까지 걸을 수 있다) */
  const base = u => -7 + 1.4 * Math.max(0, (Math.abs(u) - 1.8) / 2) ** 2, bench = u => [-1.4, 0, 1.4].some(b => Math.abs(u - b) < 0.2) ? 0.34 : 0;
  Object.assign(hull, {
    deck: true, z, half: 1.05, c: 1, n: 0,
    where(u) { const h = base(u); return { x: x + u * hull.c - h * hull.n, y: y + u * hull.n + h * hull.c + bench(u) }; },
    seek(px) { let lo = -2.7, hi = 2.7; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (x + m * hull.c - base(m) * hull.n < px) lo = m; else hi = m; } return (lo + hi) / 2; },
  }); g.userData.hull = hull;
  zone('바이킹 승강장', 15.24, 22.76, -15.2, -13.9); B(M.wood, 16.5, 21.5, 0, 1.2, -15.2, -13.9); box(M.gold, 19, 1.17, -13.88, 5, 0.06, 0.04); steps(M.stone, 'x', 1, 15.24, -15.2, -13.9, 3); steps(M.stone, 'x', -1, 22.76, -15.2, -13.9, 3); rails('x', 13, 25, -23.2); sign('바이킹', '#2f7f79', 2.2, 0.62, 19, 0.62, -13.88, 0); return g;
}
/* 찻잔. lap 한 바퀴 도는 초 */
export const CUPS = { x: -19, z: -2.5, r: 3.2, lap: 16 };
function teacups() {
  const { x: X, z: Z, r } = CUPS, paint = [M.sV, M.sT, M.sP]; zone('찻잔', X - 4.7, X + 4.7, Z - 4.7, Z + 4.7); tube(M.check, 4.6, 4.7, 0.25, X, 0.125, Z, 4, 4, 56); ring(M.gold, 4.62, 0.045, X, 0.23, Z); circ(X, Z, 4.6, 0, 0.25);
  const pot = ride(X, 0, Z, () => {
    put(new THREE.SphereGeometry(0.78, 28, 20).scale(1, 0.88, 1), M.white, 0, 1.05, 0); tube(M.gold, 0.5, 0.62, 0.16, 0, 0.33, 0); tube(M.cViolet, 0.36, 0.46, 0.14, 0, 1.74, 0); ball(M.gold, 0.12, 0, 1.9, 0); bar(M.white, [0.6, 0.95, 0], [1.1, 1.5, 0], 0.17, 0.09); ring(M.cViolet, 0.36, 0.06, -0.86, 1.1, 0, 0); for (let i = 0; i < 10; i++) { const a = i / 5 * PI; ball(i % 2 ? M.cTeal : M.cPlum, 0.09, Math.cos(a) * 0.73, 1.05, Math.sin(a) * 0.73); }
  }); circ(X, Z, 0.78, 0.25, 1.9);
  const L = [[0, 0.02], [0.55, 0.02], [0.62, 0.1], [0.92, 0.42], [1.03, 0.95], [0.97, 0.95], [0.85, 0.46], [0.5, 0.2], [0, 0.2]].map(p => new THREE.Vector2(...p));
  const cups = []; for (let i = 0; i < 6; i++) {
    const a = i * PI / 3, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, from = solids.length;
    const g = ride(x, 0.25, z, () => { tube(M.gold, 1.02, 1.02, 0.05, 0, 0.025, 0); put(scaleUV(new THREE.LatheGeometry(L, 36), () => [9, 1]), paint[i % 3], 0, 0, 0); ring(M.gold, 1, 0.035, 0, 0.95, 0); ring(M.white, 0.24, 0.055, 1.12, 0.55, 0, 0); });
    /* 바닥 하나와 벽 넷: 안에 들어가 앉을 수 있다 */
    S(x - 0.62, x + 0.62, 0.25, 0.45, z - 0.62, z + 0.62); for (const s of [-1, 1]) { S(x + s * 0.7 - 0.08, x + s * 0.7 + 0.08, 0.25, 1.2, z - 0.78, z + 0.78); S(x - 0.62, x + 0.62, 0.25, 1.2, z + s * 0.7 - 0.08, z + s * 0.7 + 0.08); }
    const boxes = solids.slice(from), move = new V3(); boxes.forEach(s => Object.assign(s, { move, body: boxes, key: 150 + i, at: g.position })); g.userData = { a, move, boxes }; cups.push(g);
  }
  return { pot, cups };
}
/* 미끄럼틀 탑: 거꾸로 걸어 올라가면 5m 높이까지 간다 */
function slide() {
  const X = -27, Z = 4.4, N = 48, R = 1.95, at = u => [u * 4 * PI, 5 - u * 4.6]; zone('미끄럼틀 탑', X - 2.5, X + 2.5, Z - 2.5, Z + 2.5);
  for (let i = 0; i < 8; i++) tube(i % 2 ? M.cream : M.teal, 1.26, 1.3, 1, X, 0.5 + i, Z, 4, 0.5); circ(X, Z, 1.3, 0, 8); for (const y of [0.1, 5.1, 8]) ring(M.gold, 1.32, 0.06, X, y, Z); cone(M.sT, 1.8, 1.9, X, 8.95, Z, 8); ball(M.gold, 0.16, X, 9.95, Z);
  for (let i = 0; i < 4; i++) art(M.win, 0.6, 0.85, X + Math.sin(i * Q) * 1.27, 6.5, Z + Math.cos(i * Q) * 1.27, i * Q, 0.03);
  const P = [], U = [], I = []; for (let i = 0; i <= N; i++) { const [a, y] = at(i / N); [[R - 0.48, 0.2], [R - 0.46, 0.012], [R + 0.46, 0.012], [R + 0.48, 0.2]].forEach(([r, h], j) => { P.push(X + Math.cos(a) * r, y + h, Z + Math.sin(a) * r); U.push(j / 3, i * 0.3); if (i < N && j < 3) { const k = i * 4 + j; I.push(k, k + 4, k + 1, k + 1, k + 4, k + 5); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); put(g, M.chute, 0, 0, 0);
  for (let i = 0; i <= N; i++) { const [a, y] = at(i / N), x = X + Math.cos(a) * R, z = Z + Math.sin(a) * R; S(x - 0.46, x + 0.46, y - 0.16, y, z - 0.46, z + 0.46); if (i % 6 === 0 && y > 0.8) bar(M.gold, [X + Math.cos(a) * 1.2, y - 0.5, Z + Math.sin(a) * 1.2], [X + Math.cos(a) * 2.2, y - 0.06, Z + Math.sin(a) * 2.2], 0.04); }
}
function bumper() {
  const x0 = 17.2, x1 = 28.8, z0 = -4.7, z1 = 3.7; zone('범퍼카장', 15.8, x1, z0, 4.4); B(M.check, x0, x1, 0, 0.1, z0, z1); B(M.navy, x0, x1, 3.3, 3.6, z0, z1);
  for (const x of [17.5, 23, 28.5]) for (const z of [-4.4, 3.4]) { C(M.white, x, z, 0.34, 0.34, 3.2, 0.1); box(M.gold, x, 3.18, z, 0.5, 0.14, 0.5); } for (const z of [-4.55, 3.55]) for (const [a, b] of [[18, 21.6], [24.4, 28]]) { B(M.plum, a, b, 0.1, 0.65, z - 0.12, z + 0.12); box(M.rubber, (a + b) / 2, 0.69, z, b - a + 0.06, 0.1, 0.32); } B(M.plum, 28.53, 28.77, 0.1, 0.65, -3.9, 2.9);
  steps(M.wood, 'z', -1, 4.4, 15.8, x0, 12); B(M.wood, 15.8, x0, 0, 3.6, -2.1, -0.64); for (const [a, b, c, d] of [[x0, x1, 3.5, z1], [x0, x1, z0, -4.5], [28.6, x1, -4.5, 3.5], [x0, 17.4, -4.5, -2.1], [x0, 17.4, -0.64, 3.5]]) { B(M.teal, a, b, 3.6, 4.5, c, d); box(M.gold, (a + b) / 2, 4.53, (c + d) / 2, b - a + 0.06, 0.07, d - c + 0.06); }
  C(M.stone, 26, -1, 1.6, 1.2, 1, 3.6); C(M.wood, 20.4, 1.2, 1.1, 1.1, 1.1, 3.6); sign('범퍼카', '#5b4c94', 3.4, 0.78, 23, 4.02, z1 + 0.06, 0); sign('범퍼카', '#5b4c94', 3.4, 0.78, 23, 4.02, z0 - 0.06, PI);
  [[19.4, -2.4, 0.3], [20.2, 1.5, 1.4], [23.2, -0.7, -0.5], [25.5, 1.9, 1.8], [26.7, -1.8, 0.2]].forEach(([x, z, ry], i) => {
    place(x, 0.1, z, ry, () => { put(rbox(1.3, 0.24, 1.9, 0.1), M.rubber, 0, 0.26, 0); put(rbox(1.12, 0.42, 1.66, 0.14), [M.cTeal, M.cPlum, M.cViolet, M.cNavy, M.cTeal][i], 0, 0.5, 0); put(rbox(0.72, 0.1, 0.62, 0.04), M.dark, 0, 0.73, 0.2); put(rbox(0.9, 0.5, 0.18, 0.07), [M.cTeal, M.cPlum, M.cViolet, M.cNavy, M.cTeal][i], 0, 0.86, 0.62); ring(M.dark, 0.16, 0.025, 0, 0.88, -0.22, 0.9); bar(M.metal, [0, 0.6, 0.76], [0, 3.15, 0.8], 0.022); for (const s of [-1, 1]) ball(M.lit, 0.085, s * 0.36, 0.55, -0.82); put(rbox(0.2, 0.02, 1.5, 0.01), M.white, 0, 0.72, -0.05); });
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), p = 0.6 * c + 0.86 * s, q = 0.6 * s + 0.86 * c; S(x - p, x + p, 0.1, 0.85, z - q, z + q);
  }); for (const x of [20.2, 25.8]) box(M.lit, x, 3.26, -0.5, 1.8, 0.06, 0.22, false); lamp(23, 2.9, -0.5, 0xffd7a0, 24, 12);
}
function haunted() {
  const x0 = 12.2, x1 = 24.6, z0 = 14.5, z1 = 24.5, H = 3.9, V = M.violet; zone('귀신의 집', x0, 26, 14.4, z1);
  row(V, true, x0, x1, z0 + 0.15, H, [[18.4, 2.8, 0, 3]]); row(V, true, x0, x1, z1 - 0.15, H, [[17.4, 1.6, 0, 2.4]]); row(V, false, z0 + 0.3, z1 - 0.3, x0 + 0.15, H, [[18, 1.4, 1, 2.2], [22.3, 1.6, 0, 2.4]]); row(V, false, z0 + 0.3, z1 - 0.3, x1 - 0.15, H, [[16.2, 1.6, 0, 2.4]]);
  B(M.roof, x0, x1, H, 4.2, z0, z1); for (const a of [[x0, 16.4, z0, z0 + 0.2], [20.4, x1, z0, z0 + 0.2], [x0, x1, z1 - 0.2, z1], [x0, x0 + 0.2, z0 + 0.2, z1 - 0.2], [x1 - 0.2, x1, z0 + 0.2, 17.2], [x1 - 0.2, x1, 18.62, z1 - 0.2]]) { B(V, a[0], a[1], 4.2, 5.1, a[2], a[3]); box(M.dark, (a[0] + a[1]) / 2, 5.14, (a[2] + a[3]) / 2, a[1] - a[0] + 0.08, 0.1, a[3] - a[2] + 0.08); }
  B(M.dark, 16.4, 20.4, 4.2, 6.6, z0, z0 + 0.2); art(M.ghost, 3.8, 2.28, 18.4, 5.4, z0, PI, 0.02); sign('귀신의 집', '#41336b', 3.2, 0.62, 18.4, 3.5, z0 - 0.06, PI);
  for (const [x, z] of [[13.7, 16], [23.1, 16]]) { tube(V, 1.12, 1.15, 2.8, x, 5.6, z, 4, 1.6, 10); circ(x, z, 1.13, 4.2, 7); tube(M.dark, 1.3, 1.3, 0.14, x, 7.02, z, 1, 1, 10); cone(M.navy, 1.45, 2.9, x, 8.5, z, 4, 10); ball(M.gold, 0.12, x, 10, z); art(M.win, 0.6, 0.9, x, 5.9, z - 1.1, PI, 0.03); }
  steps(M.stone, 'z', -1, z1, x1, 26, 14); B(M.stone, x1, 26, 0, 4.2, 17.2, 18.62);
  /* 가짜 창문과 비뚤어진 널빤지 */
  for (const [x, z, ry] of [[14.4, z0, PI], [22.4, z0, PI], [x0, 16, -Q], [x0, 20.2, -Q], [14.6, z1, 0], [20.4, z1, 0], [22.8, z1, 0]]) { art(M.win, 0.95, 1.2, x, 1.95, z, ry, 0.016); place(x, 1.95, z, ry, () => { for (const s of [-1, 1]) { box(M.dark, s * 0.52, 0, 0.04, 0.1, 1.36, 0.1); box(M.dark, 0, s * 0.64, 0.04, 1.14, 0.1, 0.1); } box(M.wood, 0, rand(-0.25, 0.2), 0.09, 1.3, 0.15, 0.04, true, 0, 0, rand(-0.35, 0.35)); }); }
  for (const s of [-1, 1]) box(M.gold, 18.4 + s * 1.46, 1.5, z0 - 0.04, 0.14, 3, 0.14);
  /* 양옆 벽 속으로 열리는 문 */
  const doors = [-1, 1].map(s => {
    const home = 18.4 + s * 0.7, g = ride(home, 0, z0 + 0.15, () => {
      box(M.plum, 0, 1.49, 0, 1.4, 2.94, 0.14); for (const t of [-1, 1]) { for (const y of [0.12, 1.3, 2.86]) box(M.gold, 0, y, t * 0.08, 1.36, 0.1, 0.04); put(new THREE.PlaneGeometry(0.62, 0.8), M.win, 0, 2.05, t * 0.075, false, t > 0 ? 0 : PI); ball(M.gold, 0.04, -s * 0.56, 1.05, t * 0.09); }
    }); S(home - 0.7, home + 0.7, 0.02, 2.96, z0 + 0.08, z0 + 0.22); const b = solids[solids.length - 1]; Object.assign(b, { move: new V3(), body: [b] }); g.userData = { home, dir: s, b }; return g;
  });
  row(M.plum, false, 14.8, 20.5, 15.5, H); row(M.plum, true, 15.65, 18.6, 20.35, H); row(M.plum, false, 18.2, 24.2, 21, H);
  C(M.wood, 13.2, 20.3, 0.8, 1.9, 0.75); C(M.wood, 19.8, 23.2, 1.6, 0.8, 0.75); C(M.dark, 22.8, 21, 1.4, 1.4, 1.3); C(M.wood, 17, 18.3, 0.9, 0.9, 0.9); C(M.stone, 23.6, 18.9, 0.8, 1.2, 1.1); for (const [x, z, c] of [[17.6, 17.4, 0xa07cff], [22.8, 20.2, 0x6fe0b8], [14, 21.4, 0xa07cff]]) { ball(M.lit, 0.11, x, 3.35, z); bar(M.dark, [x, 3.4, z], [x, H, z], 0.015); lamp(x, 3.1, z, c, 14, 9); }
  C(M.stone, 18.2, 19.4, 1.8, 1.3, 1, 4.2); C(M.dark, 15, 22.3, 1.3, 1.3, 1.2, 4.2);
  doors.haunt = spooky(); return doors;
}
/* 귀신의 집 꾸미기: 깨진 거울 · 융단 · 샹들리에 · 거미줄 · 촛불 · 호박등. 돌려주는 함수가 샹들리에를 흔든다 */
function spooky() {
  M.web = mat({ map: sheet(256, 256, g => { g.strokeStyle = 'rgba(235,230,245,.75)'; g.lineWidth = 2; for (let i = 0; i <= 6; i++) { const a = i / 6 * Q; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); g.stroke(); } for (let r = 40; r < 245; r += 34) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Q; if (!i) g.moveTo(r, 0); else { const m = a - Q / 12; g.quadraticCurveTo(Math.cos(m) * r * 0.86, Math.sin(m) * r * 0.86, Math.cos(a) * r, Math.sin(a) * r); } } g.stroke(); } }, true), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  M.carpet = mat({ map: sheet(256, 740, (g, w, h) => { g.fillStyle = '#5c2340'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d0a858'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 3; g.strokeRect(28, 28, w - 56, h - 56); for (let y = 90; y < h - 40; y += 112) { g.fillStyle = '#7d3557'; g.beginPath(); g.moveTo(w / 2, y - 42); g.lineTo(w / 2 + 52, y); g.lineTo(w / 2, y + 42); g.lineTo(w / 2 - 52, y); g.fill(); dot(g, w / 2, y, 12, '#d0a858'); } speck(g, w, h, 2500, 0.09); }) });
  put(new THREE.PlaneGeometry(1.8, 5.2), M.carpet, 18.4, 0.012, 17.45, false, 0, -Q);

  /* 금 간 유리: 깨진 점에서 뻗는 금과 빠진 조각. 0 네모 · 1 둥근 것 */
  const glass = [0, 1].map(k => mat({ roughness: 0.22, metalness: 0.3, map: sheet(256, 384, (g, w, h) => {
    const a = g.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#7f96aa'); a.addColorStop(0.45, '#dbe7ee'); a.addColorStop(1, '#6d7f97'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(20, h); g.lineTo(150, 0); g.lineTo(205, 0); g.lineTo(75, h); g.fill();
    const cx = [158, 100][k], cy = [130, 232][k], n = 13, A = [], P = []; for (let i = 0; i < n; i++) { A.push(i / n * 2 * PI + rand(-0.16, 0.16)); P.push([0, rand(34, 72), rand(105, 165), 520]); }
    const at = (i, r) => [cx + Math.cos(A[i % n]) * P[i % n][r], cy + Math.sin(A[i % n]) * P[i % n][r]];
    for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) {
      const gone = r === 0 ? i % 4 === 0 : r === 1 && i % 6 === 1; g.beginPath(); [at(i, r), at(i, r + 1), at(i + 1, r + 1), at(i + 1, r)].forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
      g.fillStyle = gone ? '#1d1828' : (i + r) % 2 ? `rgba(255,255,255,${rand(0, 0.2)})` : `rgba(30,30,60,${rand(0, 0.2)})`; g.fill(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(25,22,40,.85)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.stroke();
    }
  }) }));
  for (const [k, x, z, ry] of [[0, 15.65, 16.6, Q], [1, 20.85, 19.4, -Q], [0, 21.15, 20.2, Q], [1, 17.1, 20.5, 0]]) place(x, 1.8, z, ry, () => {
    if (k) { put(new THREE.CircleGeometry(0.5, 48).scale(0.95, 1.5, 1), glass[1], 0, 0, 0.03, false); put(new THREE.TorusGeometry(0.5, 0.05, 10, 56).scale(1, 1.56, 1), M.gold, 0, 0, 0.035); ball(M.gold, 0.08, 0, 0.83, 0.05); }
    else { put(new THREE.PlaneGeometry(0.9, 1.4), glass[0], 0, 0, 0.03, false); for (const s of [-1, 1]) { put(rbox(0.1, 1.58, 0.07, 0.03), M.gold, s * 0.48, 0, 0.035); put(rbox(1.06, 0.1, 0.07, 0.03), M.gold, 0, s * 0.74, 0.035); for (const t of [-1, 1]) ball(M.gold, 0.06, s * 0.48, t * 0.74, 0.06); } }
    /* 바닥에 떨어진 조각 */
    for (let i = 0; i < 5; i++) put(new THREE.CircleGeometry(rand(0.04, 0.09), 3), M.mirror, rand(-0.45, 0.45), -1.786, rand(0.12, 0.5), false, 0, -Q, rand(0, 6));
  });

  /* 구석의 거미줄 */
  for (const [x, z, ry, f] of [[16.3, 14.8, 0, 1], [15.65, 19.55, Q, 1], [12.5, 23.55, Q, 1], [13.15, 24.2, PI, -1], [20.2, 24.2, PI, 1], [23.65, 24.2, PI, 1], [24.3, 23.55, -Q, -1]]) put(scaleUV(new THREE.PlaneGeometry(1.3, 1.3), () => [f, 1]), M.web, x + Math.sin(ry) * 0.02, 3.24, z + Math.cos(ry) * 0.02, false, ry);

  /* 촛불과 호박등: 상자 위에 올린다 */
  const candle = (x, y, z, h) => { tube(M.cream, 0.05, 0.06, 0.02, x, y + 0.01, z, 1, 1, 12); tube(M.cream, 0.032, 0.038, h, x, y + h / 2, z, 1, 1, 10); ball(M.lit, 0.032, x, y + h + 0.035, z); };
  for (const [x, y, z, h] of [[13.05, 0.75, 19.8, 0.2], [13.28, 0.75, 19.68, 0.12], [19.4, 0.75, 23.3, 0.17], [19.62, 0.75, 23.12, 0.1], [23.5, 1.1, 18.5, 0.24], [23.72, 1.1, 18.62, 0.14], [23.45, 1.1, 19.3, 0.17]]) candle(x, y, z, h);
  const lobes = [...Array(7)].map((_, i) => [Math.cos(i / 7 * 2 * PI) * 0.12, Math.sin(i / 7 * 2 * PI) * 0.12]);
  /* 눈과 입을 호박 겉면에 맞춰 휘어 붙인다. tri 세모 · 아니면 웃는 입 */
  const carve = (cx, cy, w, h, tri) => {
    const g = new THREE.PlaneGeometry(w, h, 14, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i); if (tri) x *= 0.5 - y / h; else y += 3.5 * x * x; x += cx; y += cy; let z = 0;
      for (const [lx, lz] of lobes) { const d = 0.0225 - (x - lx) ** 2 - ((y - 0.17) / 1.15) ** 2; if (d > 0) z = Math.max(z, lz + Math.sqrt(d)); } p.setXYZ(i, x, y, z + 0.005);
    } put(g, M.lit, 0, 0, 0, false);
  };
  const pumpkin = (x, y, z, ry) => place(x, y, z, ry, () => { for (const [lx, lz] of lobes) put(new THREE.SphereGeometry(0.15, 24, 18).scale(1, 1.15, 1), M.cViolet, lx, 0.17, lz); bar(M.bark, [0, 0.3, 0], [0.03, 0.43, 0], 0.03, 0.02); carve(-0.07, 0.22, 0.075, 0.07, true); carve(0.07, 0.22, 0.075, 0.07, true); carve(0, 0.1, 0.17, 0.035, false); });
  pumpkin(17, 0.9, 18.3, 2.6); pumpkin(22.6, 1.3, 20.8, -2.4); pumpkin(23.1, 1.3, 21.3, -1.2);

  /* 샹들리에 */
  const lamp3 = ride(18.4, 3.88, 17.6, () => { bar(M.gold, [0, 0, 0], [0, -0.72, 0], 0.02); ring(M.gold, 0.5, 0.028, 0, -0.75, 0); for (let i = 0; i < 6; i++) { const a = i / 3 * PI, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5; bar(M.gold, [0, -0.5, 0], [x, -0.75, z], 0.015); candle(x, -0.74, z, 0.13); } ball(M.gold, 0.08, 0, -0.76, 0); });
  return t => { lamp3.rotation.z = Math.sin(t * 1.3) * 0.06; lamp3.rotation.x = Math.sin(t * 0.9) * 0.04; };
}
/* ── 건물과 소품 ── */
function rails(ax, a, b, at) {
  const L = ax === 'x' ? [a, b, at - 0.05, at + 0.05] : [at - 0.05, at + 0.05, a, b], n = Math.max(1, Math.round((b - a) / 1.7)); zone('울타리', ...L); S(L[0], L[1], 0, 1.05, L[2], L[3]);
  const p = (u, y) => ax === 'x' ? [u, y, at] : [at, y, u]; for (const y of [0.35, 0.68, 1.02]) bar(y > 1 ? M.gold : M.white, p(a, y), p(b, y), y > 1 ? 0.04 : 0.025); for (let i = 0; i <= n; i++) { const u = mix(a, b, i / n); bar(M.white, p(u, 0), p(u, 1.08), 0.04); ball(M.gold, 0.07, ...p(u, 1.12)); }
}
function house(x, z, w, d, h, m, awn, face, name, c) {
  const e = face === Q ? [0, 1, 0, 0] : face === -Q ? [1, 0, 0, 0] : face === PI ? [0, 0, 1, 0] : [0, 0, 0, 1]; zone(name, x - w / 2 - e[0], x + w / 2 + e[1], z - d / 2 - e[2], z + d / 2 + e[3]);
  S(x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2); S(x - w / 2 - 0.15, x + w / 2 + 0.15, h - 0.15, h + 0.12, z - d / 2 - 0.15, z + d / 2 + 0.15); box(m, x, h / 2, z, w, h, d); box(M.stone, x, 0.19, z, w + 0.08, 0.38, d + 0.08); put(rbox(w + 0.3, 0.25, d + 0.3, 0.06), M.white, x, h - 0.025, z); box(M.roof, x, h + 0.07, z, w - 0.1, 0.1, d - 0.1);
  for (const [ry, W, D] of [[0, w, d], [PI, w, d], [Q, d, w], [-Q, d, w]]) place(x, 0, z, ry, () => {
    const f = D / 2, n = Math.max(1, Math.floor(W / 2)), win = (u, y) => { put(new THREE.PlaneGeometry(0.9, 1.1), M.win, u, y, f + 0.016, false); for (const s of [-1, 1]) { box(M.white, u + s * 0.49, y, f + 0.03, 0.09, 1.24, 0.08); box(M.white, u, y + s * 0.6, f + 0.04, 1.12, 0.09, 0.12); } box(M.bark, u, y - 0.72, f + 0.12, 1, 0.14, 0.2); for (let i = 0; i < 7; i++) ball([M.leaf, M.cViolet, M.white][i % 3], 0.075, u - 0.42 + i * 0.14, y - 0.61, f + 0.12); };
    for (const s of [-1, 1]) box(M.white, s * (W / 2 - 0.06), h / 2, f + 0.02, 0.16, h, 0.06);
    if (ry === face) { put(new THREE.PlaneGeometry(W - 0.6, 2.2), M.front, 0, 1.3, f + 0.02, false); box(awn, 0, 2.66, f + 0.44, W - 0.3, 0.07, 1, true, 0, 0.3); bar(M.gold, [-W / 2 + 0.2, 2.5, f + 0.92], [W / 2 - 0.2, 2.5, f + 0.92], 0.03); sign(name, c, Math.min(W - 0.8, 3.4), 0.62, 0, h > 4.5 ? 3.7 : 3.3, f + 0.07, 0); }
    else for (let i = 0; i < n; i++) { const u = (i + 0.5) * W / n - W / 2; win(u, 1.75); if (h > 4.5) win(u, 3.85); }
  });
}
function booth(x, z, f, name, awn, c) {
  zone(name, x - 2.35, x + 2.35, z - 1.45, z + 1.45); C(M.wood, x, z, 4, 1.8, 0.98); box(M.white, x, 1.02, z, 4.14, 0.08, 1.94); B(M.plum, x - 2, x + 2, 1.06, 2.5, z - f * 0.84 - 0.06, z - f * 0.84 + 0.06); art(M.prize, 3.8, 1.4, x, 1.78, z - f * 0.84, f > 0 ? 0 : PI, 0.07);
  for (const a of [-1.92, 1.92]) for (const b of [-0.88, 0.88]) bar(M.white, [x + a, 1, z + b], [x + a, 2.55, z + b], 0.04); box(awn, x, 2.6, z, 4.6, 0.1, 2.8); S(x - 2.3, x + 2.3, 2.5, 2.68, z - 1.4, z + 1.4);
  for (let i = 0; i < 12; i++) put(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 16, 1, false, 0, PI).rotateX(Q).rotateZ(-Q), i % 2 ? M.white : M.gold, x - 2.1 + i * 0.382, 2.54, z + f * 1.4); for (const s of [-1, 1]) box(M.gold, x + s * 1.2, 0.5, z + f * 0.91, 0.07, 0.9, 0.04);
  sign(name, c, 2.7, 0.5, x, 2.98, z + f * 1.3, f > 0 ? 0 : PI); for (let i = 0; i < 5; i++) { const a = x - 1.5 + i * 0.75; if (i % 2) tube(M.sP, 0.16, 0.12, 0.3, a, 1.21, z + f * 0.3, 5, 1, 16); else ball([M.cTeal, M.cViolet, M.gold][i >> 1], 0.15, a, 1.2, z + f * 0.35); }
}
function kiosk(x, z, awn, name, c, face) {
  zone(name, x - 1.3, x + 1.3, z - 1.3, z + 1.3); C(M.cream, x, z, 2.2, 2.2, 2.5); box(M.stone, x, 0.15, z, 2.28, 0.3, 2.28); S(x - 1.3, x + 1.3, 2.4, 2.62, z - 1.3, z + 1.3); put(rbox(2.6, 0.16, 2.6, 0.05), M.white, x, 2.52, z); cone(awn, 1.8, 1, x, 3.1, z, 8, 4, PI / 4); ball(M.gold, 0.13, x, 3.65, z);
  for (let i = 0; i < 4; i++) { const ry = i * Q; art(i % 2 === (Math.abs(face) === Q ? 1 : 0) ? M.win : M.prize, 1.5, 0.95, x + Math.sin(ry) * 1.1, 1.5, z + Math.cos(ry) * 1.1, ry, 0.016); place(x, 0, z, ry, () => { box(M.white, 0, 0.98, 1.16, 1.74, 0.07, 0.2); for (const s of [-1, 1]) box(M.gold, s * 1.04, 1.3, 1.08, 0.12, 2.3, 0.1); }); } sign(name, c, 1.7, 0.42, x + Math.sin(face) * 1.33, 2.5, z + Math.cos(face) * 1.33, face, false);
}
const hedge = (x, z, w, d) => { zone('화단', x - w / 2, x + w / 2, z - d / 2, z + d / 2); S(x - w / 2, x + w / 2, 0, 1.3, z - d / 2, z + d / 2); box(M.stone, x, 0.24, z, w, 0.48, d); box(M.leaf, x, 0.86, z, w - 0.08, 0.84, d - 0.08); for (let i = 0; i < Math.max(w, d) * 5; i++) ball([M.white, M.cViolet, M.gold][i % 3], 0.07, x + rand(-0.46, 0.46) * (w - 0.1), 1.28, z + rand(-0.46, 0.46) * (d - 0.1)); };
function parasol(x, z, awn) { zone('파라솔', x - 1.4, x + 1.4, z - 1.4, z + 1.4); tube(M.white, 0.72, 0.72, 0.07, x, 0.82, z); S(x - 0.6, x + 0.6, 0.76, 0.86, z - 0.6, z + 0.6); S(x - 0.12, x + 0.12, 0, 2.3, z - 0.12, z + 0.12); bar(M.white, [x, 0, z], [x, 2.6, z], 0.04); tube(M.dark, 0.3, 0.36, 0.1, x, 0.05, z); cone(awn, 1.4, 0.5, x, 2.45, z, 5, 10); for (const s of [-1, 1]) { tube(M.wood, 0.26, 0.26, 0.07, x + s * 1.05, 0.48, z); bar(M.metal, [x + s * 1.05, 0, z], [x + s * 1.05, 0.46, z], 0.05); S(x + s * 1.05 - 0.22, x + s * 1.05 + 0.22, 0, 0.52, z - 0.22, z + 0.22); } }
function cart(x, z, m, awn) { zone('간식 수레', x - 0.98, x + 0.98, z - 0.65, z + 0.65); S(x - 0.95, x + 0.95, 0, 1.3, z - 0.55, z + 0.55); S(x - 1.05, x + 1.05, 2.2, 2.34, z - 0.65, z + 0.65); put(rbox(1.9, 0.72, 1.1, 0.06), m, x, 0.8, z); box(M.white, x, 1.2, z, 1.96, 0.08, 1.16); box(awn, x, 2.27, z, 2.1, 0.12, 1.3); for (const a of [-0.88, 0.88]) for (const b of [-0.48, 0.48]) bar(M.gold, [x + a, 1.2, z + b], [x + a, 2.24, z + b], 0.025); for (const a of [-0.6, 0.6]) for (const b of [-0.58, 0.58]) { put(new THREE.TorusGeometry(0.32, 0.045, 8, 24), M.gold, x + a, 0.36, z + b); for (let i = 0; i < 3; i++) box(M.gold, x + a, 0.36, z + b, 0.6, 0.03, 0.03, true, 0, 0, i * PI / 3); } for (let i = 0; i < 5; i++) ball([M.white, M.gold][i % 2], 0.14, x - 0.6 + i * 0.3, 1.33, z); }
function puffy(r) { const g = new THREE.SphereGeometry(r, 24, 16), p = g.attributes.position, v = new V3(), s = rand(0, 9); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(r); const k = 1 + 0.12 * Math.sin(v.x * 8 + s) * Math.sin(v.y * 7 + s) * Math.sin(v.z * 8 - s) + 0.05 * Math.sin(v.x * 19 + s) * Math.sin(v.y * 17) * Math.sin(v.z * 18); p.setXYZ(i, v.x * r * k, v.y * r * k, v.z * r * k); } g.computeVertexNormals(); return g; }
function tree(x, z, f = 1) { zone('나무', x - 0.3, x + 0.3, z - 0.3, z + 0.3); S(x - 0.25, x + 0.25, 0, 2.8, z - 0.25, z + 0.25); bar(M.bark, [x, 0, z], [x, 3.2, z], 0.26, 0.15); [[0, 4.2, 0, 1.35], [0.8, 3.8, 0.4, 0.9], [-0.75, 3.85, -0.5, 1], [0.1, 5, 0.2, 0.95], [-0.5, 4.4, 0.7, 0.8]].forEach(([a, y, b, r], i) => put(scaleUV(puffy(r), () => [3, 2]), i % 3 === 1 ? M.leaf2 : M.leaf, x + a * f, y, z + b)); }
function post(x, z) { zone('가로등', x - 0.15, x + 0.15, z - 0.15, z + 0.15); S(x - 0.1, x + 0.1, 0, 3.6, z - 0.1, z + 0.1); bar(M.dark, [x, 0, z], [x, 3.5, z], 0.07, 0.05); tube(M.dark, 0.1, 0.16, 0.3, x, 0.15, z); tube(M.dark, 0.2, 0.12, 0.1, x, 3.52, z); ball(M.lit, 0.2, x, 3.74, z); cone(M.dark, 0.24, 0.18, x, 3.98, z, 1, 16); }
const crate = (x, z, s, n = 1) => { zone('상자', x - s / 2, x + s / 2, z - s / 2, z + s / 2); for (let i = 0; i < n; i++) { C(M.wood, x, z, s, s, s - 0.02, i * s); for (const e of [-1, 1]) for (const t of [-1, 1]) box(M.bark, x + e * (s / 2 - 0.04), (i + 0.5) * s, z + t * (s / 2 - 0.04), 0.1, s, 0.1); } };
const pole = (x, z) => { zone('전구 기둥', x - 0.12, x + 0.12, z - 0.12, z + 0.12); S(x - 0.1, x + 0.1, 0, 5.4, z - 0.1, z + 0.1); bar(M.white, [x, 0, z], [x, 5.4, z], 0.08, 0.06); ball(M.gold, 0.13, x, 5.48, z); };

function layout() {
  for (const a of [[-31, 31, -31, -30], [-31, 31, 30, 31], [-31, -30, -30, 30], [30, 31, -30, 30]]) { B(M.teal, a[0], a[1], 0, 4.7, a[2], a[3]); box(M.white, (a[0] + a[1]) / 2, 4.78, (a[2] + a[3]) / 2, a[1] - a[0] + 0.2, 0.2, a[3] - a[2] + 0.2); S(a[0], a[1], 4.7, 5, a[2], a[3]); }
  for (let i = -5; i <= 5; i++) for (const [x, z, ry] of [[i * 5.4, -30, 0], [i * 5.4, 30, PI], [-30, i * 5.4, Q], [30, i * 5.4, -Q]]) place(x, 0, z, ry, () => { box(M.cream, 0, 2.35, 0.05, 0.36, 4.7, 0.16); ball(M.gold, 0.13, 0, 4.4, 0.16); });
  [['노을 테마파크', '#7563b4'], ['물감 축제', '#2f7f79'], ['아틀란티스호', '#8b4562'], ['하늘 관람차', '#414b80']].forEach(([t, c], i) => { for (const [x, z, ry] of [[-30, -19.5 + i * 10.8, Q], [30, -13.5 + i * 10.8, -Q]]) sign(t, c, 3, 1.5, x + Math.sin(ry) * 0.08, 2.5, z, ry, false); });
  const merry = carousel(), wheel = ferris(), ship = viking(), cups = teacups(); slide(); bumper(); const doors = haunted();
  /* 구름다리: 회전목마 북쪽을 가로지르는 2층 길 */
  zone('구름다리', -15.2, 15.2, -12, -9.6); B(M.wood, -11, 11, 3, 3.3, -12, -9.6); steps(M.stone, 'x', 1, -15.2, -11.9, -9.7, 10); steps(M.stone, 'x', -1, 15.2, -11.9, -9.7, 10);
  for (const z of [-11.95, -9.65]) { B(M.teal, -11, 11, 3.3, 3.85, z - 0.05, z + 0.05); B(M.gold, -11, 11, 4.2, 4.28, z - 0.05, z + 0.05); for (let i = 0; i <= 12; i++) box(M.white, -11 + i * 22 / 12, 3.78, z, 0.1, 0.96, 0.12); } for (const x of [-10.6, -3.6, 3.6, 10.6]) for (const z of [-11.7, -9.9]) { C(M.white, x, z, 0.3, 0.3, 3); box(M.gold, x, 2.92, z, 0.46, 0.14, 0.46); } sign('푹신 구름다리', '#5b4c94', 3.4, 0.6, 0, 3.2, -9.54, 0);
  /* 야외 무대 */
  zone('야외 무대', -5.4, 5.4, -27.6, -20.56); B(M.wood, -5, 5, 0, 1, -27.4, -21.4); box(M.gold, 0, 0.94, -21.38, 10, 0.08, 0.05); B(M.navy, -5, 5, 1, 5.8, -27.6, -27.2); put(scaleUV(new THREE.PlaneGeometry(9.4, 4.4), () => [1.4, 1]), M.curtain, 0, 3.4, -27.17, false); B(M.plum, -5.4, 5.4, 5.8, 6.1, -27.6, -21.1); box(M.sP, 0, 5.6, -21.14, 10.8, 0.46, 0.06);
  for (const x of [-4.7, 4.7]) C(M.white, x, -21.7, 0.28, 0.28, 4.8, 1); for (const s of [-1, 1]) { C(M.dark, s * 3.75, -22.5, 1, 0.9, 1.9, 1); for (const y of [1.5, 2.35]) put(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24).rotateX(Q), M.metal, s * 3.75, y, -22.03); steps(M.stone, 'z', -1, -20.56, s * 2.4 - 0.7, s * 2.4 + 0.7, 2, 0.33); } for (const x of [-3, -1, 1, 3]) { box(M.dark, x, 5.5, -22, 0.3, 0.34, 0.36, true, 0, 0.5); ball(M.lit, 0.11, x, 5.38, -22.1); } C(M.wood, 0.6, -25.2, 1.7, 0.9, 1.1, 1); sign('노을 무대', '#8b4562', 3.2, 0.8, 0, 6.45, -21.2, 0); box(M.gold, 0, 6.12, -21.2, 3.4, 0.06, 0.2); lamp(0, 4.8, -23.4, 0xffc98c, 24, 12);
  /* 시계탑 분수 */
  zone('시계탑', -2.7, 2.7, 14.3, 19.7); tube(M.stone, 2.6, 2.7, 0.7, 0, 0.35, 17, 10, 0.5, 48); ring(M.white, 2.56, 0.09, 0, 0.7, 17); tube(M.water, 2.35, 2.35, 0.02, 0, 0.72, 17); circ(0, 17, 2.62, 0, 0.72); tube(M.violet, 0.55, 0.9, 4.3, 0, 2.8, 17, 3, 2.4, 12); circ(0, 17, 0.75, 0.72, 4.9); for (const y of [1.1, 4.85]) tube(M.gold, 0.92, 0.92, 0.12, 0, y, 17, 1, 1, 12); C(M.cream, 0, 17, 1.7, 1.7, 1.7, 4.9); put(rbox(1.95, 0.14, 1.95, 0.05), M.gold, 0, 6.64, 17); cone(M.sV, 1.45, 1.5, 0, 7.45, 17, 8, 4, PI / 4); ball(M.gold, 0.15, 0, 8.25, 17);
  for (let i = 0; i < 4; i++) { const a = i * Q; put(new THREE.CircleGeometry(0.66, 40), M.clock, Math.sin(a) * 0.87, 5.75, 17 + Math.cos(a) * 0.87, false, a); }
  /* 부스 골목과 가게 */
  [['고리 던지기', M.sV, '#5b4c94'], ['솜사탕', M.sP, '#8b4562'], ['공 던지기', M.sT, '#2f7f79']].forEach((b, i) => booth(-25.4 + i * 5.4, 12, 1, ...b)); [['팝콘 가게', M.sT, '#2f7f79'], ['소원 뽑기', M.sN, '#414b80'], ['인형 뽑기', M.sV, '#5b4c94']].forEach((b, i) => booth(-25.4 + i * 5.4, 21, -1, ...b));
  house(-21.5, 27.5, 9, 4, 4, M.mint, M.sN, PI, '노을 오락실', '#414b80'); house(-7.6, 25, 4.8, 7, 5, M.cream, M.sT, Q, '기념품 가게', '#2f7f79'); house(7.4, 25.5, 4.4, 6, 5, M.lilac, M.sP, -Q, '풍선 가게', '#8b4562'); house(24.75, -27.75, 4.5, 3.5, 3.4, M.cream, M.sT, 0, '기계실', '#2f7f79');
  kiosk(10.6, 1.4, M.sT, '매표소', '#2f7f79', -Q); kiosk(-11.3, 4.4, M.sV, '핫도그', '#5b4c94', Q); kiosk(-27.5, -9.5, M.sP, '주스', '#8b4562', Q); kiosk(27.5, 7, M.sN, '안내소', '#414b80', -Q);
  /* 간식 트럭 */
  zone('간식 트럭', 7.4, 9.8, -20.1, -15); S(7.5, 9.7, 0, 2.7, -19, -15.1); S(7.5, 9.7, 0, 1.9, -20, -19); box(M.mint, 8.6, 1.6, -17.05, 2.2, 2.2, 3.9); put(rbox(2.1, 1.4, 1.1, 0.16), M.cTeal, 8.6, 1.2, -19.5); put(rbox(1.8, 0.55, 0.06, 0.03), M.mirror, 8.6, 1.5, -20.04); box(M.sT, 7.2, 2.35, -17, 0.8, 0.07, 2.8, true, 0, 0, 0.3); art(M.prize, 2.6, 0.95, 7.5, 1.75, -17, -Q, 0.02); art(M.win, 2.4, 0.9, 9.7, 1.75, -17, Q, 0.02); for (const x of [7.7, 9.5]) for (const z of [-19.1, -16]) { put(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 24).rotateZ(Q), M.rubber, x, 0.4, z); put(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 20).rotateZ(Q), M.white, x, 0.4, z); } for (const x of [7.95, 9.25]) ball(M.lit, 0.12, x, 0.85, -20.03);
  /* 정문 */
  for (const s of [-1, 1]) { zone('정문 탑', s * 4.2 - 0.85, s * 4.2 + 0.85, 28.55, 30); circ(s * 4.2, 29.4, 0.82, 0, 6.2); tube(M.violet, 0.75, 0.82, 6.2, s * 4.2, 3.1, 29.4, 3, 3.4, 16); tube(M.gold, 0.9, 0.9, 0.14, s * 4.2, 6.2, 29.4, 1, 1, 16); cone(M.sV, 1.05, 1.9, s * 4.2, 7.2, 29.4, 6, 16); ball(M.gold, 0.13, s * 4.2, 8.2, 29.4); } sign('노을 테마파크', '#5b4c94', 6.4, 1.2, 0, 5.6, 29.5, PI); for (const s of [-1, 1]) { box(M.wood, s * 1.55, 1.9, 29.95, 3, 3.8, 0.1); for (const y of [0.5, 1.9, 3.3]) box(M.gold, s * 1.55, y, 29.88, 2.9, 0.12, 0.05); } for (const x of [-2.4, -0.8, 0.8, 2.4]) { zone('개찰구', x - 0.16, x + 0.16, 26.4, 27.6); C(M.cTeal, x, 27, 0.32, 1.2, 1.05); box(M.gold, x, 1.08, 27, 0.36, 0.06, 1.24); }
  /* 작은 것들 */
  for (const a of [[-6.2, 9.3, 3, 0.8], [7.6, -8.2, 3, 0.8], [9.3, 6, 0.8, 3], [-10, -6, 0.8, 3], [26, 10, 5, 0.8], [-10.5, -15.2, 0.8, 4], [-14, 25.6, 0.8, 3]]) hedge(...a); [[5.6, 10.5, M.sV], [-12.1, 8, M.sT], [13, -7, M.sN], [-8, -15, M.sP], [13.5, 10.5, M.sT], [-9.5, 16.5, M.sV], [9.5, 19.5, M.sN]].forEach(p => parasol(...p)); [[4.6, 12.7, M.cPlum, M.sP], [-22.7, 16.5, M.cTeal, M.sT], [-17.3, 16.5, M.cViolet, M.sV], [13.8, 6.9, M.cNavy, M.sN]].forEach(c => cart(...c));
  [[-8, -26.8], [9.5, -26.5], [-25.5, -27], [12.6, 27.8], [8, 14], [-11.8, 28.4]].forEach((t, i) => tree(...t, i % 2 ? -1 : 1)); [[-3.4, 20.8], [3.4, 20.8], [-12.9, 0.6], [13.4, -2.5], [-6.2, -18.6], [6.6, -13.6], [-24, -10], [11, 12.8], [-12.4, -14]].forEach(p => post(...p)); [[-27, -14, 1.2, 1], [-25.7, -14, 1.2, 2], [27.6, -10, 1.2, 2], [22, 27.6, 1.2, 1], [23.3, 27.6, 1.2, 2], [12, -28.6, 1.3, 1], [-28.8, 23.8, 1.1, 2], [28.4, 14.2, 1.2, 1], [-6.6, -21.8, 1.2, 1]].forEach(c => crate(...c));
  for (const [x, z] of [[9, 9], [-9, 9], [9, -9], [-9, -9]]) { pole(x, z); string([0, 7.5, -2], [x, 5.4, z], 0.6); } pole(-28.6, 16.5); pole(-11.4, 16.5); string([-28.6, 5.3, 16.5], [-11.4, 5.3, 16.5], 0.7); string([-9, 5.4, 9], [-11.4, 5.3, 16.5], 0.4); for (const z of [22.8, 25.6, 28.2]) string([-5.2, 4.9, z], [5.2, 4.9, z], 0.35); string([9, 5.4, 9], [13.7, 6.8, 16], 0.4);
  lamp(-20, 3.6, 16.5, 0xffc27a, 30, 14); lamp(0, 4, 24, 0xffc27a, 24, 13); return { ...wheel, ship, cups, doors, merry };
}
/* 롤러코스터: 담 바깥을 도는 둥근 사각형 길. 모서리에서도 담과 4m 넘게 떨어진다 */
function coaster() {
  const P = []; for (let k = 0; k < 4; k++) for (const [x, z] of [[-27, -38], [-9, -38], [9, -38], [27, -38], [32.5, -36.53], [36.53, -32.5]]) { let a = x, b = z; for (let i = 0; i < k; i++) [a, b] = [-b, a]; P.push(new V3(a, 0, b)); }
  P.forEach((p, i) => { const a = i / P.length * 2 * PI; p.y = 11 + Math.sin(a * 2 + 0.6) * 3.2 + Math.sin(a * 3) * 1.6; }); const rail = new THREE.CatmullRomCurve3(P, true); rail.arcLengthDivisions = 800; const N = 168, L = [[], []], mid = [];
  for (let i = 0; i < N; i++) { const p = rail.getPointAt(i / N), s = rail.getTangentAt(i / N).cross(UP).normalize(); L[0].push(p.clone().addScaledVector(s, 0.5)); L[1].push(p.clone().addScaledVector(s, -0.5)); mid.push(p.clone().setY(p.y - 0.42)); }
  for (const [l, r, m] of [[L[0], 0.07, M.white], [L[1], 0.07, M.white], [mid, 0.15, M.cViolet]]) put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l, true), 360, r, 7, true), m, 0, 0, 0);
  for (let i = 0; i < N; i++) { bar(M.gold, L[0][i].toArray(), mid[i].toArray(), 0.035); bar(M.gold, L[1][i].toArray(), mid[i].toArray(), 0.035); if (i % 6 === 0) { const q = mid[i]; bar(M.white, [q.x, 0, q.z], q.toArray(), 0.2, 0.13); } }
  const cars = [0, 1, 2, 3, 4].map(i => ride(0, 0, 0, () => { const m = i ? M.cTeal : M.cPlum; put(rbox(1.2, 0.55, 2, 0.16), m, 0, 0.45, 0); put(rbox(1.24, 0.1, 2.04, 0.04), M.gold, 0, 0.34, 0); for (const z of [-0.45, 0.4]) { put(rbox(0.95, 0.65, 0.16, 0.06), M.dark, 0, 0.95, z - 0.2); bar(M.gold, [-0.45, 0.95, z + 0.22], [0.45, 0.95, z + 0.22], 0.035); } for (const s of [-1, 1]) for (const z of [-0.65, 0.65]) put(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16).rotateZ(Q), M.dark, s * 0.5, 0.12, z); if (!i) { put(new THREE.SphereGeometry(0.5, 20, 14).scale(1.1, 0.6, 1.2), m, 0, 0.48, 0.95); for (const s of [-1, 1]) ball(M.lit, 0.11, s * 0.3, 0.52, 1.5); } }));
  return t => cars.forEach((g, i) => { const u = ((t / 26 - i * 0.0088) % 1 + 1) % 1; rail.getPointAt(u, _a); rail.getTangentAt(u, _b); g.position.copy(_a); g.lookAt(_b.add(_a)); });
}
/* 바닥: 구역마다 다른 색. 물건 둘레의 그늘도 여기에 그린다 */
const groundTex = () => sheet(3072, 3072, (g, W) => {
  const k = W / 62, X = v => (v + 31) * k, disc = (x, z, r, c) => dot(g, X(x), X(z), r * k, c), area = (c, x0, z0, x1, z1) => { g.fillStyle = c; g.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k); };
  const grid = (x0, z0, x1, z1, s, c) => { g.strokeStyle = c; g.lineWidth = 2; for (let a = x0; a <= x1 + 0.01; a += s) { g.beginPath(); g.moveTo(X(a), X(z0)); g.lineTo(X(a), X(z1)); g.stroke(); } for (let a = z0; a <= z1 + 0.01; a += s) { g.beginPath(); g.moveTo(X(x0), X(a)); g.lineTo(X(x1), X(a)); g.stroke(); } };
  g.fillStyle = '#a3978f'; g.fillRect(0, 0, W, W); grid(-30, -30, 30, 30, 1.2, 'rgba(70,50,65,.2)'); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '70,50,70' : '255,240,215'},.06)`; g.fillRect(X(-30 + Math.floor(rand(0, 50)) * 1.2), X(-30 + Math.floor(rand(0, 50)) * 1.2), 1.2 * k, 1.2 * k); }
  area('#8ba184', -29, -29, -6.5, -13); area('#8d9fae', 11, -25, 28, -12.6); area('#83769c', 11, 13, 29, 26.5); area('#b89d86', -29, 10, -11, 24); grid(-29, 10, -11, 24, 0.8, 'rgba(90,55,50,.25)'); g.lineWidth = 2; for (let i = 0; i < 6000; i++) { const x = X(rand(-29, -6.5)), y = X(rand(-29, -13)); g.strokeStyle = `hsl(${rand(80, 112)},26%,${rand(32, 56)}%)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-3, 3), y - rand(4, 9)); g.stroke(); }
  for (const a of [[-2.6, -30, 2.6, 30], [-30, -2.6, 30, 2.6]]) { area('#d8cab4', ...a); grid(...a, 0.65, 'rgba(110,80,75,.3)'); } disc(0, 0, 9.8, '#d0bfa9'); g.strokeStyle = 'rgba(105,75,80,.32)'; g.lineWidth = 4; for (let r = 5.8; r < 9.9; r += 0.8) { g.beginPath(); g.arc(X(0), X(0), r * k, 0, 7); g.stroke(); } for (let i = 0; i < 48; i++) { const a = i / 24 * PI; g.beginPath(); g.moveTo(X(Math.cos(a) * 5.8), X(Math.sin(a) * 5.8)); g.lineTo(X(Math.cos(a) * 9.8), X(Math.sin(a) * 9.8)); g.stroke(); }
  for (let i = 0; i < 16; i++) { const a = i / 8 * PI; disc(Math.cos(a) * 9, Math.sin(a) * 9, 0.26, i % 2 ? '#7563b4' : '#3f928c'); } speck(g, W, W, 60000, 0.05); for (let i = 0; i < 900; i++) { g.fillStyle = ['#7563b4', '#3f928c', '#e2c070', '#f4ecde'][i % 4]; g.save(); g.translate(rand(0, W), rand(0, W)); g.rotate(rand(0, 6)); g.globalAlpha = 0.7; g.fillRect(-4, -2, 9, 5); g.restore(); }
  for (let i = 0; i < 120; i++) { const x = rand(0, W), y = rand(0, W), r = rand(50, 190), a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, 'rgba(50,30,55,.09)'); a.addColorStop(1, 'rgba(50,30,55,0)'); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.shadowColor = 'rgba(30,15,40,.6)'; g.shadowBlur = 28; g.fillStyle = '#7a7080'; for (const s of solids) if (s.y0 <= 0) g.fillRect(X(s.x0), X(s.z0), (s.x1 - s.x0) * k, (s.z1 - s.z0) * k);
});
function skyTex() {
  const t = sheet(2048, 1024, (g, w, h) => {
    const a = g.createLinearGradient(0, 0, 0, h); [[0, '#42488f'], [0.2, '#7567ad'], [0.36, '#cf86a0'], [0.45, '#f5b48a'], [0.5, '#ffd9a3'], [0.515, '#a98a98'], [1, '#75697c']].forEach(s => a.addColorStop(...s)); g.fillStyle = a; g.fillRect(0, 0, w, h);
    const y = h * 0.362; for (const x of [w * 0.071, w * 1.071]) { const r = g.createRadialGradient(x, y, 10, x, y, 520); r.addColorStop(0, 'rgba(255,240,200,.95)'); r.addColorStop(0.12, 'rgba(255,205,140,.6)'); r.addColorStop(1, 'rgba(255,170,120,0)'); g.fillStyle = r; g.fillRect(x - 520, 0, 1040, h * 0.515); dot(g, x, y, 27, '#fff6da'); }
    g.save(); g.filter = 'blur(6px)'; for (let i = 0; i < 26; i++) { const x = rand(90, w - 90), v = rand(h * 0.2, h * 0.45); for (let j = 0; j < 9; j++) { g.fillStyle = j % 3 ? 'rgba(255,196,170,.34)' : 'rgba(150,100,150,.3)'; g.beginPath(); g.ellipse(x + rand(-85, 85), v + rand(-6, 6), rand(24, 65), rand(4, 10), 0, 0, 7); g.fill(); } } g.restore();
  }); t.mapping = THREE.EquirectangularReflectionMapping; return t;
}
/* 대관람차 돌리기: 이번에 움직인 만큼을 move 에 적어 두면 player.js 가 사람을 함께 옮긴다 */
function turn({ wheel, pods }, t) {
  const { x, y, z, r, lap } = WHEEL, spin = t * 2 * PI / lap; wheel.rotation.z = spin % (2 * PI);
  for (const g of pods) {
    const { a, move, boxes } = g.userData, px = x + Math.cos(a + spin) * r, py = y + Math.sin(a + spin) * r;
    move.set(px - g.position.x, py - g.position.y, 0); g.position.set(px, py, z);
    for (const s of boxes) { s.x0 += move.x; s.x1 += move.x; s.y0 += move.y; s.y1 += move.y; }
  }
}
/* 바이킹 흔들기 */
function swing(g, t) {
  const { x, y, arc, lap } = SHIP, hull = g.userData.hull, th = arc * Math.sin(t * 2 * PI / lap), c = hull.c = Math.cos(th), n = hull.n = Math.sin(th); g.rotation.z = th;
  for (const s of hull) {
    const tx = x + s.lx * c - s.top * n, bx = x + s.lx * c - s.low * n, ty = y + s.lx * n + s.top * c, by = y + s.lx * n + s.low * c;
    s.move.set(tx - s.at.x, ty - s.at.y, 0); s.at.x = tx; s.at.y = ty; s.x0 = Math.min(tx, bx) - 0.23; s.x1 = Math.max(tx, bx) + 0.23; s.y0 = by; s.y1 = ty;
  }
}
/* 귀신의 집 문: 2초 닫힘 · 1초 열리기 · 5초 열림 · 1초 닫히기 */
function creak(doors, t) {
  const u = t % 9, k = u < 2 ? 0 : u < 3 ? u - 2 : u < 8 ? 1 : 9 - u, e = k * k * (3 - 2 * k);
  for (const g of doors) { const { home, dir, b } = g.userData, x = home + dir * 1.36 * e; b.move.set(x - g.position.x, 0, 0); g.position.x = x; b.x0 = x - 0.7; b.x1 = x + 0.7; }
}
/* 회전목마 돌리기: 말 머리가 향한 쪽으로 돈다 */
function trot({ top, herds, horses }, t) {
  const { z: Z, lap, bob } = MERRY, spin = t * 2 * PI / lap; top.rotation.y = -(spin % (2 * PI)); herds.forEach((g, k) => { g.rotation.y = top.rotation.y; g.position.y = bob * Math.sin(t * 1.9 + k * 2.1); });
  for (const { a, r, k, boxes } of horses) {
    const c = Math.cos(a + spin), n = Math.sin(a + spin), y = 1.36 + herds[k].position.y;
    for (const s of boxes) { const x = c * r - n * s.off, z = Z + n * r + c * s.off; s.move.set(x - s.at.x, y - s.at.y, z - s.at.z); s.at.set(x, y, z); s.x0 = x - 0.23; s.x1 = x + 0.23; s.y0 = y - 0.55; s.y1 = y + 0.3; s.z0 = z - 0.23; s.z1 = z + 0.23; }
  }
}
/* 찻잔 돌리기: 판을 돌면서 저마다 다른 쪽으로 돈다 */
function stir({ pot, cups }, t) {
  const { x: X, z: Z, r, lap } = CUPS, spin = t * 2 * PI / lap; pot.rotation.y = -(spin % (2 * PI));
  cups.forEach((g, i) => {
    const { a, move, boxes } = g.userData, x = X + Math.cos(a + spin) * r, z = Z + Math.sin(a + spin) * r; move.set(x - g.position.x, 0, z - g.position.z); g.position.x = x; g.position.z = z; g.rotation.y = t * (i % 2 ? 1.1 : -1.4);
    for (const s of boxes) { s.x0 += move.x; s.x1 += move.x; s.z0 += move.z; s.z1 += move.z; }
  });
}
export function buildPark(r) {
  root = r; solids = []; buckets = new Map(); frame = null; bulbs = []; zones = []; materials(); M.chute = mat({ color: 0xdcb25a, roughness: 0.3, side: THREE.DoubleSide });
  const rides = layout(), coast = coaster(), tick = t => { coast(t); turn(rides, t); swing(rides.ship, t); creak(rides.doors, t); rides.doors.haunt(t); trot(rides.merry, t); stir(rides.cups, t); };
  /* 담 너머 건물들 (롤러코스터보다 바깥) */
  const win = sheet(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = Math.random() < 0.45 ? '#ffd890' : '#5c5474'; g.fillRect(i % 4 * 64 + 17, (i >> 2) * 64 + 14, 30, 36); } }, true), far = [0xa98cae, 0xc79a9c, 0x9088b4].map(c => mat({ map: win, color: c }, 10));
  for (let i = 0; i < 52; i++) { const u = -57 + (i >> 2) * 9.5, d = rand(50, 57), h = rand(8, 24), s = i % 4; box(far[i % 3], s === 0 ? u : s === 1 ? d : s === 2 ? -u : -d, h / 2, s === 0 ? d : s === 1 ? -u : s === 2 ? -d : u, rand(7, 10.5), h, rand(7, 10.5), false); }
  put(new THREE.PlaneGeometry(200, 200), mat({ color: 0x86767f, roughness: 1 }), 0, -0.06, 0, false, 0, -Q); bake(root); check();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(62, 62).rotateX(-Q), mat({ map: groundTex(), roughness: 0.95 })); floor.receiveShadow = true; root.add(floor);
  const I = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), M.lit, bulbs.length); bulbs.forEach((p, i) => I.setMatrixAt(i, _m.makeTranslation(p.x, p.y, p.z))); I.frustumCulled = false; root.add(I);
  root.background = root.environment = skyTex(); root.environmentIntensity = DUSK.env; root.fog = new THREE.Fog(0xdfa896, 55, 170); root.add(new THREE.HemisphereLight(0xd6c4f0, 0x94766c, DUSK.sky));
  const sun = new THREE.DirectionalLight(0xffc08a, DUSK.sun); sun.position.set(-61.5, 31.4, -29.3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, far: 170 }); root.add(sun); tick(0);
  return {
    solids, rides, tick,
    /* 앞의 넷은 게임을 시작할 때 서는 구석 자리 */
    spawns: [[-28.4, -28.4], [28.3, 28.3], [28.6, -28.4], [-28.6, 27.8], [0, -28.9], [24.5, 12.5], [-28.6, -1], [14.5, -26]],
    spots: [[0, -8.7], [0, -10.8], [0, 8], [0, -17], [-18, -14.4], [-20, 16.5], [22.5, -7], [23, -2.6], [18.4, 12.6], [18, 17], [0, 23.4], [-27, 8.8], [19, -25]],
  };
}