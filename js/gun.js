import * as THREE from 'three';
import { me } from './player.js';
import { spawnShot } from './paint.js';
import { play } from './sound.js';
/* 총 값: rate 쏘는 간격(초) · mag 탄창 · reload 재장전(초) · speed 탄 빠르기(m/s) · drop 떨어지는 정도 · kick 반동 · 퍼짐(rad) */
export const GUN = { rate: 0.11, mag: 20, reload: 1.3, speed: 55, drop: 7, kick: 0.007, still: 0.006, move: 0.018, run: 0.045, air: 0.05, bloom: 0.004 };
export const gun = { ammo: GUN.mag, cool: 0, reloadT: 0, bloom: 0, kick: 0, aim: 0, shots: 0, low: 0 };
const V3 = THREE.Vector3, HIP = new V3(0.2, -0.19, -0.42), ADS = new V3(0, -0.1, -0.34);
const _d = new V3(), _r = new V3(), _u = new V3(), _o = new V3(); let model, muzzle, color;
export function buildGun(camera, c) {
  color = c; model = new THREE.Group(); camera.add(model);
  const part = (geo, hex, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: hex })); m.position.set(x, y, z); model.add(m); return m; };
  part(new THREE.BoxGeometry(0.055, 0.08, 0.32), 0x3a4048, 0, 0, 0);
  part(new THREE.CylinderGeometry(0.017, 0.017, 0.26, 12).rotateX(Math.PI / 2), 0x23272c, 0, 0.012, -0.28);
  part(new THREE.BoxGeometry(0.04, 0.12, 0.05), 0x2b3036, 0, -0.09, 0.09).rotation.x = 0.3;
  part(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 16), c, 0, -0.1, -0.08);
  muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.012, -0.42); model.add(muzzle);
}
export function spreadNow() {
  const sp = Math.hypot(me.vel.x, me.vel.z), base = !me.ground ? GUN.air : me.running ? GUN.run : sp > 0.5 ? GUN.move : GUN.still;
  return (base + gun.bloom) * (me.crouched ? 0.6 : 1) * (1 - 0.6 * gun.aim);
}
function shoot(camera) {
  const a = Math.random() * 6.283, r = spreadNow() * Math.sqrt(Math.random());
  camera.getWorldDirection(_d); _r.set(1, 0, 0).applyQuaternion(camera.quaternion); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
  _d.addScaledVector(_r, Math.cos(a) * r).addScaledVector(_u, Math.sin(a) * r).normalize();
  muzzle.getWorldPosition(_o).sub(camera.position);
  spawnShot(camera.position, _d.multiplyScalar(GUN.speed), _o, color, GUN.drop);
  gun.ammo--; gun.shots++; gun.cool = GUN.rate; gun.kick = 1; gun.bloom = Math.min(0.03, gun.bloom + GUN.bloom);
  me.pitch = Math.min(1.5, me.pitch + GUN.kick * (1 - 0.4 * gun.aim)); me.yaw += (Math.random() - 0.5) * GUN.kick; play('pop');
}
export function updateGun(dt, input, camera) {
  gun.cool -= dt; gun.bloom = Math.max(0, gun.bloom - dt * 0.05); gun.kick *= Math.exp(-dt * 18);
  gun.aim += ((input.aim && gun.reloadT <= 0 ? 1 : 0) - gun.aim) * Math.min(1, dt * 14);
  if (gun.reloadT > 0) { gun.reloadT -= dt; if (gun.reloadT <= 0) { gun.ammo = GUN.mag; play('click'); } }
  else if ((input.reload && gun.ammo < GUN.mag) || gun.ammo <= 0) { gun.reloadT = GUN.reload; play('click'); }
  else if (input.fire && gun.cool <= 0) shoot(camera);
  /* 총 모양: 달리거나 재장전하면 내려간다 */
  gun.low += ((gun.reloadT > 0 ? 1 : me.running ? 0.5 : 0) - gun.low) * Math.min(1, dt * 10);
  model.position.lerpVectors(HIP, ADS, gun.aim); model.position.y -= 0.12 * gun.low; model.position.z += 0.045 * gun.kick;
  model.rotation.set(-0.6 * gun.low + 0.05 * gun.kick, 0.3 * gun.low, 0);
}