/*
  RocketCursor.jsx
  - Replaces the normal mouse pointer with the 3D rocket model on fine-pointer devices.
  - Rendered as a transparent R3F canvas overlay (pointer-events: none) so it never blocks clicks.
  - All motion is updated via refs inside useFrame (no React state for animation).

  Integration:
  - Mounted once in src/App.jsx (replaces GlowCursor).
  - Reads flight state from window.__flight (exposed by Home.jsx) for scroll-speed / phase.
  - Hides itself and restores the native cursor over interactive controls.
*/

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

/* ────────────────────────────────────────────────────────────
   TUNING CONSTANTS (adjust these)
   ──────────────────────────────────────────────────────────── */

// Model
export const ROCKET_MODEL_PATH = '/models/rocket.glb'

// Size of the rocket in world units (keep small so it never hides what you're pointing at)
export const ROCKET_SCALE = 0.085
// Phones in landscape have a short viewport: scale the ship up so it stays clearly visible.
export const ROCKET_SCALE_LANDSCAPE = 0.14

// Camera shared by both R3F canvases (also used to project the flame tip onto screen pixels).
export const CAMERA_Z = 8
export const CAMERA_FOV = 45

// Rest orientation (radians). Chase-camera view: behind & ~30° above the ship.
// Model forward is +Z (nose/prongs) per glb bounds (max Z = nose end).
// We pitch the nose UP toward the top of the screen so the viewer sees the ship from behind
// and slightly above. X: negative pitches the nose upward (toward screen top).
// Y: yaw (0 = no sideways turn). Z: roll (0 = wings level, symmetrical).
export const REST_ROTATION = [0.232, Math.PI, 0] // [pitchX, yawY, rollZ] base rest angle (behind, 28.8° above, nose away). Applied separately from mouse movement.
export const REST_ROTATION_X = REST_ROTATION[0]
export const REST_ROTATION_Y = REST_ROTATION[1]
export const REST_ROTATION_Z = REST_ROTATION[2]

// Where the nose tip is in MODEL LOCAL space (used to align the tip to the pointer).
// Model bounds (from glb): x[-5.011,5.011] y[-0.775,1.072] z[-3.078,6.124] => nose is +Z end.
export const NOSE_TIP_LOCAL = { x: 0, y: 0.15, z: 6.12 }

// Engine nozzle positions in MODEL LOCAL space (back of ship faces viewer, flames point toward viewer).
// 4 nozzles: two close together in the middle + one at each wingtip. Back is min Z.
// `r` = nozzle radius (used to fit flame width / start inside rim).
export const NOZZLE_POSITIONS = [
  { x: -0.55, y: 0.05, z: -3.05, r: 0.28 }, // center-left
  { x: 0.55, y: 0.05, z: -3.05, r: 0.28 },  // center-right
  { x: -4.2, y: 0.05, z: -3.05, r: 0.38 },  // left wingtip
  { x: 4.2, y: 0.05, z: -3.05, r: 0.38 },   // right wingtip
]

// Follow / feel
export const FOLLOW_LERP = 0.18 // pointer follow smoothing (higher = snappier, lower = floatier)
export const TILT_MAX_X = 0.35 // max pitch tilt from mouse movement (radians)
export const TILT_MAX_Z = 0.45 // max roll tilt from mouse movement (radians)
export const TILT_LERP = 0.1 // how quickly tilt responds
export const RETURN_LERP = 0.06 // how quickly it eases back to rest when mouse stops
export const IDLE_FLOAT_AMPLITUDE = 0.035 // gentle bob amplitude (radians/units)
export const IDLE_FLOAT_SPEED = 1.4

// Scroll / thrust
export const SCROLL_FLAME_MIN = 0.0 // flame level when not scrolling
export const SCROLL_FLAME_MAX = 1.0 // max flame level
export const SCROLL_SPEED_FOR_MAX = 2200 // scroll speed (world units/sec) that maps to max flame
export const SCROLL_DECAY = 4 // how quickly thrust dies down when scrolling slows/stops

// Flame visuals (model-space). Ship length ~9.2 units (bounds z: -3.078..6.124).
export const SHIP_LENGTH = 9.2
export const FLAME_MAX_LENGTH = SHIP_LENGTH * 0.55 // ~25% longer than the previous 0.44 at full thrust
export const FLAME_SLOW_LENGTH = SHIP_LENGTH * 0.22 // small flame still visible at slow scroll
export const FLAME_WIDTH_FACTOR = 1.0 // base radius ≈ nozzle radius (base width ≈ nozzle width)
export const FLAME_GLOW_WIDTH_FACTOR = 1.28 // tight additive halo around the flame
export const FLAME_GLOW_LENGTH_FACTOR = 1.04
export const FLAME_MAX_BRIGHTNESS = 1.0 // bright core; ship stays clearly visible
export const FLAME_IGNITE_SEC = 0.1 // ignites quickly
export const FLAME_DECAY_SEC = 0.4 // dies down more slowly
export const FLAME_FLICKER_AMOUNT = 0.08 // length flicker ±8%
export const FLAME_COLOR_CORE = '#fff1a8'   // pale yellow core
export const FLAME_COLOR_MID = '#ff8a2a'    // orange middle
export const FLAME_COLOR_OUTER = '#d94a1a'  // deep orange-red tips
export const FLAME_GLOW_COLOR = '#ff8a3a'

