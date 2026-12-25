/* partmoor 0.4.0 light | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Outdoor lighting for three.js games: time of day (sun, moon, stars, sky, fog, exposure), film colour, layered haze,
 * and a sharp shadow that follows the camera. Nothing is imported: hand your own THREE in. Written against r128 with
 * MeshLambert / Phong / Standard materials; a shader line that no longer matches is reported and left alone, never half replaced. */

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const num = x => x.toFixed(3), vec = a => `vec3(${a.map(num).join(',')})`;
/** Replace text in shader chunks, all or nothing. edits: [[chunk, from, to]] */
function patch(THREE, what, edits) {
  const K = THREE.ShaderChunk;
  for (const [k, a] of edits) if (!K[k]?.includes(a)) { console.warn(`partmoor light: ${what} does not fit this version of three.js (${k}), left unchanged`); return false; }
  for (const [k, a, b] of edits) K[k] = K[k].replace(a, () => b);
  return true;
}

const GRADE_DEFAULTS = {
  saturation: .84,          // 1 = untouched
  curve: .20,               // contrast by day
  shadows: [.98, .99, 1.025], highlights: [1.035, 1, .955],   // cool darks, warm lights
  nightExposure: [.86, .96],   // the contrast fades out between these exposures, so nights do not go black
};
/** Film colour: a soft highlight roll-off that keeps daylight colours, then a light grade. Costs no extra full-screen pass.
 *  Call once, before the first material is compiled. */
function filmColor(THREE, renderer, opts = {}) {
  const g = { ...GRADE_DEFAULTS, ...opts }, from = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  const ok = patch(THREE, 'film colour', [['tonemapping_pars_fragment', from, `vec3 pmGrade( vec3 c ) { float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = mix( vec3( l ), c, ${num(g.saturation)} );
  c = mix( c, c * c * ( 3.0 - 2.0 * c ), ${num(g.curve)} * ( 1.0 - smoothstep( ${num(g.nightExposure[0])}, ${num(g.nightExposure[1])}, toneMappingExposure ) ) );
  return clamp( c * mix( ${vec(g.shadows)}, ${vec(g.highlights)}, smoothstep( 0.08, 0.65, l ) ), 0.0, 1.0 ); }
vec3 CustomToneMapping( vec3 color ) { vec3 x = color * toneMappingExposure; float L = max( dot( x, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-5 ); float M = ( L * ( 2.51 * L + 0.03 ) ) / ( L * ( 2.43 * L + 0.59 ) + 0.14 ); vec3 C = ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ); return pmGrade( clamp( mix( x * ( M / L ), C, smoothstep( 0.55, 1.0, M ) ), 0.0, 1.0 ) ); }`]]);
  if (ok && renderer) renderer.toneMapping = THREE.CustomToneMapping;
  return ok;
}

const HAZE_DEFAULTS = {
  density: 3, power: 1.15,   // 1 - exp(-density * t^power), t = (distance - near) / (far - near)
  max: .94,                  // even the farthest shape keeps some outline
  heights: [25, 230], highFactor: .42,   // full below the first height (metres), this much left above the second
};
/** Replaces the fog formula: haze starts close, builds up slowly and thins out with height. Needs scene.fog = new THREE.Fog(...).
 *  Free: it reuses the fog every material already has. Call once, before the first material is compiled. */
function layeredHaze(THREE, opts = {}) {
  const h = { ...HAZE_DEFAULTS, ...opts }, d = THREE.ShaderChunk.fog_vertex.includes('vFogDepth') ? 'vFogDepth' : 'fogDepth', v = `varying float ${d};`;
  return patch(THREE, 'layered haze', [
    ['fog_pars_vertex', v, `${v}\n\tvarying float pmFogH;`],
    ['fog_vertex', `${d} = - mvPosition.z;`, `${d} = length( mvPosition.xyz );\n\tpmFogH = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz ) + cameraPosition.y;`],
    ['fog_pars_fragment', v, `${v}\n\tvarying float pmFogH;`],
    ['fog_fragment', `smoothstep( fogNear, fogFar, ${d} )`, `min( ${num(h.max)}, 1.0 - exp( - ${num(h.density)} * pow( max( ${d} - fogNear, 0.0 ) / ( fogFar - fogNear ), ${num(h.power)} ) * mix( 1.0, ${num(h.highFactor)}, smoothstep( ${num(h.heights[0])}, ${num(h.heights[1])}, pmFogH ) ) ) )`],
  ]);
}

