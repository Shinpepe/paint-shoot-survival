import * as THREE from 'three';
import { rbox } from './shape.js';
import { PI, Q, V3, FONT, rand, root, solids, begin, sheet, lettered, mat, dot, put, bake, ride, place, scaleUV, box, S, B, C, circ, tube, cone, ball, ring, bar, steps, row, lamp, zone, check } from './kit.js';
/* 장난감 방 50×50m (게임 1m = 실제 9cm). 북서 침대 · 동 책상과 책장 · 남서 장난감 · 남동 인형의 집 (x+ 동쪽, z+ 남쪽)
   sun 햇빛 · sky 방 안 밝기 · env 은은한 반사 · lamp 전등 밝기 */
export const ROOM = { sun: 2.2, sky: 1.5, env: 0.45, lamp: 1 };
/* 기차. speed 빠르기(m/s) · wait 역에 서 있는 초 · ease 출발하고 멈추는 데 걸리는 초 · gap 칸 사이 거리 */
export const TRAIN = { speed: 5, wait: 3, ease: 1.5, gap: 2.9, cars: 4 };
const WAY = [[-22.9, 16], [-22.9, -4.9], [4, -4.9], [4, -18.5], [15.7, -18.5], [15.7, 1], [17.4, 4], [17.4, 13.4], [2, 13.4], [-2, 16]];
const STOPS = [[-11, -4.9], [15.7, -11], [17.4, 7.7], [-11.2, 16]];
const H = 26; let M, pick = 0;
const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? `rgba(60,35,20,${a})` : `rgba(255,250,235,${a})`; g.fillRect(rand(0, w), rand(0, h), rand(1, 4), rand(1, 4)); } };
const cover = () => M.cov[pick++ % M.cov.length];