// Engine shake at high thrust
export const SHAKE_MAX = 0.06

// Sparks (high speed only)
export const SPARK_COUNT = 8
export const SPARK_SPEED = 4.5
export const SPARK_SIZE = 0.045
export const SPARK_LIFE_SEC = 0.3 // fade within 0.3s

// Click-to-planet flight
export const PLANET_FLY_DURATION = 1.3 // seconds (spec)
export const PLANET_FLY_FLAME = 0.9 // flame level during planet flight

/* ──────────────────────────────────────────────────────────── */

const INTERACTIVE_SELECTOR = [
  'button',
  'a[href]',
  'input',
  'textarea',
  'select',
  'label',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  'dialog',
  'nav',
  '.controls',
  '.dots',
  '.socials',
  '.tools',
  '.takeoff',
].join(',')

function isInteractiveTarget(target) {
  if (!target || !(target instanceof Element)) return false
  // The planet is a <button> but the rocket must stay visible over it (see bugfix note).
  if (target.closest('.planet, .planet-zone, .globe')) return false
  if (target.closest(INTERACTIVE_SELECTOR)) return true
  // also respect explicit cursor hints (but not for the planet)
  try {
    const cursor = window.getComputedStyle(target).cursor
    return cursor === 'text' || cursor === 'grab' || cursor === 'grabbing'
  } catch {
    return false
  }
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function isCoarsePointer() {
  return (
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || window.matchMedia?.('(hover: none)').matches)
  )
}

function getFlight() {
  return typeof window !== 'undefined' ? window.__flight : null
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v))
}
function lerp(a, b, t) {
  return a + (b - a) * t
}
function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}
function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt))
}

/* ────────────────────────────────────────────────────────────
   Flame (attached to a nozzle)
   Points straight out the BACK of the ship along its own tail axis (-Z in model space).
   Rotates with the ship because it's inside the ship group.
   Orange colors kept. Size/motion driven by forward scroll speed (0..1) only.
   ──────────────────────────────────────────────────────────── */
function flickerNoise(t, seed) {
  // cheap layered noise (no texture): a few incommensurate sines
  return (
    Math.sin(t * 28.0 + seed * 3.7) * 0.45 +
    Math.sin(t * 47.3 + seed * 9.1) * 0.3 +
    Math.sin(t * 83.7 + seed * 5.3) * 0.15 +
    Math.sin(t * 19.1 + seed * 13.7) * 0.1
  )
}

