/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/

import { useEffect, useRef } from 'react'
import { Renderer, Camera, Geometry, Program, Mesh } from 'ogl'
import { createStation } from './space/station'
import { makePlanet } from './space/planet'
import { CELL_SIZE, STAR_DEPTH } from '../utils/spaceCamera'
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

const MAX_WARP_TRAILS = 140

const profiles = [
  { name: 'low', count: 260, fps: 24, cap: 0.75, clouds: 1, galaxies: 1 },
  { name: 'medium', count: 490, fps: 30, cap: 1, clouds: 1, galaxies: 2 },
  { name: 'high', count: 640, fps: 60, cap: 1.5, clouds: 2, galaxies: 2 },
  { name: 'ultra', count: 1350, fps: 60, cap: 2, clouds: 2, galaxies: 2 },
]

function createStars(gl, starsPerCell, dpr) {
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
    [0.7, 0.85, 1.0],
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

      const c = r4 > 0.92 ? starPalette[4] : r4 > 0.74 ? starPalette[3] : starPalette[Math.floor(r4 * 4)]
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

  const starMesh = new Mesh(gl, {
    mode: gl.POINTS,
    frustumCulled: false,
    geometry: starGeometry,
    program: starProgram,
  })
  return {
    starBaseX,
    starBaseY,
    starBaseZ,
    starPos,
    starEnergy,
    fillCell,
    totalStars,
    cellCount,
    starGeometry,
    starProgram,
    starMesh,
  }
}

