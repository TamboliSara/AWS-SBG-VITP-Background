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

import { Suspense, useEffect, useMemo, useRef } from 'react'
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

// Rest orientation (radians). Chase-camera view: behind & ~30° above the ship.
// Model forward is +Z (nose/prongs) per glb bounds (max Z = nose end).
// We pitch the nose UP toward the top of the screen so the viewer sees the ship from behind
// and slightly above. X: negative pitches the nose upward (toward screen top).
// Y: yaw (0 = no sideways turn). Z: roll (0 = wings level, symmetrical).
export const REST_ROTATION = {
  // Chase-camera: behind and ~30° above.
  // Y = PI flips model so local +Z (nose/prongs) points AWAY from viewer (into screen).
  // X = -0.52 (~-30°) pitches nose UP toward top of screen, revealing the ship's top.
  // Z = 0 keeps wings level/symmetrical.
  x: -0.52,
  y: Math.PI,
  z: 0,
}

// Where the nose tip is in MODEL LOCAL space (used to align the tip to the pointer).
// Model bounds (from glb): x[-5.011,5.011] y[-0.775,1.072] z[-3.078,6.124] => nose is +Z end.
export const NOSE_TIP_LOCAL = { x: 0, y: 0.15, z: 6.12 }

// Engine nozzle positions in MODEL LOCAL space (back of ship faces viewer, flames point toward viewer).
// 4 nozzles: two close together in the middle + one at each wingtip. Back is min Z.
export const NOZZLE_POSITIONS = [
  { x: -0.55, y: 0.05, z: -3.05 }, // center-left
  { x: 0.55, y: 0.05, z: -3.05 },  // center-right
  { x: -4.2, y: 0.05, z: -3.05 },  // left wingtip
  { x: 4.2, y: 0.05, z: -3.05 },   // right wingtip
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
export const SCROLL_DECAY = 6.0 // how quickly flame dies when scrolling slows (per second)
export const FLAME_LERP = 10.0 // flame size response smoothing

// Flame visuals (tuned relative to model scale)
export const FLAME_BASE_LENGTH = 1.6
export const FLAME_BASE_RADIUS = 0.32
export const FLAME_GLOW_RADIUS = 0.7
export const FLAME_COLOR_CORE = '#fff7d6'
export const FLAME_COLOR_MID = '#ffb347'
export const FLAME_COLOR_OUTER = '#ff5a1f'
export const FLAME_GLOW_COLOR = '#ff8a33'

// Engine shake at high thrust
export const SHAKE_MAX = 0.06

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
  if (target.closest(INTERACTIVE_SELECTOR)) return true
  // also respect explicit cursor hints
  try {
    const cursor = window.getComputedStyle(target).cursor
    return cursor === 'pointer' || cursor === 'text' || cursor === 'grab' || cursor === 'grabbing'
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
function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt))
}

/* ────────────────────────────────────────────────────────────
   Flame (attached to a nozzle)
   Points toward -Z in local model space (out of the back, toward the viewer).
   ──────────────────────────────────────────────────────────── */