/* ── 재질 ── */
function materials() {
  const P = (color, roughness = 0.6, o) => mat(Object.assign({ color, roughness }, o)), flat = (color, roughness = 0.7) => mat({ color, roughness }, 1), T = (map, color, u, o) => mat(Object.assign({ map, color }, o), u);
  const grain = sheet(512, 512, (g, w, h) => { g.fillStyle = '#f2e6d6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const y = rand(0, h); g.strokeStyle = `rgba(110,70,40,${rand(0.05, 0.2)})`; g.lineWidth = rand(1, 4); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rand(-9, 9), w * 0.7, y + rand(-9, 9), w, y); g.stroke(); } speck(g, w, h, 1500, 0.05); }, true);
  const brick = sheet(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let i = -1; i < 3; i++) { const x = i * 128 + r % 2 * 64, y = r * 64; g.fillStyle = `rgba(0,0,0,${rand(0, 0.07)})`; g.fillRect(x, y, 128, 64); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3; g.strokeRect(x, y, 128, 64); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x + 5, y + 5, 116, 4); } }, true);
  const shine = (w, h, draw, e) => { const t = sheet(w, h, draw); return mat({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: e, roughness: 0.6 }); };
  M = {
    oak: T(grain, 0xc99a68, 3.2), dark: T(grain, 0x7d5a42, 3.2), white: T(grain, 0xf3ece0, 3.2), tie: T(grain, 0xb98552, 1.4), card: T(grain, 0xc9a276, 4),
    red: T(brick, 0xd0584c, 1.2), blue: T(brick, 0x4a7fb8, 1.2), yellow: T(brick, 0xe5b84a, 1.2), green: T(brick, 0x5f9f6a, 1.2),
    cov: [0xb9504a, 0x3f7396, 0xd79a3e, 0x57875c, 0x7a62a0, 0xd98a7c, 0x3d8c88].map(c => flat(c)), linen: P(0xf5efe4, 0.95), pillow: P(0xdfe8ee, 0.95), pink: flat(0xeab8b4), roof: P(0xb5565a, 0.7),
    gold: P(0xd9b25e, 0.35, { metalness: 0.35 }), metal: P(0x9aa2ac, 0.35, { metalness: 0.5 }), black: P(0x34323a, 0.6), fur: P(0xb98a5c, 1), fur2: P(0xe6cba2, 1), tRed: P(0xc8483f, 0.35), tBlue: P(0x3f78b5, 0.35), tGreen: P(0x4f9a66, 0.35), tYel: P(0xe8b845, 0.4), leaf: P(0x5f9456, 0.9), pot: P(0xb96f4e, 0.9), soil: P(0x4c3a30, 1), lit: new THREE.MeshBasicMaterial({ color: 0xffe9b8 }), ceil: P(0xf6f0e6, 1),
    page: T(sheet(64, 64, (g, w, h) => { g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,95,65,.28)'; for (let y = 2; y < h; y += 6) g.fillRect(0, y, w, 2); }, true), 0xffffff, 0.35),
    wall: T(sheet(512, 512, (g, w, h) => { g.fillStyle = '#f0dfc4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i += 2) { g.fillStyle = 'rgba(214,176,140,.28)'; g.fillRect(i * 128, 0, 128, h); } for (const [x, y] of [[64, 120], [320, 120], [192, 376], [448, 376]]) { g.fillStyle = 'rgba(94,140,160,.55)'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? 11 : 25; g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } g.fill(); } speck(g, w, h, 1200, 0.04); }, true), 0xffffff, 6),
    quilt: T(sheet(512, 512, (g, w) => { const c = ['#6f9fb8', '#f0dcae', '#d98a7c', '#8fb08a']; for (let i = 0; i < 16; i++) { const x = i % 4 * 128, y = (i >> 2) * 128; g.fillStyle = c[(i % 4 + (i >> 2) * 3) % 4]; g.fillRect(x, y, 128, 128); g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 3; g.setLineDash([9, 7]); g.strokeRect(x + 8, y + 8, 112, 112); dot(g, x + 64, y + 64, 13, 'rgba(255,255,255,.4)'); } speck(g, w, w, 4000, 0.05); }, true), 0xffffff, 5.6, { roughness: 1 }),
    view: shine(1024, 800, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#7fbce6'); a.addColorStop(1, '#e4f3fb'); g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { const x = rand(80, w - 80), y = rand(80, 380); for (let j = 0; j < 8; j++) dot(g, x + rand(-85, 85), y + rand(-16, 16), rand(24, 48), 'rgba(255,255,255,.8)'); } for (let i = 0; i < 34; i++) dot(g, i * 32, h - rand(10, 95), rand(48, 88), `hsl(${rand(85, 120)},34%,${rand(42, 56)}%)`); }, 0.75),
    screen: shine(512, 340, (g, w, h) => { g.fillStyle = '#26384a'; g.fillRect(0, 0, w, h); ['#e2685c', '#4f9ed0', '#e9bd4c', '#68b07a'].forEach((c, i) => { for (let j = 0; j < 5; j++) dot(g, rand(40, w - 40), rand(30, h - 30), rand(14, 46), c); }); g.fillStyle = '#fff'; g.font = `400 62px ${FONT}`; g.textAlign = 'center'; g.fillText('GAME', w / 2, h / 2 + 22); }, 0.7),
    draw: mat({ map: sheet(512, 360, (g, w, h) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h); g.lineWidth = 9; g.lineCap = 'round'; dot(g, 425, 75, 38, '#f0b63e'); g.strokeStyle = '#4b8a56'; g.beginPath(); g.moveTo(20, 305); g.quadraticCurveTo(250, 265, 490, 308); g.stroke(); g.strokeStyle = '#c8554b'; g.strokeRect(80, 165, 125, 112); g.beginPath(); g.moveTo(65, 165); g.lineTo(142, 92); g.lineTo(220, 165); g.stroke(); g.strokeStyle = '#3f78b5'; for (const x of [285, 345]) { g.beginPath(); g.arc(x, 185, 18, 0, 7); g.moveTo(x, 203); g.lineTo(x, 252); g.lineTo(x - 16, 280); g.moveTo(x, 252); g.lineTo(x + 16, 280); g.moveTo(x - 24, 224); g.lineTo(x + 24, 224); g.stroke(); } }) }),
  };
}

/* ── 글자판과 책 ── */
function sign(text, c, w, h, x, y, z, ry) {
  const t = lettered(sheet(w * 120, h * 120, (g, W, K) => { g.fillStyle = c; g.fillRect(0, 0, W, K); g.strokeStyle = '#fff3d6'; g.lineWidth = K * 0.06; g.strokeRect(K * 0.1, K * 0.1, W - K * 0.2, K * 0.8); let s = K * 0.58; g.font = `400 ${s}px ${FONT}`; const k = g.measureText(text).width, L = W - K * 0.5; if (k > L) g.font = `400 ${s * L / k}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fffaf0'; g.fillText(text, W / 2, K / 2 + 2); }), text), m = mat({ map: t, roughness: 0.6 });
  place(x, y, z, ry, () => { put(rbox(w + 0.14, h + 0.14, 0.1, 0.04), M.white, 0, 0, 0); for (const s of [0, PI]) put(new THREE.PlaneGeometry(w, h), m, 0, 0, s ? -0.06 : 0.06, false, s); });
}
/* 눕힌 책 한 권 (그림만). ax 는 긴 쪽, sp 는 책등이 있는 쪽 */
function book(m, x0, x1, y, z0, z1, h, ax = 'x', sp = 1) {
  const X = (x0 + x1) / 2, Z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0; for (const v of [y + 0.025, y + h - 0.025]) box(m, X, v, Z, w, 0.05, d);
  box(M.page, X, y + h / 2, Z, w - 0.14, h - 0.1, d - 0.14); if (ax === 'x') box(m, X, y + h / 2, sp > 0 ? z1 - 0.03 : z0 + 0.03, w, h - 0.1, 0.06); else box(m, sp > 0 ? x1 - 0.03 : x0 + 0.03, y + h / 2, Z, 0.06, h - 0.1, d);
}
/* 책 계단: 책 더미를 이어 붙인다. s 에서 dir 쪽으로 n 칸 */
function climb(ax, dir, s, lo, hi, n, y0 = 0) {
  const run = 0.42, rise = 0.3, put3 = (p, q, a, b) => ax === 'x' ? S(p, q, a, b, lo, hi) : S(lo, hi, a, b, p, q), end = s + dir * n * run;
  if (!y0) zone('책 계단', ...(ax === 'x' ? [Math.min(s, end), Math.max(s, end), lo, hi] : [lo, hi, Math.min(s, end), Math.max(s, end)]));
  for (let i = 0; i < n; i += 7) {
    const k = Math.min(7, n - i), a = s + dir * i * run, e = a + dir * k * run; if (i) put3(Math.min(a, e), Math.max(a, e), y0, y0 + i * rise);
    for (let j = 0; j < i + k; j++) { const f = a + dir * Math.max(0, j - i) * run, p = Math.min(f, e), q = Math.max(f, e), y = y0 + j * rise, u = rand(0, 0.07), v = rand(0, 0.07); if (ax === 'x') book(cover(), p, q, y, lo + u, hi - v, rise, 'x', j % 3 ? 1 : -1); else book(cover(), lo + u, hi - v, y, p, q, rise, 'z', j % 3 ? -1 : 1); if (j >= i) put3(p, q, y, y + rise); }
  }
}
/* 책장에 세워 둔 책들 */
function spines(z0, z1, y, max) { S(22.7, 24.6, y, y + max - 0.3, z0, z1); let z = z0; while (z < z1 - 0.2) { const t = Math.min(rand(0.25, 0.5), z1 - z), h = rand(max - 0.7, max); box(cover(), 23.65, y + h / 2, z + t / 2, 1.9, h, t - 0.02); box(M.page, 23.7, y + h + 0.005, z + t / 2, 1.7, 0.02, t - 0.1, false); for (const v of [0.25, 0.72]) box(M.gold, 22.69, y + h * v, z + t / 2, 0.03, 0.12, t - 0.08, false); z += t; } }
const globe = (m, r, x, y, z) => { put(new THREE.SphereGeometry(r, 32, 22), m, x, y + r, z); circ(x, z, r * 0.78, y, y + r * 1.86); };

/* ── 가구 ── */
function bed() {
  zone('침대', -24.5, -0.5, -24.5, -11.5); for (const x of [-24, -1]) for (const z of [-24, -12]) C(M.oak, x, z, 0.9, 0.9, 2.6);
  B(M.oak, -24.5, -0.5, 2.6, 3.4, -24.5, -11.5); B(M.oak, -24.5, -23.85, 3.4, 9.6, -24.5, -11.5); B(M.oak, -1.1, -0.5, 3.4, 6.6, -24.5, -11.5); for (const [x, y] of [[-24.18, 9.68], [-0.8, 6.68]]) box(M.dark, x, y, -18, 0.85, 0.18, 13.2);
  S(-23.85, -1.1, 3.4, 5.4, -24.3, -11.6); put(rbox(22.7, 2, 12.7, 0.3), M.linen, -12.48, 4.4, -17.95); S(-17, -1.1, 5.4, 5.6, -24.3, -11.6); box(M.quilt, -9.05, 5.5, -17.95, 15.9, 0.2, 12.74); box(M.quilt, -9.05, 4.75, -11.54, 15.9, 1.7, 0.08); box(M.linen, -16.6, 5.63, -17.95, 1.3, 0.1, 12.74);
  for (const z of [-21.2, -15]) { S(-23.2, -20, 5.4, 6.5, z - 2.5, z + 2.5); put(rbox(3.4, 1.15, 5.2, 0.5), M.pillow, -21.6, 5.95, z); }
  /* 이불 위의 쿠션들 */
  for (const [x, z, m] of [[-12.5, -20.5, M.tRed], [-5, -15.2, M.tYel], [-4.2, -22, M.tBlue]]) { S(x - 1.3, x + 1.3, 5.6, 6.9, z - 1.3, z + 1.3); put(rbox(2.8, 1.35, 2.8, 0.55), m, x, 6.26, z); ball(M.gold, 0.14, x, 6.95, z); }
  climb('x', -1, -2, -11.45, -9.6, 18);
  for (const [x, z, w, d, h] of [[-8, -20, 4, 3, 1.7], [-16.5, -16.5, 3.4, 2.6, 1.5], [-4, -22.8, 2.8, 2, 1.2]]) { C(M.card, x, z, w, d, h); box(M.white, x, h - 0.25, z, w + 0.1, 0.4, d + 0.1); }
  /* 협탁 */
  zone('협탁', -24.5, -19.5, -11.3, -6.9); B(M.white, -24.5, -19.5, 0, 5.2, -11.3, -6.9); B(M.oak, -24.6, -19.4, 5.2, 5.4, -11.35, -6.85); for (const y of [1.5, 3.8]) { box(M.oak, -19.46, y, -9.1, 0.1, 1.9, 3.7); ball(M.gold, 0.2, -19.3, y, -9.1); }
  tube(M.oak, 0.75, 0.85, 0.25, -23, 5.52, -9.6); bar(M.gold, [-23, 5.6, -9.6], [-23, 7.6, -9.6], 0.11); tube(M.tYel, 0.9, 1.5, 1.7, -23, 8.2, -9.6, 1, 1, 32, true); ball(M.lit, 0.45, -23, 7.9, -9.6); circ(-23, -9.6, 0.75, 5.4, 7.5); lamp(-22.6, 7.4, -9.2, 0xffd08a, 26, 14);
  put(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 32).rotateX(Q), M.tRed, -20.8, 6.1, -8); put(new THREE.CircleGeometry(0.5, 32), M.linen, -20.8, 6.1, -7.74, false); bar(M.black, [-20.8, 6.1, -7.72], [-20.8, 6.45, -7.72], 0.03); bar(M.black, [-20.8, 6.1, -7.72], [-20.55, 6, -7.72], 0.03); S(-21.35, -20.25, 5.4, 6.7, -8.25, -7.75);
}
function desk() {
  zone('책상', 18.1, 24.8, -14, -0.4); B(M.oak, 18.1, 24.8, 7.5, 8, -14, -0.4); B(M.white, 18.6, 24.6, 0, 7.5, -13.8, -9.6); for (const x of [18.5, 24.4]) C(M.oak, x, -0.8, 0.6, 0.6, 7.5);
  for (const y of [1.4, 3.8, 6.2]) { box(M.oak, 18.56, y, -11.7, 0.1, 2.1, 3.8); ball(M.gold, 0.2, 18.4, y, -11.7); }
  /* 노트북 · 지구본 · 연필꽂이 · 컵 · 우유갑 · 휴지 상자 · 스탠드 */
  B(M.metal, 20.8, 23.3, 8, 8.15, -8.8, -5.2); B(M.metal, 23.15, 23.3, 8.15, 10.5, -8.8, -5.2); put(new THREE.PlaneGeometry(3.4, 2.1), M.screen, 23.13, 9.33, -7, false, -Q); box(M.black, 21.9, 8.16, -7, 1.3, 0.02, 3.1, false);
  tube(M.oak, 0.8, 0.9, 0.2, 22.8, 8.1, -12.2); ring(M.gold, 1.4, 0.06, 22.8, 9.75, -12.2, 0); globe(M.tBlue, 1.3, 22.8, 8.45, -12.2); for (const [a, b, s] of [[0.6, 0.5, 0.55], [2.3, 0.1, 0.65], [4, 0.6, 0.45], [5.2, -0.4, 0.5]]) put(new THREE.SphereGeometry(s, 16, 12), M.tGreen, 22.8 + Math.cos(a) * Math.cos(b) * 0.87, 9.75 + Math.sin(b) * 0.87, -12.2 + Math.sin(a) * Math.cos(b) * 0.87);
  tube(M.tRed, 0.5, 0.45, 1.2, 23.6, 8.6, -3.8); circ(23.6, -3.8, 0.5, 8, 9.2); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI, x = 23.6 + Math.cos(a) * 0.25, z = -3.8 + Math.sin(a) * 0.25, m = [M.tYel, M.tGreen, M.tBlue][i % 3]; bar(m, [x, 8.3, z], [x + Math.cos(a) * 0.3, 10, z + Math.sin(a) * 0.3], 0.06); ball(M.black, 0.06, x + Math.cos(a) * 0.3, 10.04, z + Math.sin(a) * 0.3); }
  tube(M.linen, 0.5, 0.45, 1.1, 20.2, 8.55, -12.6); ring(M.linen, 0.3, 0.07, 20.2, 8.6, -12, 0, Q); circ(20.2, -12.6, 0.5, 8, 9.1); C(M.cov[1], 20, -3.4, 2.6, 1.3, 1.2, 8); put(rbox(1.2, 0.5, 0.4, 0.15), M.linen, 20, 9.35, -3.4); C(M.cov[5], 22, -1.6, 0.85, 0.85, 1.9, 8); box(M.white, 22, 10.1, -1.6, 0.8, 0.4, 0.1);
  bar(M.metal, [24.2, 8, -9.8], [24.2, 11, -9.8], 0.09); bar(M.metal, [24.2, 11, -9.8], [22.9, 11.8, -9.8], 0.08); cone(M.tYel, 0.8, 0.9, 22.8, 11.7, -9.8, 1); ball(M.lit, 0.3, 22.8, 11.25, -9.8); tube(M.metal, 0.6, 0.7, 0.16, 24.1, 8.08, -9.8); S(24.05, 24.35, 8, 11, -9.95, -9.65); lamp(22.6, 10.8, -9.6, 0xffd9a0, 18, 11);
  /* 의자: 다리 사이로 기차가 지나간다 */
  zone('의자', 13.4, 18, -9.5, -4.9); B(M.oak, 13.4, 18, 4.7, 5.1, -9.5, -4.9); for (const x of [13.62, 17.78]) { for (const z of [-9.28, -5.12]) C(M.oak, x, z, 0.44, 0.44, 4.7); C(M.oak, x, -9.28, 0.44, 0.44, 5.6, 5.1); } for (const [a, b] of [[6.4, 7.3], [8.1, 9], [9.8, 10.7]]) B(M.oak, 13.84, 17.56, a, b, -9.45, -9.15);
  climb('x', 1, 6.26, -7, -5.2, 17); climb('z', -1, -5.1, 16.35, 17.95, 9, 5.1);
}
function shelf() {
  const o = M.white; zone('책장', 21.5, 24.8, -0.1, 9.9); B(o, 21.5, 24.8, 0, 15, 9.6, 9.9); B(o, 21.5, 24.8, 0, 0.3, -0.1, 9.6); B(o, 21.5, 24.8, 0.3, 7.5, -0.1, 0.2); B(o, 21.5, 24.65, 3.9, 4.2, 0.2, 9.6); B(o, 21.5, 24.8, 7.5, 7.8, -0.1, 9.6); B(o, 21.5, 24.65, 11.1, 11.4, 3.2, 9.6); B(o, 21.5, 24.8, 15, 15.3, 3.2, 9.9);
  B(M.oak, 24.65, 24.8, 0.3, 7.5, 0.2, 9.6); B(M.oak, 24.65, 24.8, 7.8, 15, 3.2, 9.6); B(o, 21.5, 24.65, 11.4, 15, 3.2, 3.5); B(o, 24.2, 24.65, 7.8, 11.1, 3.2, 3.5); B(o, 21.5, 21.8, 7.8, 11.1, 3.2, 3.5);
  spines(4.6, 9.5, 0.3, 2.9); spines(0.3, 4.9, 4.2, 2.8); spines(6.2, 9.5, 7.8, 2.8); spines(3.6, 9.5, 11.4, 2.9); climb('z', -1, 12.5, 19.85, 21.45, 14);
  C(M.tRed, 23.7, 1.4, 1.3, 1.3, 1.3, 0.3); C(M.yellow, 23.8, 8.2, 1.2, 1.2, 1.2, 4.2); C(M.green, 24, 0.8, 1.1, 1.1, 1.1, 7.8); globe(M.tYel, 0.9, 23.2, 15.3, 5); C(M.card, 23.2, 7.6, 2.2, 2.6, 1.6, 15.3);
}

/* ── 장난감 ── */
const stud = (m, x, y, z) => tube(m, 0.17, 0.17, 0.12, x, y + 0.06, z, 1, 1, 14);
function castle() {
  zone('블록 성', -20.5, -12.5, 5.6, 13.6); const { red: r, blue: b, yellow: y, green: g } = M;
  for (const [x0, x1, z0, z1, m] of [[-18.7, -16.5, 5.6, 6.8, r], [-14.5, -12.5, 5.6, 6.8, r], [-20.5, -19.3, 7.4, 13.6, b], [-19.3, -14.3, 12.4, 13.6, y], [-13.7, -12.5, 6.8, 8.3, g], [-13.7, -12.5, 10.3, 11.8, g]]) B(m, x0, x1, 0, 3, z0, z1);
  B(y, -16.5, -14.5, 2.4, 3, 5.6, 6.8); B(y, -13.7, -12.5, 2.4, 3, 8.3, 10.3);
  for (const [x, z, m] of [[-19.6, 6.5, y], [-13.4, 12.7, r]]) { C(m, x, z, 1.8, 1.8, 4.4); for (const a of [-0.5, 0.5]) for (const c of [-0.5, 0.5]) stud(m, x + a, 4.4, z + c); cone(M.tBlue, 1.05, 1.5, x, 5.25, z, 1, 24); bar(M.gold, [x, 5.9, z], [x, 6.9, z], 0.04); box(M.tRed, x + 0.4, 6.65, z, 0.75, 0.42, 0.04); }
  const tooth = (m, x, z, w, d) => { C(m, x, z, w, d, 0.9, 3); stud(m, x, 3.9, z); }; for (const x of [-18.2, -16.6, -15, -13.4]) tooth(b, x, 5.78, 0.8, 0.36); for (const x of [-18.4, -16.8, -15.2]) tooth(g, x, 13.42, 0.8, 0.36); for (const z of [8.2, 9.8, 11.4, 13]) tooth(r, -20.32, z, 0.36, 0.8); for (const z of [7.4, 9.3, 11.2]) tooth(y, -12.68, z, 0.36, 0.8);
  steps(g, 'z', 1, 8, -19.3, -18.1, 10); C(r, -15, 11.5, 1.1, 1.1, 1.1);
}
function toybox() {
  zone('장난감 상자', -24.2, -16.2, 18.2, 23.3); const o = M.tBlue; B(o, -24.2, -16.2, 0, 1.8, 18.2, 23); for (const a of [[-24.2, -16.2, 18.2, 18.5], [-24.2, -16.2, 22.7, 23], [-24.2, -23.9, 18.5, 22.7], [-16.5, -16.2, 18.5, 22.7]]) B(o, a[0], a[1], 1.8, 3.3, a[2], a[3]);
  B(M.tYel, -24.2, -16.2, 3.3, 7.6, 23, 23.3); sign('장난감', '#c8483f', 3.6, 1, -20.2, 1.7, 18.12, 0); C(M.yellow, -17.1, 22.1, 1.1, 1.1, 0.5, 1.8); C(M.red, -17.1, 21, 1.1, 1.1, 1, 1.8); C(M.green, -20.6, 20.6, 1.1, 1.1, 1.1, 1.8); globe(M.tRed, 0.7, -22.7, 1.8, 19.6); globe(M.tYel, 0.6, -22.4, 1.8, 21.8);
  zone('블록 계단', -16.2, -11.58, 21, 22.4); steps(M.yellow, 'x', -1, -11.58, 21, 22.4, 11);
}
function dollhouse() {
  zone('인형의 집', 13.5, 21.5, 16.5, 22.5); const w = M.pink; B(M.oak, 13.8, 21.2, 0, 0.2, 16.5, 22.2); row(w, false, 16.5, 22.2, 13.65, 7.2, [[18.5, 1.6, 0.2, 2.7]]); row(w, false, 16.5, 22.2, 21.35, 7.2, [[18.5, 1.7, 4.7, 6.3]]); row(w, true, 13.5, 21.5, 22.35, 7.2, [[20, 1.8, 4.7, 6.3]]);
  B(M.oak, 13.8, 21.2, 3.5, 3.8, 16.5, 20.9); B(M.oak, 19.24, 21.2, 3.5, 3.8, 20.9, 22.2); for (let i = 0; i < 12; i++) B(M.white, 14.2 + i * 0.42, 14.62 + i * 0.42, 0.2, 0.5 + i * 0.3, 20.9, 22.2);
  B(M.white, 13.8, 21.2, 3.8, 4.6, 16.5, 16.66); B(M.white, 13.8, 18.6, 3.8, 4.6, 20.74, 20.9); B(M.white, 13.3, 21.7, 7.2, 7.4, 16.3, 22.7);
  const s = new THREE.Shape(); s.moveTo(-4.4, 0); s.lineTo(0, 3); s.lineTo(4.4, 0); s.closePath(); put(new THREE.ExtrudeGeometry(s, { depth: 6.6, bevelEnabled: false }), M.roof, 17.5, 7.4, 16.2); for (let i = 0; i < 4; i++) S(13.4 + i, 21.6 - i, 7.4 + i * 0.7, 8.1 + i * 0.7, 16.3, 22.7); C(M.red, 20, 20.4, 0.9, 0.9, 3.4, 7.4);
  C(M.tYel, 17.4, 18.4, 1.9, 1.2, 0.9, 0.2); C(M.tBlue, 20.2, 17.6, 1.2, 1.2, 1.5, 0.2); C(M.linen, 15.4, 19.4, 2.4, 1.6, 0.8, 3.8); C(M.white, 20.6, 19.9, 1, 1.4, 2, 3.8); ball(M.lit, 0.16, 17.5, 3.3, 18.4); lamp(17.5, 2.9, 18.4, 0xffdca0, 14, 8);
}
function toys() {
  /* 곰 인형 */
  const x = 0.5, z = 3.5, egg = (m, r, a, y, c, sx = 1, sy = 1, sz = 1) => put(new THREE.SphereGeometry(r, 28, 20).scale(sx, sy, sz), m, x + a, y, z + c);
  zone('곰 인형', -1.4, 2.4, 2.1, 5.8); egg(M.fur, 1.4, 0, 1.45, 0, 1, 1.05, 0.9); egg(M.fur2, 1, 0, 1.4, 0.42, 1, 1.05, 0.9); egg(M.fur, 1.05, 0, 3.3, 0.1); egg(M.fur2, 0.45, 0, 3.05, 1, 1.15, 0.85, 0.8); egg(M.black, 0.15, 0, 3.22, 1.36, 1.3, 1, 1);
  for (const s of [-1, 1]) { egg(M.fur, 0.4, s * 0.8, 4.12, 0); egg(M.fur2, 0.25, s * 0.8, 4.12, 0.22); egg(M.black, 0.11, s * 0.4, 3.48, 1.02); egg(M.fur, 0.5, s * 1.35, 1.8, 0.4, 0.8, 1.6, 0.9); egg(M.fur, 0.55, s * 0.85, 0.52, 1.35, 1, 0.95, 1.6); egg(M.fur2, 0.36, s * 0.85, 0.55, 2.1, 1, 1, 0.5); S(x + s * 0.85 - 0.45, x + s * 0.85 + 0.45, 0, 0.95, z + 1, z + 2.15); }
  for (const s of [-1, 1]) egg(M.tRed, 0.32, s * 0.32, 2.42, 0.98, 1.2, 0.8, 0.5); S(x - 1.3, x + 1.3, 0, 2.6, z - 1.1, z + 1); S(x - 0.9, x + 0.9, 2.6, 4.2, z - 0.8, z + 1);
  /* 펼쳐 세운 그림책 */
  zone('그림책', -7.7, -5.3, 0, 2.5); B(M.cov[1], -7.7, -5.3, 0, 3.2, 0, 0.1); B(M.cov[1], -5.4, -5.3, 0, 3.2, 0.1, 2.5); B(M.page, -7.6, -5.4, 0.06, 3.12, 0.1, 0.24); B(M.page, -5.54, -5.4, 0.06, 3.12, 0.24, 2.4); put(new THREE.PlaneGeometry(1.9, 1.5), M.draw, -6.6, 1.8, 0.255, false);
  /* 신발 상자 · 자동차 · 북 · 슬리퍼 */
  zone('신발 상자', 4.7, 8.3, 6.9, 9.1); C(M.card, 6.5, 8, 3.5, 2.1, 1.3); box(M.tRed, 6.5, 1.22, 8, 3.6, 0.4, 2.2); S(4.7, 8.3, 1.02, 1.42, 6.9, 9.1);
  zone('장난감 자동차', 6.5, 9.5, -0.3, 1.3); S(6.5, 9.5, 0, 0.95, -0.25, 1.25); S(7.2, 8.7, 0.95, 1.6, -0.15, 1.15); put(rbox(3, 0.65, 1.5, 0.2), M.tYel, 8, 0.62, 0.5); put(rbox(1.5, 0.7, 1.3, 0.2), M.tBlue, 7.95, 1.25, 0.5); for (const a of [7.1, 8.9]) for (const b of [-0.2, 1.2]) { put(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 24).rotateX(Q), M.black, a, 0.36, b); put(new THREE.CylinderGeometry(0.17, 0.17, 0.25, 16).rotateX(Q), M.linen, a, 0.36, b); }
  zone('북', -7.4, -4.6, 6.6, 9.4); tube(M.tRed, 1.35, 1.35, 1.5, -6, 0.75, 8); for (const y of [0.1, 1.45]) ring(M.gold, 1.36, 0.08, -6, y, 8); tube(M.linen, 1.3, 1.3, 0.04, -6, 1.52, 8); circ(-6, 8, 1.35, 0, 1.54); for (let i = 0; i < 12; i++) { const a = i / 6 * PI, b = a + PI / 12; bar(M.linen, [-6 + Math.cos(a) * 1.37, 0.15, 8 + Math.sin(a) * 1.37], [-6 + Math.cos(b) * 1.37, 1.4, 8 + Math.sin(b) * 1.37], 0.03); }
  for (const [a, b] of [[-2.6, -1.6], [-1.2, -1.25]]) { zone('슬리퍼', a - 0.55, a + 0.55, b - 1.45, b + 1.45); C(null, a, b, 1.1, 2.9, 0.25); C(null, a, b - 0.7, 1.1, 1.4, 0.8); put(rbox(1.1, 0.25, 2.9, 0.12), M.linen, a, 0.125, b); put(rbox(1.12, 0.72, 1.4, 0.28), M.tBlue, a, 0.44, b - 0.72); }
  for (const [a, b, r, m] of [[10.5, 4, 1.1, M.tRed], [-10, 2.5, 1.1, M.tGreen], [1.5, 20, 1.2, M.linen], [20.2, -23, 1.3, M.pot]]) { zone('공', a - r, a + r, b - r, b + r); globe(m, r, a, 0, b); ring(M.black, r * 1.003, 0.025, a, r, b, 0); ring(M.black, r * 1.003, 0.025, a, r, b, 0, Q); }
  /* 글자 블록 */
  const cube = (m, a, b, n = 1) => { zone('글자 블록', a - 0.55, a + 0.55, b - 0.55, b + 0.55); for (let i = 0; i < n; i++) { C([m, M.tYel, M.tGreen][i], a, b, 1.1, 1.1, 1.1, i * 1.1); for (const s of [0, Q, PI, -Q]) put(new THREE.RingGeometry(0.2, 0.34, 4, 1, PI / 4), M.linen, a + Math.sin(s) * 0.555, 0.55 + i * 1.1, b + Math.cos(s) * 0.555, false, s); } };
  cube(M.tBlue, 2, 8.6, 2); cube(M.tRed, 3.2, 8.8); cube(M.tRed, -9.6, 10.6, 2); cube(M.tGreen, -9.6, 9.4); cube(M.tBlue, 12, 10, 2); cube(M.tRed, -12, -1.4); cube(M.tBlue, 10.4, -10.4, 2); cube(M.tRed, 8.4, -14);
  /* 도화지와 크레파스 */
  put(new THREE.PlaneGeometry(3.3, 2.3), M.draw, 4.9, 0.014, 4.2, false, 0, -Q); [[3.9, 2.4, 0.5, M.tRed], [5.2, 2.6, 1.9, M.tBlue], [7.2, 4.3, 2.7, M.tGreen], [6.3, 5.8, 0.2, M.tYel]].forEach(([a, b, r, m]) => place(a, 0.06, b, r, () => { put(new THREE.CylinderGeometry(0.055, 0.055, 0.82, 12).rotateX(Q), m, 0, 0, 0); put(new THREE.ConeGeometry(0.05, 0.15, 12).rotateX(Q), m, 0, 0, 0.48); }));
  /* 로봇 */
  zone('로봇', -4.9, -3.1, 19.8, 21.2); for (const s of [-1, 1]) { C(M.metal, -4 + s * 0.42, 20.5, 0.6, 0.9, 0.9); box(M.tRed, -4 + s * 0.83, 1.6, 20.5, 0.28, 1.2, 0.5); ball(M.lit, 0.11, -4 + s * 0.25, 2.75, 20.04); } C(M.tBlue, -4, 20.5, 1.36, 1, 1.35, 0.9); C(M.metal, -4, 20.5, 1, 0.9, 0.85, 2.27); box(M.gold, -4, 1.65, 19.98, 0.8, 0.6, 0.06); bar(M.metal, [-4, 3.1, 20.5], [-4, 3.5, 20.5], 0.04); ball(M.tRed, 0.12, -4, 3.55, 20.5);
  zone('보드게임 상자', 5, 9, 19.1, 21.9); C(M.cov[0], 7, 20.5, 4, 2.8, 0.6); C(M.cov[1], 7.1, 20.45, 3.6, 2.6, 0.6, 0.6); C(M.cov[2], 6.8, 20.5, 3.2, 2.4, 0.6, 1.2); sign('가족 오락관', '#3f7396', 2.6, 0.42, 7.1, 0.9, 19.1, PI);
  /* 책가방 · 종이 상자 · 휴지통 · 화분 */
  zone('책가방', 2.8, 6.2, -24.1, -21.6); C(null, 4.5, -23, 3.2, 2, 4.2); C(null, 4.5, -21.8, 2.4, 0.5, 1.9); put(rbox(3.3, 4.2, 2.1, 0.6), M.tGreen, 4.5, 2.1, -23); put(rbox(2.4, 1.8, 0.6, 0.22), M.tYel, 4.5, 1, -21.85); put(new THREE.TorusGeometry(0.45, 0.09, 10, 24, PI), M.black, 4.5, 4.15, -23);
  zone('종이 상자', 9.8, 14.2, -24.4, -21.2); for (const a of [[9.8, 9.95, 0, 3, -24.4, -21.2], [14.05, 14.2, 0, 3, -24.4, -21.2], [9.95, 14.05, 0, 3, -24.4, -24.25], [9.8, 14.2, 3, 3.15, -24.4, -21.2]]) B(M.card, ...a);
  zone('휴지통', 16.2, 18.6, -24.2, -21.8); tube(M.metal, 1.2, 1, 2.8, 17.4, 1.4, -23); ring(M.black, 1.2, 0.07, 17.4, 2.8, -23); circ(17.4, -23, 1.15, 0, 2.8);
  zone('화분', 22, 24.6, -24.4, -21.8); tube(M.pot, 1.25, 0.95, 2.2, 23.3, 1.1, -23.1); tube(M.soil, 1.12, 1.12, 0.05, 23.3, 2.21, -23.1); circ(23.3, -23.1, 1.15, 0, 2.2); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.3 + i % 3 * 0.4; bar(M.leaf, [23.3, 2.2, -23.1], [23.3 + Math.cos(a) * r, 4.4 + i * 0.16, -23.1 + Math.sin(a) * r], 0.04); put(new THREE.SphereGeometry(0.55, 14, 10).scale(1, 0.35, 0.7), M.leaf, 23.3 + Math.cos(a) * r, 4.5 + i * 0.16, -23.1 + Math.sin(a) * r, true, -a); }
}

/* ── 기찻길 ── */
function track() {
  const P = [], n = WAY.length, mixed = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], far = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const line = q => { const p = P[P.length - 1], m = Math.ceil(far(p, q) / 0.25); for (let k = 1; k <= m; k++) P.push(mixed(p, q, k / m)); };
  WAY.forEach((b, i) => { const cut = q => { const d = far(b, q); return mixed(b, q, Math.min(4, d / 2) / d); }, s = cut(WAY[(i + n - 1) % n]), e = cut(WAY[(i + 1) % n]); if (P.length) line(s); else P.push(s); for (let k = 1; k <= 24; k++) P.push(mixed(mixed(s, b, k / 24), mixed(b, e, k / 24), k / 24)); }); line(P[0]);
  const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + far(P[i - 1], P[i])); const total = D[D.length - 1];
  const at = d => { d = (d % total + total) % total; let lo = 0, hi = D.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (D[m] <= d) lo = m; else hi = m; } return mixed(P[lo], P[hi], (d - D[lo]) / Math.max(1e-6, D[hi] - D[lo])); };
  const near = p => { let k = 0; P.forEach((q, i) => { if (far(p, q) < far(p, P[k])) k = i; }); return D[k]; };
  const N = Math.round(total / 0.6), L = [[], []]; for (let i = 0; i < N; i++) { const d = i * total / N, p = at(d - 0.05), q = at(d + 0.05), ry = Math.atan2(q[0] - p[0], q[1] - p[1]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; box(M.tie, x, 0.03, z, 1.5, 0.06, 0.3, false, ry); if (i % 2 === 0) [-1, 1].forEach((s, j) => L[j].push(new V3(x + Math.cos(ry) * s * 0.5, 0.09, z - Math.sin(ry) * s * 0.5))); }
  for (const l of L) put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l, true), 520, 0.045, 6, true), M.metal, 0, 0, 0, false);
  /* 길을 막는 물건이 있으면 콘솔에 알린다 */
  const bad = new Set(); for (let d = 0; d < total; d += 0.5) { const [x, z] = at(d); for (const s of solids) if (s.y0 < 2.75 && s.y1 > 0.3 && Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.z0 - z, 0, z - s.z1)) < 1.12) bad.add(`${x.toFixed(1)}, ${z.toFixed(1)}`); } if (bad.size) console.warn('[장난감 방] 기찻길이 막힌 자리:', [...bad].join(' / '));
  return { at, near, total };
}
/* 역. ax 길이 방향 · back 기찻길 반대쪽(계단이 있는 쪽) */
function station(name, c, ax, x0, x1, z0, z1, back) {
  B(M.white, x0, x1, 0, 0.6, z0, z1); const X = (x0 + x1) / 2, Z = (z0 + z1) / 2;
  if (ax === 'x') { const e = back > 0 ? z1 : z0, f = e + back * 0.42; zone(name, x0, x1, Math.min(z0, f), Math.max(z1, f)); B(M.oak, x0, x1, 0, 0.3, Math.min(e, f), Math.max(e, f)); box(M.tYel, X, 0.61, (back > 0 ? z0 : z1) + back * 0.25, x1 - x0 - 0.2, 0.02, 0.14, false); for (const s of [-1, 1]) C(M.oak, X + s * 1.5, e - back * 0.2, 0.14, 0.14, 2.9, 0.6); sign(name, c, 2.8, 0.8, X, 3.1, e - back * 0.2, 0); }
  else { const e = back > 0 ? x1 : x0, f = e + back * 0.42; zone(name, Math.min(x0, f), Math.max(x1, f), z0, z1); B(M.oak, Math.min(e, f), Math.max(e, f), 0, 0.3, z0, z1); box(M.tYel, (back > 0 ? x0 : x1) + back * 0.25, 0.61, Z, 0.14, 0.02, z1 - z0 - 0.2, false); for (const s of [-1, 1]) C(M.oak, e - back * 0.2, Z + s * 1.5, 0.14, 0.14, 2.9, 0.6); sign(name, c, 2.8, 0.8, e - back * 0.2, 3.1, Z, Q); }
}

/* ── 기차 ── */
function engine() {
  put(rbox(1.4, 0.35, 2.5, 0.08), M.black, 0, 0.5, 0); put(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 28).rotateX(Q), M.tRed, 0, 1.18, 0.45); for (const z of [-0.1, 0.5, 1.1]) put(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 28).rotateX(Q), M.gold, 0, 1.18, z); put(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 28).rotateX(Q), M.black, 0, 1.18, 1.27); ball(M.lit, 0.15, 0, 1.18, 1.32);
  tube(M.black, 0.22, 0.14, 0.6, 0, 1.92, 0.95); tube(M.gold, 0.24, 0.24, 0.07, 0, 2.22, 0.95); ball(M.gold, 0.2, 0, 1.7, 0.3); put(rbox(1.4, 1.65, 1, 0.1), M.tBlue, 0, 1.5, -0.75); put(rbox(1.6, 0.16, 1.25, 0.06), M.tYel, 0, 2.4, -0.75); for (const s of [-1, 1]) put(new THREE.PlaneGeometry(0.6, 0.55), M.lit, s * 0.71, 1.8, -0.75, false, s * Q); for (let i = -2; i <= 2; i++) bar(M.gold, [i * 0.1, 0.62, 1.25], [i * 0.28, 0.16, 1.5], 0.04); wheels(3);
}
function wheels(n) { for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 1.5 / (n - 1); put(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 22).rotateZ(Q), M.black, s * 0.62, 0.36, z); put(new THREE.CylinderGeometry(0.11, 0.11, 0.15, 14).rotateZ(Q), M.gold, s * 0.62, 0.36, z); } }
function wagon(m) { put(rbox(1.5, 0.4, 2.5, 0.08), m, 0, 0.67, 0); put(rbox(1.36, 0.04, 2.36, 0.02), M.linen, 0, 0.88, 0); for (const s of [-1, 1]) box(M.gold, s * 0.755, 0.7, 0, 0.03, 0.1, 2.3); box(M.black, 0, 0.5, 1.4, 0.16, 0.1, 0.5); wheels(2); }
function train(road) {
  const { speed: v, wait, ease: a, gap, cars: n } = TRAIN, stops = STOPS.map(p => road.near(p) + gap * (n - 1) / 2), legs = stops.map((s, i) => { const L = ((stops[(i + 1) % stops.length] - s) % road.total + road.total) % road.total; return { s, L, T: L / v + a }; }), lap = legs.reduce((k, l) => k + wait + l.T, 0);
  const cars = []; for (let i = 0; i < n; i++) {
    const g = ride(0, 0, 0, i ? () => wagon([M.tGreen, M.tYel, M.tBlue][i - 1]) : engine), boxes = [0.8, 0, -0.8].map((off, j) => { S(0, 0, 1, 1, 0, 0); return Object.assign(solids[solids.length - 1], { off, top: i ? 0.9 : j < 2 ? 1.7 : 2.48, move: new V3(), at: new V3(), key: 1 + i * 3 + j }); }); boxes.forEach(s => { s.body = boxes; }); cars.push({ g, boxes });
  }
  /* 시각표: 쉬었다가 천천히 출발해서 천천히 멈춘다. 같은 시각이면 누구에게나 같은 자리 */
  const where = t => { let u = (t % lap + lap) % lap; for (const { s, L, T } of legs) { if (u < wait) return s; u -= wait; if (u < T) return s + (u < a ? v * u * u / (2 * a) : u < T - a ? v * (u - a / 2) : L - v * (T - u) ** 2 / (2 * a)); u -= T; } return legs[0].s; };
  const run = t => {
    const d = where(t); cars.forEach(({ g, boxes }, i) => {
      const p = road.at(d - i * gap + 0.8), q = road.at(d - i * gap - 0.8), l = Math.hypot(p[0] - q[0], p[1] - q[1]), dx = (p[0] - q[0]) / l, dz = (p[1] - q[1]) / l, x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; g.position.set(x, 0, z); g.rotation.y = Math.atan2(dx, dz);
      for (const s of boxes) { const X = x + dx * s.off, Z = z + dz * s.off; s.move.set(X - s.at.x, 0, Z - s.at.z); s.at.set(X, s.top, Z); s.x0 = X - 0.72; s.x1 = X + 0.72; s.y0 = 0.12; s.y1 = s.top; s.z0 = Z - 0.72; s.z1 = Z + 0.72; }
    });
  };
  return { cars, run, lap };
}

/* ── 방 ── */
function shell() {
  for (const a of [[-26, 26, -26, -25], [-26, 26, 25, 26], [-26, -25, -25, 25], [25, 26, -25, 25]]) { S(a[0], a[1], 0, H, a[2], a[3]); box(M.wall, (a[0] + a[1]) / 2, H / 2, (a[2] + a[3]) / 2, a[1] - a[0], H, a[3] - a[2], false); }
  for (const s of [-1, 1]) { box(M.white, 0, 0.5, s * 24.95, 50, 1, 0.14, false); box(M.white, s * 24.95, 0.5, 0, 0.14, 1, 49.8, false); box(M.white, 0, H - 0.3, s * 24.9, 50, 0.6, 0.24, false); box(M.white, s * 24.9, H - 0.3, 0, 0.24, 0.6, 49.5, false); } put(new THREE.PlaneGeometry(50, 50), M.ceil, 0, H, 0, false, 0, Q);
  /* 창문과 커튼 */
  put(new THREE.PlaneGeometry(15, 11), M.view, 5, 14.5, -24.98, false); for (const s of [-1, 0, 1]) box(M.white, 5 + s * 7.5, 14.5, -24.85, 0.5, 11.5, 0.3, false); for (const y of [9, 14.5, 20]) box(M.white, 5, y, -24.83, 15.5, y === 14.5 ? 0.35 : 0.5, 0.32, false); box(M.white, 5, 8.65, -24.6, 16.5, 0.3, 0.8, false); bar(M.gold, [-5.5, 21.4, -24.3], [15.5, 21.4, -24.3], 0.14); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) tube(i % 2 ? M.tYel : M.linen, 0.28, 0.36, 13.2, 5 + s * (8 + i * 0.42), 14.7, -24.35, 1, 1, 12);
  /* 문 */
  box(M.white, 3, 11.2, 24.94, 10.2, 22.4, 0.2, false); box(M.oak, 3, 11, 24.84, 9, 21.6, 0.2, false); for (const y of [5.6, 15.6]) for (const s of [-1, 1]) box(M.white, 3 + s * 2.1, y, 24.72, 3.1, 8, 0.1, false); ball(M.gold, 0.45, -0.6, 10.8, 24.4);
  /* 벽에 걸린 것들 */
  for (const [x, y, z, ry, w, h] of [[-24.96, 13, 2, Q, 7, 5], [-24.96, 12, 12, Q, 5, 3.6], [-13, 14, 24.96, PI, 7, 5], [24.96, 14.5, -7, -Q, 7, 5]]) place(x, y, z, ry, () => { box(M.oak, 0, 0, 0.06, w + 0.5, h + 0.5, 0.12, false); put(new THREE.PlaneGeometry(w, h), M.draw, 0, 0, 0.13, false); });
  tube(M.white, 2.2, 2.2, 0.4, 0, H - 0.2, 0); put(new THREE.SphereGeometry(1.9, 28, 12, 0, 7, Q, Q).scale(1, 0.5, 1), M.lit, 0, H - 0.4, 0, false);
}
/* 바닥: 나무 마루와 둥근 깔개, 물건 둘레의 그늘 */
const floorTex = () => sheet(2560, 2560, (g, W) => {
  const k = W / 50, X = v => (v + 25) * k; for (let i = 0; i < 39; i++) { const y = i * 1.3 * k; let x = -rand(0, 8) * k; while (x < W) { const l = rand(7, 12) * k; g.fillStyle = `hsl(${rand(27, 33)},${rand(36, 44)}%,${rand(56, 65)}%)`; g.fillRect(x, y, l - 2, 1.3 * k - 2); g.fillStyle = 'rgba(70,40,20,.5)'; g.fillRect(x + l - 2, y, 2, 1.3 * k); x += l; } g.fillStyle = 'rgba(70,40,20,.5)'; g.fillRect(0, y + 1.3 * k - 2, W, 2); }
  for (let i = 0; i < 2600; i++) { g.strokeStyle = `rgba(90,52,26,${rand(0.04, 0.16)})`; g.lineWidth = rand(1, 3); const x = rand(0, W), y = rand(0, W); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(60, 340), y + rand(-3, 3)); g.stroke(); }
  const c = [X(0.5), X(4)]; g.save(); g.shadowColor = 'rgba(50,25,10,.5)'; g.shadowBlur = 24; dot(g, ...c, 7.4 * k, '#5d8ea6'); g.restore(); [[6.9, '#f1e2c2'], [6.4, '#5d8ea6'], [5, '#d98a7c'], [4.6, '#f1e2c2'], [2.6, '#e3b75c']].forEach(([r, f]) => dot(g, ...c, r * k, f)); for (let i = 0; i < 24; i++) { const a = i / 12 * PI; dot(g, c[0] + Math.cos(a) * 5.7 * k, c[1] + Math.sin(a) * 5.7 * k, 0.24 * k, i % 2 ? '#f1e2c2' : '#e3b75c'); } speck(g, W, W, 26000, 0.05);
  g.shadowColor = 'rgba(50,25,12,.6)'; g.shadowBlur = 26; g.fillStyle = '#8a6444'; for (const s of solids) if (s.y0 <= 0) g.fillRect(X(s.x0), X(s.z0), (s.x1 - s.x0) * k, (s.z1 - s.z0) * k);
});
const airTex = () => { const t = sheet(512, 256, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); [[0, '#fffaf0'], [0.45, '#f1e0c6'], [0.55, '#d9b78e'], [1, '#a57f5c']].forEach(s => a.addColorStop(...s)); g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = '#eaf6ff'; g.fillRect(w * 0.18, h * 0.2, w * 0.16, h * 0.22); }); t.mapping = THREE.EquirectangularReflectionMapping; return t; };

export function buildRoom(r) {
  begin(r, '장난감 방', ROOM.lamp); pick = 0; materials(); shell(); bed(); desk(); shelf(); castle(); toybox(); dollhouse(); toys();
  station('침대역', '#3f7396', 'x', -15, -7, -8.2, -6.2, -1); station('책상역', '#b9504a', 'z', 12.4, 14.4, -15.5, -10.2, -1); station('책장역', '#57875c', 'z', 14.1, 16.1, 5.6, 9.8, -1); station('장난감역', '#7a62a0', 'x', -14.5, -8, 17.3, 19.3, 1);
  const spawns = [[23, -17.5], [-17, 1], [23.3, 23.5], [-9.5, 23.5], [1.2, -19], [10.5, 23], [-12, -20], [22.3, 14.5]], spots = [[3, -1], [-9, -2], [-3, 11], [10, 8], [10, -12.5], [1.2, -14.5], [8, -20.8], [-6, -14], [-16, 2.8], [-16.2, 9.5], [22.5, -6], [11.5, 17.5], [-5.5, 18], [21, -19]];
  for (const [x, z] of [...spawns, ...spots]) if (solids.some(s => s.y0 < 1.8 && s.y1 > 0.05 && x > s.x0 - 0.4 && x < s.x1 + 0.4 && z > s.z0 - 0.4 && z < s.z1 + 0.4)) console.warn(`[장난감 방] 서는 자리가 막힘: ${x}, ${z}`);
  const road = track(); bake(); check();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50).rotateX(-Q), mat({ map: floorTex(), roughness: 0.6 })); floor.receiveShadow = true; root.add(floor);
  const rides = train(road), tick = t => rides.run(t);
  root.background = root.environment = airTex(); root.environmentIntensity = ROOM.env; root.fog = new THREE.Fog(0xf3e4cc, 70, 220); root.add(new THREE.HemisphereLight(0xfff6e6, 0xb08a66, ROOM.sky));
  const sun = new THREE.DirectionalLight(0xfff0d0, ROOM.sun); sun.position.set(16, 48, -34); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, far: 130 }); root.add(sun); tick(0);
  return { solids, rides, tick, spawns, spots };
}