function EngineFlame({ position, radius = 0.3, powerRef, reduced }) {
  const group = useRef()
  const glow = useRef()
  const outer = useRef()
  const mid = useRef()
  const core = useRef()
  const light = useRef()
  const glowMat = useRef()
  const outerMat = useRef()
  const midMat = useRef()
  const coreMat = useRef()
  const seed = useMemo(() => (position[0] * 7.3 + position[1] * 11.1) * 0.1, [position])

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    const target = reduced ? 0 : clamp(powerRef.current || 0, 0, 1)
    // Frame-rate independent easing: ignite quickly (~0.1s), die down more slowly (~0.4s).
    const pCur = g.userData.p || 0
    const tau = target > pCur ? FLAME_IGNITE_SEC : FLAME_DECAY_SEC
    const k = 1 - Math.exp(-dt / Math.max(0.001, tau))
    const p = pCur + (target - pCur) * k
    g.userData.p = p
    const visible = p > 0.01
    g.visible = visible
    if (!visible) {
      if (light.current) light.current.intensity = 0
      return
    }

    const t = state.clock.elapsedTime
    const n = flickerNoise(t, seed)
    // Flicker changes length by only about 8%.
    const flick = 1 + n * FLAME_FLICKER_AMOUNT

    // Length: 0 when idle, ~22% ship length when scrolling slowly, 55% at full thrust.
    const slowMix = smoothstep(0.0, 0.22, p)
    const fullMix = smoothstep(0.22, 1.0, p)
    const baseLen = lerp(0, FLAME_SLOW_LENGTH, slowMix) + lerp(0, FLAME_MAX_LENGTH - FLAME_SLOW_LENGTH, fullMix)
    const len = Math.min(FLAME_MAX_LENGTH, baseLen * flick)

    // Base about as wide as the nozzle, tapering to a thin point at the far end.
    const r = Math.max(0.04, radius * FLAME_WIDTH_FACTOR * (0.92 + 0.08 * p))

    if (glow.current) {
      const rg = r * FLAME_GLOW_WIDTH_FACTOR
      const lg = len * FLAME_GLOW_LENGTH_FACTOR
      glow.current.scale.set(rg, Math.max(0.001, lg), rg)
      glow.current.position.set(0, 0, -lg / 2)
    }
    if (outer.current) {
      // ConeGeometry apex is at local +Y, base at -Y. rotation [-PI/2,0,0] maps
      // apex -> -Z (thin far tip) and base -> +Z (wide end at the nozzle).
      outer.current.scale.set(r, Math.max(0.001, len), r)
      outer.current.position.set(0, 0, -len / 2)
    }
    if (mid.current) {
      const rMid = r * 0.68
      const lMid = len * 0.72
      mid.current.scale.set(rMid, Math.max(0.001, lMid), rMid)
      mid.current.position.set(0, 0, -lMid / 2)
    }
    if (core.current) {
      const r2 = r * 0.42
      const l2 = len * 0.48
      core.current.scale.set(r2, Math.max(0.001, l2), r2)
      core.current.position.set(0, 0, -l2 / 2)
    }
    // Bright even at slow scroll; capped so additive layers never wash out the ship.
    const bright = FLAME_MAX_BRIGHTNESS * smoothstep(0.0, 0.15, p)
    if (glowMat.current) glowMat.current.opacity = Math.min(0.2, bright * 0.2)
    if (outerMat.current) outerMat.current.opacity = Math.min(0.55, bright * 0.5)  // deep orange-red tips
    if (midMat.current) midMat.current.opacity = Math.min(0.72, bright * 0.66)     // orange middle
    if (coreMat.current) coreMat.current.opacity = Math.min(0.92, bright * 0.9)    // pale yellow core
    if (light.current) light.current.intensity = p * 0.9
  })

  return (
    <group ref={group} position={position}>
      {/* tight additive glow around the flame */}
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <coneGeometry args={[1, 1, 12, 1, false]} />
        <meshBasicMaterial
          ref={glowMat}
          color={FLAME_GLOW_COLOR}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          depthTest={false}
          side={THREE.FrontSide}
          toneMapped={false}
        />
      </mesh>
      {/* outer flame: wide at nozzle, tapers to a point, points straight back (-Z) */}
      <mesh ref={outer} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <coneGeometry args={[1, 1, 12, 1, false]} />
        <meshBasicMaterial
          ref={outerMat}
          color={FLAME_COLOR_OUTER}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          depthTest={false}
          side={THREE.FrontSide}
          toneMapped={false}
        />
      </mesh>
      {/* orange middle layer */}
      <mesh ref={mid} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <coneGeometry args={[1, 1, 12, 1, false]} />
        <meshBasicMaterial
          ref={midMat}
          color={FLAME_COLOR_MID}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          depthTest={false}
          side={THREE.FrontSide}
          toneMapped={false}
        />
      </mesh>
      {/* hot core (pale yellow) */}
      <mesh ref={core} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <coneGeometry args={[1, 1, 12, 1, false]} />
        <meshBasicMaterial
          ref={coreMat}
          color={FLAME_COLOR_CORE}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          depthTest={false}
          side={THREE.FrontSide}
          toneMapped={false}
        />
      </mesh>
      <pointLight ref={light} color={FLAME_GLOW_COLOR} distance={2.5} intensity={0} decay={2} />
    </group>
  )
}

function EngineSparks({ powerRef, nozzlePositions, reduced }) {
  const count = SPARK_COUNT * nozzlePositions.length
  const points = useRef()
  const mat = useRef()
  const stateRef = useRef(null)

  const init = () => {
    const positions = new Float32Array(count * 3)
    const velocities = []
    const life = new Float32Array(count)
    const maxLife = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      life[i] = 0
      maxLife[i] = 1
      velocities.push(new THREE.Vector3())
      positions[i * 3 + 2] = 9999
    }
    return { positions, velocities, life, maxLife }
  }

  useFrame((_, dt) => {
    if (!points.current) return
    if (!stateRef.current) stateRef.current = init()
    const s = stateRef.current
    const pwr = reduced ? 0 : clamp(powerRef.current || 0, 0, 1)
    // A few tiny sparks only at high speed.
    const emitRate = pwr > 0.6 ? (pwr - 0.6) * 1.8 : 0
    const geo = points.current.geometry
    const posAttr = geo.getAttribute('position')

    for (let i = 0; i < count; i++) {
      s.life[i] -= dt
      if (s.life[i] <= 0) {
        if (emitRate > 0 && Math.random() < emitRate * 0.25) {
          const n = nozzlePositions[i % nozzlePositions.length]
          const nozzleR = n.r || 0.3
          s.maxLife[i] = SPARK_LIFE_SEC * (0.5 + Math.random() * 0.5) // <= 0.3s
          s.life[i] = s.maxLife[i]
          s.positions[i * 3] = n.x + (Math.random() - 0.5) * nozzleR * 0.5
          s.positions[i * 3 + 1] = n.y + (Math.random() - 0.5) * nozzleR * 0.5
          s.positions[i * 3 + 2] = n.z - Math.random() * 0.15
          const v = s.velocities[i]
          v.set((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, -(SPARK_SPEED * (0.5 + Math.random() * 0.7)))
        } else {
          s.positions[i * 3 + 2] = 9999
          s.life[i] = 0
        }
      } else {
        const v = s.velocities[i]
        s.positions[i * 3] += v.x * dt
        s.positions[i * 3 + 1] += v.y * dt
        s.positions[i * 3 + 2] += v.z * dt
        v.x *= (1 - dt * 1.2)
        v.y *= (1 - dt * 1.2)
      }
      posAttr.array[i * 3] = s.positions[i * 3]
      posAttr.array[i * 3 + 1] = s.positions[i * 3 + 1]
      posAttr.array[i * 3 + 2] = s.positions[i * 3 + 2]
    }
    posAttr.needsUpdate = true
    if (mat.current) mat.current.opacity = 0.25 + pwr * 0.35
    points.current.visible = pwr > 0.2
  })

  const positions = useMemo(() => {
    const a = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) a[i * 3 + 2] = 9999
    return a
  }, [count])

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        ref={mat}
        color="#ffb46a"
        size={SPARK_SIZE}
        transparent
        opacity={0.5}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        depthTest={false}
        sizeAttenuation
        toneMapped={false}
      />
    </points>
  )
}

