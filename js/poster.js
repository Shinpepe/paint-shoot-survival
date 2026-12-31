/* 초대 링크 그림: 첫 화면에서 콘솔에 poster() 를 치면 share.jpg 가 저장된다 */
const W = 1200, H = 630, PAD = 56, ROOM = 350;
const LOGO = [['PAINT', 1.34, '#ff4f7b'], ['SHOOT', 1, '#1d2433'], ['SURVIVAL', 1, '#1d2433']];
const font = px => `400 ${px}px "Black Han Sans", "Malgun Gothic", sans-serif`;
/* 흘러내린 물감의 경계: [높이, 흰 영역의 오른쪽 끝]. 로고는 가장 좁은 455 보다 안쪽에 들어간다 */
const EDGE = [[0, 470], [130, 500], [250, 455], [370, 490], [500, 460], [630, 485]];
function spill(c, color, push) {
  c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.lineTo(EDGE[0][1] + push, 0);
  for (let i = 1; i < EDGE.length; i++) { const [y0, x0] = EDGE[i - 1], [y1, x1] = EDGE[i], m = (y0 + y1) / 2; c.bezierCurveTo(x0 + push, m, x1 + push, m, x1 + push, y1); }
  c.lineTo(0, H); c.closePath(); c.fill();
}
/* 물감 얼룩: 가로, 세로, 크기, 색, 모양 번호. 번호가 다르면 모양도 다르고, 같은 번호는 늘 같은 모양이다 */
function blot(c, x, y, r, color, seed) {
  let n = seed * 7919 + 17; const rnd = (a, b) => { n = n * 16807 % 2147483647; return a + (b - a) * n / 2147483647; }; rnd(0, 1); rnd(0, 1);
  const P = [], put = (a, d) => P.push([Math.cos(a) * d * r, Math.sin(a) * d * r]), gaps = Array.from({ length: Math.round(rnd(7, 10)) }, () => rnd(0.5, 1.5)), all = gaps.reduce((p, q) => p + q, 0); let a = rnd(0, 6.28);
  /* 둘레를 돌며 짧은 혹과 길게 뻗은 줄기를 섞는다 */
  for (const g of gaps) {
    const w = g / all * Math.PI * 2, m = a + w / 2, far = rnd(0, 1) < 0.4, d = far ? rnd(1.4, 1.9) : rnd(1, 1.25), t = far ? rnd(0.07, 0.13) : w * 0.26, b = Math.min(t + 0.08, w * 0.45);
    put(a, rnd(0.75, 0.92)); put(m - b, 0.95); put(m - t, d); put(m + t, d * rnd(0.9, 1.05)); put(m + b, 0.95); a += w;
  }
  const mid = i => { const p = P[i % P.length], q = P[(i + 1) % P.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
  c.save(); c.translate(x, y); c.rotate(rnd(0, 3.14)); c.scale(1, rnd(0.75, 1)); c.fillStyle = color; c.beginPath(); c.moveTo(...mid(0));
  for (let i = 1; i <= P.length; i++) c.quadraticCurveTo(...P[i % P.length], ...mid(i));
  c.fill();
  /* 튄 방울 */
  for (let i = Math.round(rnd(3, 6)); i > 0; i--) { const q = rnd(0, 6.28), d = r * rnd(1.6, 2.3), s = r * rnd(0.05, 0.15); c.beginPath(); c.ellipse(Math.cos(q) * d, Math.sin(q) * d, s * rnd(1.1, 2), s, q, 0, 6.2832); c.fill(); }
  c.restore();
}
export async function savePoster(shot, back) {
  await document.fonts.load(font(100), 'PAINTSHOOTSURVIVAL');
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W; cv.height = H;
  c.drawImage(shot(W, H), 0, 0, W, H); back();
  spill(c, '#ff4f7b', 26); spill(c, '#ffffff', 0);
  blot(c, 66, 62, 44, '#2f9bff', 29);
  blot(c, 392, 92, 20, '#35c46a', 43);
  blot(c, 356, 532, 40, '#ffa81f', 125);
  /* 가장 긴 줄이 ROOM 안에 들어가는 크기를 재서 쓴다 */
  const wide = Math.max(...LOGO.map(([t, k]) => { c.font = font(100 * k); return c.measureText(t).width; })), s = 100 * ROOM / wide;
  c.save(); c.translate(PAD, H / 2); c.rotate(-3 * Math.PI / 180); let y = -LOGO.reduce((n, l) => n + l[1], 0) * s * 0.46;
  for (const [t, k, color] of LOGO) { y += k * s * 0.92; c.font = font(k * s); c.fillStyle = color; c.fillText(t, 0, y - k * s * 0.1); }
  c.restore();
  const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9)), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = 'share.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}