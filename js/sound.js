/* 임시 소리. 재미가 확인되면 녹음으로 바꾼다 */
let ac = null, out, nb, master = 1;
/* 전체 소리 크기. 1 이 기본 */
export function setVolume(v) { master = v; if (ac) out.gain.setTargetAtTime(0.4 * v, ac.currentTime, 0.02); }
export function wake() {
  if (!ac) {
    ac = new AudioContext(); out = ac.createGain(); out.gain.value = 0.4 * master; out.connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume();
}
function shape(src, vol, dur, a = 0.003) {
  const t = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(g); if (side) { const p = ac.createStereoPanner(); p.pan.value = side; g.connect(p); p.connect(out); } else g.connect(out);
}
/* q 를 주면 그 음높이 둘레만 남긴다 */
function puff(f0, f1, vol, dur, q = 0, a) {
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = nb; s.loop = true; f.type = q ? 'bandpass' : 'lowpass'; if (q) f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f); shape(f, vol, dur, a); s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02);
}
function tone(f0, f1, vol, dur, a) { const t = ac.currentTime, o = ac.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); shape(o, vol, dur, a); o.start(t); o.stop(t + dur + 0.02); }
/* 발소리: tone 은 무게감, puff 는 이어폰에서도 들리는 중음. 걸음마다 조금씩 다르게 */
let odd = false;
function foot(k, run) {
  odd = !odd; const r = (odd ? 1 : 0.92) * (0.94 + Math.random() * 0.12), v = k * (0.88 + Math.random() * 0.24);
  if (run) { tone(140 * r, 60 * r, 0.22 * v, 0.18, 0.008); puff(750 * r, 320 * r, 0.7 * v, 0.17, 0.9, 0.008); }
  else { tone(170 * r, 85 * r, 0.1 * v, 0.1, 0.005); puff(950 * r, 450 * r, 0.55 * v, 0.11, 0.9, 0.005); }
}
export function play(name, k = 1) {
  if (!ac) return;
  if (name === 'pop') { puff(2600, 500, 0.5 * k, 0.08); tone(230, 90, 0.4 * k, 0.07); }
  else if (name === 'snap') { puff(3400, 600, 0.55 * k, 0.1); tone(330, 100, 0.45 * k, 0.09); }
  else if (name === 'boom') { puff(4200, 180, 0.8 * k, 0.4); tone(170, 45, 0.7 * k, 0.28); }
  else if (name === 'bang') { puff(3200, 350, 0.6 * k, 0.3); tone(260, 70, 0.4 * k, 0.14); }
  else if (name === 'end') { tone(740, 720, 0.35 * k, 0.45); tone(555, 540, 0.3 * k, 0.6); }
  else if (name === 'pin') { tone(2600, 2000, 0.14 * k, 0.06); puff(4800, 2400, 0.16 * k, 0.05, 1.2); }
  else if (name === 'toss') puff(900, 260, 0.35 * k, 0.22, 0.8, 0.05);
  else if (name === 'burst') { puff(2400, 160, 0.9 * k, 0.5); tone(190, 45, 0.6 * k, 0.28); }
  else if (name === 'splat') puff(1500, 250, 0.5 * k, 0.12);
  else if (name === 'hit') { tone(900, 1300, 0.25 * k, 0.07); puff(1800, 300, 0.4 * k, 0.12); }
  else if (name === 'step' || name === 'run') foot(k, name === 'run');
  else if (name === 'click') tone(1100, 500, 0.12 * k, 0.04);
  else if (name === 'clink') { tone(2300, 1900, 0.1 * k, 0.16); tone(3450, 3100, 0.06 * k, 0.1); puff(5200, 2600, 0.12 * k, 0.05, 1.2); }
}

export const ear = { cam: null };
let side = 0;
export function playAt(name, pos, k = 1) {
  if (!ac || !ear.cam) return; const c = ear.cam, e = c.matrixWorld.elements, x = pos.x - c.position.x, y = pos.y - c.position.y, z = pos.z - c.position.z, d = Math.hypot(x, y, z) || 1;
  side = Math.max(-0.85, Math.min(0.85, (x * e[0] + z * e[2]) / d)); play(name, k / (1 + d * 0.12)); side = 0;
}

/* 승리 팡파르: [시작(초), 음(Hz), 길이] */
export function fanfare() {
  if (!ac) return;
  for (const [w, f, d] of [[0, 523, 0.16], [0.14, 659, 0.16], [0.28, 784, 0.16], [0.42, 1047, 0.7], [0.42, 784, 0.7], [0.42, 659, 0.7]]) {
    const t = ac.currentTime + w, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02);
  }
}