/* ────────────────────────────────────────────────────────────
   BUGFIX (disappearing near planets):
   Cause: the planet target is a <button class="planet">. isInteractiveTarget() treated ANY
   button/link as "interactive" and switched mode to 'native', and RocketRig hid the rocket
   when mode !== 'rocket'. So hovering the planet (or its label) made the rocket vanish before click.
   Fix: exempt .planet/.planet-zone/.globe from the interactive-target check, and keep the rocket
   visible whenever the pointer is on the page (native cursor still restored for real UI controls via
   the .rocket-cursor-active CSS class). Hover never triggers fly-in; only click does (land() -> __rocketFlyTo).
   ──────────────────────────────────────────────────────────── */

/* ────────────────────────────────────────────────────────────
   Rocket model + flames (follows pointer in the R3F plane)
   ──────────────────────────────────────────────────────────── */
class ModelErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false } }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err) { console.error('[RocketCursor] model failed to load, showing placeholder:', err) }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

function RocketModel() {
  const { scene } = useGLTF(ROCKET_MODEL_PATH)
  const cloned = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((obj) => {
      if (obj.isMesh) {
        obj.frustumCulled = false
        if (obj.material) {
          obj.material = obj.material.clone()
          obj.material.needsUpdate = true
        }
      }
    })
    return c
  }, [scene])
  return <primitive object={cloned} />
}

function RocketPlaceholder() {
  // Plain placeholder so the cursor is never invisible if the GLB fails to load.
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]}>
        <coneGeometry args={[0.7, 3.2, 8]} />
        <meshStandardMaterial color="#d7e3f2" metalness={0.2} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, -0.8]}>
        <boxGeometry args={[2.2, 0.15, 0.9]} />
        <meshStandardMaterial color="#9fb4cc" metalness={0.2} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.2, -1.2]}>
        <cylinderGeometry args={[0.28, 0.38, 0.8, 8]} />
        <meshStandardMaterial color="#7f93aa" metalness={0.2} roughness={0.5} />
      </mesh>
    </group>
  )
}