/** Fades the shadow out at the edge of the area it covers, so followShadow never shows a moving line on the ground. Call once, early. */
function softShadowEdge(THREE) {
  return patch(THREE, 'soft shadow edge', [['shadowmap_pars_fragment', 'return shadow;\n\t}', 'if(inFrustum){vec2 pmE=abs(shadowCoord.xy-.5)*2.;shadow=mix(shadow,1.,smoothstep(.78,.98,max(pmE.x,pmE.y)));}\n\t\treturn shadow;\n\t}']]);
}

/**
 * Keeps a sharp shadow around the camera instead of one blurry shadow over the whole map. Returns update(): call it every frame
 * after the sun has been placed. It moves the light sideways only, in whole shadow pixels, so edges do not shimmer.
 * @param {object} o  sun, camera, radius (metres covered), ahead (how far in front of the camera, x radius), bias, normalBias,
 *   ground(x, z) -> height of the ground there
 */
function followShadow(THREE, { sun, camera, radius = 100, ahead = .55, bias = -.00008, normalBias = .1, ground = () => 0 }) {
  const V = () => new THREE.Vector3(), c = V(), x = V(), y = V(), z = V(), cam = sun.shadow.camera;
  return function update() {
    if (cam.right !== radius) { cam.left = cam.bottom = -radius; cam.right = cam.top = radius; cam.updateProjectionMatrix(); sun.shadow.normalBias = normalBias; sun.shadow.bias = bias; }
    z.copy(sun.position).sub(sun.target.position); const dist = z.length(); z.divideScalar(dist);
    camera.getWorldDirection(c); c.y = 0; c.normalize().multiplyScalar(radius * ahead);
    c.x += camera.position.x; c.z += camera.position.z; c.y = ground(c.x, c.z);
    x.set(0, 1, 0).cross(z).normalize(); y.crossVectors(z, x);
    const px = 2 * radius / sun.shadow.mapSize.x, a = Math.round(c.dot(x) / px) * px, b = Math.round(c.dot(y) / px) * px, d = c.dot(z);
    sun.target.position.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, d);
    sun.position.copy(sun.target.position).addScaledVector(z, dist); sun.target.updateMatrixWorld();
  };
}

/** Where the sun is. hour 0..24 local sun time; x east, y up, z south. Writes the direction into `out` and returns its height in degrees.
 *  latitude and declination in degrees (declination: -23.4 midwinter, 0 at the equinox, 23.4 midsummer). */
function sunDirection(hour, out, { latitude = 25, declination = 0 } = {}) {
  const R = Math.PI / 180, la = latitude * R, de = declination * R, H = (hour - 12) * 15 * R;
  const up = Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H);
  const east = -Math.cos(de) * Math.sin(H), north = Math.sin(de) * Math.cos(la) - Math.cos(de) * Math.cos(H) * Math.sin(la);
  out.set(east, up, -north);
  return Math.asin(Math.max(-1, Math.min(1, up))) / R;
}

