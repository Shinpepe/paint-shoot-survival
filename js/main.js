import * as THREE from 'three';
import { SOLIDS, SPAWNS, groundAt, segBox } from './solids.js';
import { me, T, look, spawnMe, updatePlayer } from './player.js';
import { buildPaint, updatePaint, spawnShot } from './paint.js';
import { GUN, gun, buildGun, updateGun, spreadNow, setGun, setGunColor, showGun, scoped } from './gun.js';
import { buildTargets, targetList, updateTargets, showTargets } from './target.js';
import { buildCrew, updateCrew, crewTargets, crewSpots, crewDown, crewReset, crewHide } from './crew.js';
import { buildWorld, setMap, mixMap, tickMap } from './maps.js';
import { N, GOAL, COLORS, GUN_LIST, MAP_LIST, hooks, player, colorOf, newCode, netOpen, netLeave, startMatch, stopMatch, setRule, sendShot, sendSnap, setStage, clock } from './net.js';
import { wake, play, playAt, ear, setVolume } from './sound.js';
import { LOBBY, SHOW, buildLobby, updateLobby, lobbyCam } from './lobby.js';
import { LEAN } from './actor.js';
import { buildPodium, showPodium, hidePodium, updatePodium, podiumCam, podiumTags, podiumTime } from './podium.js';

const $ = s => document.querySelector(s), FOV = 80;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200); camera.rotation.order = 'YXZ'; scene.add(camera); ear.cam = camera;
const fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', fit); fit();

/* 혼자 연습 기록 */
const run = { n: 0, t: 0, on: false, done: false, best: 0 }; let markT = 0, killer = '', stage = 'pick';
const reset = () => { run.n = run.t = gun.shots = 0; run.on = run.done = false; mixMap(++N.round); };
const mark = () => { play('hit'); markT = 0.15; };
function onTarget() { mark(); if (run.on && ++run.n >= GOAL) { run.on = false; run.done = true; run.best = run.best ? Math.min(run.best, run.t) : run.t; } }
me.in = false; me.down = 0;
buildPaint(scene); buildGun(camera, COLORS[0]); buildWorld(scene, renderer); buildTargets(scene, onTarget); buildCrew(scene, mark);
buildLobby(scene); buildPodium(scene); showTargets(false);

/* a 에서 b 가 보이는가. 철망은 비쳐 보인다 */
const sees = (a, b) => { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; return !SOLIDS.some(s => !s.net && segBox(a, d, s)); };
/* 다시 나올 자리: 상대에게 안 보이는 곳 중에서 먼 곳. 8m 안은 안 보여도 피한다 */
function pickSpawn() {
  const foes = crewSpots(); let best = 0, top = -Infinity;
  SPAWNS.forEach(([x, z, y = groundAt(x, z)], k) => {
    const far = foes.length ? Math.min(...foes.map(f => Math.hypot(f.x - x, f.z - z))) : 0;
    const seen = foes.filter(f => [1.6, 1, 0.4].some(h => sees({ x: f.x, y: f.y + 1.6, z: f.z }, { x, y: y + h, z }))).length;
    const score = far + Math.random() * 5 - (seen + (foes.length && far < 8 ? 1 : 0)) * 100;
    if (score > top) { top = score; best = k; }
  });
  return best;
}
/* 시작할 때는 각자 정해진 자리, 그 뒤로는 위에서 고른 자리 */
function respawn(i) {
  if (i === undefined) i = pickSpawn();
  spawnMe(i); me.down = 0; me.crouched = false; me.eye = 1.6; gun.ammo = GUN.mag; gun.reloadT = 0; gun.bloom = 0;
  camera.position.set(me.pos.x, me.pos.y + me.eye, me.pos.z); camera.rotation.set(0, me.yaw, 0);
}
function feed(text) { const d = document.createElement('div'); d.textContent = text; $('#feed').append(d); setTimeout(() => d.remove(), 5000); }
const nameOf = id => (player(id) || { name: '누군가' }).name;
const multi = () => N.mode !== 'solo';
gun.onShot = (p, v, o) => { if (multi()) sendShot(p, v, o); };

