import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import dracoJs from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url'
import dracoWasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url'
import { orbit, position, meanAnomaly, sidereal } from './orbit.js'
import snapshot from './satellites.json'

// The dive ends here, over India, where a sharper photo covers PATCH degrees.
const DIVE = { lon: 76, lat: 21 }, PATCH = 28
// Below this value of `space` the orbital view dissolves into the terrain.
export const DISSOLVE = 0.14

const LAPSE = 90 // seconds of real motion shown per second

// Orbital view built from NASA photography: Blue Marble (day), Black Marble (night) and the MODIS cloud map.
const vert = /* glsl */ `
  varying vec2 vUv; varying vec3 vN, vW;
  void main(){
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`
const surface = /* glsl */ `
  uniform sampler2D uDay, uNight, uClouds, uPatch;
  uniform float uPatchOn, uClear;
  uniform vec3 uSun; uniform float uAlpha, uReady, uDrift;
  varying vec2 vUv; varying vec3 vN, vW;
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
    float sun = dot(n, uSun), day = smoothstep(-.12, .28, sun);
    vec3 ground = texture2D(uDay, vUv).rgb;
    vec2 pp = (vec2(vUv.x * 360. - 180., vUv.y * 180. - 90.) - vec2(${DIVE.lon.toFixed(1)}, ${DIVE.lat.toFixed(1)})) / ${PATCH.toFixed(1)} + .5;
    vec2 pe = smoothstep(0., .1, min(pp, 1. - pp));
    ground = mix(ground, texture2D(uPatch, pp).rgb, pe.x * pe.y * uPatchOn);
    vec2 cuv = vec2(vUv.x + uDrift, vUv.y);
    float cloud = smoothstep(.06, .95, texture2D(uClouds, cuv).r) * uClear;
    float under = smoothstep(.06, .95, texture2D(uClouds, cuv + vec2(-.0016, .0012)).r) * uClear;

    float sea = smoothstep(.0, .10, ground.b - ground.r) * (1. - smoothstep(.25, .5, ground.r));
    float glint = pow(max(dot(n, normalize(uSun + v)), 0.), 60.) * sea * (1. - cloud);
    vec3 lit = pow(ground, vec3(.92)) * (1.25 + .45 * (1. - uClear)) * (1. - under * .5);
    lit = mix(lit, vec3(.97, .98, 1.), cloud * .92) * (.06 + 1.08 * max(sun, 0.));
    lit += vec3(1., .86, .66) * glint * .55;
    lit *= mix(vec3(1.25, .78, .55), vec3(1.), smoothstep(0., .35, sun)); // low sun reddens the terminator

    vec3 lights = texture2D(uNight, vUv).rgb;
    vec3 dark = pow(lights, vec3(1.5)) * vec3(1.9, 1.5, 1.05) * (1. - cloud * .75) + vec3(.004, .007, .014);
    vec3 col = mix(dark, lit, day);

    float rim = pow(1. - max(dot(n, v), 0.), 3.2);
    col += vec3(.24, .52, 1.) * rim * (.05 + 1.05 * smoothstep(-.2, .5, sun));
    gl_FragColor = vec4(col * uReady, uAlpha);
  }
`
const halo = /* glsl */ `
  uniform vec3 uSun; uniform float uAlpha;
  varying vec3 vN, vW;
  void main(){
    // Distance of this view ray from the globe's centre gives the height of the air it crosses.
    vec3 d = normalize(vW - cameraPosition);
    float air = clamp((length(cross(cameraPosition, d)) - 1.) / .09, 0., 1.);
    float sun = smoothstep(-.35, .7, dot(normalize(vW), uSun));
    gl_FragColor = vec4(vec3(.26, .55, 1.) * pow(1. - air, 3.5) * sun * .95 * uAlpha, 1.);
  }
`

