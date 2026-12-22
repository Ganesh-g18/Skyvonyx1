import * as THREE from 'three'
import { createEarth, DISSOLVE } from './earth.js'

const SIZE = 26 // world units covered by the tile
const N = 512 // heightmap resolution
const ROCK = 0.8 // height above which ground reads as bare rock

/* ---------- terrain data, generated once on the CPU ---------- */

const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j
  const u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10)
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1)
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1
}
function fbm(x, y, oct) {
  let s = 0, a = 0.5
  for (let i = 0; i < oct; i++, a *= 0.5) {
    s += a * noise(x, y)
    const t = x * 1.6 - y * 1.2 + 17.3
    y = x * 1.2 + y * 1.6 + 9.1
    x = t
  }
  return s
}
function ridged(x, y, oct) {
  let s = 0, a = 0.5, prev = 1
  for (let i = 0; i < oct; i++, a *= 0.5) {
    const r = (1 - Math.abs(noise(x, y))) ** 2
    s += a * r * prev
    prev = r
    const t = x * 1.6 - y * 1.2 + 31.7
    y = x * 1.2 + y * 1.6 + 5.3
    x = t
  }
  return s
}

const CITY = [2.6, 1.6]

// Returns [height, moisture, city, crop]. Water is height < 0.
function ground(x, z) {
  const wx = fbm(x * 0.16 + 5, z * 0.16, 4), wz = fbm(x * 0.16, z * 0.16 + 8, 4)
  const c = fbm(x * 0.13 + wx * 1.4 + 3, z * 0.13 + wz * 1.4, 6) * 0.9 + x * 0.034 - z * 0.05 + 0.16
  const range = smooth(0.32, 0.95, c)
  const h = c < 0 ? c * 0.4 : c * 0.3 + range * ridged(x * 0.3 + wx, z * 0.3 + wz, 7) * 3.4
  const plain = smooth(0.02, 0.08, c) * (1 - smooth(0.36, 0.5, c))
  const d = Math.hypot(x - CITY[0], z - CITY[1])
  const city = plain * smooth(0, 1, 1.35 - d / 2.4 + fbm(x * 0.8, z * 0.8, 3) * 0.9)
  const crop = plain * smooth(0, 1, 0.62 + fbm(x * 0.28 + 40, z * 0.28, 3) * 1.6)
  return [h, fbm(x * 0.35 + 90, z * 0.35, 5) + 0.5, city, crop]
}

const klass = ([h, , city, crop]) => (h < 0 ? 'Water' : city > 0.5 ? 'Built-up' : crop > 0.5 ? 'Cropland' : h > ROCK ? 'Bare rock' : 'Vegetation')

const SUN = new THREE.Vector3(-0.62, 0.55, -0.56).normalize()

function buildMaps() {
  const map = new Uint16Array(N * N * 4), H = new Float32Array(N * N), shade = new Uint8Array(N * N)
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const g = ground((i / (N - 1) - 0.5) * SIZE, (j / (N - 1) - 0.5) * SIZE)
    H[k] = Math.max(g[0], 0)
    for (let c = 0; c < 4; c++) map[k * 4 + c] = THREE.DataUtils.toHalfFloat(g[c])
  }
  // Soft cast shadows: march each texel towards the sun.
  const flat = Math.hypot(SUN.x, SUN.z), dx = SUN.x / flat, dz = SUN.z / flat
  const climb = (SUN.y / flat) * (SIZE / N)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let lit = 1
    for (let s = 2; s < 70; s += 2) {
      const x = Math.round(i + dx * s), z = Math.round(j + dz * s)
      if (x < 0 || z < 0 || x >= N || z >= N) break
      lit = Math.min(lit, 1 - (H[z * N + x] - H[j * N + i] - climb * s) * 7)
      if (lit <= 0) break
    }
    shade[j * N + i] = Math.max(0, lit) * 255
  }
  const mapTex = new THREE.DataTexture(map, N, N, THREE.RGBAFormat, THREE.HalfFloatType)
  const shadeTex = new THREE.DataTexture(shade, N, N, THREE.RedFormat)
  for (const t of [mapTex, shadeTex]) {
    t.minFilter = t.magFilter = THREE.LinearFilter
    t.unpackAlignment = 1
    t.needsUpdate = true
  }
  return { mapTex, shadeTex }
}