hooks.change = ui;
hooks.begin = () => { const s = (player(N.self) || { slot: 0 }).slot; crewReset(); if (me.in) respawn(s); feed(`시작! 먼저 ${GOAL}점을 얻으면 승리합니다`); feed(`이번 판 내 색은 ${['빨강', '파랑', '노랑', '초록'][s]}`); play('click'); };
hooks.stop = () => { feed('방장이 게임을 중단했습니다'); play('click'); };
hooks.kill = d => {
  lastKill = d; feed(`${nameOf(d.by)} → ${nameOf(d.to)}`);
  if (d.to !== N.self) { crewDown(d.to); return; }
  if (me.down <= 0) { me.down = 3; killer = nameOf(d.by); play('hit'); }
};
const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _o = new THREE.Vector3();
hooks.shot = (d, id) => { _p.fromArray(d.p); spawnShot(_p, _v.fromArray(d.v), _o.fromArray(d.o), colorOf(id), GUN.drop, id); playAt(GUN.sound, _p, GUN.loud); };
hooks.left = msg => { quit(); N.err = msg; ui(); };

/* ── 메뉴 ── */
const cv = renderer.domElement, locked = () => document.pointerLockElement === cv;
function quit() { netLeave(); stage = 'pick'; me.in = false; showTargets(false); if (locked()) document.exitPointerLock(); ui(); }
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const picks = (list, key) => Object.entries(list).map(([k, v]) => { const b = el('button', v.name); b.dataset[key] = k; return b; });
$('#guns').append(...picks(GUN_LIST, 'gun'));
$('#maps').append(...picks(MAP_LIST, 'map'));
$('#rGuns').append(...picks(GUN_LIST, 'gun'), ...picks(MAP_LIST, 'map'));
const css = c => '#' + c.toString(16).padStart(6, '0');
/* 방 명단: 네 자리를 색과 함께 보여 준다 */
function roster() {
  if (!multi()) return []; if (!N.ps.length) return [el('div', N.err ? '' : '방을 찾는 중입니다', 'no')];
  return COLORS.map((c, s) => {
    const p = N.ps.find(q => q.slot === s), row = el('div', '', p ? '' : 'no'), dot = el('i'); if (p) dot.style.background = css(c);
    row.append(dot, el('span', p ? p.name : '빈자리')); if (p) row.append(el('small', [p.id === N.host && '방장', p.id === N.self && '나'].filter(Boolean).join(' · '))); return row;
  });
}
/* 결과 화면: 2초 멈춤 → 시상대 */
const fin = { on: false, show: false, t: 0, rank: [] }; let lastKill = null;
function finish() {
  Object.assign(fin, { on: true, show: false, t: 0, rank: [...N.ps].sort((a, b) => b.score - a.score || a.at - b.at || a.slot - b.slot) }); release(); gun.aim = markT = 0; camera.fov = FOV; play('end');
  $('#endS').textContent = lastKill ? `마지막 히트 : ${nameOf(lastKill.by)} → ${nameOf(lastKill.to)}` : ''; $('#end').classList.add('on');
}
function result() {
  fin.show = true; crewHide(); showPodium(fin.rank); $('#end').classList.remove('on'); const i = fin.rank.findIndex(p => p.id === N.self), mine = fin.rank[i], score = p => `${p.score}번 히트 / ${p.out}번 탈락`;
  $('#rWin').textContent = `${fin.rank[0].name} 승리!`; $('#rRank').textContent = mine ? `${i + 1}등` : ''; $('#rScore').textContent = mine ? score(mine) : '';
  $('#rTags').replaceChildren(...fin.rank.slice(0, 3).map(p => { const d = el('div'), b = el('b', p.name); b.style.background = css(COLORS[p.slot]); d.append(b, el('span', score(p))); return d; }));
  $('#rSwap').style.display = ''; $('#rGuns').style.display = 'none'; $('#result').classList.add('on'); if (N.mode === 'host' && locked()) document.exitPointerLock(); ui();
}
function unfinish() { fin.on = fin.show = false; hidePodium(); $('#end').classList.remove('on'); $('#result').classList.remove('on', 'go'); }
function ui() {
  const m = multi(), host = N.mode === 'host', first = host && N.phase !== 'play';
  const end = m && me.in && N.phase === 'end'; if (end && !fin.on) finish(); else if (!end && fin.on) unfinish();
  $('#top').style.display = fin.on ? 'none' : ''; $('#feed').style.display = fin.on || !locked() ? 'none' : ''; $('#rHost').style.display = host ? '' : 'none'; $('#rWait').style.display = host ? 'none' : '';
  $('#menu').style.display = locked() || fin.on ? 'none' : ''; $('#pick').style.display = stage === 'pick' ? '' : 'none'; $('#room').style.display = stage === 'pick' ? 'none' : '';
  $('#codeT').textContent = m ? N.code : '혼자 연습'; $('#bLink').style.display = m ? '' : 'none'; $('#list').replaceChildren(...roster());
  $('#bStart').style.display = host ? '' : 'none'; $('#bStart').className = first ? 'p' : ''; $('#bStart').textContent = N.phase === 'warm' ? '게임 시작' : '다시 시작';
  $('#bStop').style.display = host && N.phase === 'play' ? '' : 'none';
  $('#bPlay').className = first ? '' : 'p'; $('#bPlay').disabled = m && !player(N.self); $('#bPlay').textContent = me.in ? '계속하기' : m && N.phase === 'warm' ? '몸풀기' : '들어가기';
  document.querySelectorAll('[data-gun],[data-map]').forEach(b => { const on = b.dataset.gun ? b.dataset.gun === N.gun : b.dataset.map === N.map; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); b.disabled = m && (!host || N.phase === 'play'); });
  if (setMap(N.map, N.round) && me.in) { respawn(); if (!m) updateTargets(0); if (!fin.on) feed(`${MAP_LIST[N.map].name} 맵으로 바뀌었습니다`); }
  if (gun.kind !== N.gun) camera.fov = FOV;
  if (m && me.in && !fin.on && gun.kind !== N.gun) feed(`${GUN_LIST[N.gun].rule}으로 바뀌었습니다`);
  $('#note').textContent = N.err; gun.by = N.self; setGun(N.gun); setGunColor(m ? colorOf(N.self) : COLORS[0]);
  $('#board').replaceChildren(...(m && me.in ? N.ps : []).map(p => { const s = el('span', `${p.name} ${p.score}`, p.id === N.self ? 'me' : ''); s.style.background = css(COLORS[p.slot]); return s; }));
}
const lineup = () => me.in ? [] : stage === 'pick' ? SHOW : multi() && N.ps.length ? N.ps : [{ id: 'me', slot: 0, name: '' }];
const myName = () => { const n = $('#name').value.trim(); try { localStorage.setItem('paint-name', n); } catch (e) {} return n; };
try { $('#name').value = localStorage.getItem('paint-name') || ''; } catch (e) {}
$('#code').value = (new URLSearchParams(location.search).get('code') || '').toUpperCase().slice(0, 5);
$('#menu').addEventListener('click', e => { if (e.target.closest('button')) { wake(); play('click'); } });
$('#bSolo').onclick = () => { netLeave(); stage = 'solo'; reset(); ui(); };
$('#guns').onclick = $('#maps').onclick = $('#rGuns').onclick = e => { const { gun: g, map: k } = e.target.dataset; if (g && g !== N.gun) setRule(g); else if (k && k !== N.map) setStage(k); else return; if (!multi()) { reset(); run.best = 0; } };
$('#rSwap').onclick = () => { $('#rSwap').style.display = 'none'; $('#rGuns').style.display = ''; }; $('#rAgain').onclick = () => { if (N.phase !== 'end') return; startMatch(); $('#bPlay').click(); }; $('#rQuit').onclick = quit;

