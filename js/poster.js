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
function blot(c, x, y, r, color) {
  const dot = (a, b, q) => { c.beginPath(); c.arc(a, b, q, 0, Math.PI * 2); c.fill(); }; c.fillStyle = color; dot(x, y, r);
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + (i % 3) * 0.12, k = i * 7 % 5, d = r * (1.05 + k * 0.1); dot(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.36 - k * 0.05)); }
}
export async function savePoster(shot, back) {
  await document.fonts.load(font(100), 'PAINTSHOOTSURVIVAL');
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W; cv.height = H;
  c.drawImage(shot(W, H), 0, 0, W, H); back();
  spill(c, '#ff4f7b', 26); spill(c, '#ffffff', 0); blot(c, 1130, 80, 26, '#ff4f7b'); blot(c, 610, 62, 15, '#35c46a');
  /* 가장 긴 줄이 ROOM 안에 들어가는 크기를 재서 쓴다 */
  const wide = Math.max(...LOGO.map(([t, k]) => { c.font = font(100 * k); return c.measureText(t).width; })), s = 100 * ROOM / wide;
  c.save(); c.translate(PAD, H / 2); c.rotate(-3 * Math.PI / 180); let y = -LOGO.reduce((n, l) => n + l[1], 0) * s * 0.46;
  for (const [t, k, color] of LOGO) { y += k * s * 0.92; c.font = font(k * s); c.fillStyle = color; c.fillText(t, 0, y - k * s * 0.1); }
  c.restore();
  const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9)), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = 'share.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}