function EngineFlame({ position, powerRef, reduced }) {
  const group = useRef()
  const core = useRef()
  const glow = useRef()
  const light = useRef()
  const outerMat = useRef()
  const coreMat = useRef()
  const glowMat = useRef()

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    const target = reduced ? 0 : clamp(powerRef.current || 0, 0, 1)
    // smooth visible power
    g.userData.p = damp(g.userData.p || 0, target, FLAME_LERP, dt)
    const p = g.userData.p
    const visible = p > 0.01
    g.visible = visible
    if (!visible) {
      if (light.current) light.current.intensity = 0
      return
    }

    const flicker = 1 + Math.sin(state.clock.elapsedTime * 45 + position[0] * 10) * 0.08 * p
    const len = FLAME_BASE_LENGTH * (0.25 + 1.1 * p) * flicker
    const radius = FLAME_BASE_RADIUS * (0.45 + 0.9 * p)

    // Outer flame cone
    if (core.current) {
      core.current.scale.set(radius, radius, len)
      // cone geometry points +Y by default; rotate to point along -Z and offset so base sits at nozzle
      core.current.position.set(0, 0, -len * 0.5)
    }
    // inner hot core
    if (glow.current) {
      const r2 = radius * 0.55
      const l2 = len * 0.6
      glow.current.scale.set(r2, r2, l2)
      glow.current.position.set(0, 0, -l2 * 0.45)
    }
    if (outerMat.current) outerMat.current.opacity = 0.55 * p
    if (coreMat.current) coreMat.current.opacity = 0.85 * p
    if (glowMat.current) {
      glowMat.current.opacity = 0.18 * p
      glowMat.current.uniformsNeedUpdate = false
    }
    if (light.current) light.current.intensity = p * 2.2
  })

  return (
    <group ref={group} position={position}>
      {/* outer flame: cone points along -Z (out the back nozzle, toward the viewer) */}
      <mesh ref={core} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[1, 1, 10, 1, true]} />
        <meshBasicMaterial
          ref={outerMat}
          color={FLAME_COLOR_OUTER}
          transparent
          opacity={0.6}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* inner core */}
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[1, 1, 10, 1, true]} />
        <meshBasicMaterial
          ref={coreMat}
          color={FLAME_COLOR_CORE}
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* soft glow sprite-ish sphere */}
      <mesh position={[0, 0, -FLAME_GLOW_RADIUS * 0.25]}>
        <sphereGeometry args={[FLAME_GLOW_RADIUS, 12, 12]} />
        <meshBasicMaterial
          ref={glowMat}
          color={FLAME_GLOW_COLOR}
          transparent
          opacity={0.15}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <pointLight ref={light} color={FLAME_COLOR_MID} distance={6} intensity={0} decay={2} />
    </group>
  )
}

/* ────────────────────────────────────────────────────────────
   Rocket model + flames (follows pointer in the R3F plane)
   ──────────────────────────────────────────────────────────── */