export default function Particles({ flight: flightRef, target, root }) {
  const containerRef = useRef(null)
  useEffect(() => {
    const flight = flightRef.current
    const container = containerRef.current
    const host = root.current
    const canvas = document.createElement('canvas')
    let renderer
    try {
      if (
        !canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false }) &&
        !canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false })
      ) {
        host.classList.add('fallback')
        return
      }
      renderer = new Renderer({ canvas, dpr: 1, alpha: false, antialias: false })
      if (!renderer.gl) throw new Error('WebGL unavailable')
    } catch {
      host.classList.add('fallback')
      return
    }
    const gl = renderer.gl
    gl.clearColor(0.008, 0.012, 0.032, 1)
    container.appendChild(canvas)
    const camera = new Camera(gl, { fov: 50, near: 10, far: 5500 })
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
      {
        seed: 1.4,
        colorA: [0.04, 0.24, 0.48],
        colorB: [0.22, 0.74, 0.97],
        opacity: 0.23,
        x: -520,
        y: 210,
        z: -1350,
        scale: 1250,
      },
      {
        seed: 4.8,
        colorA: [0.16, 0.1, 0.36],
        colorB: [0.65, 0.55, 0.98],
        opacity: 0.22,
        x: 480,
        y: -190,
        z: -2050,
        scale: 1450,
      },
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
        vertex: NEBULA_VERTEX,
        fragment,
        uniforms,
        transparent: true,
        depthTest,
        depthWrite: false,
      })
      program.setBlendFunc(gl.ONE, gl.ONE)
      return new Mesh(gl, { geometry: nebulaQuad, program })
    }
    const galaxies = [-1, 1].map((side) =>
      luminousQuad(galaxyFragment, {
        uTime: { value: 0 },
        uSeed: { value: side },
        uOpacity: { value: 0 },
      }),
    )
    const meteorMesh = luminousQuad(
      meteorFragment,
      {
        uAge: { value: 0 },
        uLength: { value: 1 },
        uBrightness: { value: 1 },
      },
      true,
    )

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
    const warpMesh = new Mesh(gl, {
      mode: gl.LINES,
      frustumCulled: false,
      geometry: warpGeo,
      program: warpProg,
    })

    let activeMeteor = null
    let wave = null

    // Frame deadlines count actual draws, including skipped animation frames.
    let level = innerWidth < 600 || navigator.hardwareConcurrency <= 4 ? 0 : 1
    let profile = profiles[level]
    let stars = createStars(gl, profile.count, 1)
    let width,
      height,
      aspect,
      isMobile,
      rafId = 0,
      disposed = false
    let lastTime = 0,
      lastZ = flight.z,
      elapsed = 0,
      drift = 0
    let windowStart = 0,
      samples = 0,
      cooldown = 0,
      due = 0,
      lastPhase
    let nextMeteorAt = 5 + Math.random() * 11
    const pointer = { active: false, ndcX: 0, ndcY: 0, px: 0, py: 0 }
    const camAim = { x: 0, y: 0 }
    const wake = () => {
      if (!disposed && !document.hidden && !flight.paused && !rafId)
        rafId = requestAnimationFrame(renderFrame)
    }
    let station
    const planet = makePlanet(gl, nebulaQuad, flight, target, wake)
    const resize = () => {
      width = container.clientWidth || innerWidth
      height = container.clientHeight || innerHeight
      aspect = width / height
      isMobile = width < 768 || matchMedia('(pointer:coarse)').matches
      renderer.dpr = Math.min(devicePixelRatio, profile.cap, Math.sqrt(3000000 / (width * height)))
      renderer.setSize(width, height)
      stars.starProgram.uniforms.uDpr.value = renderer.dpr
      camera.perspective({ aspect })
      canvas.dataset.quality = profile.name
      wake()
    }
    function adjust(now) {
      if (now < cooldown || flight.phase !== 'HUB' || flight.reduced) {
        windowStart = samples = 0
        return
      }
      if (!windowStart) windowStart = now
      else samples++
      if (now - windowStart < 3500) return
      const fps = (samples * 1000) / (now - windowStart)
      canvas.dataset.fps = fps.toFixed(1)
      windowStart = samples = 0
      const next = fps < profile.fps * 0.77 ? level - 1 : fps >= profile.fps * 0.96 ? level + 1 : level
      if (!profiles[next] || next === level) return
      level = next
      profile = profiles[level]
      stars.starGeometry.remove()
      stars.starProgram.remove()
      stars = createStars(gl, profile.count, renderer.dpr)
      cooldown = now + 10000
      resize()
    }
    const events = new AbortController()
    const options = { signal: events.signal, passive: true }
    const clearPointer = () => {
      pointer.active = false
    }
    window.addEventListener(
      'pointermove',
      (e) => {
        pointer.px = e.clientX
        pointer.py = e.clientY
        pointer.ndcX = (e.clientX / width) * 2 - 1
        pointer.ndcY = 1 - (e.clientY / height) * 2
        pointer.active = true
      },
      options,
    )
    window.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerType !== 'mouse') clearPointer()
      },
      options,
    )
    window.addEventListener('pointerleave', clearPointer, options)
    window.addEventListener('pointercancel', clearPointer, options)
    window.addEventListener(
      'click',
      (e) => {
        if (
          flight.phase !== 'HUB' ||
          flight.paused ||
          flight.reduced ||
          e.target.closest('button,a,input,textarea,select,dialog,.surface,[role="button"]')
        )
          return
        wave = { x: e.clientX, y: e.clientY, age: 0 }
      },
      options,
    )
    document.addEventListener(
      'visibilitychange',
      () => {
        lastTime = windowStart = samples = 0
        if (document.hidden) {
          cancelAnimationFrame(rafId)
          rafId = 0
        } else wake()
      },
      options,
    )
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        disposed = true
        host.classList.add('fallback')
        canvas.hidden = true
        canvas.style.display = 'none'
      },
      options,
    )
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    observer.observe(target.current)
    flight.wake = wake
    resize()

    function renderFrame(now) {
      rafId = 0
      if (disposed || document.hidden || flight.paused) {
        windowStart = samples = 0
        return
      }
      const { reduced, phase, zoom } = flight
      if (phase !== lastPhase) {
        lastPhase = phase
        due = now
      }
      const landed = phase === 'LANDED'
      if (!reduced) wake()
      if (!reduced && now < due - 2) return
      const interval = 1000 / (landed ? 12 : profile.fps)
      due = Math.max(now - interval * 0.75, due) + interval
      const dt = Math.min(0.12, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now
      adjust(now)
      if (!reduced) {
        elapsed += dt
        if (!landed) drift += dt * 13
      }
      const tSec = elapsed
      const skyZ = flight.z + drift + zoom * 750
      const activeSpeed = (skyZ - lastZ) / dt
      lastZ = skyZ
      const streakFactor = landed ? 0 : Math.abs(activeSpeed)
      const {
        starBaseX,
        starBaseY,
        starBaseZ,
        starPos,
        starEnergy,
        fillCell,
        totalStars,
        cellCount,
        starGeometry,
        starProgram,
        starMesh,
      } = stars
      if (phase !== 'HUB' && phase !== 'TRAVEL') {
        wave = null
        if (!flight.world.station) clearPointer()
      }
      if (wave && (wave.age += dt) > 1.1) wave = null
      const allowRepulsion = !reduced && pointer.active && (phase === 'HUB' || phase === 'TRAVEL')
      const targetAimX = allowRepulsion && !isMobile ? pointer.ndcX * 36 : 0
      const targetAimY = allowRepulsion && !isMobile ? pointer.ndcY * 24 : 0
      camAim.x += (targetAimX - camAim.x) * (1 - Math.exp(-dt * 4))
      camAim.y += (targetAimY - camAim.y) * (1 - Math.exp(-dt * 4))

      const camX = Math.sin(skyZ * 0.00055) * 80 + camAim.x
      const camY = Math.cos(skyZ * 0.00042) * 48 + camAim.y
      const camZ = -skyZ
      camera.position.set(camX, camY, camZ)

      // 2. Populate Spatial Cells & Star Repulsion
      const baseCell = Math.floor(skyZ / CELL_SIZE)
      for (let c = 0; c < cellCount; c++) {
        const cellIndex = baseCell + c
        const slot = ((cellIndex % cellCount) + cellCount) % cellCount
        fillCell(slot, cellIndex)
      }

      const shortDim = Math.min(width, height)
      const repelRadiusPx = shortDim * (isMobile ? 0.25 : 0.2)
      const maxRepelPx = isMobile ? 76 : 126
      const tanHalfFov = Math.tan((50 * Math.PI) / 360)

      let trailIdx = 0
      const showTrails = streakFactor > 140 && !reduced
      const spring = reduced ? 1 : 1 - Math.exp(-dt * 12)

      for (let i = 0; i < totalStars; i++) {
        const i3 = i * 3
        const bz = -starBaseZ[i]
        const relZ = camZ - bz
        if (relZ <= 0 || relZ > STAR_DEPTH) continue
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
            const delta = (radius / shortDim - wave.age * 0.66) / 0.072
            const pulse = Math.exp(-delta * delta) * (1 - wave.age / 1.1)
            const push = (pulse * maxRepelPx * depthFactor * pxToWorld) / radius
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

        if (
          showTrails &&
          trailIdx < MAX_WARP_TRAILS &&
          relZ > 80 &&
          relZ < 1100 &&
          Math.abs(tx - camX) < relZ * tanHalfFov * aspect &&
          Math.abs(ty - camY) < relZ * tanHalfFov
        ) {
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

      if (!reduced && !activeMeteor && elapsed >= nextMeteorAt && !showTrails) {
        const angle = (0.24 + Math.random() * 0.92) * (Math.random() < 0.9 ? -1 : 1)
        const speed = Math.min(width, height) * (0.45 + Math.random() * 0.55)
        activeMeteor = {
          age: 0,
          duration: 0.55 + Math.random() * 0.75,
          x: width * (Math.random() - 0.5) * 0.66,
          y: height * (Math.random() - 0.38) * 0.72,
          dx: Math.cos(angle) * (Math.random() < 0.5 ? -1 : 1),
          dy: Math.sin(angle),
          speed,
          length: isMobile ? 35 + 60 * Math.random() : 60 + 120 * Math.random(),
        }
        meteorMesh.program.uniforms.uBrightness.value = 0.6 + 0.55 * Math.random()
        nextMeteorAt = elapsed + 5 + 11 * Math.random()
      }
      if (activeMeteor) {
        const m = activeMeteor
        m.age += dt / m.duration
        const unit = (1800 * tanHalfFov) / height
        const shift = (m.age - 0.5) * m.speed - m.length * 0.5
        meteorMesh.rotation.z = Math.atan2(m.dy, m.dx)
        meteorMesh.scale.set((m.length + 8) * 0.5 * unit, 5 * unit, 1)
        meteorMesh.position.set(
          camX + (m.x + m.dx * shift) * unit,
          camY + (m.y + m.dy * shift) * unit,
          camZ - 900,
        )
        meteorMesh.program.uniforms.uAge.value = m.age
        meteorMesh.program.uniforms.uLength.value = m.length
        if (m.age >= 1) activeMeteor = null
      }
      renderer.setDepthMask(true)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

      nebulae.forEach((n, idx) => {
        if (idx >= profile.clouds) return
        n.program.uniforms.uColorB.value = idx ? n.spec.colorB : flight.world.color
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
        if (index >= profile.galaxies) return
        const sector = skyZ / 6700 + 0.48 + index * 0.18
        const cycle = Math.floor(sector)
        const progress = sector - cycle
        const side = index ? 1 : -1
        const seed = seeded(cycle * 41 + index * 113)
        const h = 3300 * tanHalfFov
        const radius = Math.min(h, h * aspect) * (index ? 0.29 : 0.47) * (0.7 + progress * 0.7)
        // Keep each galaxy moving even when the camera is parked in orbit.
        const driftPhase = tSec * (index ? 0.24 : 0.31) + index * 2.4 + seed
        const x = side * (0.64 + 0.11 * (progress - 0.5) + 0.095 * Math.sin(driftPhase))
        const y = -side * (0.69 + 0.07 * Math.sin(progress * 5 + seed) + 0.085 * Math.cos(driftPhase * 1.3))
        mesh.position.set(camX * 0.6 + x * h * aspect, camY * 0.6 + y * h, camZ - 3300)
        mesh.scale.set(radius, radius * (0.26 + 0.32 * seed), 1)
        mesh.rotation.z = side * (0.26 + seed * 0.52 + 0.12 * Math.sin(driftPhase * 0.8))
        const uniforms = mesh.program.uniforms
        uniforms.uTime.value = tSec * (index ? -0.78 : 1)
        uniforms.uSeed.value = seed * 12
        uniforms.uOpacity.value = Math.min(1, progress * 5, (1 - progress) * 5) * (index ? 0.46 : 0.72)
        renderer.render({ scene: mesh, camera, clear: false })
      })

      renderer.render({ scene: starMesh, camera, clear: false })
      if (showTrails) renderer.render({ scene: warpMesh, camera, clear: false })
      if (activeMeteor && !reduced) renderer.render({ scene: meteorMesh, camera, clear: false })
      planet.draw(width, height, tSec, dt)
      if (flight.world.station && zoom > 0.37 && (!landed || reduced || window.scrollY < height)) {
        station ??= createStation(gl)
        station.draw(flight, aspect, tSec, dt, pointer)
      }
    }

    return () => {
      disposed = true
      flight.wake = () => {}
      cancelAnimationFrame(rafId)
      events.abort()
      observer.disconnect()
      station?.dispose()
      planet.dispose()
      for (const mesh of [stars.starMesh, warpMesh, meteorMesh, ...galaxies, ...nebulae.map((n) => n.mesh)])
        mesh.program.remove()
      for (const geo of [stars.starGeometry, nebulaQuad, warpGeo]) geo.remove()
      canvas.remove()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [flightRef, target, root])
  return <div ref={containerRef} className="particles-container" />
}