export function createEarth(renderer, small) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 60)
  const u = {
    uDay: { value: null }, uNight: { value: null }, uClouds: { value: null }, uPatch: { value: null },
    uPatchOn: { value: 0 }, uClear: { value: 1 },
    uSun: { value: new THREE.Vector3(0.74, 0.2, 0.64).normalize() },
    uAlpha: { value: 1 }, uReady: { value: 0 }, uDrift: { value: 0 },
  }

  // Opaque-to-clear black layer so space can dissolve over the terrain underneath.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform float uAlpha; void main(){ gl_FragColor = vec4(0., 0., 0., uAlpha); }',
  }))
  sky.frustumCulled = false
  sky.renderOrder = -2

  const pts = [], tone = []
  for (let i = 0; i < 2600; i++) {
    const z = Math.random() * 2 - 1, a = Math.random() * 6.2832, s = Math.sqrt(1 - z * z), b = 0.25 + Math.random() ** 4 * 0.75
    pts.push(s * Math.cos(a) * 40, z * 40, s * Math.sin(a) * 40)
    tone.push(b, b, b * (0.9 + Math.random() * 0.2))
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  starGeo.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3))
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }))
  stars.renderOrder = -1

  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: surface, transparent: true }))
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 64), new THREE.ShaderMaterial({
    uniforms: u, vertexShader: vert, fragmentShader: halo, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }))
  const RAD = Math.PI / 180
  const tilt = new THREE.Group()
  tilt.add(globe)
  let yaw = (-90 - 62) * RAD, aim = 0 // open over the Arabian Sea: Europe, Africa and India in view
  scene.add(sky, stars, tilt, air)

  // Real satellites: each point is a catalogued spacecraft at its computed position, starting from this moment.
  const sats = snapshot.map(orbit)
  const uOrbits = { value: 0 }, uDot = { value: 1 }
  const inertial = new THREE.Group() // stays fixed to the stars while the globe turns beneath it
  tilt.add(inertial)
  const spots = new THREE.BufferAttribute(new Float32Array(sats.length * 3), 3).setUsage(THREE.DynamicDrawUsage)
  const TRACKED = sats.filter((_, i) => i % 38 === 5) // a few also draw their orbit
  const MODELLED = sats.filter((_, i) => i % 12 === 3) // shown as spacecraft instead of a point
  const fleetGeo = new THREE.BufferGeometry().setAttribute('position', spots)
  fleetGeo.setAttribute('size', new THREE.Float32BufferAttribute(sats.map((o) => (MODELLED.includes(o) ? 0 : TRACKED.includes(o) ? 32 : 13)), 1))
  const fleet = new THREE.Points(fleetGeo, new THREE.ShaderMaterial({
    uniforms: { uOrbits, uDot }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float size; uniform float uDot; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size * uDot; }',
    fragmentShader: 'uniform float uOrbits; void main(){ float d = length(gl_PointCoord - .5) * 2.; float glow = smoothstep(.26, .14, d) + .4 * pow(max(1. - d, 0.), 3.); gl_FragColor = vec4(mix(vec3(1., .79, .31), vec3(1., .97, .9), step(d, .22)) * glow * uOrbits, 1.); }',
  }))
  const STEPS = 256, now = Date.now()
  const wakes = TRACKED.map((o) => {
    const path = [], turn = []
    for (let i = 0; i <= STEPS; i++) { turn.push(i / STEPS); position(o, now, path, i * 3, (i / STEPS) * Math.PI * 2) }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(path, 3))
    geo.setAttribute('turn', new THREE.Float32BufferAttribute(turn, 1))
    const line = new THREE.Line(geo, new THREE.ShaderMaterial({
      uniforms: { uOrbits, uPhase: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float turn; varying float vT; void main(){ vT = turn; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uPhase, uOrbits; varying float vT; void main(){ gl_FragColor = vec4(vec3(1., .79, .31) * (.16 + 1.4 * exp(-fract(uPhase - vT) * 6.)) * uOrbits, 1.); }',
    }))
    return line
  })
  for (const o of [fleet, ...wakes]) { o.frustumCulled = false; o.renderOrder = 2; inertial.add(o) }

  // NASA's own spacecraft models: a few pass close to the camera, others ride real orbits.
  renderer.toneMapping = THREE.ACESFilmicToneMapping // only affects lit materials, not the shaders above
  renderer.shadowMap.enabled = true
  const sunlight = new THREE.DirectionalLight(0xfff1dc, 5.5)
  sunlight.castShadow = true // one tight shadow box around the closest craft
  sunlight.shadow.mapSize.set(1024, 1024)
  sunlight.shadow.bias = -0.0006
  Object.assign(sunlight.shadow.camera, { left: -0.24, right: 0.24, top: 0.24, bottom: -0.24, near: 0.1, far: 2 })
  const room = new THREE.PMREMGenerator(renderer)
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.32
  room.dispose()
  scene.add(sunlight, sunlight.target, new THREE.HemisphereLight(0x05070a, 0x3d6ea8, 0.7)) // blue light reflected up from the ocean

  function finish(m) {
    m.transparent = m.depthWrite = m.forceSinglePass = true // drawn after the globe, one draw per double-sided part
    if (/panel/.test(m.name)) { m.color.set(0x16225e); m.metalness = 0.55; m.roughness = 0.28 }
    else if (/foil/.test(m.name)) { m.metalness = 0.95; m.roughness = 0.34; m.envMapIntensity = 2.6 }
    else if (/^Palette/.test(m.name)) { m.metalness = 0.4; m.roughness = 0.42 }
    else if (/^hbl/.test(m.name)) { m.metalness = 0.55; m.roughness = 0.38 }
  }

  // [x, y] offsets in landscape and portrait (null: not shown), distance ahead of the opening camera.
  const CLOSE = [
    { file: 'a', size: 0.36, back: 1.3, at: [-0.4, 0.2], tall: [0.1, 0.11], turn: [0.5, 0.7, 1.15], sway: 0.22, shadow: true },
    { file: 'b', size: 0.17, back: 1.75, at: [0.3, 0.36], tall: [0.12, -0.2], turn: [0.7, -0.5, 0.35], sway: -0.35 },
    { file: 'c', size: 0.17, back: 1.55, at: [0.24, 0.0], tall: null, turn: [0.4, -0.6, 0.15], sway: 0.25 },
    { file: 'd', size: 0.17, back: 2, at: [-0.98, 0.4], tall: null, turn: [0.5, 0.6, 0.7], sway: 0.25 },
  ]
  const FLEET = ['c', 'e', 'b', 'a']
  const craft = [], riders = []
  const Mt = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), here = new THREE.Vector3(), centre = new THREE.Vector3(), zoom = new THREE.Vector3()

  async function launch() {
    const draco = new DRACOLoader().setDecoderPath({ js: dracoJs, wasm: dracoWasm })
    const gltf = new GLTFLoader().setDRACOLoader(draco)
    const add = async (file) => {
      const model = (await gltf.loadAsync(`${import.meta.env.BASE_URL}earth/craft/${file}.glb`)).scene
      const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3())
      const unit = new THREE.Group() // centred, longest side 1
      model.position.sub(box.getCenter(new THREE.Vector3()))
      unit.add(model)
      unit.scale.setScalar(1 / Math.max(size.x, size.y, size.z))
      unit.updateMatrixWorld(true)
      const parts = []
      model.traverse((o) => { if (o.isMesh) { [o.material].flat().forEach(finish); o.renderOrder = 3; parts.push(o) } })

      const slot = FLEET.indexOf(file)
      const crew = MODELLED.filter((_, i) => i % FLEET.length === slot)
      for (const part of slot < 0 ? [] : parts) {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, crew.length)
        mesh.frustumCulled = false
        mesh.renderOrder = 3
        riders.push({ mesh, crew, base: part.matrixWorld.clone() })
        await renderer.compileAsync(mesh, camera, scene)
        inertial.add(mesh)
      }
      const p = CLOSE.find((q) => q.file === file)
      if (!p) return
      if (p.shadow) for (const o of parts) o.castShadow = o.receiveShadow = true
      const body = new THREE.Group()
      body.add(unit)
      body.scale.setScalar(p.size)
      body.rotation.set(...p.turn)
      await renderer.compileAsync(body, camera, scene)
      scene.add(body)
      craft.push({ ...p, body, age: 0 })
    }
    const done = await Promise.allSettled(['a', 'b', 'c', 'd', 'e'].map(add))
    for (const d of done) if (d.reason) console.warn('A spacecraft model is unavailable.', d.reason)
    draco.dispose()
  }

  let elapsed = 0
  let failed = false, loaded = false, patched = false
  const loader = new THREE.TextureLoader()
  const big = !small && renderer.capabilities.maxTextureSize >= 6144
  const files = { uDay: big ? 'day-6k' : 'day-4k', uNight: 'night', uClouds: 'clouds' }
  const load = async (key, name) => {
    const t = await loader.loadAsync(`${import.meta.env.BASE_URL}earth/${name}.webp`)
    if (key !== 'uPatch') t.wrapS = THREE.RepeatWrapping
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    await t.image.decode()
    u[key].value = t
    renderer.initTexture(t)
  }
  Promise.all(Object.entries(files).map(([k, v]) => load(k, v))).then(() => {
    loaded = true
    launch()
    load('uPatch', small ? 'dive-1k' : 'dive-3k').then(() => { patched = true }, () => {}) // without it the dive is only softer
  }, (e) => { failed = true; console.warn('Earth imagery unavailable, starting at the terrain.', e) })

  return {
    ready: () => loaded,
    failed: () => failed,
    turn: (a) => { yaw -= a },
    render({ space, orbit, steer, shift, w, h, dt }) {
      yaw += dt * LAPSE * 7.2921e-5
      // While diving, bring the landing site under the camera and part the clouds.
      const dive = 1 - THREE.MathUtils.smoothstep(space, 0.56, 0.97)
      aim += ((steer ? dive : 0) - aim) * (dt ? 1 - Math.exp(-dt * 6) : 1)
      const off = (-90 - DIVE.lon) * RAD - yaw
      globe.rotation.y = yaw + aim * Math.atan2(Math.sin(off), Math.cos(off))
      tilt.rotation.x = 0.36 + aim * (DIVE.lat * RAD - 0.36)
      u.uClear.value = 1 - aim
      if (patched) u.uPatchOn.value = Math.min(1, u.uPatchOn.value + (dt || 1))
      u.uDrift.value -= dt * 0.0002
      if (loaded) u.uReady.value = dt ? Math.min(1, u.uReady.value + dt / 1.2) : 1
      const clear = space >= DISSOLVE, alpha = Math.min(1, space / DISSOLVE)
      u.uAlpha.value = alpha * alpha * (3 - 2 * alpha)
      stars.material.opacity = u.uAlpha.value
      elapsed += dt
      const time = now + elapsed * 1000 * LAPSE
      sats.forEach((o, i) => position(o, time, spots.array, i * 3))
      spots.needsUpdate = true
      wakes.forEach((l, i) => { l.material.uniforms.uPhase.value = (meanAnomaly(TRACKED[i], time) / (Math.PI * 2)) % 1 })
      inertial.rotation.y = globe.rotation.y - sidereal(time)
      uDot.value = renderer.getPixelRatio()
      uOrbits.value = u.uReady.value * THREE.MathUtils.smoothstep(space, 0.55, 0.95)
      const portrait = Math.max(1, 0.78 * (h / w))
      for (const { mesh, crew, base } of riders) {
        mesh.visible = uOrbits.value > 0.01
        crew.forEach((o, i) => { // each keeps its instruments facing the ground
          here.fromArray(position(o, time))
          Mt.lookAt(here, centre, up).setPosition(here).scale(zoom.setScalar(0.075 * uOrbits.value)).multiply(base)
          mesh.setMatrixAt(i, Mt)
        })
        mesh.instanceMatrix.needsUpdate = true
      }
      for (const c of craft) {
        c.age += dt
        const spot = w > h ? c.at : c.tall
        const near = THREE.MathUtils.smoothstep(space, 0.6, 0.85)
        c.body.visible = !!spot && near > 0
        c.body.scale.setScalar(c.size * Math.max(near, 1e-3))
        if (!spot) continue
        const [x, y] = spot
        c.body.position.set(x + Math.sin(c.age * 0.11) * 0.05, y + Math.sin(c.age * 0.17) * 0.02, 1.2 + 2.05 * portrait - c.back)
        c.body.rotation.y = c.turn[1] + Math.sin(c.age * 0.2) * c.sway
        if (c.shadow) {
          sunlight.target.position.copy(c.body.position)
          sunlight.position.copy(c.body.position).add(u.uSun.value)
        }
      }
      camera.position.z = 1.2 + (2.05 * portrait + 0.9 * orbit) * space * space
      camera.aspect = w / h
      camera.setViewOffset(w, h, w > h ? -shift * w : 0, w > h ? 0 : shift * h * 0.7, w, h)
      renderer.autoClear = clear
      if (!clear) renderer.clearDepth()
      renderer.render(scene, camera)
      renderer.autoClear = true
    },
    dispose() {
      for (const o of [sky, stars, globe, air, fleet, ...wakes]) { o.geometry.dispose(); o.material.dispose() }
      for (const { body } of craft) body.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [o.material].flat().forEach((m) => m.dispose()) } })
      scene.environment.dispose()
      for (const key of [...Object.keys(files), 'uPatch']) u[key].value?.dispose()
    },
  }
}
