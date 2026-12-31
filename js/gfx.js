import * as THREE from 'three';
/* 화면 그리기. quality: low 그대로 · mid 구석 그늘 · high 그늘과 젖은 바닥
   shade 그늘 진하기(0~1) · reach 그늘이 퍼지는 거리(m) · wet 바닥 반사 세기(0~1) */
export const GFX = { quality: 'high', shade: 1, reach: 0.5, wet: 0.5 };
const V3 = THREE.Vector3, _s = new THREE.Vector2(), _p = new V3(), _f = new V3(), _u = new V3(), _q = new THREE.Quaternion();
const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const wet = { tWet: { value: null }, mWet: { value: new THREE.Matrix4() }, uWet: { value: 0 } };

/* 젖은 바닥 재질. 높이 0 인 바닥에만 쓴다 */
export function soak(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, wet);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mWet; varying vec4 vWetP; varying vec3 vWetW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wetW = modelMatrix * vec4(transformed, 1.0); vWetW = wetW.xyz; vWetP = mWet * wetW;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tWet; uniform float uWet; varying vec4 vWetP; varying vec3 vWetW;
float pdH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pdN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pdH(i), pdH(i + vec2(1.0, 0.0)), f.x), mix(pdH(i + vec2(0.0, 1.0)), pdH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float pud = smoothstep(0.46, 0.62, pdN(vWetW.xz * 0.38 + 3.0) * 0.7 + pdN(vWetW.xz * 1.4) * 0.3) * uWet; roughnessFactor = mix(roughnessFactor, 0.2, pud);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, pud));')
      .replace('#include <tonemapping_fragment>', `if (uWet > 0.0) {
  vec2 ru = vWetP.xy / vWetP.w; vec3 rf = vec3(0.0); float sp = mix(0.018, 0.003, pud);
  for (int i = -2; i <= 2; i++) rf += texture2D(tWet, ru + vec2(0.0, float(i) * sp)).rgb;
  float fr = 0.05 + 0.95 * pow(1.0 - clamp(normalize(cameraPosition - vWetW).y, 0.0, 1.0), 4.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb * (1.0 - 0.25 * uWet), rf / 5.0, uWet * mix(0.12, 0.85, pud) * clamp(fr * 1.5 + 0.1, 0.0, 1.0));
}
#include <tonemapping_fragment>`);
  };
  return m;
}

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const HEAD = `varying vec2 vUv; uniform sampler2D tC, tA; uniform highp sampler2D tD; uniform vec2 px, pa, nf; uniform vec3 pj; uniform float shade;
float vz(vec2 u) { float z = texture2D(tD, u).x * 2.0 - 1.0; return 2.0 * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }
vec3 at(vec2 u) { float z = vz(u); return vec3((u * 2.0 - 1.0) * pj.xy * z, -z); }
`;
const SHADE = `void main() {
  vec3 p = at(vUv); float z = -p.z; if (z > 60.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
  vec3 l = p - at(vUv - vec2(px.x, 0.0)), r = at(vUv + vec2(px.x, 0.0)) - p, d = p - at(vUv - vec2(0.0, px.y)), t = at(vUv + vec2(0.0, px.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(t.z) ? d : t));
  float R = min(pj.z, z * 0.13), s = min(0.12, R / (2.0 * pj.y * z)), a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), o = 0.0;
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + 0.5) / 14.0, g = a + float(i) * 2.399963; vec3 v = at(vUv + vec2(cos(g) * pj.y / pj.x, sin(g)) * sqrt(f) * s) - p; float q = length(v);
    o += max(0.0, dot(v / max(q, 1e-4), n) - 0.12) * (1.0 - smoothstep(R * 0.3, R * 1.1, q));
  }
  gl_FragColor = vec4(clamp(1.0 - o / 14.0 * 2.4, 0.0, 1.0), z, 0.0, 1.0);
}`;
const BLUR = `void main() {
  vec2 c = texture2D(tA, vUv).xy; float s = 0.0, w = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 q = texture2D(tA, vUv + vec2(float(x), float(y)) * pa).xy; float k = max(0.0, 1.0 - abs(q.y - c.y) / (0.08 * c.y + 0.02)); s += q.x * k; w += k; }
  gl_FragColor = vec4(s / max(w, 1e-4), c.y, 0.0, 1.0);
}`;
const LAST = `void main() {
  vec3 c = texture2D(tC, vUv).rgb;
  if (texture2D(tD, vUv).x < 1.0) {
    float z = vz(vUv), s = 0.0, w = 0.0; vec2 g = vUv / pa - 0.5, f = fract(g), b = (floor(g) + 0.5) * pa;
    for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec2 o = vec2(float(i), float(j)), m = mix(1.0 - f, f, o), q = texture2D(tA, b + o * pa).xy; float k = m.x * m.y / (1.0 + 40.0 * abs(q.y - z) / z) + 1e-5; s += q.x * k; w += k; }
    c *= mix(vec3(0.12, 0.1, 0.18), vec3(1.0), mix(1.0, s / w, shade * (1.0 - smoothstep(25.0, 55.0, z))));
    #ifdef TONE_MAPPING
      c = toneMapping(c);
    #endif
  }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

let G = null, W = 0, H = 0;
function build() {
  const rt = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o }), near = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const color = rt({ samples: 4 }); color.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const v2 = () => ({ value: new THREE.Vector2() }), u = { tC: { value: color.texture }, tD: { value: color.depthTexture }, tA: { value: null }, px: v2(), pa: v2(), nf: v2(), pj: { value: new V3() }, shade: { value: 1 } };
  const mat = f => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: HEAD + f, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), page = new THREE.Scene(); quad.frustumCulled = false; page.add(quad);
  G = { color, a: rt(near), b: rt(near), pool: rt({ samples: 0 }), u, shade: mat(SHADE), blur: mat(BLUR), last: mat(LAST), quad, page, eye: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mirror: new THREE.PerspectiveCamera() };
}
function size(renderer) {
  const { x, y } = renderer.getDrawingBufferSize(_s); if (x === W && y === H) return; W = x; H = y; const w = Math.max(1, x >> 1), h = Math.max(1, y >> 1);
  G.color.setSize(x, y); for (const t of [G.a, G.b, G.pool]) t.setSize(w, h); G.u.px.value.set(1 / x, 1 / y); G.u.pa.value.set(1 / w, 1 / h);
}
/* 바닥에 비친 모습: 바닥 아래로 뒤집은 카메라로 한 번 더 그린다 */
function reflect(renderer, scene, camera) {
  const m = G.mirror; camera.getWorldPosition(_p); camera.getWorldDirection(_f); _u.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(_q));
  m.position.set(_p.x, -_p.y, _p.z); m.up.set(-_u.x, _u.y, -_u.z); m.lookAt(_p.x + _f.x, -_p.y - _f.y, _p.z + _f.z); m.near = camera.near; m.far = camera.far;
  m.projectionMatrix.copy(camera.projectionMatrix); m.projectionMatrixInverse.copy(camera.projectionMatrixInverse); m.updateMatrixWorld();
  camera.visible = false; renderer.setRenderTarget(G.pool); renderer.render(scene, m); camera.visible = true;
  wet.mWet.value.copy(HALF).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse); wet.tWet.value = G.pool.texture; wet.uWet.value = GFX.wet;
}
export function draw(renderer, scene, camera, puddles) {
  wet.uWet.value = 0; wet.tWet.value = null; if (GFX.quality === 'low') { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  if (!G) build(); size(renderer); if (puddles && GFX.wet > 0 && GFX.quality === 'high') reflect(renderer, scene, camera);
  renderer.setRenderTarget(G.color); renderer.render(scene, camera);
  const u = G.u, tn = Math.tan(camera.fov * Math.PI / 360), pass = (m, t) => { G.quad.material = m; renderer.setRenderTarget(t); renderer.render(G.page, G.eye); };
  u.nf.value.set(camera.near, camera.far); u.pj.value.set(tn * camera.aspect, tn, GFX.reach); u.shade.value = GFX.shade;
  u.tA.value = null; pass(G.shade, G.a); u.tA.value = G.a.texture; pass(G.blur, G.b); u.tA.value = G.b.texture; pass(G.last, null);
}