// Closest spot to (tx, tz) that sits well inside the wanted class.
function anchor(name, tx, tz) {
  let best = null, bestD = Infinity
  for (let x = -8; x <= 8; x += 0.35) for (let z = -5; z <= 5; z += 0.35) {
    const d = Math.hypot(x - tx, z - tz)
    if (d >= bestD) continue
    const inside = [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].every(([a, b]) => klass(ground(x + a, z + b)) === name)
    if (inside) { best = [x, z]; bestD = d }
  }
  return best && { name, x: best[0], z: best[1], h: Math.max(0, ground(...best)[0]) }
}

/* ---------- shaders ---------- */

const common = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap, uShade;
  uniform float uTime, uLabel, uRise, uOnyx, uCloud, uPix, uTile, uHex, uEdge, uLens, uFade, uMask;
  uniform vec2 uPtr;
  const float SIZE = ${SIZE.toFixed(1)};
  const float CELL = 3.25;
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 toUv(vec2 p){ return p / SIZE + .5; }
  vec2 hexCell(vec2 p){
    const vec2 s = vec2(1., 1.7320508) * .62;
    vec2 a = (floor(p / s) + .5) * s, b = (floor(p / s + .5)) * s;
    return distance(p, a) < distance(p, b) ? a : b;
  }
  float tileLift(vec2 p){
    float r = hash(floor(p / CELL) + 7.);
    return uTile * (r * 1.7 + .18 * sin(uTime * .9 + r * 30.));
  }
  float heightAt(vec2 p){
    float h = max(texture2D(uMap, toUv(p)).r, 0.);
    if (uHex > .01) {
      vec4 m = texture2D(uMap, toUv(hexCell(p)));
      h = mix(h, .15 + max(m.r, 0.) * .55 + m.a * .7 + m.b * 1.2, uHex);
    }
    return h;
  }
  float radialFade(vec2 p){ return 1. - smoothstep(8.5, 12.6, length(p)); }
`

const landVert = /* glsl */ `
  ${common}
  varying vec2 vP;
  void main(){
    vP = position.xz;
    vec3 p = position;
    p.y = heightAt(vP) * uRise + tileLift(vP);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }
`

const landFrag = /* glsl */ `
  ${common}
  varying vec2 vP;
  const vec3 SUN = vec3(${SUN.toArray().map((v) => v.toFixed(4)).join(',')});
  const vec3 GOLD = vec3(1., .79, .31);

  float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  float fbm(vec2 p){
    float s = 0., a = .5;
    for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; }
    return s;
  }
  float iso(float v, float at, float w){ return 1. - smoothstep(0., w, abs(v - at) / max(fwidth(v), 1e-5)); }

  // Raw image in the brand palette: sapphire water, gold farmland, graphite land.
  vec3 raw(vec2 p, vec4 m, float slope){
    float d = fbm(p * 5.), f = fbm(p * 22.);
    float wet = clamp(m.g + (d - .5) * .7, 0., 1.);
    vec3 c = mix(vec3(.47, .45, .42), vec3(.21, .22, .235), smoothstep(.18, .5, wet));
    c = mix(c, vec3(.075, .08, .092), smoothstep(.5, .85, wet));
    c *= .72 + f * .6;

    // centre-pivot irrigated fields
    vec2 g = p * 4.4, id = floor(g), q = fract(g) - .5;
    float r = hash(id), a = atan(q.y, q.x);
    vec3 crop = mix(vec3(.88, .64, .24), vec3(.66, .61, .52), step(.62, r));
    crop = mix(crop, vec3(.42, .29, .10), step(.86, r));
    crop *= .85 + .2 * step(.5, fract(a / 6.2832 * floor(2. + r * 3.) + r));
    vec3 soil = mix(vec3(.37, .35, .32), vec3(.20, .205, .215), smoothstep(.42, .62, d)) * (.7 + .55 * f);
    float disc = 1. - smoothstep(.43, .46, length(q));
    c = mix(c, mix(soil, crop * (.85 + .3 * f), disc * step(.3, r)), smoothstep(.45, .55, m.a));

    vec3 rock = mix(vec3(.30, .33, .37), vec3(.62, .63, .64), f);
    c = mix(c, rock, max(smoothstep(.75, 1.25, m.r + d * .4), smoothstep(.28, .55, slope) * .8));
    c = mix(c, vec3(.93, .96, 1.), smoothstep(1.75, 2.1, m.r + d * .7) * (1. - smoothstep(.5, .8, slope)));

    vec2 s = abs(fract(p / .16) - .5);
    vec3 town = mix(vec3(.36, .46, .50), vec3(.70, .78, .80), hash(floor(p / .16)));
    town = mix(town, vec3(.20, .25, .28), smoothstep(.36, .42, max(s.x, s.y)));
    c = mix(c, town, smoothstep(.4, .55, m.b));

    vec3 sea = mix(vec3(.07, .23, .54), vec3(.008, .045, .17), smoothstep(0., .13, -m.r + d * .03));
    return mix(sea, c, smoothstep(-.002, .004, m.r));
  }

  vec3 classes(vec4 m){
    if (m.r < 0.) return vec3(.04, .16, .41);
    if (m.b > .5) return vec3(.90, .94, .96);
    if (m.a > .5) return vec3(.95, .69, .24);
    if (m.r > ${ROCK.toFixed(2)}) return vec3(.56, .58, .61);
    return vec3(.19, .20, .22);
  }

  void main(){
    vec2 p = vP;
    vec2 edge = abs(fract(p / CELL) - .5) * CELL;
    if (uTile > .02 && max(edge.x, edge.y) > CELL * .5 - .1 * uTile) discard;

    if (uPix > .5) { // a model sharpening as it trains
      float res = exp2(floor(mod(uTime * .9, 6.)));
      p = (floor(p * res) + .5) / res;
    }
    vec4 m = texture2D(uMap, toUv(p));
    float e = .055;
    float hx = max(texture2D(uMap, toUv(p + vec2(e, 0.))).r, 0.) - max(texture2D(uMap, toUv(p - vec2(e, 0.))).r, 0.);
    float hz = max(texture2D(uMap, toUv(p + vec2(0., e))).r, 0.) - max(texture2D(uMap, toUv(p - vec2(0., e))).r, 0.);
    vec3 n = normalize(vec3(-hx, 2. * e, -hz));
    float shadow = texture2D(uShade, toUv(p)).r;
    float light = .3 + 1.15 * max(dot(n, SUN), 0.) * mix(.25, 1., shadow);

    vec3 photo = uOnyx > .995 || uHex > .995 ? vec3(0.) : raw(p, m, 1. - n.y) * light * 1.12;
    vec3 col = photo;

    float lines = max(iso(m.r, 0., 1.5), step(0., m.r) * max(iso(m.b, .5, 1.5), step(m.b, .5) * max(iso(m.a, .5, 1.5), step(m.a, .5) * iso(m.r, ${ROCK.toFixed(2)}, 1.5))));
    vec3 labeled = mix(photo, classes(m) * (.35 + .65 * light), uMask);
    labeled = mix(labeled, vec3(1.), lines * (.35 + .6 * uMask));

    float scan = mix(-13.5, 13.5, uLabel);
    col = mix(col, labeled, step(vP.x, scan));
    col += GOLD * exp(-abs(vP.x - scan) * 5.) * .6 * step(.01, uLabel) * step(uLabel, .99);

    vec3 review = vec3(dot(photo, vec3(.35))) * .55;
    review = mix(review, classes(m), .16) + mix(GOLD, vec3(1.), .2) * lines;
    col = mix(col, review, uEdge);

    // onyx: banded black stone, gold on every contour
    if (uOnyx > .005) {
    float f = max(m.r, 0.) * 11. + fbm(p * .5) * .35;
    float fw = max(fwidth(f), 1e-4), near = abs(fract(f - .5) - .5) / fw;
    float major = 1. - step(.5, mod(floor(f + .5), 4.));
    float contour = (1. - smoothstep(.4, 1.5 + major * .8, near)) * (1. - smoothstep(.35, .9, fw));
    vec3 stone = vec3(.045, .05, .06) * (.4 + 1.6 * hash(vec2(floor(f + .5), 3.))) * (.5 + light * 1.3);
    stone += vec3(.5, .55, .62) * pow(max(dot(n, normalize(SUN + vec3(0., .5, .8))), 0.), 24.) * .22;
    vec3 onyx = m.r < 0. ? vec3(.006, .022, .062) + GOLD * iso(m.r, 0., 1.6) * .8 : stone + GOLD * contour * (.38 + .62 * major);
    float front = uOnyx * 15. - length(vP);
    col = mix(col, onyx, smoothstep(0., .5, front));
    col += GOLD * exp(-abs(front) * 3.5) * .55 * step(.01, uOnyx) * step(uOnyx, .97);
    }

    if (uHex > .01) {
      vec2 hc = hexCell(vP);
      vec4 hm = texture2D(uMap, toUv(hc));
      float v = clamp(.12 + hm.a * .35 + hm.b * .6 + max(hm.r, 0.) * .16 + .08 * sin(uTime * 1.3 + hash(hc) * 40.), 0., 1.);
      vec3 heat = mix(vec3(.02, .03, .055), vec3(.05, .19, .50), smoothstep(.1, .4, v));
      heat = mix(heat, GOLD, smoothstep(.4, .75, v));
      heat = mix(heat, vec3(1., .97, .9), smoothstep(.75, 1., v));
      vec2 hd = abs(vP - hc);
      float rim = max(hd.x, dot(hd, vec2(.5, .8660254)));
      heat *= 1. - .75 * smoothstep(.27, .305, rim);
      col = mix(col, heat, uHex);
    }

    float ld = length(vP - uPtr);
    col = mix(col, mix(labeled, col, step(vP.x, scan)), uLens * (1. - step(1.5, ld)));
    col += GOLD * uLens * (1. - smoothstep(0., 1.6, abs(ld - 1.5) / max(fwidth(ld), 1e-4)));

    if (uCloud > .01) {
      vec2 drift = vP * .34 + vec2(uTime * .012, uTime * .005);
      drift += fbm(drift * 2.) * .5;
      float cl = smoothstep(.55, .85, fbm(drift)) * uCloud;
      float cs = smoothstep(.55, .85, fbm(drift + vec2(.13, .12))) * uCloud;
      float hole = 1. - uLens * (1. - smoothstep(1.45, 1.5, ld));
      col *= 1. - cs * .45 * hole;
      col = mix(col, vec3(.95, .95, .97), cl * .85 * hole);
    }

    col *= radialFade(vP) * uFade;
    col += (hash(gl_FragCoord.xy * .01) - .5) / 255.;
    gl_FragColor = vec4(col, 1.);
  }
