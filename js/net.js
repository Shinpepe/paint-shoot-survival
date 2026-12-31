/* 방 연결 (P2P). 방장이 명단·점수를 맡고, 맞았는지는 쏜 사람 화면에서 정한다.
   hello 들어가도 될까 · state 명단과 점수 · nope 거절 · snap 몸(초당 25번) · shot 쏜 탄 · hit 맞혔다(→방장) · kill 탈락(방장→모두) */
const APP = 'paint-shoot-v1', V = 10, MAX = 4, HZ = 25, DELAY = 100, DOWN = 3000, SAFE = 1500;
export const GOAL = 10, COLORS = [0xff4f7b, 0x2f9bff, 0xffa81f, 0x35c46a];
export const GUN_LIST = {
  rifle: { name: '소총', rule: '소총전' },
  pistol: { name: '권총', rule: '권총전' },
  sniper: { name: '저격총', rule: '저격전' },
};
export const MAP_LIST = {
  city: { name: '낮 도심지', night: false },
  slum: { name: '밤 뒷골목', night: true },
  park: { name: '노을 놀이공원', night: false },
  room: { name: '장난감 방', night: false },
};
export const N = { mode: 'solo', gun: 'rifle', map: 'city', code: '', name: '', room: null, act: null, self: 'me', host: null, err: '', ps: [], phase: 'warm', win: null, round: 0, gen: 0, peers: new Map(), sendT: 0, skew: null };
/* main.js 가 채운다 */
export const hooks = { change() {}, begin() {}, stop() {}, kill() {}, shot() {}, left() {} };
const dead = new Map(), ABC = 'ACDEFHJKMNPRTUWXY3479';
let seq = 0;
const nm = s => (typeof s === 'string' ? [...s.trim()].slice(0, 8).join('') : '') || '플레이어', r3 = v => Math.round(v * 1000) / 1000, fin = Number.isFinite;
export const newCode = () => Array.from({ length: 5 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const player = id => N.ps.find(p => p.id === id);
export const colorOf = id => COLORS[(player(id) || { slot: 0 }).slot];
/* 탈 수 있는 움직이는 상자들: 번호 → 상자 (maps.js 가 채운다) */
export const anchors = new Map();
/* 모두가 함께 보는 시계(초): 방장의 시계에 맞춘다 */
export const clock = () => (performance.now() - (N.skew || 0)) / 1000;
function sync(t) { if (!fin(t)) return; const off = performance.now() - t; N.skew = N.skew === null || off < N.skew ? off : N.skew + (off - N.skew) * 0.002; }

let gone = null;
export function netLeave() {
  N.gen++; if (N.room) { try { gone = Promise.resolve(N.room.leave()).catch(() => {}); } catch (e) {} }
  Object.assign(N, { mode: 'solo', code: '', room: null, act: null, self: 'me', host: null, err: '', ps: [], phase: 'warm', win: null, skew: null }); N.peers.clear(); dead.clear();
}
export async function netOpen(mode, code, name) {
  netLeave(); const gen = N.gen, host = mode === 'host'; Object.assign(N, { mode, code, name: nm(name) }); hooks.change();
  let lib; try { lib = await import('trystero'); } catch (e) { console.warn(e); if (gen === N.gen) { N.err = '연결 도구를 불러오지 못했습니다'; hooks.change(); } return; }
  /* 방금 나온 방이 다 닫힌 뒤에 들어간다 */
  if (gone) await Promise.race([gone, new Promise(r => setTimeout(r, 1000))]);
  if (gen !== N.gen) return;
  const room = N.room = lib.joinRoom({ appId: APP }, 'paint-' + code, {
    onJoinError(e) { console.warn('[연결]', e.error); if (!host && gen === N.gen && !N.host) { N.err = '방은 찾았지만 연결이 막혔습니다. 다른 인터넷으로 시도해주세요'; hooks.change(); } },
  }), A = N.act = {}; N.self = lib.selfId;
  for (const k of ['hello', 'state', 'nope', 'snap', 'shot', 'hit', 'kill', 'toss', 'burst']) {
    const a = room.makeAction(k);
    A[k] = { send: (d, id) => { (id ? a.send(d, { target: id }) : a.send(d)).catch(() => {}); }, get: fn => { a.onMessage = (d, { peerId }) => fn(d, peerId); } };
  }
  if (host) { N.host = N.self; N.ps = [{ id: N.self, name: N.name, slot: 0, score: 0, out: 0, at: 0 }]; }
  room.onPeerJoin = id => { if (!host) A.hello.send({ v: V, name: N.name }, id); };
  room.onPeerLeave = id => {
    N.peers.delete(id);
    if (host) {
      const was = player(id); N.ps = N.ps.filter(p => p.id !== id);
      if (was && N.phase === 'play' && N.ps.length < 2) halt('플레이어가 모두 나갔습니다'); else share();
    } else if (id === N.host) hooks.left('방장이 나갔습니다');
  };
  A.hello.get((d, id) => {
    if (!host) return;
    if (!d || d.v !== V) { A.nope.send({ why: '버전이 다릅니다. 새로고침 해주세요' }, id); return; }
    if (!player(id)) {
      const slot = [0, 1, 2, 3].find(s => !N.ps.some(p => p.slot === s)); if (N.ps.length >= MAX || slot === undefined) { A.nope.send({ why: '방이 가득 찼습니다' }, id); return; }
      N.ps.push({ id, name: nm(d.name), slot, score: 0, out: 0, at: 0 });
    }
    share();
  });
  A.nope.get(d => { if (!host && !N.host) hooks.left(String(d && d.why || '들어갈 수 없습니다').slice(0, 40)); });
  A.state.get((d, id) => {
    if (host || (N.host && N.host !== id) || !d || !Array.isArray(d.ps)) return;
    sync(d.t);
    const stop = N.phase === 'play' && d.phase === 'warm';
    const go = d.phase === 'play' && (N.phase !== 'play' || d.round !== N.round) && N.host; N.host = id;
    N.gun = Object.hasOwn(GUN_LIST, d.gun) ? d.gun : 'rifle';
    N.map = Object.hasOwn(MAP_LIST, d.map) ? d.map : 'city';
    N.ps = d.ps.slice(0, MAX).map(p => ({ id: String(p.id), name: nm(p.name), slot: (p.slot | 0) % 4, score: p.score | 0, out: p.out | 0, at: p.at | 0 })); N.phase = d.phase; N.win = d.win; N.round = d.round; N.err = '';
    hooks.change(); if (go) hooks.begin(); if (stop) hooks.stop();
  });
  A.snap.get((d, id) => { if (!host && id === N.host && d) sync(d.t); gotSnap(d, id); });
  A.shot.get((d, id) => { if (player(id) && d && [d.p, d.v, d.o].every(a => Array.isArray(a) && a.length === 3 && a.every(fin)) && Math.hypot(...d.v) < 200) hooks.shot(d, id); });
  A.hit.get((d, id) => { if (host && d) judge(id, d.to, !!d.g); });
  const spot3 = a => Array.isArray(a) && a.length === 3 && a.every(fin);
  A.toss.get((d, id) => { if (player(id) && d && spot3(d.p) && spot3(d.v) && Math.hypot(...d.v) < 30 && fin(d.t)) hooks.toss(d, id); });
  A.burst.get((d, id) => { if (player(id) && d && spot3(d.p)) hooks.burst(d, id); });
  A.kill.get((d, id) => { if (!host && id === N.host && d) hooks.kill(d); });
  hooks.change(); if (host) return;
  /* 방장이 받아 줄 때까지 2초마다 다시 두드린다 */
  const knock = () => { if (gen !== N.gen || N.host) return; A.hello.send({ v: V, name: N.name }); setTimeout(knock, 2000); }; setTimeout(knock, 2000);
  setTimeout(() => { if (gen === N.gen && !N.host && !N.err) { N.err = '아직 찾는 중입니다. 코드와 방장의 화면이 켜져 있는지 확인해주세요'; hooks.change(); } }, 20000);
}
function share() { N.act.state.send({ t: Math.round(performance.now()), ps: N.ps, phase: N.phase, win: N.win, round: N.round, gun: N.gun, map: N.map }); hooks.change(); }
/* 총 고르기: 방장과 혼자 연습만, 게임 중에는 못 바꾼다 */
export function setRule(k) { if (N.mode === 'guest' || (N.mode === 'host' && N.phase === 'play')) return; N.gun = k; if (N.act) share(); else hooks.change(); }
export function setStage(k) { if (N.mode === 'guest' || (N.mode === 'host' && N.phase === 'play')) return; N.map = k; if (N.act) share(); else hooks.change(); }
/* 색 나눠 주기: 무작위로 섞되 지난 판과 같은 색은 아무도 받지 않는다 (시작 자리도 색을 따라간다) */
function deal() {
  const was = N.ps.map(p => p.slot); let s;
  do { s = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } } while (was.some((k, i) => s[i] === k));
  N.ps.forEach((p, i) => { p.slot = s[i]; });
}
export function startMatch() { if (N.mode !== 'host' || !N.act) return; N.ps.forEach(p => { p.score = p.out = p.at = 0; }); deal(); N.phase = 'play'; N.win = null; N.round++; dead.clear(); share(); hooks.begin(); }
/* 게임 중단: 점수를 지우고 몸풀기로 돌아간다 */
function halt(why) { N.ps.forEach(p => { p.score = p.out = p.at = 0; }); N.phase = 'warm'; N.win = null; share(); hooks.stop(why); }
export function stopMatch() { if (N.mode !== 'host' || !N.act || N.phase !== 'play') return; halt(); }
/* 방장의 판정: 이미 탈락했거나 막 다시 나온 사람은 맞지 않는다. g 수류탄 (자기 것에 맞으면 점수 없이 탈락) */
function judge(by, to, g = false) {
  const now = performance.now(), p = player(by); if ((by === to && !g) || !p || !player(to) || N.phase === 'end' || (dead.get(to) || 0) > now) return;
  dead.set(to, now + DOWN + SAFE);
  if (N.phase === 'play') { player(to).out++; if (by !== to) { p.at = ++seq; if (++p.score >= GOAL) { N.phase = 'end'; N.win = by; } } }
  N.act.kill.send({ by, to, g }); hooks.kill({ by, to, g }); share();
}
export function claim(to, g = false) { if (N.mode === 'host') judge(N.self, to, g); else if (N.host) N.act.hit.send({ to, g }, N.host); }
export function sendToss(p, v, t) { if (N.act) N.act.toss.send({ p: [r3(p.x), r3(p.y), r3(p.z)], v: [r3(v.x), r3(v.y), r3(v.z)], t: r3(t) }); }
export function sendBurst(p) { if (N.act) N.act.burst.send({ p: [r3(p.x), r3(p.y), r3(p.z)] }); }
export function sendShot(p, v, o) { if (N.act) { const a = q => [r3(q.x), r3(q.y), r3(q.z)]; N.act.shot.send({ p: a(p), v: a(v), o: a(o) }); } }
export function sendSnap(dt, me) {
  if (!N.act || !me.in) return; N.sendT += dt; if (N.sendT < 1 / HZ) return; N.sendT = 0;
  /* 놀이기구에 탔으면 몇 번 발판의 어느 자리인지도 보낸다 */
  const o = me.on && me.on.key ? me.on : null, q = me.pos;
  N.act.snap.send({ t: Math.round(performance.now()), x: r3(q.x), y: r3(q.y), z: r3(q.z), w: r3(me.yaw), p: r3(me.pitch), c: me.crouched ? 1 : 0, g: me.ground ? 1 : 0, r: me.running ? 1 : 0, a: me.aiming ? 1 : 0, l: r3(me.rel || 0), n: me.nadeN || 0, k: o ? o.key : 0, u: o ? [r3(q.x - o.at.x), r3(q.y - o.at.y), r3(q.z - o.at.z)] : 0 });
}
function gotSnap(d, id) {
  if (!d || !['t', 'x', 'y', 'z', 'w', 'p'].every(k => fin(d[k]))) return;
  let p = N.peers.get(id); if (!p) N.peers.set(id, p = { buf: [], off: null, last: 0 });
  const now = performance.now(), b = p.buf, off = now - d.t; if (b.length && d.t <= b[b.length - 1].t) return;
  p.off = p.off === null || off < p.off ? off : p.off + (off - p.off) * 0.01; b.push(d); if (b.length > 40) b.shift(); p.last = now;
}
/* 놀이기구에 탄 사람은 내 화면의 발판을 기준으로 자리를 잡는다 */
function spot(d) {
  const s = d.k ? anchors.get(d.k) : null;
  return s && Array.isArray(d.u) && d.u.length === 3 && d.u.every(fin) ? { x: s.at.x + d.u[0], y: s.at.y + d.u[1], z: s.at.z + d.u[2], s } : { x: d.x, y: d.y, z: d.z, s: null };
}
/* 받은 몸을 0.1초 늦춰 두 값 사이를 잇는다 */
export function sample(id) {
  const p = N.peers.get(id), now = performance.now(); if (!p || !p.buf.length || now - p.last > 4000) return null;
  const b = p.buf, T = now - p.off - DELAY; let a = b[b.length - 1], c = a, u = 1;
  for (let k = b.length - 2; k >= 0; k--) { if (b[k].t <= T) { a = b[k]; c = b[k + 1]; u = Math.min(1, (T - a.t) / (c.t - a.t)); break; } if (k === 0) a = c = b[0]; }
  let A = spot(a); const C = spot(c); if (Math.hypot(C.x - A.x, C.z - A.z) > 3) { a = c; A = C; }
  const L = k => A[k] + (C[k] - A[k]) * u, dw = Math.atan2(Math.sin(c.w - a.w), Math.cos(c.w - a.w));
  return { x: L('x'), y: L('y'), z: L('z'), yaw: a.w + dw * u, pitch: a.p + (c.p - a.p) * u, crouch: !!c.c, ground: !!c.g, run: !!c.r, aim: !!c.a, rel: fin(c.l) ? c.l : 0, nade: Math.max(0, Math.min(5, c.n | 0)), mx: C.s ? C.s.move.x : 0, mz: C.s ? C.s.move.z : 0 };
}