function RocketRig({ pointerNdc, modeRef, reduced, scale = ROCKET_SCALE, mobile = false }) {
  const group = useRef()
  const ship = useRef()
  const { viewport, camera, gl } = useThree()

  // Precompute nose offset in world-ish local units (scaled) so the nose tip sits on the pointer.
  const noseOffset = useMemo(
    () => new THREE.Vector3(NOSE_TIP_LOCAL.x, NOSE_TIP_LOCAL.y, NOSE_TIP_LOCAL.z).multiplyScalar(scale),
    [scale],
  )
  // Reused scratch objects to avoid per-frame allocations/GC pressure.
  const tmpEuler = useRef(new THREE.Euler())
  const tmpQuat = useRef(new THREE.Quaternion())
  const tmpOff = useRef(new THREE.Vector3())
  const tmpDesired = useRef(new THREE.Vector3())

  const flamePower = useRef(0)
  const vel = useRef({ x: 0, y: 0 })
  const tilt = useRef({ x: 0, z: 0 })
  const lastPointer = useRef({ x: 0, y: 0, t: 0 })
  const scrollState = useRef({ lastZ: null, lastT: 0, speed: 0, thrust: 0 })

  // planet-flight state (world/screen driven)
  const planetFlight = useRef({ active: false, t: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), control: new THREE.Vector3() })

  // expose a trigger on window for the planet click
  useEffect(() => {
    window.__rocketFlyTo = (clientX, clientY) => {
      const pf = planetFlight.current
      const g = group.current
      if (!g) return
      // Convert target screen point to world at z=0 plane using the canvas's own rect
      // (visualViewport offset/size on iPhone, not window.innerHeight / layout viewport).
      const rect = gl.domElement.getBoundingClientRect?.()
      const vv = window.visualViewport
      const left = rect && rect.width > 0 ? rect.left : (vv?.offsetLeft ?? 0)
      const top = rect && rect.height > 0 ? rect.top : (vv?.offsetTop ?? 0)
      const width = rect && rect.width > 0 ? rect.width : (vv?.width ?? window.innerWidth)
      const height = rect && rect.height > 0 ? rect.height : (vv?.height ?? window.innerHeight)
      const ndc = new THREE.Vector3(
        ((clientX - left) / width) * 2 - 1,
        -((clientY - top) / height) * 2 + 1,
        0.5,
      )
      ndc.unproject(camera)
      const dir = ndc.sub(camera.position).normalize()
      // intersect plane z=0
      const t = -camera.position.z / dir.z
      const dest = camera.position.clone().add(dir.multiplyScalar(t))
      pf.active = true
      pf.done = false
      pf.t = 0
      pf.from.copy(g.position)
      pf.to.copy(dest)
      // gentle arc control point
      pf.control.copy(pf.from).lerp(pf.to, 0.5)
      pf.control.y += 0.6
      pf.control.x += (pf.to.x - pf.from.x) * 0.15
    }
    window.__rocketCancelFlight = () => {
      planetFlight.current.active = false
      planetFlight.current.done = false
      planetFlight.current.t = 0
    }
    return () => {
      delete window.__rocketFlyTo
      delete window.__rocketCancelFlight
    }
  }, [camera, gl])

  useFrame((state, dt) => {
    const g = group.current
    const s = ship.current
    if (!g || !s) return
    const time = state.clock.elapsedTime
    const mode = modeRef.current
    const flight = getFlight()
    const safeDt = Math.min(dt, 0.05)

    // --- read scroll speed from flight.z to drive thrust (SCROLL ONLY) ---
    const ss = scrollState.current
    let thrust = 0
    if (flight) {
      const z = flight.z
      const now = performance.now() / 1000
      if (ss.lastZ == null) {
        ss.lastZ = z
        ss.lastT = now
      } else {
        const dz = z - ss.lastZ
        const dtt = Math.max(0.001, now - ss.lastT)
        const speed = dz / dtt // +forward, -backward
        // smooth speed a bit
        ss.speed = damp(ss.speed, speed, 8, safeDt)
        ss.lastZ = z
        ss.lastT = now
      }
      // Only forward scrolling produces thrust. Backward => no flame, no shake.
      const forward = Math.max(0, ss.speed)
      const targetThrust = clamp(forward / SCROLL_SPEED_FOR_MAX, SCROLL_FLAME_MIN, SCROLL_FLAME_MAX)
      // decay when scrolling slows
      if (targetThrust > ss.thrust) ss.thrust = damp(ss.thrust, targetThrust, 10, safeDt)
      else ss.thrust = damp(ss.thrust, targetThrust, SCROLL_DECAY, safeDt)
      thrust = ss.thrust
    } else {
      ss.thrust = damp(ss.thrust, 0, SCROLL_DECAY, safeDt)
      thrust = ss.thrust
    }

    // planet flight overrides thrust
    const pf = planetFlight.current
    if (pf.active) thrust = Math.max(thrust, PLANET_FLY_FLAME)

    flamePower.current = thrust

    // --- pointer target in world plane z=0 ---
    const ndc = pointerNdc.current
    const worldX = (ndc.x * viewport.width) / 2
    const worldY = (ndc.y * viewport.height) / 2

    // Pointer velocity (for tilt). Use ndc delta per frame, smoothed.
    const lp = lastPointer.current
    const dx = ndc.x - lp.x
    const dy = ndc.y - lp.y
    const dtp = Math.max(0.001, time - (lp.t || time))
    // smooth velocity (tilt only — position is direct, no smoothing)
    const instVx = dx / dtp
    const instVy = dy / dtp
    vel.current.x = damp(vel.current.x, instVx, 10, safeDt)
    vel.current.y = damp(vel.current.y, instVy, 10, safeDt)
    lp.x = ndc.x
    lp.y = ndc.y
    lp.t = time

    // Movement tilt (only when moving) — eases back to rest when stopped
    const hover = !!flight?.hover
    // On phones the ship stays level (rest angle) so a touch swipe cannot tilt flames into text.
    const moving = !mobile && Math.hypot(vel.current.x, vel.current.y) > 0.05 && !reduced && !pf.active
    // Subtle hover reaction when over a clickable planet (spec): small nose dip + roll.
    const hoverNudgeX = hover && !pf.active ? 0.1 : 0
    const hoverNudgeZ = hover && !pf.active ? -0.08 : 0
    const targetTiltZ = moving ? clamp(-vel.current.x * 0.06, -TILT_MAX_Z, TILT_MAX_Z) : hoverNudgeZ
    // pitch: moving up (positive vy) tilts nose up a bit (more negative x) and vice versa
    const targetTiltX = moving ? clamp(-vel.current.y * 0.05, -TILT_MAX_X, TILT_MAX_X) : hoverNudgeX
    const tiltK = moving || hover ? TILT_LERP : RETURN_LERP
    tilt.current.x = damp(tilt.current.x, targetTiltX, tiltK * 60 * 0.16, safeDt)
    tilt.current.z = damp(tilt.current.z, targetTiltZ, tiltK * 60 * 0.16, safeDt)

    // --- position follow ---
    if (pf.active && !reduced) {
      pf.t += safeDt
      const p = clamp(pf.t / PLANET_FLY_DURATION, 0, 1)
      // easeInOutCubic
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
      // quadratic bezier
      const a = 1 - e
      g.position.set(
        a * a * pf.from.x + 2 * a * e * pf.control.x + e * e * pf.to.x,
        a * a * pf.from.y + 2 * a * e * pf.control.y + e * e * pf.to.y,
        0,
      )
      // bank/point toward motion
      const tanX = 2 * a * (pf.control.x - pf.from.x) + 2 * e * (pf.to.x - pf.control.x)
      const tanY = 2 * a * (pf.control.y - pf.from.y) + 2 * e * (pf.to.y - pf.control.y)
      tilt.current.z = damp(tilt.current.z, clamp(-tanX * 0.4, -0.7, 0.7), 6, safeDt)
      tilt.current.x = damp(tilt.current.x, clamp(-tanY * 0.25, -0.4, 0.4), 6, safeDt)
      if (p >= 1) {
        pf.active = false
        pf.done = true
        pf.doneAt = performance.now()
      }
    } else {
      // normal follow: place ship so NOSE TIP lands on pointer (DIRECT, no position smoothing)
      // compute rotated nose offset using current rotation approximation (rest + tilt)
      tmpEuler.current.set(REST_ROTATION_X + tilt.current.x, REST_ROTATION_Y, REST_ROTATION_Z + tilt.current.z, 'XYZ')
      tmpQuat.current.setFromEuler(tmpEuler.current)
      tmpOff.current.copy(noseOffset).applyQuaternion(tmpQuat.current)
      tmpDesired.current.set(worldX - tmpOff.current.x, worldY - tmpOff.current.y, -tmpOff.current.z)
      g.position.copy(tmpDesired.current)
    }

    // --- orientation + idle float ---
    let floatY = 0
    let floatX = 0
    let floatRoll = 0
    if (!reduced && !moving && !pf.active) {
      floatY = Math.sin(time * IDLE_FLOAT_SPEED) * 0.06
      floatX = Math.sin(time * IDLE_FLOAT_SPEED * 0.7) * IDLE_FLOAT_AMPLITUDE
      floatRoll = Math.sin(time * IDLE_FLOAT_SPEED * 0.9 + 0.5) * (IDLE_FLOAT_AMPLITUDE * 0.4)
    }

    // engine shake (only when thrusting forward)
    let shakeX = 0
    let shakeY = 0
    if (!reduced && thrust > 0.05) {
      const shake = SHAKE_MAX * thrust
      shakeX = (Math.sin(time * 60) * 0.5 + Math.sin(time * 37)) * shake * 0.15
      shakeY = (Math.cos(time * 55) * 0.5 + Math.sin(time * 41)) * shake * 0.15
    }

    g.position.x += shakeX
    g.position.y += shakeY + floatY * 0.02

    s.rotation.set(
      REST_ROTATION_X + tilt.current.x + floatX,
      REST_ROTATION_Y,
      REST_ROTATION_Z + tilt.current.z + floatRoll,
      'XYZ',
    )

    // visibility: keep rocket visible on top of planets/labels/hover effects at all times.
    // Hide only when pointer leaves page, or over real UI controls (text fields/menus/buttons) where
    // the native cursor is intentionally shown. Planet is exempted from isInteractiveTarget() so it
    // never hides the rocket.
    if (pf.done && !pf.active && (performance.now() - (pf.doneAt || 0)) > 1400) {
      pf.done = false // reappear on next page / after transition
    }
    const overUI = !!ndc.overInteractive
    const hiddenAfterPlanetFly = !!pf.done && !pf.active
    const visible = ndc.ready === true && !hiddenAfterPlanetFly && !overUI
    g.visible = visible
  })

  return (
    <group ref={group}>
      <group ref={ship} scale={scale}>
        <ModelErrorBoundary fallback={<RocketPlaceholder />}>
          <Suspense fallback={<RocketPlaceholder />}>
            <RocketModel />
          </Suspense>
        </ModelErrorBoundary>
        {NOZZLE_POSITIONS.map((n, i) => (
          <EngineFlame key={i} position={[n.x, n.y, n.z]} radius={n.r || 0.3} powerRef={flamePower} reduced={reduced} />
        ))}
        <EngineSparks powerRef={flamePower} nozzlePositions={NOZZLE_POSITIONS} reduced={reduced} />
      </group>
    </group>
  )
}

