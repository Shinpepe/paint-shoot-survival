import * as THREE from 'three';
import { rbox } from './shape.js';
import { COLORS } from './net.js';
import { makeActor, poseActor, poseArms, dropActor } from './actor.js';
/* 밤의 뒷골목 60×60m. 북서 공사장 · 북동 야적장 · 남동 폐역 · 남서 빌라 골목 · 가운데 철망 농구장 (x+ 동쪽, z+ 남쪽)
   sky 하늘빛 · moon 달빛 · env 은은한 반사 · lamp 가로등 밝기 · decoys 사람 그래피티 수 (10까지) */
export const NIGHT = { sky: 1, moon: 1.2, env: 0.8, lamp: 1, decoys: 7 };
const PI = Math.PI, Q = PI / 2, V3 = THREE.Vector3, ONE = new V3(1, 1, 1), rand = (a, b) => a + Math.random() * (b - a);
const FONT = '"Black Han Sans","Apple SD Gothic Neo","Malgun Gothic",sans-serif', INK = '#15131c', css = c => '#' + c.toString(16).padStart(6, '0');
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(); let root, solids, buckets, M;

/* ── 그림판 ── */
function sheet(w, h, draw, wrap) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w); cv.height = Math.round(h); const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.redo = () => { g.save(); g.clearRect(0, 0, cv.width, cv.height); draw(g, cv.width, cv.height); g.restore(); t.needsUpdate = true; }; t.redo(); return t;
}
/* 글꼴이 늦게 오면 다시 그린다 */
const lettered = (t, text) => { if (document.fonts) document.fonts.load(`40px "Black Han Sans"`, text).then(t.redo, () => {}); return t; };
const mat = (o, u) => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9 }, o)); if (u) m.userData.u = u; return m; };
const film = (map, order = -1) => { const m = mat({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); m.userData.order = order; return m; };
function grime(g, w, h, n) {
  for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.6 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; g.fillRect(rand(0, w), rand(0, h), rand(1, 4), rand(1, 4)); }
  for (let i = 0; i < n / 80; i++) { g.fillStyle = 'rgba(20,16,12,.08)'; g.fillRect(rand(0, w), rand(-h * 0.3, h * 0.5), rand(2, 10), rand(h * 0.2, h * 0.7)); }
}
function crack(g, x, y, a, l, w) {
  const side = []; g.beginPath(); g.moveTo(x, y);
  for (let i = 0; i < 7; i++) { a += rand(-0.6, 0.6); x += Math.cos(a) * l / 7; y += Math.sin(a) * l / 7; g.lineTo(x, y); if (w > 0.9 && Math.random() < 0.4) side.push([x, y, a + (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 1.1)]); }
  g.lineWidth = w; g.stroke(); side.forEach(s => crack(g, s[0], s[1], s[2], l * 0.5, w * 0.6));
}
function bricks(g, x, y, w, h, hue) {
  g.fillStyle = '#4a4548'; g.fillRect(x, y, w, h);
  for (let r = 0; r * 12 < h; r++) for (let a = -(r % 2) * 14; a < w; a += 28) { g.fillStyle = `hsl(${hue + rand(-4, 4)},${rand(18, 30)}%,${rand(32, 46)}%)`; g.fillRect(x + a + 1, y + r * 12 + 1, 26, 10); }
}
/* 오래된 페인트처럼 벗겨 낸다 */
function wear(g, W, H, n = 700) {
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${rand(0.2, 0.8)})`; g.fillRect(rand(0, W), rand(0, H), rand(1, 4), rand(1, 4)); }
  g.strokeStyle = 'rgba(0,0,0,.85)'; for (let i = 0; i < 4; i++) crack(g, rand(0, W), rand(0, H), rand(0, 6), W * 0.3, 2.4); g.restore();
}
const drip = (g, x, y, l, c, w = 5) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + l); g.stroke(); };
const ink = (g, fill, path, lw = 12) => { g.beginPath(); path(); g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); };
const oval = (g, x, y, a, b, r = 0) => g.ellipse(x, y, a, b, r, 0, 7);
const poly = (g, p) => { p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); };

/* ── 그래피티 ── */
function piece(text, c1, c2) {
  const L = [...text];
  return film(lettered(sheet(1024, 400, (g, W, H) => {
    const step = (W - 150) / L.length, s = Math.min(290, step * 1.16), P = L.map((c, i) => [c, 75 + (i + 0.5) * step, H / 2 + rand(-16, 16), rand(-0.13, 0.13)]);
    for (let i = 0; i < 12; i++) { g.globalAlpha = 0.5; g.fillStyle = i % 2 ? c1 : c2; g.beginPath(); g.arc(rand(50, W - 50), rand(80, H - 70), rand(20, 62), 0, 7); g.fill(); } g.globalAlpha = 1;
    g.font = `400 ${s}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const each = f => P.forEach(([c, x, y, r]) => { if (c === ' ') return; g.save(); g.translate(x, y); g.rotate(r); f(c); g.restore(); });
    each(c => { g.strokeStyle = '#ece6f4'; g.lineWidth = s * 0.2; g.strokeText(c, 5, 6); }); each(c => { g.strokeStyle = INK; g.lineWidth = s * 0.12; for (let i = 14; i >= 0; i -= 2) g.strokeText(c, i, i); });
    each(c => { const a = g.createLinearGradient(0, -s / 2, 0, s / 2); a.addColorStop(0.1, c1); a.addColorStop(0.9, c2); g.fillStyle = a; g.fillText(c, 0, 0); });
    P.forEach(([, x, y], i) => { drip(g, x + rand(-s / 4, s / 4), y + s * 0.3, rand(25, 75), i % 2 ? c1 : c2, 6); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); oval(g, x - s * 0.24, y - s * 0.3, 10, 5, -0.6); g.fill(); }); wear(g, W, H, 1500);
  }), text));
}
const MURAL = {
  cat(g) {
    g.globalAlpha = 0.75; for (const [x, y, r, c] of [[170, 180, 130, '#3d8a94'], [600, 160, 140, '#a8457e'], [390, 380, 190, '#54479a']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1;
    for (const s of [-1, 1]) { ink(g, '#2a2740', () => poly(g, [[384 + s * 60, 170], [384 + s * 190, 40], [384 + s * 205, 250]])); ink(g, '#c4688e', () => poly(g, [[384 + s * 110, 165], [384 + s * 172, 92], [384 + s * 180, 210]]), 5); }
    ink(g, '#2a2740', () => oval(g, 384, 290, 215, 165));
    for (const s of [-1, 1]) { ink(g, '#f2cf4e', () => oval(g, 384 + s * 92, 250, 56, 62, s * 0.2), 10); g.fillStyle = INK; g.beginPath(); oval(g, 384 + s * 86, 252, 13, 50); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(384 + s * 92 + 16, 226, 9, 0, 7); g.fill(); }
    ink(g, '#f0eadc', () => { g.moveTo(255, 345); g.quadraticCurveTo(384, 400, 513, 345); g.quadraticCurveTo(384, 480, 255, 345); g.closePath(); }, 9);
    g.lineWidth = 5; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(255 + i * 32, 352 + Math.sin(i / 8 * PI) * 18); g.lineTo(255 + i * 32, 356 + Math.sin(i / 8 * PI) * 52); g.stroke(); }
    ink(g, '#c4688e', () => poly(g, [[366, 318], [402, 318], [384, 338]]), 5); g.strokeStyle = '#e8e2f0'; g.lineWidth = 4; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(384 + s * 130, 320 + i * 16); g.lineTo(384 + s * 270, 300 + i * 30); g.stroke(); }
    ink(g, '#f2cf4e', () => poly(g, [[520, 92], [512, 22], [546, 52], [572, 10], [592, 54], [632, 34], [612, 100]]), 8);
  },
  eye(g) {
    g.strokeStyle = '#b89a3c'; g.lineWidth = 12; for (let i = 0; i < 17; i++) { const a = PI + i / 16 * PI; g.beginPath(); g.moveTo(384 + Math.cos(a) * 270, 250 + Math.sin(a) * 150); g.lineTo(384 + Math.cos(a) * 355, 250 + Math.sin(a) * 225); g.stroke(); }
    ink(g, '#ece6dc', () => { g.moveTo(80, 250); g.quadraticCurveTo(384, 10, 688, 250); g.quadraticCurveTo(384, 450, 80, 250); }, 16);
    for (const [r, c] of [[118, '#2f7f88'], [94, '#4fb0a4'], [70, '#d8a83c'], [46, INK]]) ink(g, c, () => oval(g, 384, 240, r, r), 7);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 4; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; g.beginPath(); g.moveTo(384 + Math.cos(a) * 74, 240 + Math.sin(a) * 74); g.lineTo(384 + Math.cos(a) * 112, 240 + Math.sin(a) * 112); g.stroke(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(422, 202, 20, 0, 7); g.fill(); for (let i = 0; i < 9; i++) drip(g, 210 + i * 43, 350 - Math.abs(i - 4) * 12, rand(40, 115), i % 2 ? '#2f7f88' : '#a8457e', 10);
  },
  beast(g) {
    ink(g, '#6a9a3c', () => { g.moveTo(100, 400); g.bezierCurveTo(60, 190, 190, 50, 384, 60); g.bezierCurveTo(590, 50, 710, 200, 668, 400); for (let i = 0; i < 6; i++) { const x = 668 - i * 94.6; g.quadraticCurveTo(x - 12, 400 + (i % 2 ? 75 : 40), x - 47, 402); g.quadraticCurveTo(x - 70, 365, x - 94.6, 400); } g.closePath(); }, 16);
    for (const [x, y, r] of [[270, 190, 62], [430, 160, 76], [565, 215, 44]]) { ink(g, '#f0eadc', () => oval(g, x, y, r, r), 10); g.fillStyle = INK; g.beginPath(); g.arc(x + r * 0.2, y + r * 0.15, r * 0.42, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * 0.35, y - r * 0.05, r * 0.14, 0, 7); g.fill(); }
    ink(g, '#4a1f33', () => { g.moveTo(200, 290); g.quadraticCurveTo(390, 350, 590, 285); g.quadraticCurveTo(400, 440, 200, 290); }, 11); for (let i = 0; i < 7; i++) { const x = 250 + i * 46, y = 305 + Math.sin(i / 6 * PI) * 14; ink(g, '#f0eadc', () => poly(g, [[x - 15, y], [x + 15, y], [x, y + 30]]), 5); }
    for (const s of [-1, 1]) ink(g, '#d8a83c', () => poly(g, [[384 + s * 130, 82], [384 + s * 190, 8], [384 + s * 200, 112]]), 10);
  },
};
const mural = k => film(sheet(768, 480, (g, W, H) => { MURAL[k](g); wear(g, W, H, 1500); }));
/* 작은 낙서 */
const DOODLE = {
  crown: g => { g.beginPath(); poly(g, [[40, 200], [30, 70], [85, 130], [128, 45], [172, 130], [226, 70], [216, 200]]); g.stroke(); },
  star: g => { g.beginPath(); poly(g, [0, 2, 4, 1, 3].map(i => [128 + Math.sin(i * 1.2566) * 100, 132 - Math.cos(i * 1.2566) * 100])); g.stroke(); },
  arrow: g => { g.beginPath(); g.moveTo(30, 190); g.bezierCurveTo(60, 40, 130, 220, 215, 80); g.moveTo(150, 70); g.lineTo(222, 70); g.lineTo(220, 146); g.stroke(); },
  smile: g => { g.beginPath(); g.arc(128, 128, 92, 0, 7); g.moveTo(84, 82); g.lineTo(110, 116); g.moveTo(110, 82); g.lineTo(84, 116); g.moveTo(148, 82); g.lineTo(174, 116); g.moveTo(174, 82); g.lineTo(148, 116); g.moveTo(80, 152); g.quadraticCurveTo(128, 214, 178, 152); g.stroke(); },
  heart: g => { g.beginPath(); g.moveTo(128, 215); g.bezierCurveTo(-30, 110, 70, 10, 128, 88); g.bezierCurveTo(186, 10, 286, 110, 128, 215); g.moveTo(30, 225); g.lineTo(228, 38); g.stroke(); },
  target: g => { for (const r of [92, 56, 18]) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(128, 8); g.lineTo(128, 248); g.moveTo(8, 128); g.lineTo(248, 128); g.stroke(); },
  bolt: g => { g.beginPath(); poly(g, [[150, 20], [60, 140], [120, 140], [96, 236], [200, 104], [138, 104]]); g.stroke(); },
  hand: g => { g.beginPath(); oval(g, 128, 168, 48, 54); g.fill(); for (const [x, y, a] of [[62, 130, -0.9], [94, 72, -0.22], [124, 56, 0], [156, 66, 0.2], [186, 92, 0.45]]) { g.beginPath(); oval(g, x, y, 14, 44, a); g.fill(); } },
};
const doodle = (k, c) => film(sheet(256, 256, (g, W, H) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = 15; g.lineJoin = g.lineCap = 'round'; g.shadowColor = c; g.shadowBlur = 10; DOODLE[k](g); g.shadowBlur = 0; for (let i = 0; i < 3; i++) drip(g, rand(70, 190), rand(150, 195), rand(20, 50), c, 5); wear(g, W, H, 260); }));
const poster = (text, c) => film(lettered(sheet(192, 264, (g, W, H) => {
  g.beginPath(); poly(g, [[4, 8], [W - 6, 3], [W - 4, H - 50], [W - 46, H - 4], [8, H - 8]]); g.clip(); g.fillStyle = '#cfc6ac'; g.fillRect(0, 0, W, H); g.fillStyle = c; g.fillRect(14, 16, W - 28, 124); g.fillStyle = '#f4eeda'; g.font = `400 50px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  text.split(' ').forEach((s, i) => g.fillText(s, W / 2, 50 + i * 56)); g.fillStyle = 'rgba(40,35,35,.6)'; for (let i = 0; i < 6; i++) g.fillRect(22, 160 + i * 15, rand(80, W - 46), 5); grime(g, W, H, 500); g.strokeStyle = 'rgba(0,0,0,.25)'; crack(g, 20, 40, 0.8, 200, 2);
}), text));

/* ── 사람 그래피티: 진짜 캐릭터를 찍어서 스프레이 그림으로 바꾼다. [총, 방향, 자세, 걸음] (π = 정면) ── */
const POSES = [
  ['rifle', PI, { aim: true }], ['rifle', 2.45, { aim: true }], ['rifle', 3.45, { aim: true, crouch: true }], ['rifle', Q, { run: true }, 0.9], ['pistol', 2.75, { aim: true }],
  ['sniper', 3.95, { aim: true, crouch: true }], ['pistol', -Q, { run: true }, 2.5], ['rifle', 2.3, { ground: false }], ['sniper', 3.5, { low: true }], ['rifle', 4.1, { aim: true }, 1.2],
];
function portrait(renderer, rt, color, [kind, yaw, o, ph]) {
  const N = rt.width, A = makeActor(color, '', kind), s = new THREE.Scene(), v = o.run ? 7 : ph ? 3 : 0, S = Object.assign({ x: 0, y: 0, z: 0, yaw, pitch: 0, crouch: false, ground: true, run: false, aim: false, down: 0, safe: 0 }, o);
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(-3, 5, 6); s.add(A.root, key, new THREE.HemisphereLight(0xffffff, 0x8088a0, 1.7));
  if (!v) A.legs.forEach((l, i) => { l.th.rotation.z = i ? 0.09 : -0.09; });
  for (let i = 0; i < 50; i++) { S.x -= Math.sin(yaw) * v * 0.04; S.z -= Math.cos(yaw) * v * 0.04; if (i === 49 && v) A.ph = ph - v * 0.04 * 3.3; poseActor(A, S, 0.04); }
  if (o.low) { A.aim.rotation.x = -0.5; poseArms(A); }
  const cam = new THREE.OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.1, 20), px = new Uint8Array(N * N * 4); cam.position.set(S.x, 1, S.z + 6);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(s, cam); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); dropActor(A);
  const layer = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, img = layer(), ig = img.getContext('2d'), D = ig.createImageData(N, N);
  /* 색을 몇 단계로 끊어서 물감으로 칠한 듯하게 */
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4, c = [0, 1, 2].map(i => Math.pow(px[a + i] / 255, 1 / 2.2)), l = Math.max(...c, 0.01), k = (Math.floor(Math.min(0.99, l) * 5) + 0.7) / 5 / l;
    for (let i = 0; i < 3; i++) D.data[b + i] = Math.min(255, c[i] * k * 255); D.data[b + 3] = px[a + 3];
  }
  ig.putImageData(D, 0, 0);
  const tint = c => { const q = layer(), g = q.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = c; g.fillRect(0, 0, N, N); return q; }, dark = tint(INK), glow = tint(css(color));
  return film(sheet(N, N, (g, W, H) => {
    g.globalAlpha = 0.3; g.shadowColor = css(color); g.shadowBlur = 34; g.drawImage(glow, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0;
    for (let i = 0; i < 16; i++) g.drawImage(dark, Math.cos(i / 16 * 6.283) * 3.5, Math.sin(i / 16 * 6.283) * 3.5); g.drawImage(img, 0, 0);
    for (let i = 0, n = 0; i < 200 && n < 7; i++) { const x = Math.floor(rand(W * 0.3, W * 0.7)), y = Math.floor(rand(H * 0.4, H * 0.75)); if (D.data[(y * W + x) * 4 + 3] > 200) { drip(g, x, y, rand(20, 65), css(color), rand(2, 4.5)); n++; } }
    wear(g, W, H, 800);
  }));
}

/* ── 세우기 ── */
/* 재질별로 모아 두었다가 bake 에서 한 덩어리로 만든다 */
function put(geo, m, x, y, z, cast = true, ry = 0, rx = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(_m.compose(new V3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), ONE));
  const key = m.uuid + cast; let b = buckets.get(key); if (!b) buckets.set(key, b = { m, cast, position: [], normal: [], uv: [] });
  for (const k of ['position', 'normal', 'uv']) b[k].push(g.attributes[k].array);
}
function bake() {
  buckets.forEach(b => {
    const g = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = new Float32Array(b[k].reduce((n, v) => n + v.length, 0)); let o = 0; for (const v of b[k]) { A.set(v, o); o += v.length; } g.setAttribute(k, new THREE.BufferAttribute(A, s)); }
    const o = new THREE.Mesh(g, b.m); o.castShadow = b.cast; o.receiveShadow = true; o.renderOrder = b.m.userData.order || 0; root.add(o);
  });
}
const scaleUV = (g, f) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) { const s = f(i); a.setXY(i, a.getX(i) * s[0], a.getY(i) * s[1]); } return g; };
function box(m, x, y, z, w, h, d, cast = true) {
  const u = m.userData.u; if (!u) { put(rbox(w, h, d, 0.04), m, x, y, z, cast); return; }
  const S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; put(scaleUV(new THREE.BoxGeometry(w, h, d), i => [S[i >> 2][0] / u, S[i >> 2][1] / u]), m, x, y, z, cast);
}
function B(m, x0, x1, y0, y1, z0, z1) { solids.push({ x0, x1, y0, y1, z0, z1 }); if (m) box(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); }
const C = (m, x, z, w, d, h, y = 0) => B(m, x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2);
const cyl = (m, r, h, x, y, z, rx = 0, rz = 0) => put(new THREE.CylinderGeometry(r, r, h, 18), m, x, y, z, true, 0, rx, rz);
const art = (m, w, h, x, y, z, ry, off = 0.012) => put(new THREE.PlaneGeometry(w, h), m, x + Math.sin(ry) * off, y, z + Math.cos(ry) * off, false, ry);
const ground = (m, x, z, w, d, y) => { const u = m.userData.u; put(scaleUV(new THREE.PlaneGeometry(w, d), () => u ? [w / u, d / u] : [1, 1]), m, x, y, z, false, 0, -Q); };
function lamp(x, y, z, c, power, far) { const l = new THREE.PointLight(c, power * NIGHT.lamp, far, 2); l.position.set(x, y, z); root.add(l); }
function post(x, z, ax, cool, power) { C(M.metal, x, z, 0.16, 0.16, 5); box(M.metal, x + ax * 0.5, 5, z, 1.1, 0.1, 0.1); box(cool ? M.cool : M.bulb, x + ax * 0.9, 4.92, z, 0.5, 0.08, 0.26, false); lamp(x + ax * 0.9, 4.75, z, cool ? 0xdfe8ff : 0xffc27a, power, 19); }

/* 건물 벽: 간판 자리(keep)와 겹치는 창문은 만들지 않는다 */
function facade(w, h, c, up, front, keep) {
  const m = 56, n = Math.max(1, Math.floor(w / 2)), wins = [], ac = [], Y = v => (h - v) * m, busy = (x0, x1, y0, y1) => keep.some(k => x0 < k[1] && x1 > k[0] && y0 < k[3] && y1 > k[2]);
  for (let y = up ? 0.9 : 3.1; y + 1.4 < h; y += 2.2) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * w / n; if (busy(x - 0.75, x + 0.75, y - 0.3, y + 1.35)) continue;
    const r = Math.random(); wins.push([x - 0.55, y, r < 0.34 ? 1 : r < 0.5 ? 2 : r < 0.64 ? 3 : 0]); if (Math.random() < 0.35 && !busy(x - 0.55, x + 0.55, y - 0.85, y)) ac.push([x, y - 0.5]);
  }
  const map = sheet(w * m, h * m, (g, W, H) => {
    g.fillStyle = c; g.fillRect(0, 0, W, H); grime(g, W, H, 2200);
    /* 벗겨져 벽돌이 드러난 곳 */
    for (let i = 0; i < Math.ceil(w / 4); i++) { const x = rand(0, W), y = rand(H * 0.25, H), r = rand(28, 66), p = []; for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, q = r * rand(0.6, 1.15); p.push([x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q]); } g.save(); g.beginPath(); poly(g, p); g.clip(); bricks(g, x - 100, y - 90, 200, 180, 14); g.restore(); g.beginPath(); poly(g, p); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.stroke(); }
    g.strokeStyle = 'rgba(14,12,16,.62)'; for (let i = 0; i < w * 0.7; i++) crack(g, rand(0, W), rand(0, H * 0.8), rand(0.6, 2.5), rand(60, 190), rand(1.4, 3));
    for (const [x0, y0, k] of wins) {
      const x = x0 * m, y = Y(y0 + 1.15), s = 1.1 * m, t = 1.15 * m; g.fillStyle = '#282a33'; g.fillRect(x - 4, y - 4, s + 8, t + 8); g.fillStyle = k === 1 ? '#f0c276' : k === 3 ? '#15171f' : '#45506a'; g.fillRect(x, y, s, t);
      if (k === 2) { for (let i = 0; i < 4; i++) { g.save(); g.translate(x + s / 2, y + (i + 0.5) * t / 4); g.rotate(rand(-0.09, 0.09)); g.fillStyle = `hsl(28,22%,${rand(26, 38)}%)`; g.fillRect(-s / 2 - 6, -6, s + 12, 13); g.restore(); } }
      else if (k === 3) { g.fillStyle = '#5a6884'; g.beginPath(); poly(g, [[x, y], [x + s, y], [x + s * 0.7, y + t * 0.3], [x + s * 0.45, y + t * 0.14], [x + s * 0.2, y + t * 0.5], [x, y + t * 0.35]]); g.fill(); }
      else { g.fillStyle = '#282a33'; g.fillRect(x + s / 2 - 2, y, 4, t); }
      g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(x - 6, y + t + 4, s + 12, 7); g.fillStyle = 'rgba(30,22,16,.2)'; for (let i = 0; i < 4; i++) g.fillRect(x + rand(0, s), y + t + 11, rand(2, 6), rand(16, 70));
    }
    if (front && !up) {
      const s = Math.min(3, w * 0.42); if (!busy(0.5, 0.5 + s, 0, 2.5)) { const x = 0.5 * m, y = Y(2.35), t = 2.35 * m; g.fillStyle = '#5f636f'; g.fillRect(x, y, s * m, t); g.fillStyle = 'rgba(0,0,0,.32)'; for (let i = 0; i < t; i += 9) g.fillRect(x, y + i, s * m, 2); g.strokeStyle = ['#9a6fd0', '#c8a13e', '#5aa39c'][Math.floor(rand(0, 3))]; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 9; i++) g.lineTo(x + (0.1 + i * 0.1) * s * m, y + t * (i % 2 ? 0.35 : 0.72) + rand(-9, 9)); g.stroke(); }
      if (!busy(w - 1.7, w - 0.7, 0, 2.2)) { g.fillStyle = '#33282a'; g.fillRect((w - 1.7) * m, Y(2.1), m, 2.1 * m); g.fillStyle = '#a58c4e'; g.fillRect((w - 0.9) * m, Y(1.05), 5, 9); }
    }
    const a = g.createLinearGradient(0, H - m, 0, H); a.addColorStop(0, 'rgba(10,12,14,0)'); a.addColorStop(1, 'rgba(10,12,14,.5)'); g.fillStyle = a; g.fillRect(0, H - m, W, m);
  });
  const lit = sheet(w * m / 2, h * m / 2, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#d39a48'; for (const [x, y, k] of wins) if (k === 1) for (const i of [0, 0.58]) g.fillRect((x + i) * m / 2, Y(y + 1.15) / 2, 0.52 * m / 2, 1.15 * m / 2); });
  return { m: mat({ map, emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 0.9 }), ac };
}
/* 벽면 자리 계산: u 는 맵 좌표(앞뒷면은 x, 옆면은 z), l 은 벽 왼쪽 끝에서 잰 거리 */
const RY = { s: 0, n: PI, e: Q, w: -Q };
const local = (b, f, u) => f === 's' ? u - b.x0 : f === 'n' ? b.x1 - u : f === 'e' ? b.z1 - u : u - b.z0;
const at = (b, f, l, y, o) => f === 's' ? [b.x0 + l, y, b.z1 + o] : f === 'n' ? [b.x1 - l, y, b.z0 - o] : f === 'e' ? [b.x1 + o, y, b.z1 - l] : [b.x0 - o, y, b.z0 + l];
const signSize = (t, up) => up ? [0.8, [...t].length * 0.72 + 0.35] : [[...t].length * 0.72 + 0.5, 0.95];
/* 간판: [면, 글자, 색, u, 높이, 세로 돌출 간판] */
function sign(b, f, text, c, u, y, up) {
  const [w, h] = signSize(text, up), L = [...text], l = local(b, f, u), ry = RY[f] + (up ? Q : 0), p = at(b, f, l, y, up ? 0.55 : 0.07);
  const m = new THREE.MeshBasicMaterial({ map: lettered(sheet(w * 120, h * 120, (g, W, H) => {
    g.fillStyle = '#15121f'; g.fillRect(0, 0, W, H); g.strokeStyle = c; g.lineWidth = 5; g.shadowColor = c; g.shadowBlur = 16; g.strokeRect(9, 9, W - 18, H - 18); g.fillStyle = '#fff3ea'; g.font = `400 ${up ? 66 : 72}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < 2; k++) L.forEach((q, i) => up ? g.fillText(q, W / 2, 24 + (i + 0.5) * (H - 48) / L.length) : g.fillText(q, 30 + (i + 0.5) * (W - 60) / L.length, H / 2 + 4));
  }), text) });
  put(rbox(w + 0.1, h + 0.1, 0.12, 0.03), M.dark, p[0], p[1], p[2], true, ry); art(m, w, h, p[0], p[1], p[2], ry, 0.07); if (up) art(m, w, h, p[0], p[1], p[2], ry + PI, 0.07);
}
function bld(x0, x1, z0, z1, h, c, o = {}) {
  const b = { x0, x1, z0, z1 }, y0 = o.y0 || 0, signs = o.signs || [], X = (x0 + x1) / 2, Z = (z0 + z1) / 2; solids.push({ x0, x1, y0, y1: h, z0, z1 });
  for (const f of 'nsew') {
    const side = f === 'e' || f === 'w', w = side ? z1 - z0 : x1 - x0, keep = [];
    for (const [sf, t, , u, y, up] of signs) if (sf === f) { const s = signSize(t, up), l = local(b, f, u), r = (up ? 0.3 : s[0] / 2) + 0.2; keep.push([l - r, l + r, y - y0 - s[1] / 2 - 0.2, y - y0 + s[1] / 2 + 0.2]); }
    for (const [sf, u0, u1] of o.free || []) if (sf === f) { const p = local(b, f, u0), q = local(b, f, u1); keep.push([Math.min(p, q), Math.max(p, q), 0, 2.8]); }
    const F = facade(w, h - y0, c, y0 > 0, !side, keep); put(new THREE.PlaneGeometry(w, h - y0), F.m, ...at(b, f, w / 2, (y0 + h) / 2, 0), true, RY[f]);
    for (const [l, y] of F.ac) box(M.white, ...at(b, f, l, y0 + y, 0.18), side ? 0.36 : 0.8, 0.55, side ? 0.8 : 0.36);
  }
  put(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M.roof, X, h, Z, true, 0, -Q); if (y0) put(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M.dark, X, y0, Z, true, 0, Q);
  B(M.roof, x0, x1, h, h + 0.2, z0, z0 + 0.2); B(M.roof, x0, x1, h, h + 0.2, z1 - 0.2, z1); B(M.roof, x0, x0 + 0.2, h, h + 0.2, z0 + 0.2, z1 - 0.2); B(M.roof, x1 - 0.2, x1, h, h + 0.2, z0 + 0.2, z1 - 0.2);
  signs.forEach(s => sign(b, ...s));
}
function stair(m, ax, dir, s, lo, hi, n, y) { for (let i = 0; i < n; i++) { const a = s + dir * i * 0.42, b = a + dir * 0.42, p = Math.min(a, b), q = Math.max(a, b), y0 = y ? y - 0.3 : 0, y1 = y + 0.3 * (i + 1); if (ax === 'x') B(m, p, q, y0, y1, lo, hi); else B(m, lo, hi, y0, y1, p, q); } }
/* 철망: 사람도 탄도 막는다 (net 표시가 있으면 물감 자국이 남지 않는다) */
function net(x0, x1, z0, z1, y0 = 0, y1 = 3.6) {
  const ax = z0 === z1, w = ax ? x1 - x0 : z1 - z0, t = 0.04; solids.push({ x0: ax ? x0 : x0 - t, x1: ax ? x1 : x0 + t, z0: ax ? z0 - t : z0, z1: ax ? z0 + t : z1, y0, y1, net: true });
  put(scaleUV(new THREE.PlaneGeometry(w, y1 - y0), () => [w / 0.48, (y1 - y0) / 0.48]), M.net, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, false, ax ? 0 : Q);
  const X = (x0 + x1) / 2, Z = (z0 + z1) / 2; for (const y of [y0 + 0.04, y1]) box(M.metal, X, y, Z, ax ? w : 0.06, 0.06, ax ? 0.06 : w); const n = Math.max(1, Math.round(w / 3.2)); for (let i = 0; i <= n; i++) box(M.metal, ax ? x0 + w * i / n : x0, y1 / 2, ax ? z0 : z0 + w * i / n, 0.08, y1, 0.08);
}
function container(x, z, ax, y, c, open) {
  const m = M.cont[c], w = ax ? 6 : 2.5, d = ax ? 2.5 : 6; if (!open) { C(m, x, z, w, d, 2.5, y); return; }
  C(M.rust, x, z, w, d, 0.1, y); C(m, x, z, w, d, 0.12, y + 2.38); for (const s of [-1, 1]) C(m, ax ? x : x + s * (w / 2 - 0.06), ax ? z + s * (d / 2 - 0.06) : z, ax ? w : 0.12, ax ? 0.12 : d, 2.28, y + 0.1);
}
function car(x, z, m) {
  B(null, x - 1, x + 1, 0, 0.85, z - 2.1, z + 2.1); B(null, x - 0.85, x + 0.85, 0.85, 1.4, z - 1, z + 1.3); put(rbox(2, 0.6, 4.2, 0.16), m, x, 0.52, z); put(rbox(1.7, 0.55, 2.3, 0.14), M.dark, x, 1.1, z + 0.15); put(rbox(1.6, 0.06, 2, 0.03), m, x, 1.38, z + 0.15);
  for (const a of [-1, 1]) { for (const b of [-1.3, 1.3]) cyl(M.rubber, 0.33, 0.24, x + a * 0.9, 0.33, z + b, 0, Q); box(M.white, x + a * 0.66, 0.6, z - 2.1, 0.36, 0.16, 0.06); }
}
function tyres(x, z, n) { for (let i = 0; i < n; i++) put(new THREE.TorusGeometry(0.31, 0.12, 8, 20), M.rubber, x + rand(-0.04, 0.04), 0.12 + i * 0.23, z, true, 0, Q); B(null, x - 0.38, x + 0.38, 0, n * 0.23, z - 0.38, z + 0.38); }
function wire(a, b, sag = 0.9) { const A = new V3(...a), D = new V3(...b), c = A.clone().lerp(D, 0.5); c.y -= sag; root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(A, c, D).getPoints(18)), M.wire)); }

