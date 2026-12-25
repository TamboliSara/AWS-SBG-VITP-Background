import { worlds } from '../../data/worlds'
import { FOCAL_Z, PLANET_HORIZON, WORLD_SPACING } from '../../utils/spaceCamera'
import { createPlanet } from './Planet'
import { makeRingPass } from './ringPass'

const NEAR_DEPTH = FOCAL_Z / 3.6
const NEAR_SOFTNESS = 10
const DIVE_TRAVEL = 275

function smooth(value, low, high) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

// Smoothly saturating perspective depth: equals 1/FOCAL_Z perspective out in
// the corridor, with a C-infinity near-plane clamp so a planet can rush past
// the camera without a scale singularity or a separate exit animation.
function softDepth(depth) {
  const gap = depth - NEAR_DEPTH
  return NEAR_DEPTH + 0.5 * (gap + Math.sqrt(gap * gap + NEAR_SOFTNESS * NEAR_SOFTNESS))
}
const UNIT_SCALE = FOCAL_Z / softDepth(FOCAL_Z)
function perspectiveScale(depth) {
  return (FOCAL_Z / softDepth(depth)) / UNIT_SCALE
}

// One perspective ray per slot, valid on both sides of the camera plane.
// The vanishing point sits just below the hero center, so a planet rises from
// deep space, passes its hero slot at deltaZ = 0, and continues up-and-out
// along the same line as it passes behind the camera.
function placeOnRay({
  w,
  slot,
  sideSign,
  slotHeroX,
  slotHeroY,
  deltaZ,
  baseRadius,
  hoverBoost,
  portrait,
  reduced,
  time,
  camAim,
}) {
  const pScale = perspectiveScale(FOCAL_Z + deltaZ)
  const farT = smooth(Math.max(0, deltaZ), 0, WORLD_SPACING * 0.88)
  const farBalance = w.rings ? 1 : 1 - 0.28 * farT
  const depthParallax = farT * 0.0022
  const vpX = portrait ? sideSign * 0.16 : sideSign * 0.08
  const vpY = portrait ? -0.07 : -(0.05 + Math.cos(slot * 1.5 + 0.4) * 0.10)
  const bobX = reduced ? 0 : Math.sin(time * 0.18 + slot * 1.9) * 0.01 * farT
  const bobY = reduced ? 0 : Math.cos(time * 0.14 + slot * 2.3) * 0.008 * farT
  const aimX = vpX + bobX - camAim.x * depthParallax
  const aimY = vpY + bobY - camAim.y * depthParallax
  return {
    cx: aimX + (slotHeroX - aimX) * pScale,
    cy: aimY + (slotHeroY - aimY) * pScale,
    radius: baseRadius * pScale * hoverBoost * farBalance,
    farT,
  }
}

function projectSlot(params) {
  const { deltaZ, isActive, diveFadeOthers, hover } = params
  const { cx, cy, radius, farT } = placeOnRay(params)
  const horizonFade = 1 - smooth(deltaZ, WORLD_SPACING * 1.08, PLANET_HORIZON)
  const depthDim = 1 - 0.16 * smooth(deltaZ, 0, PLANET_HORIZON)
  // Fade while the planet is still sweeping past the camera, before the
  // near-plane perspective clamp flattens its motion.
  const pastFade = 1 - smooth(-deltaZ, 110, 430)
  return {
    cx,
    cy,
    radius,
    opacity: horizonFade * depthDim * pastFade * (isActive ? 1 : diveFadeOthers),
    haze: smooth(deltaZ, 1200, PLANET_HORIZON) * 0.26,
    intensity: (isActive ? 1 + 0.45 * hover : 0.92 + 0.25 * (1 - farT)) + 0.05 * smooth(-deltaZ, 0, 240),
    planeAngle: 0.33,
    tilt: 0.295,
  }
}

/**
 * Corridor orchestrator for the six worlds: computes screen-space placement,
 * perspective scale, dive/station animation, and ring-debris passes, then
 * delegates each globe draw to the single-planet renderer.
 */