/* ────────────────────────────────────────────────────────────
   Desktop pointer tracker + cursor-mode switching
   ──────────────────────────────────────────────────────────── */
function DesktopRocketCursor() {
  const reduced = prefersReducedMotion()
  const coarse = isCoarsePointer()
  const pointerNdc = useRef({ x: 0, y: -1.2, ready: false }) // start offscreen
  const modeRef = useRef('native') // 'rocket' | 'native'

  useEffect(() => {
    if (coarse || reduced) return undefined

    const root = document.documentElement
    const setMode = (mode) => {
      // mode controls NATIVE cursor visibility (CSS). Rocket visibility is handled separately
      // so it stays on top of planets/labels at all times.
      if (modeRef.current === mode) return
      modeRef.current = mode
      root.classList.toggle('rocket-cursor-active', mode === 'rocket')
    }

    const onMove = (e) => {
      pointerNdc.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointerNdc.current.y = -(e.clientY / window.innerHeight) * 2 + 1
      pointerNdc.current.ready = true
      pointerNdc.current.overInteractive = isInteractiveTarget(e.target)
      pointerNdc.current.movedAt = performance.now()
      setMode(pointerNdc.current.overInteractive ? 'native' : 'rocket')
    }
    const onLeave = () => {
      modeRef.current = 'native'
      root.classList.remove('rocket-cursor-active')
      pointerNdc.current.ready = false
      pointerNdc.current.overInteractive = false
    }
    const onOver = (e) => {
      // keep mode in sync for keyboard focus / programmatic changes
      if (pointerNdc.current.ready) {
        pointerNdc.current.overInteractive = isInteractiveTarget(e.target)
        setMode(pointerNdc.current.overInteractive ? 'native' : 'rocket')
      }
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerover', onOver, { passive: true })
    window.addEventListener('pointerleave', onLeave, { passive: true })
    window.addEventListener('blur', onLeave)

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerover', onOver)
      window.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
      root.classList.remove('rocket-cursor-active')
    }
  }, [coarse, reduced])

  if (coarse) return null

  return (
    <div
      className="rocket-cursor-layer"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 10000,
      }}
    >
      <Canvas
        // transparent overlay that never blocks clicks
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, CAMERA_Z], fov: CAMERA_FOV, near: 0.1, far: 50 }}
        style={{ pointerEvents: 'none' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
        }}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[3, 4, 5]} intensity={1.6} color="#ffffff" />
        <directionalLight position={[-4, -2, 3]} intensity={0.6} color="#7dd3fc" />
        <Suspense fallback={null}>
          <RocketRig pointerNdc={pointerNdc} modeRef={modeRef} reduced={reduced} />
        </Suspense>
      </Canvas>
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   Mobile rocket (no mouse): lower-center of the VISIBLE viewport,
   reacts to swipe up/down and exposes __rocketFlyTo for tap-to-planet.
   ──────────────────────────────────────────────────────────── */

