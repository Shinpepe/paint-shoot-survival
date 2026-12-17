import * as THREE from 'three';
import { buildMap } from './map.js';
import { me, T, look, spawnMe, updatePlayer } from './player.js';
import { buildPaint, updatePaint } from './paint.js';
import { GUN, gun, buildGun, updateGun, spreadNow } from './gun.js';
import { buildTargets, targetList, updateTargets } from './target.js';
import { wake, play } from './sound.js';

const $ = s => document.querySelector(s), GOAL = 10, FOV = 80;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200); camera.rotation.order = 'YXZ'; scene.add(camera);
const fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', fit); fit();

/* 혼자 연습: 첫 발을 쏜 순간부터 과녁 10개를 맞힐 때까지의 시간 */
const run = { n: 0, t: 0, on: false, done: false, best: 0 }; let markT = 0;
const reset = () => { run.n = run.t = gun.shots = 0; run.on = run.done = false; };
function onHit() {
  play('hit'); markT = 0.15; if (!run.on) return;
  if (++run.n >= GOAL) { run.on = false; run.done = true; run.best = run.best ? Math.min(run.best, run.t) : run.t; }
}
buildMap(scene); buildPaint(scene); buildGun(camera, 0xff4f7b); spawnMe(0); buildTargets(scene, onHit);

/* 입력 */
const keys = {}, input = { fire: false, aim: false, reload: false }, cv = renderer.domElement, locked = () => document.pointerLockElement === cv;
const release = () => { for (const k in keys) keys[k] = false; input.fire = input.aim = false; };
$('#start').onclick = () => { wake(); const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); };
document.addEventListener('pointerlockchange', () => { $('#start').style.display = locked() ? 'none' : ''; if (!locked()) release(); });
addEventListener('blur', release); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (!locked()) return; if (e.code === 'Space') e.preventDefault(); keys[e.code] = true; if (e.repeat) return; if (e.code === 'KeyR') input.reload = true; if (e.code === 'KeyT') reset(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousedown', e => { if (!locked()) return; if (e.button === 0) input.fire = true; if (e.button === 2) input.aim = true; });
addEventListener('mouseup', e => { if (e.button === 0) input.fire = false; if (e.button === 2) input.aim = false; });
addEventListener('mousemove', e => { if (locked() && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) look(e.movementX, e.movementY, camera.fov / FOV); });

function hud() {
  $('#cross').style.setProperty('--g', Math.max(3, Math.tan(spreadNow()) / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2) + 'px');
  $('#cross').style.opacity = 1 - gun.aim * 0.5; $('#mark').style.opacity = markT > 0 ? 1 : 0;
  $('#ammo').textContent = gun.reloadT > 0 ? '재장전' : `${gun.ammo} / ${GUN.mag}`;
  $('#score').textContent = run.done ? `기록 ${run.t.toFixed(1)}초 / 최고 ${run.best.toFixed(1)}초. T를 누르면 다시` : `${run.n} / ${GOAL}   ${run.t.toFixed(1)}초`;
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
  if (locked()) {
    updatePlayer(dt, keys, camera, input.aim); updateGun(dt, input, camera);
    if (gun.shots > 0 && !run.on && !run.done) run.on = true;
    if (run.on) run.t += dt;
    updateTargets(dt); updatePaint(dt, targetList(), camera.position); markT -= dt;
    camera.fov = FOV - 25 * gun.aim; camera.updateProjectionMatrix();
  } else updatePlayer(0, keys, camera, false);
  input.reload = false; hud(); renderer.render(scene, camera);
}
requestAnimationFrame(loop);
/* 콘솔에서 값 바꿔 보기: T.run = 8, GUN.speed = 80 */
Object.assign(window, { T, GUN, me });