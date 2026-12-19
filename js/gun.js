import * as THREE from 'three';
import { me } from './player.js';
import { spawnShot } from './paint.js';
import { play } from './sound.js';
import { rbox, limb } from './shape.js';
/* 총 값: auto 연발 · rate 쏘는 간격(초) · mag 탄창 · reload 재장전(초) · speed 탄 빠르기(m/s, 200 미만) · drop 떨어지는 정도 · kick 반동
   퍼짐(rad) still·move·run·air · bloom 연달아 쏠 때 벌어지는 정도 · ads 조준하면 모이는 정도(0~1) · raise 조준 빠르기 · zoom 조준 시야각 · push·flip 총이 밀리고 들리는 정도 */
export const GUNS = {
  rifle: { auto: true, rate: 0.11, mag: 20, reload: 1.3, speed: 55, drop: 7, kick: 0.007, still: 0.006, move: 0.018, run: 0.045, air: 0.05, bloom: 0.004, ads: 0.6, raise: 14, zoom: 55, push: 0.045, flip: 0.05, scope: false, sound: 'pop', loud: 1.2 },
  pistol: { auto: false, rate: 0.16, mag: 8, reload: 1.0, speed: 60, drop: 6, kick: 0.018, still: 0.004, move: 0.011, run: 0.035, air: 0.045, bloom: 0.013, ads: 0.6, raise: 18, zoom: 62, push: 0.03, flip: 0.2, scope: false, sound: 'snap', loud: 1.3 },
  sniper: { auto: false, rate: 1.1, mag: 5, reload: 2.4, speed: 160, drop: 2, kick: 0.035, still: 0.07, move: 0.1, run: 0.16, air: 0.25, bloom: 0, ads: 0.985, raise: 9, zoom: 20, push: 0.11, flip: 0.08, scope: true, sound: 'boom', loud: 2 },
};
/* 지금 쓰는 총의 값 (setGun 이 바꿔 넣는다) */
export const GUN = { ...GUNS.rifle };
export const gun = { kind: 'rifle', ammo: GUN.mag, cool: 0, reloadT: 0, bloom: 0, kick: 0, aim: 0, shots: 0, low: 0, tap: 0 };
const V3 = THREE.Vector3, VIEW = {
  rifle: { hip: new V3(0.2, -0.19, -0.42), ads: new V3(0, -0.1, -0.34), tip: [0, 0.01, -0.38] },
  pistol: { hip: new V3(0.16, -0.17, -0.48), ads: new V3(0, -0.078, -0.42), tip: [0, 0.012, -0.18] },
  sniper: { hip: new V3(0.2, -0.2, -0.4), ads: new V3(0, -0.085, -0.3), tip: [0, 0.012, -0.72] },
};
const _d = new V3(), _r = new V3(), _u = new V3(), _o = new V3(); let cam, model, parts, sleeve, muzzle, color;
/* 총 모양만 (내 손과 캐릭터가 함께 쓴다) */
export function gunParts(c, kind = 'rifle') {
  const g = new THREE.Group(), S = (hex, r = 0.45) => new THREE.MeshStandardMaterial({ color: hex, roughness: r }), body = S(0xf4f1ea), dark = S(0x2c3138, 0.6), paint = S(c, 0.15);
  const part = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); };
  const tube = (r, l) => new THREE.CylinderGeometry(r, r, l, 20).rotateX(Math.PI / 2), tank = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 20).rotateX(Math.PI / 2);
  g.userData.paint = paint;
  if (kind === 'pistol') {
    part(rbox(0.036, 0.05, 0.2, 0.014), body, 0, 0.012, -0.05); part(rbox(0.034, 0.026, 0.15, 0.01), dark, 0, -0.022, -0.045); part(rbox(0.034, 0.11, 0.046, 0.014), dark, 0, -0.075, 0.025, 0.2);
    part(tube(0.013, 0.03), paint, 0, 0.012, -0.16); part(tank(0.014, 0.05), paint, 0, -0.045, -0.085); part(rbox(0.006, 0.012, 0.01, 0.002), paint, 0, 0.042, -0.135);
    for (const x of [-0.011, 0.011]) part(rbox(0.006, 0.011, 0.01, 0.002), dark, x, 0.041, 0.035);
    return g;
  }
  part(rbox(0.04, 0.12, 0.05, 0.015), dark, 0, -0.085, 0.09, 0.3); part(rbox(0.046, 0.06, 0.16, 0.02), body, 0, 0.004, 0.2);
  if (kind === 'sniper') {
    part(rbox(0.056, 0.08, 0.34, 0.02), body, 0, 0, 0); part(rbox(0.044, 0.05, 0.2, 0.015), dark, 0, -0.008, -0.25); part(tube(0.013, 0.5), dark, 0, 0.012, -0.42); part(tube(0.021, 0.07), paint, 0, 0.012, -0.68);
    part(tube(0.022, 0.2), dark, 0, 0.085, 0); part(tube(0.031, 0.06), dark, 0, 0.085, -0.11); part(tube(0.027, 0.04), dark, 0, 0.085, 0.1); part(tube(0.026, 0.006), paint, 0, 0.085, -0.139);
    for (const z of [-0.05, 0.05]) part(rbox(0.014, 0.04, 0.02, 0.004), dark, 0, 0.055, z);
    part(rbox(0.03, 0.02, 0.12, 0.008), dark, 0, 0.042, 0.2); part(rbox(0.045, 0.013, 0.013, 0.005), dark, 0.045, 0.02, 0.06); part(tank(0.031, 0.06), paint, 0, -0.068, -0.02);
    return g;
  }
  part(rbox(0.056, 0.08, 0.3, 0.02), body, 0, 0, 0); part(rbox(0.06, 0.03, 0.2, 0.012), dark, 0, -0.03, 0.01);
  part(rbox(0.02, 0.014, 0.22, 0.005), dark, 0, 0.046, -0.01); part(rbox(0.008, 0.022, 0.012, 0.003), paint, 0, 0.058, -0.11);
  part(tube(0.02, 0.2), dark, 0, 0.01, -0.24); part(tube(0.026, 0.05), paint, 0, 0.01, -0.35); part(tube(0.028, 0.03), body, 0, 0.01, -0.16);
  part(tank(0.036, 0.09), paint, 0, -0.075, -0.05); part(tube(0.039, 0.018), body, 0, -0.075, -0.05);
  return g;
}
/* 내 화면의 총과 손 */
function dress() {
  if (model) { model.removeFromParent(); model.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  model = new THREE.Group(); cam.add(model); parts = gunParts(color, gun.kind); model.add(parts);
  const glove = new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.9 }); sleeve = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const hand = (geo, x, y, z) => { const o = new THREE.Mesh(geo, glove); o.position.set(x, y, z); model.add(o); };
  if (gun.kind === 'pistol') {
    hand(rbox(0.062, 0.085, 0.075, 0.026), 0.006, -0.08, 0.03); hand(rbox(0.056, 0.075, 0.08, 0.026), -0.024, -0.086, 0.004);
    model.add(limb([0.02, -0.1, 0.08], [0.14, -0.24, 0.42], 0.04, sleeve), limb([-0.045, -0.105, 0.05], [-0.2, -0.25, 0.4], 0.04, sleeve));
  } else {
    hand(rbox(0.066, 0.07, 0.085, 0.028), 0.004, -0.09, 0.09); hand(rbox(0.075, 0.055, 0.1, 0.026), -0.004, -0.032, -0.19);
    model.add(limb([0.02, -0.12, 0.15], [0.13, -0.27, 0.46], 0.042, sleeve), limb([-0.03, -0.065, -0.15], [-0.24, -0.27, 0.2], 0.042, sleeve));
  }
  muzzle = new THREE.Object3D(); muzzle.position.set(...VIEW[gun.kind].tip); model.add(muzzle);
  model.position.copy(VIEW[gun.kind].hip);
}
export function buildGun(camera, c) { cam = camera; color = c; dress(); }
export function setGun(kind) {
  if (!GUNS[kind] || kind === gun.kind) return;
  Object.assign(GUN, GUNS[kind]); Object.assign(gun, { kind, ammo: GUN.mag, cool: 0, reloadT: 0, bloom: 0, kick: 0, aim: 0, tap: 0 }); dress();
}
export function setGunColor(c) { color = c; parts.userData.paint.color.set(c); sleeve.color.set(c); }
export function showGun(v) { model.visible = v; }
/* 조준경을 들여다보는 중인가 */
export const scoped = () => GUN.scope && gun.aim > 0.9;
export function spreadNow() {
  const sp = Math.hypot(me.vel.x, me.vel.z), base = !me.ground ? GUN.air : me.running ? GUN.run : sp > 0.5 ? GUN.move : GUN.still;
  return (base + gun.bloom) * (me.crouched ? 0.6 : 1) * (1 - GUN.ads * gun.aim);
}
function shoot(camera) {
  const a = Math.random() * 6.283, r = spreadNow() * Math.sqrt(Math.random());
  camera.getWorldDirection(_d); _r.set(1, 0, 0).applyQuaternion(camera.quaternion); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
  _d.addScaledVector(_r, Math.cos(a) * r).addScaledVector(_u, Math.sin(a) * r).normalize();
  muzzle.getWorldPosition(_o).sub(camera.position);
  spawnShot(camera.position, _d.multiplyScalar(GUN.speed), _o, color, GUN.drop, gun.by); if (gun.onShot) gun.onShot(camera.position, _d, _o);
  gun.ammo--; gun.shots++; gun.cool = GUN.rate; gun.tap = 0; gun.kick = 1; gun.bloom = Math.min(0.035, gun.bloom + GUN.bloom);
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
  if (gun.reloadT > 0) { gun.reloadT -= dt; if (gun.reloadT <= 0) { gun.ammo = GUN.mag; play('click'); } }
  else if ((input.reload && gun.ammo < GUN.mag) || (gun.ammo <= 0 && gun.cool <= 0)) { gun.reloadT = GUN.reload; play('click'); }
  else if ((GUN.auto ? input.fire : gun.tap > 0) && gun.cool <= 0 && gun.ammo > 0) shoot(camera);
  /* 총 모양: 달리거나 재장전하면 내려간다 */
  const v = VIEW[gun.kind]; gun.low += ((gun.reloadT > 0 ? 1 : me.running ? 0.5 : 0) - gun.low) * Math.min(1, dt * 10);
  model.position.lerpVectors(v.hip, v.ads, gun.aim); model.position.y -= 0.12 * gun.low; model.position.z += GUN.push * gun.kick;
  model.rotation.set(-0.6 * gun.low + GUN.flip * gun.kick, 0.3 * gun.low, 0);
}