// Vertical placement measured against the visible viewport (visualViewport / dvh)
// and the ACTUAL bounding boxes of the bottom text ("LAND ON ...", drift indicator,
// page dots, "SWIPE TO EXPLORE"). The longest full-thrust flame tip is placed at least
// FLAME_TEXT_GAP px above the nearest visible text, using the exact projection below.
const TAN_HALF_FOV = Math.tan((CAMERA_FOV * Math.PI) / 360)
const HALF_VIEW_H = CAMERA_Z * TAN_HALF_FOV
const MOBILE_TARGET_FLAME_FRAC = 0.82 // portrait aim (clamped by measured text)
const MOBILE_LANDSCAPE_TARGET_FLAME_FRAC = 0.9 // landscape: smaller bottom reserve, text decides
const MOBILE_BOTTOM_HUD_RESERVE = 150 // px above env(safe-area-inset-bottom), portrait fallback
const MOBILE_LANDSCAPE_HUD_RESERVE = 90 // smaller bottom reserve in landscape
const FLAME_TEXT_GAP = 22 // px clearance (covers idle float, shake and text glyph padding)
const BOTTOM_TEXT_SELECTOR = '.land-label, .drift-indicator, .dots, .guide, .instruments'

function isLandscapeViewport(vp) {
  return vp.width > vp.height
}

function mobileRocketScale(vp) {
  return isLandscapeViewport(vp) ? ROCKET_SCALE_LANDSCAPE : ROCKET_SCALE
}

function mobileFallbackTextTop(vp) {
  const reserve = isLandscapeViewport(vp) ? MOBILE_LANDSCAPE_HUD_RESERVE : MOBILE_BOTTOM_HUD_RESERVE
  return vp.height - vp.safeBottom - reserve
}

// Project the longest possible flame tip (full thrust + flicker + tight glow) into NDC.
// When the nose sits at NDC y = n, flameTipNdc = slope * n + offset.
function flameTipNdcCoeffs(scale) {
  const a = Math.cos(REST_ROTATION_X)
  const b = Math.sin(REST_ROTATION_X)
  // The rig positions the group so the nose tip lands at (worldX, n * HALF_VIEW_H, 0).
  const noseY = scale * (a * NOSE_TIP_LOCAL.y + b * NOSE_TIP_LOCAL.z)
  const noseZ = scale * (b * NOSE_TIP_LOCAL.y - a * NOSE_TIP_LOCAL.z)
  const lz = NOZZLE_POSITIONS[0].z - FLAME_MAX_LENGTH * (1 + FLAME_FLICKER_AMOUNT) * FLAME_GLOW_LENGTH_FACTOR
  const ly = NOZZLE_POSITIONS[0].y
  const oy = scale * (a * ly + b * lz)
  const oz = scale * (b * ly - a * lz)
  const denom = (CAMERA_Z + noseZ - oz) * TAN_HALF_FOV
  return { slope: HALF_VIEW_H / denom, offset: (-noseY + oy) / denom }
}

function measureBottomTextTop(vp, scale) {
  const centerX = vp.left + vp.width / 2
  // Rocket wingspan in screen px, plus a small allowance for the flames/glow.
  const corridorHalf = (5 * scale * vp.height) / (2 * HALF_VIEW_H) + 18
  const lowerStart = vp.top + vp.height * 0.4
  let top = Infinity
  for (const el of document.querySelectorAll(BOTTOM_TEXT_SELECTOR)) {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') continue
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    // Only text in the rocket's horizontal lane can be touched by the flames.
    if (r.right < centerX - corridorHalf || r.left > centerX + corridorHalf) continue
    if (r.top < lowerStart) continue
    // .drift-indicator drops by 10px when --drift is 0; reserve its visible (drift=1) top.
    const driftLift = el.classList.contains('drift-indicator') ? 10 : 0
    const elTop = r.top - vp.top - driftLift
    if (elTop < top) top = elTop
  }
  return Number.isFinite(top) ? Math.min(top, mobileFallbackTextTop(vp)) : mobileFallbackTextTop(vp)
}