/** One row per height of the sun in degrees, highest first. Everything between two rows is blended. A game can bring its own. */
const DAY_KEYS = [
  { el: 30, zenith: '#4a7fbf', horizon: '#cdd2d0', fog: '#c6c8c0', near: 320, far: 3300, sky: .62, skyColor: '#dbe3ea', groundColor: '#9a835e', sunColor: '#ffefd6', sun: 1.32, exposure: .78 },
  { el: 12, zenith: '#537fb4', horizon: '#d6cfba', fog: '#ccc3ab', near: 280, far: 3000, sky: .56, skyColor: '#dcdcd6', groundColor: '#927c58', sunColor: '#ffdfb2', sun: 1.16, exposure: .80 },
  { el: 4, zenith: '#5274ad', horizon: '#e2b88e', fog: '#d0ad8c', near: 520, far: 3300, sky: .46, skyColor: '#ebd0b6', groundColor: '#7a6044', sunColor: '#ffb878', sun: .78, exposure: .84 },
  { el: 0, zenith: '#45608f', horizon: '#d0906c', fog: '#a87a66', near: 420, far: 3000, sky: .36, skyColor: '#d8b8a8', groundColor: '#5e4a3a', sunColor: '#ff8c4c', sun: .42, exposure: .88 },
  { el: -3, zenith: '#34497c', horizon: '#a07470', fog: '#76606a', near: 340, far: 2600, sky: .30, skyColor: '#9298ba', groundColor: '#3e343a', sunColor: '#ff7a48', sun: 0, exposure: .94 },
  { el: -6, zenith: '#1f2c52', horizon: '#5a5270', fog: '#433e54', near: 260, far: 2200, sky: .18, skyColor: '#5c6892', groundColor: '#221f28', sunColor: '#ff7a48', sun: 0, exposure: .98 },
  { el: -10, zenith: '#0d1632', horizon: '#25283e', fog: '#1b1d2a', near: 170, far: 1600, sky: .085, skyColor: '#3e4c78', groundColor: '#121218', sunColor: '#ff7a48', sun: 0, exposure: 1 },
  { el: -15, zenith: '#050916', horizon: '#10131f', fog: '#0a0c13', near: 120, far: 1100, sky: .045, skyColor: '#34426a', groundColor: '#0a0a10', sunColor: '#ff7a48', sun: 0, exposure: 1 },
];
const DAYLIGHT_DEFAULTS = {
  keys: DAY_KEYS,
  sunDistance: 900,          // how far the light stands from its target
  sunOff: -2,                // below this height (degrees) the light becomes the moon
  moonDir: [.38, .72, .58], moonColor: '#9fb2dc', moonLight: .11, moonFade: [-4, -12],
  night: [0, -12],           // height of the sun where `night` starts and reaches 1
  boost: { exposure: .8, sky: .07, fog: 1.6 },   // extra visibility at night when apply(..., {boost: 1}), for a spectator camera
};
const SKY_VERTEX = 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SKY_FRAGMENT = `uniform vec3 uZen,uHor,uSun,uGlow,uMoon;uniform float uGlowK,uDisc,uMoonK,uStar;varying vec3 vD;
  float hs(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
  void main(){vec3 d=normalize(vD);float t=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(t,.5));
   float s=max(dot(d,uSun),0.);c+=uGlow*uGlowK*(pow(s,6.)*.55+pow(s,48.)*.7)*(1.-.6*t);
   c+=vec3(1.,.95,.85)*uDisc*smoothstep(.99955,.9998,s);
   float m=dot(d,uMoon);c+=vec3(.85,.88,.95)*uMoonK*(smoothstep(.99965,.99978,m)+.06*pow(max(m,0.),200.));
   if(uStar>0.){vec3 q=floor(d*260.);float h=hs(q);c+=vec3(.8,.85,1.)*uStar*step(.9975,h)*(.4+.6*hs(q+7.))*smoothstep(.02,.25,d.y);}
   gl_FragColor=vec4(c,1.);}`;

/**
 * Time of day. `sky` is the material for a big sphere around the camera: sky gradient, sun, moon and stars in one draw.
 * apply(el, dir, {boost}) sets every light for a sun at height `el` (degrees) in direction `dir`, both from sunDirection().
 * Uses only what it is given: scene (background and fog), sun (DirectionalLight), hemi (HemisphereLight), renderer (exposure).
 */