function materials() {
  const tile = (u, draw, c = 0xffffff) => mat({ map: sheet(512, 512, draw, true), color: c }, u), plain = (c, r = 0.85) => mat({ color: c, roughness: r });
  const ribs = sheet(256, 256, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#fff' : '#b2b2b2'; g.fillRect(i * 16, 0, 16, h); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(i * 16, 0, 2, h); } grime(g, w, h, 900); for (let i = 0; i < 22; i++) { g.fillStyle = 'rgba(112,56,26,.42)'; g.beginPath(); oval(g, rand(0, w), rand(0, h), rand(3, 13), rand(4, 20)); g.fill(); } }, true);
  M = {
    conc: tile(5, (g, w, h) => { g.fillStyle = '#868890'; g.fillRect(0, 0, w, h); grime(g, w, h, 4500); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.3)'; for (const x of [40, w - 40]) for (const y of [40, h - 40]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } g.strokeStyle = 'rgba(16,14,18,.6)'; for (let i = 0; i < 4; i++) crack(g, rand(60, w - 60), rand(40, h * 0.6), rand(0.5, 2.6), 220, 3); }),
    brick: tile(2.6, (g, w, h) => { bricks(g, 0, 0, w, h, 12); grime(g, w, h, 2200); g.strokeStyle = 'rgba(12,10,12,.6)'; for (let i = 0; i < 2; i++) crack(g, rand(80, w - 80), 60, 1.5, 260, 3.5); }), brick2: tile(2.6, (g, w, h) => { bricks(g, 0, 0, w, h, 28); grime(g, w, h, 2600); }, 0xd8d0c8),
    wood: tile(1.6, (g, w, h) => { for (let i = 0; i < 5; i++) { g.fillStyle = `hsl(30,26%,${rand(36, 48)}%)`; g.fillRect(0, i * h / 5, w, h / 5 - 4); } grime(g, w, h, 2200); }),
    asph: tile(8, (g, w, h) => { g.fillStyle = '#4e525e'; g.fillRect(0, 0, w, h); grime(g, w, h, 7000); g.strokeStyle = 'rgba(12,12,16,.55)'; for (let i = 0; i < 6; i++) crack(g, rand(0, w), rand(0, h), rand(0, 6), 190, 2.4); }),
    train: tile(3, (g, w, h) => { g.fillStyle = '#a4aea9'; g.fillRect(0, 0, w, h); g.fillStyle = '#4b756b'; g.fillRect(0, h * 0.62, w, h * 0.16); grime(g, w, h, 3500); g.fillStyle = 'rgba(112,56,26,.35)'; for (let i = 0; i < 16; i++) g.fillRect(rand(0, w), rand(0, h), rand(4, 18), rand(20, 90)); }),
    cont: [0x8c4438, 0x3c5474, 0x5f7048, 0x85817a, 0x9a6c3a].map(c => mat({ map: ribs, color: c, roughness: 0.75 }, 2.5)),
    net: new THREE.MeshStandardMaterial({ map: sheet(128, 128, g => { g.strokeStyle = '#c3cad8'; g.lineWidth = 4.5; for (let i = -4; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 128, 128); g.moveTo(i * 32, 0); g.lineTo(i * 32 - 128, 128); g.stroke(); } }, true), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.5 }),
    tarp: mat({ color: 0x4f9a78, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), wire: new THREE.LineBasicMaterial({ color: 0x0b0d14 }),
    metal: plain(0x4a5064, 0.5), dark: plain(0x323849), roof: plain(0x565a67), white: plain(0xb4b1aa), yellow: plain(0xbe9232), rust: plain(0x7c4a34), red: plain(0x9c4038), blue: plain(0x3f5f88), green: plain(0x4c6a58), bag: plain(0xa39a84), pipe: plain(0x9a9ca4), rubber: plain(0x22252c), dirt: plain(0x5a5148), gravel: plain(0x4d4a4a),
    bulb: new THREE.MeshBasicMaterial({ color: 0xffe2a6 }), cool: new THREE.MeshBasicMaterial({ color: 0xe4ecff }), warn: new THREE.MeshBasicMaterial({ color: 0xff4a3a }),
  }; M.net.userData.order = 1;
}
function sky() {
  const t = sheet(2048, 1024, (g, w, h) => {
    const a = g.createLinearGradient(0, 0, 0, h); [[0, '#0c1230'], [0.35, '#1a2450'], [0.48, '#3a3c66'], [0.505, '#4a4462'], [0.52, '#23263a'], [1, '#191b28']].forEach(s => a.addColorStop(...s)); g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(220,230,255,${rand(0.2, 0.9)})`; const s = rand(0.8, 2.2); g.fillRect(rand(0, w), rand(0, h * 0.44), s, s); }
    const x = w * 0.62, y = h * 0.223, r = g.createRadialGradient(x, y, 8, x, y, 130); r.addColorStop(0, 'rgba(210,220,255,.5)'); r.addColorStop(1, 'rgba(210,220,255,0)'); g.fillStyle = r; g.fillRect(x - 130, y - 130, 260, 260); g.fillStyle = '#f4f0dc'; g.beginPath(); oval(g, x, y, 29, 19); g.fill();
  }); t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

function layout() {
  for (const a of [[-31, 31, -31, -30], [-31, 31, 30, 31], [-31, -30, -30, 30], [30, 31, -30, 30]]) B(M.conc, a[0], a[1], 0, 5, a[2], a[3]);
  ground(M.asph, 0, 0, 62, 62, 0); ground(M.dirt, -19, -20, 18, 17, 0.008); ground(M.gravel, 19, 17, 22, 5.2, 0.008);
  /* 농구장과 철망: 문 둘(북·남), 앉아서 지나는 개구멍 둘(동·서) */
  ground(mat({ map: sheet(1024, 704, (g, w, h) => { g.fillStyle = '#54404c'; g.fillRect(0, 0, w, h); g.fillStyle = '#38525f'; g.fillRect(40, 40, w - 80, h - 80); g.strokeStyle = 'rgba(226,226,214,.6)'; g.lineWidth = 7; g.strokeRect(40, 40, w - 80, h - 80); g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w / 2, h - 40); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 88, 0, 7); g.stroke(); [40, w - 40].forEach((x, i) => { g.beginPath(); g.arc(x, h / 2, 205, i ? Q : -Q, i ? PI * 1.5 : Q); g.stroke(); g.strokeRect(i ? w - 250 : 40, h / 2 - 95, 210, 190); }); grime(g, w, h, 8000); g.strokeStyle = 'rgba(10,10,14,.6)'; for (let i = 0; i < 9; i++) crack(g, rand(0, w), rand(0, h), rand(0, 6), 260, 3); }) }), 0, -4, 16, 11, 0.012);
  net(-8, -5, -9.5, -9.5); net(-3.4, 8, -9.5, -9.5); net(-5, -3.4, -9.5, -9.5, 2.3); net(-8, 3.4, 1.5, 1.5); net(5, 8, 1.5, 1.5); net(3.4, 5, 1.5, 1.5, 2.3);
  net(-8, -8, -9.5, -7.6); net(-8, -8, -6.4, 1.5); net(-8, -8, -7.6, -6.4, 1.25); net(8, 8, -9.5, -1); net(8, 8, 0.2, 1.5); net(8, 8, -1, 0.2, 1.25);
  for (const s of [-1, 1]) { C(M.metal, s * 7.6, -4, 0.18, 0.18, 3.7); box(M.metal, s * 7.1, 3.4, -4, 1, 0.1, 0.1); box(M.white, s * 6.6, 3.45, -4, 0.06, 1.1, 1.8); put(new THREE.TorusGeometry(0.28, 0.025, 8, 24), M.red, s * 6.25, 3.05, -4, true, 0, Q); }
  C(M.conc, -3.4, -1.6, 2.4, 0.6, 1.1); C(M.conc, 3.2, -6.4, 2.4, 0.6, 1.1); tyres(5.8, -0.4, 4); C(M.wood, -5.9, -5.2, 1.2, 1.2, 1.2);
  C(M.conc, -10.2, 3.4, 0.6, 3, 1.1); C(M.wood, -10.6, -6.8, 1.3, 1.3, 1.3); C(M.conc, 10.4, -5.5, 0.6, 3, 1.1); C(M.wood, 10.6, 4, 1.2, 1.2, 1.2); C(M.green, 2.6, -12.4, 2.2, 1.2, 1.3); C(M.wood, -6.4, -13, 1.3, 1.3, 1.3); tyres(-7.4, 8.6, 4); C(M.conc, 8, 9, 2.6, 0.6, 1.1);
  /* 가운데를 막는 건물. 서쪽·동쪽은 아래로 지나갈 수 있다 */
  bld(-5, 5, -27, -16, 7.4, '#6d6470', { signs: [['s', '달빛노래방', '#b36bff', 0, 5.2], ['e', '전당포', '#ff5a4a', -18, 5, true]], free: [['s', -5, 5]] });
  B(M.brick2, -21, -13, 0, 3, -5, -1.2); B(M.brick2, -21, -13, 0, 3, 1.2, 4); bld(-21, -13, -5, 4, 6.6, '#75685e', { y0: 3, signs: [['e', '만물상', '#ffd04a', -0.5, 5.2]] });
  B(M.brick, 13, 15.8, 0, 3, -3, 5); B(M.brick, 18.2, 21, 0, 3, -3, 5); bld(13, 21, -3, 5, 6.4, '#5f6a72', { y0: 3, signs: [['w', '야식', '#ff5a4a', 1, 5]] });
  bld(-2.5, 4.5, 18, 27, 6.2, '#70625c', { signs: [['n', '목욕탕', '#dfe8ff', 1, 4.6], ['w', '여관', '#b36bff', 19.2, 4.6, true]] }); box(M.bulb, -17, 2.93, 0, 0.8, 0.08, 0.2, false); box(M.bulb, 17, 2.93, 1, 0.2, 0.08, 0.8, false);

  /* 공사장: 바닥 3층, 남쪽 계단과 동쪽 비계 */
  for (const x of [-26.5, -21.5, -16.5, -11.5]) for (const z of [-26.5, -20, -13.5]) { C(M.conc, x, z, 0.5, 0.5, 3); C(M.conc, x, z, 0.5, 0.5, 3, 3.3); const h = (x + z) % 2 ? 1.2 : 0.7; C(M.conc, x, z, 0.5, 0.5, h, 6.6); for (const a of [-0.15, 0.15]) for (const b of [-0.15, 0.15]) box(M.rust, x + a, 6.95 + h, z + b, 0.035, 0.8, 0.035); }
  B(M.conc, -27, -11, 3, 3.3, -27, -13); B(M.conc, -27, -11, 6.3, 6.6, -27, -13);
  stair(M.conc, 'x', -1, -12, -13, -11.5, 11, 0); B(M.conc, -18.1, -16.62, 3, 3.3, -13, -11.5); stair(M.conc, 'x', -1, -18.1, -13, -11.5, 11, 3.3); B(M.conc, -24.2, -22.72, 6.3, 6.6, -13, -11.5);
  stair(M.wood, 'z', -1, -14, -11, -9.5, 11, 0); B(M.wood, -11, -9.5, 3, 3.3, -20.1, -18.62); stair(M.wood, 'z', -1, -20.1, -11, -9.5, 11, 3.3); B(M.wood, -11, -9.5, 6.3, 6.6, -26.2, -24.72);
  for (let z = -26.4; z < -13; z += 2.4) box(M.metal, -9.4, 4.3, z, 0.08, 8.6, 0.08); for (const y of [3.9, 5.6, 8.4]) box(M.metal, -9.4, y, -20, 0.06, 0.06, 13.2); put(new THREE.PlaneGeometry(14, 8), M.tarp, -27.1, 4.6, -20, false, -Q); put(new THREE.PlaneGeometry(9, 3.4), M.tarp, -20, 4.9, -27.1, false, PI);
  for (const a of [[-26.2, -22, 0, 3, -20.2, -19.9], [-16.3, -13.8, 0, 3, -20.2, -19.9], [-19.2, -18.9, 0, 1.3, -18, -15.5], [-19.4, -19.1, 0, 2.2, -26.5, -23.4]]) B(M.brick, ...a);
  for (const a of [[-26.9, -26.7, 3.3, 4.4, -25, -15], [-20, -17, 3.3, 5.6, -23.4, -23.2], [-21.6, -21.4, 3.3, 4.4, -19, -15.5], [-14.8, -14.6, 3.3, 5.4, -19.5, -16], [-26, -23.4, 3.3, 4.4, -20.1, -19.9], [-15.5, -12.4, 3.3, 4.4, -26.9, -26.7]]) B(M.brick2, ...a);
  C(M.bag, -19, -16, 2.4, 0.8, 0.9, 6.6); C(M.wood, -14.4, -22.5, 1.5, 1.5, 1.1, 6.6); C(M.brick, -23.6, -22.6, 1.6, 1, 1.2, 6.6); C(M.metal, -18.5, -24.4, 2.4, 0.4, 1.8, 6.6); C(M.bag, -24.6, -16.2, 0.8, 2.2, 0.9, 6.6); C(M.wood, -13.2, -15.8, 0.5, 2, 1, 6.6); C(M.bag, -24.5, -16.4, 1.6, 1.1, 1); C(M.wood, -14, -25, 1.5, 1.5, 1.5); C(M.wood, -23.8, -24.4, 1.3, 1.3, 1.2);
  cyl(M.pipe, 0.5, 3.4, -21.6, 0.5, -9, 0, Q); cyl(M.pipe, 0.5, 3.4, -21.6, 0.5, -8, 0, Q); cyl(M.pipe, 0.5, 3.4, -21.6, 1.35, -8.5, 0, Q); B(null, -23.3, -19.9, 0, 1, -9.5, -7.5); B(null, -23.3, -19.9, 1, 1.85, -9, -8);
  C(M.blue, -14.2, -8.4, 1.2, 1.2, 2.3); C(M.yellow, -17.5, -8.6, 2.2, 0.5, 1.1); C(M.metal, -28.4, -9, 1.1, 1.1, 18); C(M.yellow, -19, -9, 26, 0.6, 0.6, 17.4); C(M.conc, -29, -9, 1.4, 1.4, 1.2, 16.2); put(new THREE.SphereGeometry(0.22, 12, 8), M.warn, -6.2, 18.2, -9, false); box(M.metal, -10, 13, -9, 0.05, 9, 0.05); box(M.rust, -10, 8.4, -9, 2.4, 0.3, 0.5);

  /* 야적장 */
  for (const a of [[14, -27.5, 1, 0, 0], [14.8, -27.5, 1, 2.5, 1], [22, -27, 1, 0, 2, true], [28, -20, 0, 0, 4], [28, -19.4, 0, 2.5, 3], [20, -20.5, 1, 0, 1, true], [11.5, -20, 0, 0, 3], [20, -13.8, 1, 0, 0], [12.5, -11, 1, 0, 2, true]]) container(...a);
  B(M.wood, 20.5, 21.4, 2.35, 2.5, -19.25, -15.05); C(M.wood, 23.55, -13.8, 1.1, 1.1, 2.2); C(M.wood, 24.65, -13.8, 1.1, 1.1, 1.1); C(M.wood, 16.45, -20.5, 1.1, 1.1, 2.2); C(M.wood, 15.35, -20.5, 1.1, 1.1, 1.1);
  car(25.6, -8.8, M.rust); car(7, -13.5, M.blue); tyres(17.2, -17, 5); tyres(18.2, -17.3, 3); tyres(25.4, -23.6, 5); tyres(8.6, -24.5, 4); C(M.cont[3], 24.4, -17.4, 1.8, 1.1, 1.2); C(M.wood, 8.2, -28.4, 1.4, 1.4, 1.4);

  /* 폐역: 승강장과 지나갈 수 있는 전철 */
  B(M.conc, 8, 29, 0, 1.2, 18.8, 23); box(M.yellow, 18.5, 1.205, 19.1, 21, 0.02, 0.16, false); stair(M.conc, 'x', 1, 6.74, 19.2, 22.4, 3, 0); stair(M.conc, 'z', -1, 24.26, 25, 27, 3, 0); for (const z of [16.5, 18]) box(M.rust, 19, 0.06, z, 22, 0.12, 0.1);
  B(M.train, 10, 26, 0.2, 1.2, 15.8, 18.7); B(M.train, 10, 26, 3.4, 3.6, 15.8, 18.7); B(M.train, 25.88, 26, 1.2, 3.4, 15.92, 18.58);
  for (const [z0, z1] of [[15.8, 15.92], [18.58, 18.7]]) { for (const [a, b] of [[10, 12.2], [13.8, 17.2], [18.8, 22.2], [23.8, 26]]) { B(M.train, a, b, 1.2, 2.1, z0, z1); B(M.train, a, b, 2.9, 3.4, z0, z1); B(M.metal, a, a + 0.12, 2.1, 2.9, z0, z1); B(M.metal, b - 0.12, b, 2.1, 2.9, z0, z1); } for (const x of [13, 18, 23]) B(M.train, x - 0.8, x + 0.8, 3.2, 3.4, z0, z1); }
  for (const [a, b] of [[14, 17], [19, 22]]) { B(M.blue, a, b, 1.2, 1.65, 15.92, 16.4); B(M.blue, a, b, 1.2, 1.65, 18.1, 18.58); } for (const x of [14, 22]) box(M.cool, x, 3.37, 17.25, 1.6, 0.05, 0.2, false); for (const x of [13, 23]) stair(M.conc, 'z', 1, 14.54, x - 0.8, x + 0.8, 3, 0);
  for (const x of [11, 17, 23, 28]) C(M.metal, x, 22.4, 0.25, 0.25, 3, 1.2); B(M.cont[3], 10, 29, 4.2, 4.35, 19.3, 23.4); const st = { x0: 17, x1: 20, z0: 19.3, z1: 19.4 }; sign(st, 'n', '종점역', '#dfe8ff', 18.5, 4.95); sign(st, 's', '종점역', '#dfe8ff', 18.5, 4.95);
  C(M.red, 13.6, 22.5, 1, 0.7, 1.9, 1.2); C(M.blue, 14.8, 22.5, 1, 0.7, 1.9, 1.2); C(M.wood, 19.8, 22.3, 2.2, 0.6, 0.5, 1.2); C(M.brick, 24, 21, 2.4, 0.4, 1.2, 1.2); C(M.brick, 9.6, 20.8, 0.4, 2, 1.2, 1.2);
  bld(9, 16, 25.8, 29.9, 3.8, '#66706c', { signs: [['n', '매표소', '#ffd04a', 12.5, 3.2]] }); C(M.green, 20, 27, 2.4, 1.3, 1.3); C(M.cont[1], 27.6, 27.6, 3, 3, 2.6); C(M.wood, 23.6, 28.6, 1.4, 1.4, 1.4); C(M.wood, 18.2, 24.8, 1.1, 1.1, 1.1);
  C(M.brick, 10.5, 10.6, 5, 0.35, 2); C(M.brick, 19, 9.6, 0.35, 4, 2); C(M.brick2, 25.4, 11.6, 4.6, 0.35, 2); C(M.green, 15, 12.4, 2.2, 1.2, 1.3); car(23, 7, M.white); C(M.brick, 6.5, 14, 0.35, 3.6, 1.9); C(M.wood, 27.8, 3.6, 1.3, 1.3, 2); C(M.conc, 25.2, -2, 3, 0.6, 1.1); tyres(27.6, 9, 4);

  /* 빌라 골목과 옥상 다리 */
  bld(-28, -22, 10, 17, 4.8, '#7a6a5c'); bld(-19.5, -14, 9, 15, 4.8, '#60707a', { signs: [['n', '이발소', '#ffd04a', -16.8, 3.85]] }); bld(-11.8, -6, 11, 17, 4.8, '#7c5f5c', { signs: [['n', '당구장', '#b36bff', -9, 3.85]] });
  bld(-28, -21.5, 20, 28, 4.8, '#626c60'); bld(-18.8, -12.5, 18, 23.5, 4.8, '#766e5e'); bld(-11.5, -6, 21, 28, 4.8, '#665f74'); bld(-18.8, -14, 26, 29.9, 3.2, '#6c6258');
  stair(M.conc, 'x', -1, -21.28, 17, 18.3, 16, 0); B(M.conc, -28.9, -28, 0, 4.8, 17, 18.3); stair(M.conc, 'z', -1, 28.3, -6, -4.7, 16, 0); B(M.conc, -6, -4.7, 0, 4.8, 21, 21.58);
  for (const b of [[-22.2, -19.3, 12, 13], [-14.2, -11.6, 12.5, 13.4], [-23.6, -22.6, 16.8, 20.2], [-21.7, -18.6, 21, 21.9], [-12.7, -11.3, 22, 22.9], [-9, -8, 16.8, 21.2]]) B(M.wood, b[0], b[1], 4.88, 5.02, b[2], b[3]);
  [[-26.4, 12], [-17.8, 10.6], [-26, 25.6], [-8, 26.2]].forEach((p, i) => { cyl(i % 2 ? M.yellow : M.blue, 0.75, 1.5, p[0], 5.55, p[1]); B(null, p[0] - 0.65, p[0] + 0.65, 4.8, 6.3, p[1] - 0.65, p[1] + 0.65); });
  C(M.brick, -9.6, 14, 1.8, 1.8, 2.1, 4.8); C(M.brick2, -16.6, 20.6, 2, 1.6, 2, 4.8); for (const p of [[-24, 15.2], [-23.4, 23.6], [-16, 13.6], [-9.8, 23.4]]) C(M.white, p[0], p[1], 1.2, 0.8, 1, 4.8);
  C(M.green, -17, 6.4, 2.4, 1.3, 1.3); C(M.wood, -20.7, 10, 1.1, 1.1, 1.1); C(M.wood, -12.9, 10, 1, 1, 1.2); C(M.cont[3], -20.2, 24.6, 1.1, 1.9, 1.2); C(M.bag, -12.9, 26.2, 1.2, 0.9, 0.8); C(M.wood, -29.2, 14, 1.2, 1.2, 1.2); C(M.red, -12, 18.2, 0.7, 0.9, 1); C(M.brick, -25.5, 6.2, 4, 0.35, 1.8); C(M.conc, -26.2, 0.4, 0.6, 3, 1.1); C(M.wood, -27.5, -4.4, 1.4, 1.4, 2);

  /* 불빛 */
  post(-9.4, -9.8, 1, true, 75); post(9.4, 2.4, -1, true, 75); post(6.2, 10.6, -1, false, 50); post(7.6, -17, 1, false, 45); post(-20.4, 19.2, 1, false, 34);
  for (const [x, y, z, p, d] of [[-19, 2.7, -17.2, 22, 14], [-16, 9.4, -20, 30, 16], [14.5, 4, 21.2, 22, 13], [24, 4, 21.2, 22, 13], [-12.9, 4.3, 16, 26, 13]]) { box(M.bulb, x, y + 0.12, z, 0.5, 0.1, 0.3, false); lamp(x, y, z, 0xffc27a, p, d); } box(M.metal, -16, 8.1, -20, 0.1, 2.8, 0.1);
  for (const [a, b] of [[[-22, 5.2, 11], [-19.5, 5.4, 10]], [[-14, 5.4, 11], [-11.8, 5.2, 12]], [[-6, 5.2, 12], [-2.5, 6, 19]], [[-5, 7, -17], [-13, 6.4, -3]], [[5, 7, -17], [13, 6.2, -2]], [[4.5, 6, 20], [10, 4.3, 20]], [[-13, 6.4, 2], [-9.4, 5, -9.8]], [[21, 6.2, 0], [30, 5, -4]]]) { wire(a, b); wire([a[0], a[1] - 0.3, a[2] + 0.4], [b[0], b[1] - 0.2, b[2] + 0.5], 1.2); }
  /* 옥상 빨랫줄 */
  wire([-27.6, 6.2, 22], [-22, 6.2, 22], 0.25); [M.red, M.white, M.blue, M.white, M.yellow].forEach((m, i) => box(m, -26.6 + i * 0.95, 5.7, 22, 0.6, 0.7, 0.03)); for (const x of [-27.6, -22]) box(M.metal, x, 5.5, 22, 0.07, 1.5, 0.07);
  /* 담 너머 도시 */
  const far = ['#3a3f56', '#453f58', '#364458'].map(c => { const on = [...Array(16)].map(() => Math.random() < 0.4), win = (g, a, b) => on.forEach((v, i) => { g.fillStyle = v ? a : b; g.fillRect(i % 4 * 64 + 16, (i >> 2) * 64 + 14, 32, 36); }); return mat({ map: sheet(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); win(g, '#e8bc74', '#252a3c'); }, true), emissiveMap: sheet(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); win(g, '#b8843c', '#000'); }, true), emissive: 0xffffff, emissiveIntensity: 0.7 }, 10); });
  for (let i = 0; i < 40; i++) { const u = -42 + (i >> 2) * 9.3, r = rand(39, 47), h = rand(9, 28), s = i % 4; box(far[i % 3], s === 0 ? u : s === 1 ? r : s === 2 ? -u : -r, h / 2, s === 0 ? r : s === 1 ? -u : s === 2 ? -r : u, rand(7, 11), h, rand(7, 11), false); }
}
/* 벽화 · 글자 · 낙서 · 벽보 · 균열 */
function paintWalls() {
  art(mural('cat'), 5, 3.1, -30, 1.9, 0.5, Q); art(mural('beast'), 5, 3.1, 30, 1.9, 8, -Q); art(mural('eye'), 5, 3.1, 30, 1.9, -5.2, -Q); art(mural('eye'), 4.4, 2.75, -26, 1.8, -30, 0); art(mural('cat'), 4.4, 2.75, 19.5, 1.8, 30, PI);
  for (const [t, a, b, w, x, y, z, ry] of [['물감전쟁', '#e8c14a', '#c2487e', 7.2, 0, 1.5, -16, 0], ['명중', '#5fb8b0', '#5a4aa8', 4.4, -17, 1.5, -5, PI], ['한판 더', '#d87a3c', '#a83c50', 5.2, -17, 1.5, 4, 0], ['도망쳐', '#9ac04a', '#2f7f88', 4.6, 14, 1.3, -26.25, 0], ['뒷골목', '#b47ad8', '#4f5fc0', 5, 20, 1.3, -12.55, 0], ['PAINT', '#e8c14a', '#d8663c', 5, 20, 1.3, -15.05, PI], ['야옹', '#e88aa8', '#8a4ab0', 3.2, 15.5, 1.15, 15.8, PI], ['막차', '#6ac0b0', '#3a5fa8', 3.2, 20.5, 1.15, 15.8, PI], ['뒤조심', '#e8c14a', '#5a9a4a', 4.4, 0.8, 1.6, -30, 0], ['꽁꽁', '#8ac0e8', '#4a5ac0', 3.6, 1, 1.5, 30, PI]]) art(piece(t, a, b), w, w * 0.39, x, y, z, ry);
  const K = Object.keys(DOODLE), D = ['#d8b64a', '#a878d8', '#5ab0a4', '#d06a58', '#d8d4e4', '#8ab45a'], set = K.map((k, i) => doodle(k, D[i % 6]));
  [[-30, 1.8, 11.6, Q], [-30, 1.5, 25, Q], [-30, 2, -12.5, Q], [30, 1.7, 17, -Q], [30, 1.6, 4.4, -Q], [-13, 1.5, 2.6, Q], [-21, 1.6, -3.2, -Q], [-21, 1.6, 2.6, -Q], [21, 1.5, -1.6, Q], [14.4, 1.5, -3, PI], [19.6, 1.6, -3, PI], [14.4, 1.6, 5, 0], [19.6, 1.5, 5, 0], [-14, 1.6, 10.4, Q], [-19.5, 1.5, 13.6, -Q], [-6, 1.6, 12, Q], [-18.8, 1.6, 22.4, -Q], [4.5, 1.6, 21, Q], [5, 1.6, -26, Q], [-5, 1.5, -17.4, -Q], [10.25, 1.4, -18.4, -Q], [12.75, 1.4, -21.5, Q], [24.5, 2.2, -27.4, PI], [-15, 1.6, -19.9, 0], [9, 1.5, 28, -Q], [16, 1.6, 27.6, Q], [-28, 1.5, 25, -Q], [-11.5, 2.2, 22, -Q]].forEach(([x, y, z, ry], i) => { const s = rand(0.9, 1.4); if (!(x === 24.5)) art(set[i % set.length], s, s, x, y, z, ry); });
  const P = [['출입 금지', '#a83a30'], ['철거 예정', '#b98522'], ['사람 구함', '#3d5f8a'], ['한밤의 게임', '#69408a']].map(p => poster(...p));
  [[-22, 12, Q], [-19.5, 11, -Q], [-6, 14.4, Q], [-6, 15.4, Q], [-18.8, 20.4, -Q], [5, -19.4, Q], [4.5, 19.8, Q], [13, -1.8, -Q], [-2.5, 21.4, -Q], [-14, 28, Q], [16, 26.6, Q], [9, 26.8, -Q]].forEach(([x, z, ry], i) => { art(P[i % 4], 0.74, 1.02, x, 1.6 + rand(-0.12, 0.12), z, ry, 0.015); });
  const R = [0, 1, 2].map(() => film(sheet(512, 512, (g, w) => { g.strokeStyle = 'rgba(8,7,10,.8)'; for (let i = 0; i < 3; i++) crack(g, w / 2 + rand(-60, 60), 60, rand(0.8, 2.2), 380, 6); }), -2));
  for (let i = 0; i < 28; i++) { const u = rand(-28, 28), s = i % 4, w = rand(2, 3.8), p = s === 0 ? [u, -30, 0] : s === 1 ? [u, 30, PI] : s === 2 ? [-30, u, Q] : [30, u, -Q]; art(R[i % 3], w, w, p[0], rand(1.7, 3), p[1], p[2], 0.006); }
}
/* 사람 그래피티가 나올 수 있는 벽: [x, z, 방향] */
const WALLS = [[-8.2, -30, 0], [6.4, -30, 0], [-20.2, 30, PI], [6.4, 30, PI], [-12.75, 30, PI], [-30, -6.5, Q], [-30, 7.6, Q], [-30, 19.2, Q], [30, -12.5, -Q], [30, 1.4, -Q], [30, 24.7, -Q], [-22, 14.5, Q], [-14, 13.6, Q], [-11.8, 14.6, -Q], [-12.5, 19.6, Q], [-11.5, 25.4, -Q], [-21.5, 26.6, Q], [5, -23.5, Q], [-5, -20.5, -Q], [-2.5, 24, -Q], [4.5, 24, Q], [13, 3, -Q], [21, 2.2, Q], [-13, -3.2, Q], [-24.1, -19.9, 0]];

export function buildSlum(r, renderer) {
  root = r; solids = []; buckets = new Map(); materials(); layout(); paintWalls(); bake();
  root.background = root.environment = sky(); root.environmentIntensity = NIGHT.env; root.fog = new THREE.Fog(0x2a2e4c, 38, 135);
  root.add(new THREE.HemisphereLight(0x9fb0f0, 0x50485a, NIGHT.sky));
  const moon = new THREE.DirectionalLight(0xb8c8ff, NIGHT.moon); moon.position.set(32, 52, 30); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.05; Object.assign(moon.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, far: 130 }); root.add(moon);
  const rt = new THREE.WebGLRenderTarget(448, 448, { samples: 4 }), looks = POSES.map((p, i) => portrait(renderer, rt, COLORS[i % 4], p)); rt.dispose();
  const decoys = looks.slice(0, NIGHT.decoys).map(m => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), m); o.receiveShadow = true; o.renderOrder = -1; root.add(o); return o; });
  return {
    solids,
    /* 앞의 넷은 게임을 시작할 때 서는 자리 */
    spawns: [[-28.6, -28.6], [22, 28.9], [28.6, -28.6], [-28.8, 29], [6.6, -28.6], [-12.4, 28.8], [28.6, 12.6], [-28.6, 4]],
    spots: [[0, -11], [0, -4], [0, 8], [-10.6, -2], [10.5, 0.5], [-19, -21.8], [14.8, -27.5], [14.4, -14.6], [25, 14], [-25, 13.5], [-16.5, 19.4], [1, 16], [18, 12.6]],
    /* 같은 번호면 누구에게나 같은 자리 */
    mix(seed) {
      let a = (seed + 1) * 0x9e3779b1 >>> 0; const rnd = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const deal = L => { L = L.slice(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }, W = deal(WALLS), K = deal(looks);
      decoys.forEach((o, i) => { const [x, z, ry] = W[i]; o.material = K[i]; o.position.set(x + Math.sin(ry) * 0.016, 1, z + Math.cos(ry) * 0.016); o.rotation.y = ry; });
    },
  };
}