function mobileNoseNdc(vp, scale, textTop) {
  const targetFrac = isLandscapeViewport(vp) ? MOBILE_LANDSCAPE_TARGET_FLAME_FRAC : MOBILE_TARGET_FLAME_FRAC
  const flameFrac = clamp(
    Math.min(targetFrac, (textTop - FLAME_TEXT_GAP) / vp.height),
    0.35,
    0.9,
  )
  const { slope, offset } = flameTipNdcCoeffs(scale)
  // flameFrac = (1 - (slope * n + offset)) / 2
  return (1 - 2 * flameFrac - offset) / slope
}

function getSafeAreaBottom() {
  // src/index.css sets body { padding-bottom: env(safe-area-inset-bottom) }.
  try {
    return parseFloat(getComputedStyle(document.body).paddingBottom) || 0
  } catch {
    return 0
  }
}

function getVisibleViewport() {
  const vv = window.visualViewport
  if (vv) {
    return {
      width: vv.width,
      height: vv.height,
      top: vv.offsetTop,
      left: vv.offsetLeft,
      safeBottom: getSafeAreaBottom(),
    }
  }
  // Fallback for browsers without visualViewport: measure 100dvh (dynamic viewport height).
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;left:-9999px;top:0;height:100dvh;visibility:hidden;pointer-events:none'
  document.documentElement.appendChild(probe)
  const height = probe.getBoundingClientRect().height || window.innerHeight
  probe.remove()
  return { width: window.innerWidth, height, top: 0, left: 0, safeBottom: getSafeAreaBottom() }
}

function MobileRocket() {
  const reduced = prefersReducedMotion()
  const coarse = isCoarsePointer()
  const [viewport, setViewport] = useState(getVisibleViewport)
  const scale = mobileRocketScale(viewport)
  const viewportRef = useRef(viewport)
  const scaleRef = useRef(scale)
  useEffect(() => {
    scaleRef.current = scale
  }, [scale])
  const pointerNdc = useRef({
    x: 0,
    y: mobileNoseNdc(viewport, scale, mobileFallbackTextTop(viewport)),
    ready: true,
  })
  const modeRef = useRef('rocket')

  // Recalculate on rotation, toolbar show/hide, zoom, font load or text/HUD changes.
  useEffect(() => {
    if (!coarse) return undefined
    let mounted = true
    const update = () => {
      const vp = getVisibleViewport()
      const sc = mobileRocketScale(vp)
      viewportRef.current = vp
      scaleRef.current = sc
      setViewport((prev) =>
        prev.width === vp.width &&
        prev.height === vp.height &&
        prev.top === vp.top &&
        prev.left === vp.left &&
        prev.safeBottom === vp.safeBottom
          ? prev
          : vp,
      )
      pointerNdc.current.y = mobileNoseNdc(vp, sc, measureBottomTextTop(vp, sc))
      pointerNdc.current.ready = true
    }
    update()
    const timer = window.setInterval(update, 150)
    const vv = window.visualViewport
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    document.fonts?.ready?.then(() => {
      if (mounted) update()
    })
    return () => {
      mounted = false
      window.clearInterval(timer)
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [coarse])

  useEffect(() => {
    if (!coarse) return undefined
    // On mobile, keep the rocket parked in the lower part of the visible viewport;
    // nudge slightly on touch move so it feels alive, but keep it above the text.
    const onTouch = (e) => {
      const t = e.touches && e.touches[0]
      if (!t) return
      const vp = viewportRef.current
      const sc = scaleRef.current
      pointerNdc.current.x = (((t.clientX - vp.left) / vp.width) * 2 - 1) * 0.25
      pointerNdc.current.y = mobileNoseNdc(vp, sc, measureBottomTextTop(vp, sc))
      pointerNdc.current.ready = true
    }
    window.addEventListener('touchmove', onTouch, { passive: true })
    return () => window.removeEventListener('touchmove', onTouch)
  }, [coarse])

  if (!coarse) return null

  return (
    <div
      className="rocket-cursor-layer rocket-cursor-layer--mobile"
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: viewport.top,
        left: viewport.left,
        width: viewport.width,
        height: viewport.height,
        pointerEvents: 'none',
        zIndex: 10000,
      }}
    >
      <Canvas
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        dpr={[1, 1.25]}
        camera={{ position: [0, 0, CAMERA_Z], fov: CAMERA_FOV, near: 0.1, far: 50 }}
        style={{ pointerEvents: 'none' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
        }}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[3, 4, 5]} intensity={1.6} color="#ffffff" />
        <directionalLight position={[-4, -2, 3]} intensity={0.6} color="#7dd3fc" />
        <Suspense fallback={null}>
          <RocketRig pointerNdc={pointerNdc} modeRef={modeRef} reduced={reduced} scale={scale} mobile />
        </Suspense>
      </Canvas>
    </div>
  )
}

export default function RocketCursor() {
  // Render both; each self-guards by pointer type.
  return (
    <>
      <DesktopRocketCursor />
      <MobileRocket />
    </>
  )
}

// Preload model
useGLTF.preload(ROCKET_MODEL_PATH)