`

const townVert = /* glsl */ `
  ${common}
  varying vec3 vN, vL; varying vec2 vB;
  void main(){
    vN = normal; vL = position + vec3(0., .5, 0.);
    vec3 p = (instanceMatrix * vec4(position.x, 0., position.z, 1.)).xyz;
    vB = p.xz;
    vec2 lot = instanceMatrix[3].xz; // whole building follows its centre
    float tall = length(instanceMatrix[1].xyz);
    p.y = heightAt(lot) * uRise + tileLift(lot) + vL.y * tall * max(uRise, .001) * (1. - uHex);
    vL.y *= tall;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }
`
const townFrag = /* glsl */ `
  ${common}
  varying vec3 vN, vL; varying vec2 vB;
  void main(){
    if (uRise < .02 || uHex > .5 || uPix > .5) discard;
    float light = .35 + .75 * max(dot(vN, vec3(${SUN.toArray().map((v) => v.toFixed(4)).join(',')})), 0.);
    float floors = step(.5, fract(vL.y * 26.)) * (1. - step(.5, vN.y));
    vec3 col = mix(vec3(.50, .60, .64), vec3(.88, .93, .95), hash(floor(vB / .16))) * light * (1. - .28 * floors);
    float scan = mix(-13.5, 13.5, uLabel);
    col = mix(col, vec3(.90, .94, .96) * (.3 + light * .7), step(vB.x, scan) * uMask);
    col = mix(col, vec3(light * .3), uEdge);
    vec2 q = abs(vL.xz);
    float rim = step(.5, vN.y) * step(.4, max(q.x, q.y));
    vec3 gold = vec3(1., .79, .31);
    vec3 onyx = vec3(.03, .034, .04) * (1. + light) + gold * (rim * .9 + floors * .22);
    col = mix(col, onyx, step(length(vB), uOnyx * 15.));
    gl_FragColor = vec4(col * radialFade(vB) * uFade, 1.);
  }
