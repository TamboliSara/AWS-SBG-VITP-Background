/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/

import { useEffect, useRef } from 'react'
import { Renderer, Camera, Geometry, Program, Mesh, Sphere, Texture } from 'ogl'
import { useReducedMotion } from '../hooks/useReducedMotion'
import {
  spaceCamera,
  CELL_SIZE,
  STAR_DEPTH,
  CHAPTER_SPACING,
  PLANET_HORIZON,
} from '../utils/spaceCamera'
import { galaxyFragment, meteorFragment } from './space/skyShaders'
import './Particles.css'

// Deterministic integer hash -> [0, 1)
function seeded(seed) {
  let t = (seed + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const STAR_VERTEX = /* glsl */ `
  attribute vec3 position;
  attribute vec3 color;
  attribute float size;
  attribute float twinklePhase;
  attribute float energy;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uDpr;
  uniform float uTime;
  uniform float uStarDepth;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vEnergy;
  varying float vDepthFade;

  void main() {
    vColor = color;
    vEnergy = energy;
    vTwinkle = 0.62 + 0.38 * sin(uTime * (1.1 + fract(twinklePhase) * 2.2) + twinklePhase * 6.2831);

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 8.0);

    // Smoothly fade near and far cell boundaries so stars never pop
    float nearFade = smoothstep(25.0, 160.0, dist);
    float farFade = 1.0 - smoothstep(uStarDepth - 520.0, uStarDepth, dist);
    vDepthFade = nearFade * farFade;

    float px = (1.1 + size * 0.085) * (1.0 + energy * 1.65) * uDpr * sqrt(1500.0 / dist);
    px *= 1.0 + 1.45 * smoothstep(35.,39.,size) * smoothstep(.89,1.,vTwinkle);
    gl_PointSize = clamp(px, 1.4 * uDpr, 14.0 * uDpr);
    gl_Position = projectionMatrix * mvPos;
  }
`

const STAR_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vEnergy;
  varying float vDepthFade;

  void main() {
    if (vDepthFade <= 0.005) discard;
    vec2 uv = gl_PointCoord.xy - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = 1.0 - smoothstep(0.02, 0.37, d);
    // Rare subtle 4-point diffraction glint
    float glintGate = smoothstep(0.84, 1.0, vTwinkle + vEnergy * 0.6);
    float horiz = exp(-abs(uv.y) * 30.0) * exp(-abs(uv.x) * 6.5);
    float vert = exp(-abs(uv.x) * 30.0) * exp(-abs(uv.y) * 6.5);
    float flare = (horiz + vert) * glintGate * 0.65;

    float alpha = clamp((core + flare) * (0.42 + 0.58 * vTwinkle + vEnergy * 0.3) * vDepthFade, 0.0, 1.0);
    vec3 col = mix(vColor, vec3(0.97, 0.98, 1.0), clamp(core * 0.4 + vEnergy * 0.55 + flare * 0.5, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`

const NEBULA_VERTEX = /* glsl */ `
  attribute vec3 position;
  attribute vec2 uv;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const NEBULA_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uSeed;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 centered = vUv - vec2(0.5);
    float radial = 1.0 - smoothstep(0.08, 0.5, length(centered));
    if (radial <= 0.001) discard;

    float n = fbm(vUv * 3.1 + vec2(uSeed, uTime * 0.022));
    float veins = fbm(vUv * 11.0 + vec2(n * 4.0, uSeed));
    float density = smoothstep(0.32, 0.80, n) * radial * (.3 + veins * veins * 2.8);
    vec3 col = mix(uColorA, uColorB, n);
    gl_FragColor = vec4(col, density * uOpacity);
  }
`

const TRAIL_VERTEX = /* glsl */ `
  attribute vec3 position;
  attribute float alpha;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;

  varying float vAlpha;

  void main() {
    vAlpha = alpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const TRAIL_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    gl_FragColor = vec4(uColor, vAlpha);
  }
`

const PLANET_VERTEX = /* glsl */ `
  attribute vec3 position;
  attribute vec3 normal;
  attribute vec2 uv;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform mat3 normalMatrix;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`

const PLANET_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform float uUseFallback;
  uniform float uPlanetType;
  uniform float uTime;
  uniform vec3 uAtmosphereColor;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  vec3 fallbackColor(vec2 uv) {
    if (uPlanetType < 0.5) {
      float n = vnoise(uv * vec2(8.0, 4.0));
      return mix(vec3(0.04, 0.24, 0.52), vec3(0.18, 0.52, 0.28), smoothstep(0.48, 0.55, n));
    }
    if (uPlanetType < 1.5) {
      float b = sin(uv.y * 28.0 + vnoise(uv * 8.0) * 1.5) * 0.5 + 0.5;
      return mix(vec3(0.68, 0.38, 0.22), vec3(0.92, 0.80, 0.64), b);
    }
    if (uPlanetType < 2.5) {
      return mix(vec3(0.45, 0.18, 0.12), vec3(0.82, 0.38, 0.22), vnoise(uv * vec2(9.0, 5.0)));
    }
    return mix(vec3(0.25, 0.45, 0.72), vec3(0.65, 0.72, 0.82), vnoise(uv * vec2(7.0, 4.0)));
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vViewDir);
    float ndotv = max(dot(n, v), 0.0);

    float rimAlpha = smoothstep(0.0, 0.075, ndotv);
    if (rimAlpha < 0.01) discard;

    vec2 wrappedUv = vec2(fract(vUv.x), clamp(vUv.y, 0.002, 0.998));
    vec3 texColor = uUseFallback > 0.5
      ? fallbackColor(wrappedUv)
      : texture2D(uMap, wrappedUv).rgb;

    if ((uPlanetType < 0.5 || (uPlanetType > 4.5 && uPlanetType < 5.5)) && uUseFallback < 0.5) {
      float cloud = vnoise(vec2(wrappedUv.x * 11.0 + uTime * 0.018, wrappedUv.y * 5.5));
      texColor = mix(texColor, vec3(0.95, 0.98, 1.0), smoothstep(0.60, 0.85, cloud) * 0.24);
    }

    vec3 lightDir = normalize(vec3(0.75, 0.38, 0.52));
    float diffuse = max(dot(n, lightDir), 0.0);
    float lighting = 0.24 + 0.86 * diffuse;
    float fresnel = pow(1.0 - ndotv, 3.2);

    vec3 finalColor = texColor * lighting + uAtmosphereColor * fresnel * 0.38;
    gl_FragColor = vec4(finalColor, rimAlpha);
  }
`

const PLANET_CYCLE = [
  { id: 'earth', type: 0, url: '/textures/earth.webp', atmo: [0.22, 0.68, 0.98], radius: 135, speed: 0.11 },
  { id: 'jupiter', type: 1, url: '/textures/jupiter.webp', atmo: [0.95, 0.64, 0.32], radius: 165, speed: 0.16 },
  { id: 'mars', type: 2, url: '/textures/mars.webp', atmo: [0.92, 0.36, 0.24], radius: 120, speed: 0.09 },
  { id: 'saturn', type: 3, url: '/textures/saturn.webp', atmo: [0.88, 0.78, 0.56], radius: 150, speed: 0.13 },
  { id: 'neptune', type: 4, url: '/textures/neptune.webp', atmo: [0.28, 0.56, 0.98], radius: 130, speed: 0.12 },
  { id: 'venus', type: 5, url: '/textures/venus.webp', atmo: [0.95, 0.76, 0.44], radius: 126, speed: 0.07 },
  { id: 'uranus', type: 6, url: '/textures/uranus.webp', atmo: [0.56, 0.88, 0.92], radius: 128, speed: 0.10 },
  { id: 'mercury', type: 7, url: '/textures/mercury.webp', atmo: [0.65, 0.65, 0.68], radius: 105, speed: 0.06 },
]

const PLACEMENTS = [
  { x: 0.36, y: 0.28 },
  { x: -0.38, y: -0.24 },
  { x: 0.42, y: -0.05 },
  { x: -0.36, y: 0.26 },
  { x: 0.34, y: -0.26 },
  { x: -0.42, y: 0.04 },
]

const MAX_WARP_TRAILS = 140

export default function Particles({
  interactive = true,
  skyOnly = false,
  phase = 'hub',
  destination = null,
  flightRef = null,
  className = '',
}) {
  const containerRef = useRef(null)
  const reduced = useReducedMotion()

  // Keep latest hub props in refs so phase transitions never recreate the WebGL context
  const hubStateRef = useRef({ phase, destination, flightRef })
  useEffect(() => {
    hubStateRef.current = { phase, destination, flightRef }
  }, [phase, destination, flightRef])

  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof window === 'undefined') return undefined

    const isMobile = window.innerWidth < 768
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2)

    let renderer
    try {
      renderer = new Renderer({
        dpr,
        alpha: false,
        antialias: true,
        depth: true,
      })
    } catch (err) {
      console.warn('[Particles] WebGL initialization failed; falling back to dark sky.', err)
      if (!interactive || skyOnly) return undefined
      // Without the render loop, move straight to the requested chapter.
      const followTarget = () => {
        if (spaceCamera.z === spaceCamera.targetZ) return
        spaceCamera.z = spaceCamera.targetZ
        spaceCamera.notify()
      }
      followTarget()
      return spaceCamera.subscribe(followTarget)
    }

    const gl = renderer.gl
    gl.clearColor(0.008, 0.012, 0.032, 1)
    gl.enable(gl.DEPTH_TEST)
    container.appendChild(gl.canvas)

    const camera = new Camera(gl, { fov: 50, near: 10, far: STAR_DEPTH + 2600 })

    // ── 1. Spatial Cell Starfield (700-unit cells, 2800-unit visible depth) ──
    const starsPerCell = isMobile ? 640 : 1350
    const cellCount = Math.ceil(STAR_DEPTH / CELL_SIZE) + 1
    const totalStars = starsPerCell * cellCount

    const starBaseX = new Float32Array(totalStars)
    const starBaseY = new Float32Array(totalStars)
    const starBaseZ = new Float32Array(totalStars)
    const starPos = new Float32Array(totalStars * 3)
    const starColors = new Float32Array(totalStars * 3)
    const starSizes = new Float32Array(totalStars)
    const starTwinkle = new Float32Array(totalStars)
    const starEnergy = new Float32Array(totalStars)

    // Cool white #F8FAFC primary, subtle #38BDF8 cyan, rare #FBBF24 AWS amber
    const starPalette = [
      [0.97, 0.98, 1.0],
      [0.97, 0.98, 1.0],
      [0.97, 0.98, 1.0],
      [0.22, 0.74, 0.97],
      [0.98, 0.75, 0.14],
    ]

    const populatedCells = new Map()

    const fillCell = (slot, cellIndex) => {
      if (populatedCells.get(slot) === cellIndex) return
      populatedCells.set(slot, cellIndex)
      for (const key of ['color', 'size', 'twinklePhase']) {
        starGeometry.attributes[key].needsUpdate = true
      }
      const offset = slot * starsPerCell
      for (let i = 0; i < starsPerCell; i++) {
        const s = cellIndex * 9973 + i * 131
        const r1 = seeded(s)
        const r2 = seeded(s + 1)
        const r3 = seeded(s + 2)
        const r4 = seeded(s + 3)
        const r5 = seeded(s + 4)

        const idx = offset + i
        starBaseX[idx] = (r1 - 0.5) * 2600
        starBaseY[idx] = (r2 - 0.5) * 1650
        starBaseZ[idx] = cellIndex * CELL_SIZE + r3 * CELL_SIZE
        starPos[idx * 3] = starBaseX[idx]
        starPos[idx * 3 + 1] = starBaseY[idx]
        starPos[idx * 3 + 2] = -starBaseZ[idx]

        const c = r4 > 0.92 ? starPalette[4] : r4 > 0.74 ? starPalette[3] : starPalette[0]
        starColors[idx * 3] = c[0]
        starColors[idx * 3 + 1] = c[1]
        starColors[idx * 3 + 2] = c[2]

        starSizes[idx] = 7 + Math.pow(r5, 2.3) * 32
        starTwinkle[idx] = seeded(s + 5) * 10
        starEnergy[idx] = 0
      }
    }

    const starGeometry = new Geometry(gl, {
      position: { size: 3, data: starPos },
      color: { size: 3, data: starColors },
      size: { size: 1, data: starSizes },
      twinklePhase: { size: 1, data: starTwinkle },
      energy: { size: 1, data: starEnergy },
    })

    const starProgram = new Program(gl, {
      vertex: STAR_VERTEX,
      fragment: STAR_FRAGMENT,
      uniforms: { uDpr: { value: dpr }, uTime: { value: 0 }, uStarDepth: { value: STAR_DEPTH } },
      transparent: true,
      depthTest: true,
      depthWrite: false,
    })

    const starMesh = new Mesh(gl, { mode: gl.POINTS, frustumCulled: false, geometry: starGeometry, program: starProgram })

    // ── 2. Layered Translucent Nebulae (Cyan #38BDF8 & Violet #A78BFA sparingly) ──
    const nebulaQuad = new Geometry(gl, {
      position: {
        size: 3,
        data: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]),
      },
      uv: {
        size: 2,
        data: new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]),
      },
    })

    const nebulaSpecs = [
      { seed: 1.4, colorA: [0.04, 0.24, 0.48], colorB: [0.22, 0.74, 0.97], opacity: 0.23, x: -520, y: 210, z: -1350, scale: 1250 },
      { seed: 4.8, colorA: [0.16, 0.10, 0.36], colorB: [0.65, 0.55, 0.98], opacity: 0.22, x: 480, y: -190, z: -2050, scale: 1450 },
    ]

    const nebulae = nebulaSpecs.map((spec) => {
      const program = new Program(gl, {
        vertex: NEBULA_VERTEX,
        fragment: NEBULA_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: spec.seed },
          uColorA: { value: spec.colorA },
          uColorB: { value: spec.colorB },
          uOpacity: { value: spec.opacity },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
      const mesh = new Mesh(gl, { geometry: nebulaQuad, program })
      mesh.scale.set(spec.scale, spec.scale * 0.72, 1)
      return { spec, program, mesh }
    })

    // Distant objects share the nebula quad and the existing depth buffer.
    const luminousQuad = (fragment, uniforms, depthTest = false) => {
      const program = new Program(gl, {
        vertex: NEBULA_VERTEX, fragment, uniforms,
        transparent: true, depthTest, depthWrite: false,
      })
      program.setBlendFunc(gl.ONE, gl.ONE)
      return new Mesh(gl, { geometry: nebulaQuad, program })
    }
    const galaxies = [-1, 1].map(side => luminousQuad(galaxyFragment, {
      uTime: { value: 0 }, uSeed: { value: side }, uOpacity: { value: 0 },
    }))
    const meteorMesh = luminousQuad(meteorFragment, {
      uAge: { value: 0 }, uSpread: { value: 0 },
    }, true)

    const warpPos = new Float32Array(MAX_WARP_TRAILS * 2 * 3)
    const warpAlpha = new Float32Array(MAX_WARP_TRAILS * 2)
    const warpGeo = new Geometry(gl, {
      position: { size: 3, data: warpPos },
      alpha: { size: 1, data: warpAlpha },
    })
    const warpProg = new Program(gl, {
      vertex: TRAIL_VERTEX,
      fragment: TRAIL_FRAGMENT,
      uniforms: { uColor: { value: [0.22, 0.74, 0.97] } },
      transparent: true,
      depthTest: true,
      depthWrite: false,
    })
    const warpMesh = new Mesh(gl, { mode: gl.LINES, frustumCulled: false, geometry: warpGeo, program: warpProg })

    let activeMeteor = null
    let wave = null
    let nextMeteorAt = performance.now() + 3200 + Math.random() * 3000

    // ── 4. Optional Internal Planets (skipped completely when skyOnly === true) ──
    let disposed = false
    let sphereGeo = null
    let planets = []

    if (!skyOnly) {
      sphereGeo = new Sphere(gl, { radius: 1, widthSegments: 64, heightSegments: 48 })
      planets = PLANET_CYCLE.map((def) => {
        const texture = new Texture(gl, {
          generateMipmaps: true,
          minFilter: gl.LINEAR_MIPMAP_LINEAR,
          magFilter: gl.LINEAR,
          wrapS: gl.REPEAT,
          wrapT: gl.CLAMP_TO_EDGE,
        })

        const program = new Program(gl, {
          vertex: PLANET_VERTEX,
          fragment: PLANET_FRAGMENT,
          uniforms: {
            uMap: { value: texture },
            uUseFallback: { value: 0 },
            uPlanetType: { value: def.type },
            uTime: { value: 0 },
            uAtmosphereColor: { value: def.atmo },
          },
          transparent: true,
          depthTest: true,
          depthWrite: true,
        })

        const mesh = new Mesh(gl, { geometry: sphereGeo, program })
        mesh.scale.set(def.radius, def.radius, def.radius)

        const state = { def, texture, program, mesh, ready: false, img: null }
        const img = new Image()
        img.decoding = 'async'
        img.onload = () => {
          if (disposed) return
          texture.image = img
          state.ready = true
          invalidate()
        }
        img.onerror = () => {
          if (disposed) return
          console.warn(`[Particles] Failed to load planet texture ${def.url}; using procedural fallback.`)
          program.uniforms.uUseFallback.value = 1
          state.ready = true
          invalidate()
        }
        img.src = def.url
        state.img = img
        return state
      })
    }

    // ── Viewport, Pointer & Input Controls ──
    let width = window.innerWidth
    let height = window.innerHeight
    let aspect = width / Math.max(height, 1)
    const pointer = { active: false, ndcX: 0, ndcY: 0, px: 0, py: 0 }
    const camAim = { x: 0, y: 0 }
    let rafId = 0
    let isHidden = document.hidden
    const invalidate = () => {
      if (!disposed && !isHidden && !rafId) rafId = requestAnimationFrame(renderFrame)
    }

    const resize = () => {
      width = container.clientWidth || window.innerWidth
      height = container.clientHeight || window.innerHeight
      aspect = width / Math.max(height, 1)
      renderer.setSize(width, height)
      camera.perspective({ aspect })
      invalidate()
    }
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('orientationchange', resize, { passive: true })

    const updatePointer = (clientX, clientY) => {
      pointer.px = clientX
      pointer.py = clientY
      pointer.ndcX = (clientX / Math.max(width, 1)) * 2 - 1
      pointer.ndcY = -((clientY / Math.max(height, 1)) * 2 - 1)
      pointer.active = true
    }

    const clearPointer = () => { pointer.active = false }

    const onPointerMove = (e) => {
      if (interactive && !spaceCamera.panelOpen && hubStateRef.current.phase === 'hub') {
        updatePointer(e.clientX, e.clientY)
      }
    }
    const onTap = (e) => {
      if (!interactive || reduced || spaceCamera.panelOpen || hubStateRef.current.phase !== 'hub' ||
          e.target.closest('button,a,input,textarea,select,[role="button"],[data-planet]')) return
      wave = { x: e.clientX, y: e.clientY, age: 0 }
    }
    window.addEventListener('click', onTap, { passive: true })

    const isHubControlled = () => {
      const h = hubStateRef.current
      return Boolean(h.flightRef) || h.phase !== 'hub'
    }

    const onWheel = (e) => {
      if (!interactive || e.ctrlKey || spaceCamera.panelOpen || isHubControlled()) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1
      spaceCamera.nudge(e.deltaY * unit * 1.35)
    }

    let touchState = null
    const onTouchStart = (e) => {
      if (!interactive || spaceCamera.panelOpen || e.touches.length !== 1) return
      const t = e.touches[0]
      touchState = { id: t.identifier, x: t.clientX, y: t.clientY, lastY: t.clientY, axis: null }
      updatePointer(t.clientX, t.clientY)
    }

    const onTouchMove = (e) => {
      if (!interactive || spaceCamera.panelOpen || !touchState || e.touches.length !== 1) return
      const t = e.touches[0]
      if (t.identifier !== touchState.id) return
      updatePointer(t.clientX, t.clientY)

      if (isHubControlled()) return

      const dx = t.clientX - touchState.x
      const dy = t.clientY - touchState.y
      if (!touchState.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 7) {
        touchState.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      }

      if (touchState.axis === 'y') {
        if (e.cancelable) e.preventDefault()
        const stepY = touchState.lastY - t.clientY
        spaceCamera.nudge(stepY * 3.2)
      } else if (touchState.axis === 'x') {
        if (e.cancelable) e.preventDefault()
      }
      touchState.lastY = t.clientY
    }

    const clearTouch = () => {
      touchState = null
      pointer.active = false
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', clearPointer, { passive: true })
    window.addEventListener('blur', clearPointer, { passive: true })
    if (interactive) {
      window.addEventListener('wheel', onWheel, { passive: false })
      window.addEventListener('touchstart', onTouchStart, { passive: true })
      window.addEventListener('touchmove', onTouchMove, { passive: false })
      window.addEventListener('touchend', clearTouch, { passive: true })
      window.addEventListener('touchcancel', clearTouch, { passive: true })
    }

    let lastTime = performance.now()
    let skyZ = spaceCamera.z
    let slowFrames = 0
    let elapsed = 0

    const onVisibility = () => {
      isHidden = document.hidden
      if (isHidden) {
        clearPointer()
      } else {
        lastTime = performance.now()
        invalidate()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    const renderFrame = (now) => {
      rafId = 0
      if (disposed || isHidden) return

      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      if (!reduced) elapsed += dt
      const tSec = elapsed
      if (renderer.dpr > 1) {
        slowFrames = dt > .032 ? slowFrames + 1 : Math.max(0, slowFrames - 1)
        if (slowFrames > 40) {
          renderer.dpr = Math.max(1, renderer.dpr - .25)
          starProgram.uniforms.uDpr.value = renderer.dpr
          renderer.setSize(width, height)
          slowFrames = 0
        }
      }

      const { phase: curPhase, flightRef: curFlightRef } = hubStateRef.current
      const hubManaged = Boolean(curFlightRef) || curPhase !== 'hub'

      // 1. Camera Progression (Standalone vs Hub-Controlled)
      let activeSpeed = 0
      let streakFactor = 0

      if (hubManaged) {
        const flight = curFlightRef?.current || { progress: 0, speed: 0 }
        if (curPhase === 'landed') {
          activeSpeed = 0
          streakFactor = 0
        } else if (curPhase === 'landing') {
          const easeToStop = 1 - Math.min(1, Math.max(0, flight.progress || 0))
          activeSpeed = (flight.speed || 0) * easeToStop
          streakFactor = Math.abs(activeSpeed) * easeToStop
        } else if (curPhase === 'takeoff' || curPhase === 'exit') {
          activeSpeed = flight.speed || 0
          streakFactor = Math.abs(activeSpeed)
        } else {
          // 'hub' phase with flightRef
          activeSpeed = spaceCamera.panelOpen ? 0 : (flight.speed ?? 18)
          streakFactor = 0
        }
        if (!reduced) skyZ += activeSpeed * dt
      } else {
        if (interactive && !reduced && !spaceCamera.panelOpen) {
          spaceCamera.targetZ += 24 * dt
        }
        const prevZ = spaceCamera.z
        const camEase = reduced ? 1 : 1 - Math.exp(-dt * 5.2)
        spaceCamera.z += (spaceCamera.targetZ - spaceCamera.z) * camEase
        spaceCamera.velocity = (spaceCamera.z - prevZ) / Math.max(dt, 0.001)
        skyZ = spaceCamera.z
        activeSpeed = spaceCamera.velocity
        streakFactor = Math.abs(spaceCamera.velocity)
        spaceCamera.notify()
      }

      if (spaceCamera.panelOpen || curPhase !== 'hub') {
        wave = null
        clearPointer()
      }
      if (wave && (wave.age += dt) > 1.1) wave = null
      const allowRepulsion =
        !reduced &&
        !spaceCamera.panelOpen &&
        curPhase === 'hub' &&
        pointer.active

      const targetAimX = allowRepulsion && !isMobile ? pointer.ndcX * 36 : 0
      const targetAimY = allowRepulsion && !isMobile ? pointer.ndcY * 24 : 0
      camAim.x += (targetAimX - camAim.x) * (1 - Math.exp(-dt * 4))
      camAim.y += (targetAimY - camAim.y) * (1 - Math.exp(-dt * 4))

      const camX = Math.sin(skyZ * 0.00055) * 80 + camAim.x
      const camY = Math.cos(skyZ * 0.00042) * 48 + camAim.y
      const camZ = -skyZ
      camera.position.set(camX, camY, camZ)
      camera.lookAt([camX * 0.7, camY * 0.7, camZ - 900])

      // 2. Populate Spatial Cells & Star Repulsion
      const baseCell = Math.floor(skyZ / CELL_SIZE)
      for (let c = 0; c < cellCount; c++) {
        const cellIndex = baseCell + c
        const slot = ((cellIndex % cellCount) + cellCount) % cellCount
        fillCell(slot, cellIndex)
      }

      const shortDim = Math.min(width, height)
      const repelRadiusPx = shortDim * (isMobile ? 0.25 : 0.20)
      const maxRepelPx = isMobile ? 76 : 126
      const tanHalfFov = Math.tan((50 * Math.PI) / 360)

      let trailIdx = 0
      const showTrails = streakFactor > 140 && !reduced
      const spring = reduced ? 1 : 1 - Math.exp(-dt * 12)

      for (let i = 0; i < totalStars; i++) {
        const i3 = i * 3
        const bz = -starBaseZ[i]
        const relZ = camZ - bz
        let tx = starBaseX[i]
        let ty = starBaseY[i]
        let tEnergy = 0

        if ((allowRepulsion || wave) && relZ > 60 && relZ < STAR_DEPTH * 0.92) {
          const halfHWorld = relZ * tanHalfFov
          const halfWWorld = halfHWorld * aspect
          const sx = ((tx - camX) / halfWWorld) * (width * 0.5) + width * 0.5
          const sy = (-(ty - camY) / halfHWorld) * (height * 0.5) + height * 0.5

          const dx = sx - pointer.px
          const dy = sy - pointer.py
          const distPx = Math.hypot(dx, dy)

          const depthFactor = 1 - relZ / STAR_DEPTH
          const pxToWorld = (halfHWorld * 2) / Math.max(height, 1)
          if (wave) {
            const wx = sx - wave.x
            const wy = sy - wave.y
            const radius = Math.max(1, Math.hypot(wx, wy))
            const delta = (radius / shortDim - wave.age * .66) / .072
            const pulse = Math.exp(-delta * delta) * (1 - wave.age / 1.1)
            const push = pulse * maxRepelPx * depthFactor * pxToWorld / radius
            tx += wx * push
            ty -= wy * push
            tEnergy = pulse * 2
          }
          if (allowRepulsion && distPx < repelRadiusPx && distPx > 0.5) {
            const falloff = Math.pow(1 - distPx / repelRadiusPx, 1.5)
            const pushPx = falloff * maxRepelPx * depthFactor
            tx += (dx / distPx) * pushPx * pxToWorld
            ty -= (dy / distPx) * pushPx * pxToWorld
            tEnergy = Math.max(tEnergy, falloff * 1.65)
          }
        }

        starPos[i3] += (tx - starPos[i3]) * spring
        starPos[i3 + 1] += (ty - starPos[i3 + 1]) * spring
        starPos[i3 + 2] = bz
        starEnergy[i] += (tEnergy - starEnergy[i]) * spring

        if (showTrails && trailIdx < MAX_WARP_TRAILS && relZ > 80 && relZ < 1100 && Math.abs(tx - camX) < relZ * tanHalfFov * aspect && Math.abs(ty - camY) < relZ * tanHalfFov) {
          const w6 = trailIdx * 6
          const w2 = trailIdx * 2
          const len = Math.min(95, streakFactor * 0.05)
          warpPos[w6] = starPos[i3]
          warpPos[w6 + 1] = starPos[i3 + 1]
          warpPos[w6 + 2] = bz
          warpPos[w6 + 3] = starPos[i3]
          warpPos[w6 + 4] = starPos[i3 + 1]
          warpPos[w6 + 5] = bz - len * Math.sign(activeSpeed)
          const a = Math.min(0.45, (streakFactor - 140) / 1200)
          warpAlpha[w2] = a
          warpAlpha[w2 + 1] = 0.02
          trailIdx++
        }
      }

      for (let i = trailIdx; i < MAX_WARP_TRAILS; i++) {
        warpAlpha[i * 2] = 0
        warpAlpha[i * 2 + 1] = 0
      }

      starGeometry.attributes.position.needsUpdate = true
      starGeometry.attributes.energy.needsUpdate = true
      starProgram.uniforms.uTime.value = tSec
      warpGeo.attributes.position.needsUpdate = true
      warpGeo.attributes.alpha.needsUpdate = true

      // Define meteor paths in viewport fractions so they cross portrait screens too.
      if (!reduced && !activeMeteor && now >= nextMeteorAt && !showTrails) {
        activeMeteor = {
          direction: Math.random() > .5 ? 1 : -1,
          start: .25 + Math.random() * .55,
          duration: .8 + Math.random() * .55,
          age: 0,
        }
        meteorMesh.program.uniforms.uSpread.value = Math.random() * 6
        nextMeteorAt = now + 4800 + Math.random() * 5200
      }
      if (activeMeteor) {
        const m = activeMeteor
        m.age += dt / m.duration
        const h = 900 * tanHalfFov
        const dx = m.direction * Math.min(1.55 * aspect, 1.75)
        const dy = -.65 - .22 * Math.abs(dx)
        const length = h * Math.min(.48, aspect * .75)
        meteorMesh.rotation.z = Math.atan2(dy, dx)
        meteorMesh.scale.set(length, length * .36, 1)
        meteorMesh.position.set(camX + dx * (m.age - .5) * h, camY + (m.start + dy * m.age) * h, camZ - 900)
        meteorMesh.program.uniforms.uAge.value = m.age
        if (m.age >= 1) activeMeteor = null
      }

      renderer.setDepthMask(true)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

      nebulae.forEach((n, idx) => {
        const driftX = reduced ? 0 : Math.sin(tSec * 0.07 + idx * 2.1) * 85
        const driftY = reduced ? 0 : Math.cos(tSec * 0.055 + idx * 1.7) * 60
        n.mesh.position.set(camX * 0.85 + n.spec.x + driftX, camY * 0.85 + n.spec.y + driftY, camZ + n.spec.z)
        n.mesh.rotation.z = reduced ? 0 : tSec * 0.01 * (idx % 2 === 0 ? 1 : -1)
        n.program.uniforms.uTime.value = tSec
        renderer.render({ scene: n.mesh, camera, clear: false })
      })

      // Two staggered, inclined galaxies drift through the outer field.
      // Swap to the next seeded orientation only while fully out of view.
      galaxies.forEach((mesh, index) => {
        const sector = skyZ / 6700 + .48 + index * .18
        const cycle = Math.floor(sector)
        const progress = sector - cycle
        const side = index ? 1 : -1
        const seed = seeded(cycle * 41 + index * 113)
        const h = 3300 * tanHalfFov
        const radius = Math.min(h, h * aspect) * (index ? .29 : .47) * (.7 + progress * .7)
        const x = side * (.64 + .11 * (progress - .5))
        const y = -side * (.55 + .13 * Math.sin(progress * 5 + seed))
        mesh.position.set(camX * .6 + x * h * aspect, camY * .6 + y * h, camZ - 3300)
        mesh.scale.set(radius, radius * (.26 + .32 * seed), 1)
        mesh.rotation.z = side * (.26 + seed * .52)
        const uniforms = mesh.program.uniforms
        uniforms.uTime.value = tSec
        uniforms.uSeed.value = seed * 12
        uniforms.uOpacity.value = Math.min(1, progress * 5, (1 - progress) * 5) * (index ? .46 : .72)
        renderer.render({ scene: mesh, camera, clear: false })
      })

      if (!skyOnly && planets.length > 0) {
        const encounterIndex = Math.round((skyZ + 450) / CHAPTER_SPACING)
        const planetWorldZ = -(encounterIndex * CHAPTER_SPACING + 950)
        const distToPlanet = camZ - planetWorldZ

        if (distToPlanet > 120 && distToPlanet < PLANET_HORIZON) {
          const cycleIdx = (((encounterIndex - 2) % planets.length) + planets.length) % planets.length
          const p = planets[cycleIdx]
          if (p.ready) {
            const place = PLACEMENTS[((encounterIndex % PLACEMENTS.length) + PLACEMENTS.length) % PLACEMENTS.length]
            const spreadX = isMobile ? 220 : 520
            const spreadY = isMobile ? 200 : 280
            p.mesh.position.set(place.x * spreadX, place.y * spreadY, planetWorldZ)
            p.mesh.rotation.y = reduced ? 0.6 : tSec * p.def.speed
            p.mesh.rotation.x = 0.12 + (cycleIdx % 3) * 0.06
            p.program.uniforms.uTime.value = tSec
            renderer.render({ scene: p.mesh, camera, clear: false })
          }
        }
      }

      renderer.render({ scene: starMesh, camera, clear: false })
      renderer.render({ scene: warpMesh, camera, clear: false })
      if (activeMeteor) renderer.render({ scene: meteorMesh, camera, clear: false })

      if (!reduced) {
        rafId = requestAnimationFrame(renderFrame)
      }
    }

    const unsubscribe = reduced && interactive ? spaceCamera.subscribe(() => {
      if (spaceCamera.z !== spaceCamera.targetZ && !isHubControlled()) invalidate()
    }) : null
    resize()

    return () => {
      disposed = true
      unsubscribe?.()
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('orientationchange', resize)
      window.removeEventListener('click', onTap)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', clearPointer)
      window.removeEventListener('blur', clearPointer)
      if (interactive) {
        window.removeEventListener('wheel', onWheel)
        window.removeEventListener('touchstart', onTouchStart)
        window.removeEventListener('touchmove', onTouchMove)
        window.removeEventListener('touchend', clearTouch)
        window.removeEventListener('touchcancel', clearTouch)
      }
      document.removeEventListener('visibilitychange', onVisibility)

      planets.forEach((p) => {
        if (p.img) {
          p.img.onload = null
          p.img.onerror = null
        }
        p.program.remove()
      })
      if (sphereGeo) sphereGeo.remove()
      nebulae.forEach((n) => n.program.remove())
      nebulaQuad.remove()
      starGeometry.remove()
      starProgram.remove()
      galaxies.forEach(mesh => mesh.program.remove())
      meteorMesh.program.remove()
      warpGeo.remove()
      warpProg.remove()

      if (gl.canvas && container.contains(gl.canvas)) {
        container.removeChild(gl.canvas)
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [interactive, skyOnly, reduced])

  return <div ref={containerRef} className={`particles-container ${className}`} />
}
