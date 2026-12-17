/* 임시 소리. 재미가 확인되면 녹음으로 바꾼다 */
let ac = null, out, nb;
export function wake() {
  if (!ac) {
    ac = new AudioContext(); out = ac.createGain(); out.gain.value = 0.4; out.connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume();
}
function shape(src, vol, dur) {
  const t = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(g); g.connect(out);
}
function puff(f0, f1, vol, dur) {
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = nb; s.loop = true; f.type = 'lowpass';
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f); shape(f, vol, dur); s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02);
}
function tone(f0, f1, vol, dur) { const t = ac.currentTime, o = ac.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); shape(o, vol, dur); o.start(t); o.stop(t + dur + 0.02); }
export function play(name, k = 1) {
  if (!ac) return;
  if (name === 'pop') { puff(2600, 500, 0.5 * k, 0.08); tone(230, 90, 0.4 * k, 0.07); }
  else if (name === 'splat') puff(1500, 250, 0.5 * k, 0.12);
  else if (name === 'hit') { tone(900, 1300, 0.25 * k, 0.07); puff(1800, 300, 0.4 * k, 0.12); }
  else if (name === 'step') puff(500, 150, 0.3 * k, 0.09);
  else if (name === 'click') tone(1100, 500, 0.12 * k, 0.04);
}