function createDaylight(THREE, { renderer, scene, sun, hemi, ...opts }) {
  const o = { ...DAYLIGHT_DEFAULTS, ...opts, boost: { ...DAYLIGHT_DEFAULTS.boost, ...opts.boost } }, C = v => new THREE.Color(v);
  const keys = o.keys.map(k => ({ ...k, zenith: C(k.zenith), horizon: C(k.horizon), fog: C(k.fog), skyColor: C(k.skyColor), groundColor: C(k.groundColor), sunColor: C(k.sunColor) }));
  const moon = new THREE.Vector3(...o.moonDir).normalize(), moonColor = C(o.moonColor), warm = C('#ff9a5a'), horizon = C('#fff');
  const sky = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT,
    uniforms: { uZen: { value: C('#000') }, uHor: { value: C('#000') }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGlow: { value: C('#000') }, uGlowK: { value: 0 }, uDisc: { value: 0 }, uMoon: { value: moon.clone() }, uMoonK: { value: 0 }, uStar: { value: 0 } } });
  const U = sky.uniforms;
  return {
    sky,
    /** colour of the sky at the horizon after the last apply(): useful for water */
    horizon,
    /** 0 by day, 1 at night */
    night: 0,
    apply(el, dir, { boost = 0 } = {}) {
      let i = 0; while (i < keys.length - 2 && el < keys[i + 1].el) i++;
      const A = keys[i], B = keys[i + 1], k = Math.max(0, Math.min(1, (A.el - el) / (A.el - B.el))), f = (a, b) => a + (b - a) * k;
      const N = this.night = smooth(o.night[0], o.night[1], el);
      horizon.copy(A.horizon).lerp(B.horizon, k); U.uHor.value.copy(horizon); U.uZen.value.copy(A.zenith).lerp(B.zenith, k);
      if (scene) {
        if (scene.background?.isColor) scene.background.copy(horizon);
        if (scene.fog) { const fk = 1 + (o.boost.fog - 1) * N * boost; scene.fog.color.copy(A.fog).lerp(B.fog, k); scene.fog.near = f(A.near, B.near) * fk; scene.fog.far = f(A.far, B.far) * fk; }
      }
      if (hemi) { hemi.intensity = f(A.sky, B.sky) + o.boost.sky * N * boost; hemi.color.copy(A.skyColor).lerp(B.skyColor, k); hemi.groundColor.copy(A.groundColor).lerp(B.groundColor, k); }
      U.uGlow.value.copy(A.sunColor).lerp(B.sunColor, k);
      if (sun) {
        sun.color.copy(U.uGlow.value);
        if (el > o.sunOff) { sun.intensity = f(A.sun, B.sun); sun.position.copy(sun.target.position).addScaledVector(dir, o.sunDistance); }
        else { sun.intensity = o.moonLight * smooth(o.moonFade[0], o.moonFade[1], el); sun.color.copy(moonColor); sun.position.copy(sun.target.position).addScaledVector(moon, o.sunDistance); U.uGlow.value.copy(moonColor); }
      }
      if (renderer) renderer.toneMappingExposure = f(A.exposure, B.exposure) * (1 + o.boost.exposure * N * boost);
      U.uSun.value.copy(dir); U.uGlow.value.lerp(warm, smooth(15, 0, el)); U.uGlowK.value = smooth(-12, -2, el) * (1 - .7 * smooth(8, 30, el)); U.uDisc.value = smooth(-1.5, 1, el);
      U.uMoonK.value = 1 - smooth(-8, 2, el); U.uStar.value = 1 - smooth(-14, -7, el);
    },
  };
}

/** Dials on top of the game's own light values, 1 = unchanged: {exposure, sun, sky}. Call after those values are set for the frame,
 *  otherwise the factors pile up frame after frame. */
function scaleLight({ renderer, sun, hemi }, k = {}) {
  if (renderer && k.exposure !== undefined) renderer.toneMappingExposure *= k.exposure;
  if (sun && k.sun !== undefined) sun.intensity *= k.sun;
  if (hemi && k.sky !== undefined) hemi.intensity *= k.sky;
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { GRADE_DEFAULTS, filmColor, HAZE_DEFAULTS, layeredHaze, softShadowEdge, followShadow, sunDirection, DAY_KEYS, DAYLIGHT_DEFAULTS, createDaylight, scaleLight });
P.parts.light = '0.4.0';
})();