export function makePlanets(gl, geometry, flight, target, wake) {
  const planet = createPlanet(gl, geometry, {
    wake,
    onTextureError: (world) => {
      if (world === flight.world) target.current?.closest('.flight')?.classList.add('fallback')
    },
  })
  let ringPass
  let hover = 0

  // A landing keeps the exact same forward motion as the corridor pass: zoom
  // simply continues deltaZ past the camera plane, while the camera banks into
  // the rocky horizon or the station flyby/dock framing.
  function divePlacement(w, zoom, { slotHeroX, slotHeroY, baseRadius, width, height, portrait, reduced }) {
    const ray = placeOnRay({
      w,
      slot: w.index,
      sideSign: w.index % 2 === 0 ? 1 : -1,
      slotHeroX,
      slotHeroY,
      deltaZ: -DIVE_TRAVEL * smooth(zoom, 0.08, 0.86),
      baseRadius,
      hoverBoost: 1 + 0.03 * hover,
      portrait,
      reduced,
      time: 0,
      camAim: { x: 0, y: 0 },
    })
    const pan = smooth(zoom, 0.06, 0.72)
    let cx = ray.cx + (-0.29 - ray.cx) * pan
    let cy = ray.cy + (-0.2 - ray.cy) * pan
    let radius = ray.radius * (portrait ? 1 + 0.15 * pan : 1)
    let planeAngle = 0.33
    let tilt = 0.295
    let opacity = 1 - smooth(zoom, 0.63, 0.86)
    const intensity = 1 + 0.45 * hover + 0.8 * smooth(zoom, 0, 0.12)
    if (w.station) {
      const approach = smooth(zoom, 0.08, 0.51)
      const dock = smooth(zoom, 0.53, 0.92)
      const flyby = approach * (1 - dock)
      const short = Math.min(width, height)
      const near = short * (w.rings ? 0.62 : 0.73)
      const finalRadius = portrait
        ? Math.min(width * (w.rings ? 0.32 : 0.4), height * 0.19)
        : Math.min(width * (w.rings ? 0.131 : 0.222), height * 0.34)
      radius = radius * (1 - approach) + near * flyby + finalRadius * dock
      cx = cx * (1 - approach) + (w.rings ? -0.18 : 0.65) * flyby + (portrait ? 0 : 0.57) * dock
      cy = cy * (1 - approach) + 0.23 * flyby + (portrait ? -0.21 : 0.17) * dock
      planeAngle = 0.33 - 0.29 * flyby - 0.12 * dock
      tilt = 0.295 - 0.215 * flyby
      opacity = 1
    }
    return { cx, cy, radius, opacity, intensity, haze: 0, planeAngle, tilt }
  }

  function draw(width, height, time, dt, camAim = { x: 0, y: 0 }) {
    const { world, zoom, reduced } = flight
    if (flight.phase === 'LANDED' && (!world.station || (!reduced && window.scrollY >= height))) return
    if (!target.current) return

    const box = target.current.getBoundingClientRect()
    const orbitEl = target.current.closest('.orbit')
    const orbitBox = orbitEl ? orbitEl.getBoundingClientRect() : null
    const portrait = width <= height || width / height <= 0.8
    const minBox = Math.min(box.width, box.height)
    if (minBox <= 0) return

    hover += ((flight.hover && !reduced ? 1 : 0) - hover) * (1 - Math.exp(-dt * 11))

    // Compute symmetric LEFT and RIGHT hero planet centers from the .orbit container
    // so planets stay anchored to their own side with zero jump when text swaps mid-flight.
    const boxCenterNdcX = ((box.left + box.width * 0.5) * 2) / width - 1
    const boxCenterNdcY = 1 - ((box.top + box.height * 0.5) * 2) / height
    let rightHeroX = boxCenterNdcX
    let leftHeroX = boxCenterNdcX
    if (!portrait && orbitBox) {
      const innerPad = width * 0.055
      const zoneW = (orbitBox.width - innerPad * 2) * 0.49
      const rightCenterPx = orbitBox.right - innerPad - zoneW * 0.5
      const leftCenterPx = orbitBox.left + innerPad + zoneW * 0.5
      rightHeroX = (rightCenterPx * 2) / width - 1
      leftHeroX = (leftCenterPx * 2) / width - 1
    }
    const diveFadeOthers = 1 - smooth(zoom, 0, 0.32)
    const inDive =
      zoom > 0 ||
      flight.phase === 'LANDING' ||
      flight.phase === 'TAKEOFF' ||
      flight.phase === 'LANDED'

    // Self-heal only if a truly mismatched HMR world state occurs while not drifting or gliding.
    if (flight.phase === 'HUB' && !flight.autopilot) {
      const expectedSlot = Math.round(flight.z / WORLD_SPACING)
      const expectedIdx = ((expectedSlot % worlds.length) + worlds.length) % worlds.length
      if (flight.proximity > 0.99 && expectedIdx !== world.index && Math.abs(flight.z - expectedSlot * WORLD_SPACING) < 4) {
        const syncedZ = world.index * WORLD_SPACING
        flight.z = syncedZ
        flight.targetZ = syncedZ
        flight.destinationZ = syncedZ
      }
    }

    // Render only the outgoing (-1), current (0), next (+1), and emerging (+2) slots back-to-front.
    // The horizon fade keeps only the single next planet visible when parked at a world.
    const baseSlot = Math.round(flight.z / WORLD_SPACING)
    const slots = []
    for (let k = 2; k >= -1; k--) {
      slots.push(baseSlot + k)
    }

    for (const slot of slots) {
      const worldIndex = ((slot % worlds.length) + worlds.length) % worlds.length
      const w = worlds[worldIndex]
      const slotZ = slot * WORLD_SPACING
      const deltaZ = slotZ - flight.z
      const isActive =
        w === world && (inDive ? Math.abs(deltaZ) < WORLD_SPACING * 0.9 : Math.abs(deltaZ) < WORLD_SPACING * 0.52)

      // Skip planets well past the camera or beyond the deep horizon.
      if (deltaZ < -720 || deltaZ > PLANET_HORIZON) continue
      if (!isActive && diveFadeOthers <= 0.005) continue

      // Even worlds anchor RIGHT (text LEFT); odd worlds anchor LEFT (text RIGHT).
      const sideSign = worldIndex % 2 === 0 ? 1 : -1
      const slotHeroX = portrait ? boxCenterNdcX : sideSign > 0 ? rightHeroX : leftHeroX
      const slotHeroY = boxCenterNdcY

      // Base hero radius matches .planet-zone so the parked globe aligns with its hit target.
      const baseRadius = minBox * (w.rings ? 0.22 : 0.46)
      const hoverBoost = isActive ? 1 + 0.03 * hover : 1
      const placement = isActive && inDive
        ? divePlacement(w, zoom, { slotHeroX, slotHeroY, baseRadius, width, height, portrait, reduced })
        : projectSlot({
            w,
            slot,
            sideSign,
            slotHeroX,
            slotHeroY,
            deltaZ,
            baseRadius,
            hoverBoost,
            isActive,
            diveFadeOthers,
            portrait,
            reduced,
            time,
            camAim,
            hover,
          })

      // Give each world a deterministic base rotation phase so it never resets abruptly.
      const spinOffset = 0.125 + (worldIndex * 0.17) % 1
      planet.render({
        world: w,
        ...placement,
        width,
        height,
        spinOffset,
        ringSoft: 1 - smooth(placement.radius, 22, 95),
        time,
      })

      if (isActive && w.rings && !reduced && zoom > 0.28 && zoom < 0.75) {
        ringPass ??= makeRingPass(gl)
        ringPass.draw((zoom - 0.28) / 0.47, width, height)
      }
    }
    // Guarantee the active destination world always renders during a dive/landing even if z lagged.
    if (inDive && !slots.some((s) => ((s % worlds.length) + worlds.length) % worlds.length === world.index)) {
      const sideSign = world.index % 2 === 0 ? 1 : -1
      const slotHeroX = portrait ? boxCenterNdcX : sideSign > 0 ? rightHeroX : leftHeroX
      const slotHeroY = boxCenterNdcY
      const baseRadius = minBox * (world.rings ? 0.22 : 0.46)
      const placement = divePlacement(world, zoom, { slotHeroX, slotHeroY, baseRadius, width, height, portrait, reduced })
      planet.render({
        world,
        ...placement,
        width,
        height,
        spinOffset: 0.125 + (world.index * 0.17) % 1,
        ringSoft: 1 - smooth(placement.radius, 22, 95),
        time,
      })
    }
  }

  return {
    draw,
    dispose() {
      planet.dispose()
      ringPass?.dispose()
    },
  }
}
