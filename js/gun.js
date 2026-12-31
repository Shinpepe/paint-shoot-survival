import * as THREE from 'three';
import { me } from './player.js';
import { spawnShot } from './paint.js';
import { play } from './sound.js';
import { makeView } from './arms.js';
/* 총 값: auto 연발 · rate 쏘는 간격(초) · mag 탄창 · reload 재장전(초) · speed 탄 빠르기(m/s, 200 미만) · drop 떨어지는 정도 · kick 반동
   퍼짐(rad) still·move·run·air · bloom 연달아 쏠 때 벌어지는 정도 · ads 조준하면 모이는 정도(0~1) · raise 조준 빠르기 · zoom 조준 시야각
   총이 밀리고 들리는 정도는 arms.js 의 BACK·FLIP */
export const GUNS = {
  rifle: { auto: true, rate: 0.11, mag: 20, reload: 1.3, speed: 55, drop: 7, kick: 0.007, still: 0.006, move: 0.018, run: 0.045, air: 0.05, bloom: 0.004, ads: 0.6, raise: 14, zoom: 55, scope: false, sound: 'pop', loud: 1.2 },
  pistol: { auto: false, rate: 0.16, mag: 8, reload: 1.0, speed: 60, drop: 6, kick: 0.018, still: 0.004, move: 0.011, run: 0.035, air: 0.045, bloom: 0.013, ads: 0.6, raise: 18, zoom: 62, scope: false, sound: 'snap', loud: 1.3 },
  sniper: { auto: false, rate: 1.1, mag: 5, reload: 2.4, speed: 160, drop: 2, kick: 0.035, still: 0.07, move: 0.1, run: 0.16, air: 0.25, bloom: 0, ads: 0.985, raise: 9, zoom: 20, scope: true, sound: 'boom', loud: 2 },
};
/* 지금 쓰는 총의 값 (setGun 이 바꿔 넣는다) */
export const GUN = { ...GUNS.rifle };
export const gun = { kind: 'rifle', ammo: GUN.mag, cool: 0, reloadT: 0, bloom: 0, kick: 0, aim: 0, shots: 0, tap: 0 };
const V3 = THREE.Vector3, _d = new V3(), _r = new V3(), _u = new V3(), _o = new V3(); let view, color;
/* 내 화면의 총과 손: arms.js 가 그린다 */
function show(dt) {
  me.rel = gun.reloadT > 0 ? Math.max(0.01, 1 - gun.reloadT / GUN.reload) : 0;
  view.pose({ nade: me.nade, rel: gun.reloadT > 0 ? Math.max(0.0001, 1 - gun.reloadT / GUN.reload) : 0, aim: gun.aim, kick: gun.kick, since: GUN.rate - gun.cool, run: me.running, ground: me.ground, speed: Math.hypot(me.vel.x, me.vel.z) }, dt);
}
export function buildGun(camera, c) { color = c; view = makeView(camera, c); view.use(gun.kind); show(0); }
export function setGun(kind) {
  if (!GUNS[kind] || kind === gun.kind) return;
  Object.assign(GUN, GUNS[kind]); Object.assign(gun, { kind, ammo: GUN.mag, cool: 0, reloadT: 0, bloom: 0, kick: 0, aim: 0, tap: 0 }); view.use(kind); show(0);
}
export function setGunColor(c) { color = c; view.paint(c); }
export function showGun(v) { view.root.visible = v; }
/* 조준경을 들여다보는 중인가 */
export const scoped = () => GUN.scope && gun.aim > 0.9;
export function spreadNow() {
  const sp = Math.hypot(me.vel.x, me.vel.z), base = !me.ground ? GUN.air : me.running ? GUN.run : sp > 0.5 ? GUN.move : GUN.still;
  return (base + gun.bloom) * (me.crouched ? 0.6 : 1) * (1 - GUN.ads * gun.aim);
}
function shoot(camera, dt) {
  const a = Math.random() * 6.283, r = spreadNow() * Math.sqrt(Math.random());
  camera.getWorldDirection(_d); _r.set(1, 0, 0).applyQuaternion(camera.quaternion); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
  _d.addScaledVector(_r, Math.cos(a) * r).addScaledVector(_u, Math.sin(a) * r).normalize();
  view.muzzle.getWorldPosition(_o).sub(camera.position);
  spawnShot(camera.position, _d.multiplyScalar(GUN.speed), _o, color, GUN.drop, gun.by); if (gun.onShot) gun.onShot(camera.position, _d, _o);
  gun.ammo--; gun.shots++; gun.cool = GUN.rate + (gun.cool > -dt ? gun.cool : 0); gun.tap = 0; gun.kick = 1; gun.bloom = Math.min(0.035, gun.bloom + GUN.bloom);
  me.pitch = Math.min(1.5, me.pitch + GUN.kick * (1 - 0.4 * gun.aim)); me.yaw += (Math.random() - 0.5) * GUN.kick; play(GUN.sound);
}
export function updateGun(dt, input, camera) {
  /* 저격총은 쏘고 나서 노리쇠를 당긴다 */
  if (GUN.scope && gun.cool > 0.55 && gun.cool - dt <= 0.55) play('click');
  gun.cool -= dt; gun.bloom = Math.max(0, gun.bloom - dt * 0.05); gun.kick *= Math.exp(-dt * (GUN.scope ? 9 : 18));
  /* 단발: 조금 일찍 눌러도 0.12초까지는 기억한다 */
  gun.tap = input.tap ? 0.12 : gun.tap - dt;
  gun.aim += ((input.aim && gun.reloadT <= 0 ? 1 : 0) - gun.aim) * Math.min(1, dt * GUN.raise);
  me.aiming = gun.aim > 0.5;
  if (me.nade) { gun.tap = 0; show(dt); return; }
  if (gun.reloadT > 0) { gun.reloadT -= dt; if (gun.reloadT <= 0) { gun.ammo = GUN.mag; play('click'); } }
  else if ((input.reload && gun.ammo < GUN.mag) || (gun.ammo <= 0 && gun.cool <= 0)) { gun.reloadT = GUN.reload; play('click'); }
  else if ((GUN.auto ? input.fire : gun.tap > 0) && gun.cool <= 0 && gun.ammo > 0) shoot(camera, dt);
  show(dt);
}