function RocketRig({ pointerNdc, modeRef, reduced }) {
  const { scene } = useGLTF(ROCKET_MODEL_PATH)
  const group = useRef()
  const ship = useRef()
  const { viewport, camera } = useThree()

  const cloned = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((obj) => {
      if (obj.isMesh) {
        obj.frustumCulled = false
        // make sure materials render nicely on transparent canvas
        if (obj.material) {
          obj.material = obj.material.clone()
          obj.material.needsUpdate = true
        }
      }
    })
    return c
  }, [scene])

  // Precompute nose offset in world-ish local units (scaled) so the nose tip sits on the pointer.
  const noseOffset = useMemo(() => new THREE.Vector3(NOSE_TIP_LOCAL.x, NOSE_TIP_LOCAL.y, NOSE_TIP_LOCAL.z).multiplyScalar(ROCKET_SCALE), [])

  const flamePower = useRef(0)
  const target = useRef(new THREE.Vector3(0, 0, 0))
  const current = useRef(new THREE.Vector3(0, 0, 0))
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
      // convert target screen point to world at z=0 plane
      const ndc = new THREE.Vector3((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1, 0.5)
      ndc.unproject(camera)
      const dir = ndc.sub(camera.position).normalize()
      // intersect plane z=0
      const t = -camera.position.z / dir.z
      const dest = camera.position.clone().add(dir.multiplyScalar(t))
      pf.active = true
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
      planetFlight.current.t = 0
    }
    return () => {
      delete window.__rocketFlyTo
      delete window.__rocketCancelFlight
    }
  }, [camera])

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
    // smooth velocity
    const instVx = dx / dtp
    const instVy = dy / dtp
    vel.current.x = damp(vel.current.x, instVx, 10, safeDt)
    vel.current.y = damp(vel.current.y, instVy, 10, safeDt)
    lp.x = ndc.x
    lp.y = ndc.y
    lp.t = time

    // Movement tilt (only when moving) — eases back to rest when stopped
    const hover = !!flight?.hover
    const moving = Math.hypot(vel.current.x, vel.current.y) > 0.05 && !reduced && !pf.active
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
      }
    } else {
      // normal follow: place ship so NOSE TIP lands on pointer
      target.current.set(worldX, worldY, 0)
      // we want nose tip world pos == target; so group pos = target - rotated(noseOffset)
      // compute rotated nose offset using current rotation approximation (rest + tilt)
      const euler = new THREE.Euler(REST_ROTATION.x + tilt.current.x, REST_ROTATION.y, REST_ROTATION.z + tilt.current.z, 'XYZ')
      const q = new THREE.Quaternion().setFromEuler(euler)
      const off = noseOffset.clone().applyQuaternion(q)
      const desired = target.current.clone().sub(off)
      if (reduced) {
        current.current.copy(desired)
      } else {
        // frame-rate independent smoothing
        const k = 1 - Math.pow(1 - FOLLOW_LERP, safeDt * 60)
        current.current.lerp(desired, k)
      }
      g.position.copy(current.current)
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
      REST_ROTATION.x + tilt.current.x + floatX,
      REST_ROTATION.y,
      REST_ROTATION.z + tilt.current.z + floatRoll,
      'XYZ',
    )

    // visibility: hide when over interactive (modeRef) or no pointer yet
    const visible = mode === 'rocket' && ndc.ready === true
    g.visible = visible
  })

  return (
    <group ref={group}>
      <group ref={ship} scale={ROCKET_SCALE}>
        <primitive object={cloned} />
        {NOZZLE_POSITIONS.map((n, i) => (
          <EngineFlame key={i} position={[n.x, n.y, n.z]} powerRef={flamePower} reduced={reduced} />
        ))}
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
      if (modeRef.current === mode) return
      modeRef.current = mode
      root.classList.toggle('rocket-cursor-active', mode === 'rocket')
    }

    const onMove = (e) => {
      pointerNdc.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointerNdc.current.y = -(e.clientY / window.innerHeight) * 2 + 1
      pointerNdc.current.ready = true
      setMode(isInteractiveTarget(e.target) ? 'native' : 'rocket')
    }
    const onLeave = () => {
      modeRef.current = 'native'
      root.classList.remove('rocket-cursor-active')
      pointerNdc.current.ready = false
    }
    const onOver = (e) => {
      // keep mode in sync for keyboard focus / programmatic changes
      if (pointerNdc.current.ready) setMode(isInteractiveTarget(e.target) ? 'native' : 'rocket')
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
        camera={{ position: [0, 0, 8], fov: 45, near: 0.1, far: 50 }}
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
   Mobile rocket (no mouse): bottom-center, reacts to swipe up/down
   and exposes __rocketFlyTo for tap-to-planet.
   ──────────────────────────────────────────────────────────── */
function MobileRocket() {
  const reduced = prefersReducedMotion()
  const coarse = isCoarsePointer()
  const pointerNdc = useRef({ x: 0, y: -0.72, ready: true })
  const modeRef = useRef('rocket')

  useEffect(() => {
    if (!coarse) return undefined
    // On mobile, keep the rocket parked near bottom center; nudge slightly on touch move
    const onTouch = (e) => {
      const t = e.touches && e.touches[0]
      if (!t) return
      // subtle horizontal follow so it feels alive, but keep low
      pointerNdc.current.x = ((t.clientX / window.innerWidth) * 2 - 1) * 0.25
      pointerNdc.current.y = -0.72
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
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 10000,
      }}
    >
      <Canvas
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        dpr={[1, 1.25]}
        camera={{ position: [0, 0, 8], fov: 45, near: 0.1, far: 50 }}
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