`

/* ---------- choreography ---------- */

const D = Math.PI / 180
const base = { az: 0, pol: 0.02, r: 15.5, tx: 0, ty: 0, tz: 0, sx: 0, sy: 0, label: 0, mask: 0.8, rise: 0, onyx: 0, cloud: 0, pix: 0, tile: 0, hex: 0, edge: 0, lens: 0, fade: 1, space: 0, ex: 0 }
const shot = (o) => ({ ...base, ...o })

// One keyframe per `data-shot="flight"` section, blended by scroll.
const flight = [
  shot({ cloud: 1, r: 19, space: 1, ex: 0.2 }),
  shot({ cloud: 1, space: 0.55 }), // hold on the whole of India
  shot({ cloud: 1, lens: 1 }),
  shot({ r: 11.5, tx: 0.6, label: 1 }),
  shot({ az: -24 * D, pol: 58 * D, r: 12.5, tx: 0.2, ty: 0.4, label: 1, mask: 0.12, rise: 1 }),
  shot({ az: 26 * D, pol: 69 * D, r: 10.5, tx: 1, ty: 0.9, tz: -0.6, label: 1, rise: 1, onyx: 1 }),
]
const side = { az: 28 * D, pol: 52 * D, r: 19, tx: 0.6, ty: 0.3, rise: 1, sx: 0.23 }
const tech = [
  shot({ ...side, label: 1 }),
  shot({ ...side, onyx: 1, pol: 62 * D, r: 16 }),
  shot({ ...side, pix: 1, pol: 30 * D, rise: 0.6 }),
  shot({ ...side, tile: 1, az: 38 * D, r: 21 }),
  shot({ ...side, edge: 1, pol: 26 * D, r: 17 }),
  shot({ ...side, hex: 1, az: 20 * D, r: 18 }),
]
const join = shot({ az: -38 * D, pol: 73 * D, r: 10, tx: 1.5, ty: 1.1, rise: 1, onyx: 1 })

export function createScene(canvas, labelHost, getMode) {
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const small = matchMedia('(max-width: 800px)')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 120)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0)

  const { mapTex, shadeTex } = buildMaps()
  const uniforms = { uMap: { value: mapTex }, uShade: { value: shadeTex }, uTime: { value: 0 }, uPtr: { value: new THREE.Vector2(99, 99) } }
  const driven = { label: 'uLabel', mask: 'uMask', rise: 'uRise', onyx: 'uOnyx', cloud: 'uCloud', pix: 'uPix', tile: 'uTile', hex: 'uHex', edge: 'uEdge', lens: 'uLens', fade: 'uFade' }
  for (const u of Object.values(driven)) uniforms[u] = { value: 0 }

  const seg = small.matches ? 256 : 512
  const landGeo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg).rotateX(-Math.PI / 2)
  const land = new THREE.Mesh(landGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: landVert, fragmentShader: landFrag, side: THREE.DoubleSide }))
  land.frustumCulled = false
  scene.add(land)

  const lots = []
  for (let i = -28; i <= 28; i++) for (let j = -28; j <= 28; j++) {
    const x = (Math.round(CITY[0] / 0.16) + i + 0.5) * 0.16, z = (Math.round(CITY[1] / 0.16) + j + 0.5) * 0.16
    const g = ground(x, z)
    if (g[0] < 0.01 || g[2] < 0.55 || hash(i + 99, j) < 0.22) continue
    const core = Math.exp(-(Math.hypot(x - CITY[0], z - CITY[1]) ** 2) / 1.1)
    lots.push([x, z, 0.05 + hash(i, j + 55) * 0.12 + core * hash(i + 7, j) ** 2 * 1.1])
  }
  const town = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({ uniforms, vertexShader: townVert, fragmentShader: townFrag }), lots.length)
  const M = new THREE.Matrix4()
  lots.forEach(([x, z, h], i) => town.setMatrixAt(i, M.makeScale(0.115, h, 0.115).setPosition(x, 0, z)))
  town.frustumCulled = false
  scene.add(town)

  const tags = [anchor('Built-up', 3, 1.4), anchor('Water', 0.5, 4), anchor('Bare rock', 5, -2.6), anchor('Cropland', 3.9, -2.4), anchor('Vegetation', 0.4, -1.6)]
    .filter(Boolean)
    .map((a) => {
      const el = document.createElement('span')
      el.textContent = a.name
      labelHost.append(el)
      return { ...a, el }
    })

  const earth = createEarth(renderer, small.matches)
  const cur = { ...flight[0] }
  const ptr = { x: 0, y: 0, on: false }
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), v = new THREE.Vector3()
  const onPointer = (e) => {
    if (e.pointerType !== 'mouse') return
    ptr.x = (e.clientX / innerWidth) * 2 - 1
    ptr.y = 1 - (e.clientY / innerHeight) * 2
    ptr.on = true
  }
  addEventListener('pointermove', onPointer)

  let w = 0, h = 0, quality = 1
  const resize = () => {
    w = canvas.clientWidth; h = canvas.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75) * quality)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', resize)
  resize()

  // Section links leave for orbit, turn the globe, and come down at the destination.
  const LIFT = 0.55, LAND = 1.15, END = 2
  let trip = null
  const onLink = (e) => {
    const a = e.target.closest?.('a[href^="#"]')
    if (!a || a.matches('.skip') || still.matches || !earth.ready() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (trip && !trip.landed) { trip.hash = a.hash; return }
    trip = { hash: a.hash, t: 0, landed: false }
    document.documentElement.classList.add('in-orbit')
  }
  document.addEventListener('click', onLink)
  function touchDown() {
    const root = document.documentElement
    trip.landed = true
    root.style.scrollBehavior = 'auto'
    location.hash = trip.hash // keeps history and keyboard position like a normal link
    document.querySelector(trip.hash)?.scrollIntoView()
    root.style.scrollBehavior = ''
    root.classList.remove('in-orbit')
  }

  const hero = document.getElementById('home')
  let veil = 1
  const shots = [...document.querySelectorAll('[data-shot]')]
  function target() {
    const seen = shots.map((el) => ({ kind: el.dataset.shot, box: el.getBoundingClientRect() }))
    const live = seen.filter(({ box }) => box.bottom > 0 && box.top < h)
    if (!live.length) return null
    const last = live[live.length - 1].kind
    if (last === 'tech') return tech[getMode()]
    if (last === 'join') return join
    const mid = seen.filter((s) => s.kind === 'flight').map(({ box }) => box.top + box.height / 2 - h / 2)
    let i = mid.findIndex((m) => m > 0)
    if (i === 0) return flight[0]
    if (i < 0) return flight[flight.length - 1]
    const t = smooth(0.12, 0.88, -mid[i - 1] / (mid[i] - mid[i - 1]))
    const out = {}
    for (const k in base) out[k] = flight[i - 1][k] + (flight[i][k] - flight[i - 1][k]) * t
    return out
  }

  let prev = 0, clock = 0, slow = 0
  function frame(now) {
    // Weak GPU: trade resolution for smooth motion once frames keep missing ~50fps.
    slow = now - prev > 21 && now - prev < 200 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 25 && quality > 0.55) { quality *= 0.85; slow = 0; resize() }
    const dt = Math.min(0.05, (now - prev) / 1000)
    prev = now
    let orbit = 0
    if (trip) {
      trip.t += dt
      if (!trip.landed && trip.t >= LAND) touchDown()
      orbit = smooth(0, LIFT, trip.t) * (1 - smooth(LAND - 0.1, END, trip.t))
      earth.turn(1.5 * (smooth(0.1, END, trip.t) - smooth(0.1, END, trip.t - dt)))
      if (trip.t >= END) trip = null
    }
    const to = target() ?? (trip ? cur : null)
    if (!to) return // fully covered by opaque sections
    if (!still.matches) clock += dt
    const ease = still.matches ? 1 : 1 - Math.exp(-dt * Math.min(4, 1.2 + clock))
    for (const k in base) cur[k] += ((k === 'pix' ? Math.round(to[k]) : to[k]) - cur[k]) * ease
    for (const k in driven) uniforms[driven[k]].value = cur[k]
    if (!ptr.on || small.matches) uniforms.uLens.value = 0
    uniforms.uTime.value = still.matches ? 5.5 : clock

    const sway = still.matches ? 0 : cur.rise
    const az = cur.az + sway * (Math.sin(clock * 0.12) * 0.07 + ptr.x * 0.05)
    const pol = Math.max(0.02, cur.pol - sway * ptr.y * 0.03)
    const r = cur.r * Math.min(1, 1.85 / camera.aspect) * (small.matches && cur.rise > 0 ? 1 + 0.3 * cur.rise : 1)
    camera.position.set(cur.tx + r * Math.sin(pol) * Math.sin(az), cur.ty + r * Math.cos(pol), cur.tz + r * Math.sin(pol) * Math.cos(az))
    camera.lookAt(cur.tx, cur.ty, cur.tz)
    camera.setViewOffset(w, h, small.matches ? 0 : -cur.sx * w, small.matches ? cur.sx * h * 1.1 : 0, w, h)
    camera.updateMatrixWorld()

    const space = earth.failed() ? 0 : Math.max(cur.space, orbit)

    // The shade behind the headline lifts as the dive starts, so the Earth is seen clearly.
    const shade = earth.failed() ? 1 : +smooth(0.8, 1, space).toFixed(2)
    if (shade !== veil) hero.style.setProperty('--veil', (veil = shade))

    ray.setFromCamera(ptr, camera)
    if (ray.ray.intersectPlane(floor, hit)) uniforms.uPtr.value.set(hit.x, hit.z)

    const scan = -13.5 + 27 * cur.label
    for (const { el, x, z, h: gh } of tags) {
      v.set(x, gh * cur.rise, z).project(camera)
      el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`
      el.classList.toggle('on', x < scan && space < 0.05 && cur.onyx < 0.3 && cur.hex < 0.1 && cur.tile < 0.1 && cur.pix < 0.1)
    }
    if (space < DISSOLVE) renderer.render(scene, camera)
    if (space > 0.001) earth.render({ space, orbit, steer: !trip, shift: cur.ex * (1 - orbit), w, h, dt: still.matches ? 0 : dt })
  }
  renderer.setAnimationLoop(frame)

  return () => {
    renderer.setAnimationLoop(null)
    earth.dispose()
    document.removeEventListener('click', onLink)
    document.documentElement.classList.remove('in-orbit')
    hero.style.removeProperty('--veil')
    removeEventListener('pointermove', onPointer)
    removeEventListener('resize', resize)
    labelHost.replaceChildren()
    for (const o of [land, town]) { o.geometry.dispose(); o.material.dispose() }
    mapTex.dispose(); shadeTex.dispose(); renderer.dispose()
  }
}