$('#bHost').onclick = () => { stage = 'room'; netOpen('host', newCode(), myName()); };
/* 링크를 통째로 붙여 넣어도 코드만 골라낸다 */
const readCode = s => { const m = /code=([a-z0-9]+)/i.exec(s); return (m ? m[1] : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
$('#bJoin').onclick = () => {
  const raw = $('#code').value, c = readCode(raw);
  if (/[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(raw) && c.length !== 5) { $('#note').textContent = '한/영 키를 눌러 영어로 입력해주세요'; return; }
  if (c.length !== 5) { $('#note').textContent = '초대 코드 5자리를 넣으세요'; return; }
  $('#code').value = c; stage = 'room'; netOpen('guest', c, myName());
};
$('#code').onkeydown = e => { if (e.key === 'Enter') $('#bJoin').click(); };
$('#bQuit').onclick = quit; $('#bStart').onclick = () => { startMatch(); $('#bPlay').click(); };
$('#bStop').onclick = stopMatch;
$('#bLink').onclick = () => { const u = location.origin + location.pathname + '?code=' + N.code; if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => { $('#note').textContent = '링크를 복사했습니다'; }).catch(() => prompt('복사해서 보내세요', u)); else prompt('복사해서 보내세요', u); };
$('#bPlay').onclick = () => { wake(); const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { $('#note').textContent = '잠시 뒤 다시 시도해주세요'; }); };
/* ── 설정: 이 컴퓨터에 저장된다 ── */
const SENS = T.sens, BASE = { sens: 100, vol: 100 }, prefs = { ...BASE }; try { Object.assign(prefs, JSON.parse(localStorage.getItem('paint-set') || '{}')); } catch (e) {}
const within = (v, lo, hi) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : 100;
function applyPrefs() {
  prefs.sens = within(prefs.sens, 20, 300); prefs.vol = within(prefs.vol, 0, 150); T.sens = SENS * prefs.sens / 100; setVolume(prefs.vol / 100);
  for (const k of ['sens', 'vol']) { $('#' + k).value = prefs[k]; $(`#${k}T`).textContent = prefs[k] + '%'; }
  try { localStorage.setItem('paint-set', JSON.stringify(prefs)); } catch (e) {}
}
for (const k of ['sens', 'vol']) $('#' + k).oninput = e => { prefs[k] = e.target.value; applyPrefs(); };
/* 소리 막대를 놓으면 그 크기로 한 번 들려준다 */
$('#vol').onchange = () => { wake(); play('pop'); };
$('#bReset').onclick = () => { Object.assign(prefs, BASE); applyPrefs(); };
$('#bSet').onclick = () => { const b = $('#setBox'); b.hidden = !b.hidden; $('#bSet').setAttribute('aria-expanded', !b.hidden); };
applyPrefs();
/* ── 입력 ── */
const keys = {}, input = { fire: false, tap: false, aim: false, reload: false };
const release = () => { for (const k in keys) keys[k] = false; input.fire = input.aim = false; };
document.addEventListener('pointerlockchange', () => { if (locked()) { if (!me.in) { me.in = true; showTargets(!multi()); respawn(); } } else release(); ui(); });
addEventListener('blur', release); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (!locked()) return; if (e.code === 'Space') e.preventDefault(); keys[e.code] = true; if (e.repeat) return; if (e.code === 'KeyR') input.reload = true; if (e.code === 'KeyT' && !multi()) reset(); if (e.code === 'Enter' && N.phase === 'warm') startMatch(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousedown', e => { if (!locked()) return; if (e.button === 0) input.fire = input.tap = true; if (e.button === 2) input.aim = true; });
addEventListener('mouseup', e => { if (e.button === 0) input.fire = false; if (e.button === 2) input.aim = false; });
addEventListener('mousemove', e => { if (locked() && me.down <= 0 && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) look(e.movementX, e.movementY, camera.fov / FOV); });

function hud() {
  const up = me.in && me.down <= 0 && !fin.on, m = multi();
  $('#cross').style.setProperty('--g', Math.max(3, Math.tan(spreadNow()) / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2) + 'px');
  $('#cross').style.opacity = up && !GUN.scope ? 1 - gun.aim * 0.5 : 0; $('#scope').style.opacity = up && scoped() ? 1 : 0; $('#mark').style.opacity = markT > 0 ? 1 : 0;
  $('#ammo').textContent = !up ? '' : gun.reloadT > 0 ? '재장전' : `${gun.ammo} / ${GUN.mag}`;
  $('#score').textContent = !me.in ? '' : m ? (N.phase === 'end' ? `${nameOf(N.win)} 승리!${N.mode === 'host' ? ' Enter를 누르면 다시 시작합니다' : ''}` : N.phase === 'warm' ? (N.mode === 'host' ? '몸풀기 중. Enter를 누르면 시작합니다' : '몸풀기 중. 방장이 곧 게임을 시작합니다') : `${GUN_LIST[N.gun].rule}, 먼저 ${GOAL}점을 얻으면 승리합니다`)
    : run.done ? `기록 ${run.t.toFixed(1)}초 / 최고 ${run.best.toFixed(1)}초. T를 누르면 다시` : `${run.n} / ${GOAL}   ${run.t.toFixed(1)}초`;
  $('#big').textContent = me.in && me.down > 0 && !fin.on ? `탈락! ${killer}에게 맞았습니다\n${Math.ceil(me.down)}` : '';
}
const myBox = { id: '', box: {}, hit() { play('splat', 0.8); } };
let last = performance.now(), time = 0, soloT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)), m = multi(); last = now; time += dt;
  updateLobby(lineup(), dt, time);
  if (locked() || !me.in) soloT += dt;
  tickMap(m ? clock() : soloT);
  if (!me.in) lobbyCam(camera, time);
  else if (fin.on) { fin.t += dt; if (fin.t > 2 && !fin.show) result(); if (fin.show) { updatePodium(dt); podiumCam(camera); podiumTags(camera, $('#rTags').children); $('#result').classList.toggle('go', podiumTime() > 1.6); } }
  else if (locked() || m) {
    if (me.down > 0) {
      me.down -= dt; const k = Math.min(1, (3 - me.down) / 0.4); camera.position.y = me.pos.y + 1.6 - 1.2 * k * k; camera.rotation.z = 0.5 * k;
      if (me.down <= 0) respawn();
    }
    if (me.down <= 0) { updatePlayer(dt, keys, camera, input.aim); updateGun(dt, input, camera); }
    if (!m) { if (gun.shots > 0 && !run.on && !run.done) run.on = true; if (run.on) run.t += dt; }
    camera.fov = FOV + (GUN.zoom - FOV) * gun.aim; markT -= dt;
  }
  if (m || locked()) {
    if (m) { if (!fin.show) updateCrew(dt); } else updateTargets(dt);
    const list = m ? [...crewTargets()] : targetList();
    if (m && me.in && me.down <= 0) { const p = me.pos; myBox.id = N.self; Object.assign(myBox.box, { x0: p.x - 0.3, x1: p.x + 0.3, y0: p.y, y1: p.y + me.h, z0: p.z - 0.3, z1: p.z + 0.3 }); list.push(myBox); }
    updatePaint(dt, list, camera.position); sendSnap(dt, me);
  }
  showGun(me.in && me.down <= 0 && !scoped() && !fin.show); input.reload = input.tap = false; camera.updateProjectionMatrix(); hud(); renderer.render(scene, camera);
}
ui(); requestAnimationFrame(loop);
/* 콘솔에서 값 바꿔 보기: T.run = 8, GUN.speed = 80 */
Object.assign(window, { T, GUN, me, LOBBY, LEAN });