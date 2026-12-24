import { Mesh, Program, Texture } from 'ogl'
import { worlds } from '../../data/worlds'
import { FOCAL_Z, PLANET_HORIZON, WORLD_SPACING } from '../../utils/spaceCamera'
import { makeRingPass } from './ringPass'

const vertex = /* glsl */ `
  attribute vec3 position;
  uniform vec2 center;
  uniform vec2 scale;
  uniform float extent;
  varying vec2 p;
  void main(){
    p = position.xy * extent;
    gl_Position = vec4(center + p * scale, 0., 1.);
  }
`

// Orthographic ray/sphere intersection with subtle distance haze & anti-aliased rings.
const fragment = /* glsl */ `
  precision highp float;
  varying vec2 p;
  uniform sampler2D surfaceMap;
  uniform float spin, rings, intensity, opacity, edge, haze, ringSoft;
  uniform vec3 ringPlane;
  uniform vec3 air;
  uniform vec3 fogColor;
  void main(){
    float r = length(p);
    vec2 q = mat2(ringPlane.x,-ringPlane.y,ringPlane.y,ringPlane.x)*p;
    float orbit = length(vec2(q.x,q.y/ringPlane.z));
    float ringDepth = -q.y*sqrt(1.-ringPlane.z*ringPlane.z)/ringPlane.z;
    bool band = rings>.5 && orbit>1.19 && orbit<2.04;
    if(r>1.22 && !band) discard;
    float z = sqrt(max(0.,1.-r*r));
    vec3 n = vec3(p,z);
    vec3 light = normalize(vec3(.82,.47,.44));
    float incidence = dot(light,n);
    float day = smoothstep(-.24,.28,incidence);
    float rim = pow(1.-z,3.1);
    vec2 axis = rings>.5 ? vec2(q.x,q.y*sqrt(1.-ringPlane.z*ringPlane.z)+z*ringPlane.z)
                         : mat2(.972,-.235,.235,.972)*p;
    float axisZ = rings>.5 ? z*sqrt(1.-ringPlane.z*ringPlane.z)-q.y*ringPlane.z : z;
    vec2 uv = vec2(fract(.5+atan(axis.x,axisZ)/6.2831853+spin),.5+asin(clamp(axis.y,-1.,1.))/3.1415926);
    vec3 albedo = texture2D(surfaceMap,uv).rgb;
    vec3 color = albedo*(.065+day*(.30+.92*max(incidence,0.)));
    color += air*(.07+.36*day)*rim*intensity;
    color = mix(color, fogColor, haze);
    float halo = exp(-max(r-1.,0.)*28.)*(.10+.42*day)*intensity*(1.-haze*0.35);
    float disk = 1.-smoothstep(1.-edge,1.+edge,r);
    float alpha = mix(halo,1.,disk);
    color = mix(mix(air,fogColor,haze*0.6),color,disk);
    if(band && (ringDepth>z || r>1.)) {
      float fine = (.08*sin(orbit*70.)+.05*sin(orbit*198.)+.055*sin(orbit*293.))*(1.-ringSoft);
      float bands = .74 + fine;
      float gap = mix(smoothstep(.008,.024,abs(orbit-1.74)), .78, ringSoft*0.45);
      float density = bands*gap*smoothstep(1.19,1.31,orbit)*(1.-smoothstep(1.98,2.04,orbit));
      vec3 hit = vec3(p,ringDepth);
      float shade = smoothstep(.94,1.06,length(hit+light*max(0.,-dot(hit,light))));
      vec3 dust = mix(vec3(.68,.51,.34),vec3(1.,.91,.74),bands)*(.28+.72*shade);
      dust = mix(dust, fogColor, haze*0.85);
      color = mix(color,dust,density/max(.001,density+alpha*(1.-density)));
      alpha = density+alpha*(1.-density);
    }
    gl_FragColor = vec4(color,alpha*opacity);
  }
`

function smooth(value, low, high) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value))
}

export function makePlanet(gl, geometry, flight, target, wake) {
  const uniforms = {
    center: { value: [0, 0] },
    scale: { value: [1, 1] },
    extent: { value: 1 },
    spin: { value: 0 },
    rings: { value: 0 },
    ringPlane: { value: [Math.cos(0.33), Math.sin(0.33), 0.295] },
    air: { value: [1, 1, 1] },
    fogColor: { value: [0.06, 0.09, 0.19] },
    intensity: { value: 1 },
    opacity: { value: 1 },
    edge: { value: 0.005 },
    haze: { value: 0 },
    ringSoft: { value: 0 },
    surfaceMap: { value: null },
  }
  const program = new Program(gl, {
    vertex,
    fragment,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
  const mesh = new Mesh(gl, { geometry, program, frustumCulled: false })
  let ringPass
  let hover = 0
  let disposed = false

  // Preload & cache all 6 world textures so approaching/distant planets are always visible.
  const textureCache = new Map()
  const images = []
  for (const w of worlds) {
    const img = new Image()
    images.push(img)
    img.onload = () => {
      if (disposed) return
      const tex = new Texture(gl, {
        image: img,
        wrapS: gl.REPEAT,
        wrapT: gl.CLAMP_TO_EDGE,
        generateMipmaps: false,
        minFilter: gl.LINEAR,
        magFilter: gl.LINEAR,
      })
      textureCache.set(w.id, tex)
      wake()
    }
    img.onerror = () => {
      if (!disposed && w === flight.world) target.current?.closest('.flight')?.classList.add('fallback')
    }
    img.src = w.texture
  }

  function renderWorld(w, cx, cy, radius, width, height, spinOffset, opacity, intensity, haze, planeAngle, tilt, time) {
    const tex = textureCache.get(w.id)
    if (!tex || opacity <= 0.004 || radius <= 1.2) return
    uniforms.surfaceMap.value = tex
    uniforms.center.value[0] = cx
    uniforms.center.value[1] = cy
    uniforms.scale.value[0] = (radius * 2) / width
    uniforms.scale.value[1] = (radius * 2) / height
    uniforms.extent.value = w.rings ? 2.06 : 1.19
    uniforms.air.value = w.color
    uniforms.spin.value = spinOffset + (time * w.speed) / 6.283
    uniforms.intensity.value = intensity
    uniforms.rings.value = Number(!!w.rings)
    uniforms.edge.value = Math.min(0.06, 0.9 / radius)
    uniforms.haze.value = haze
    uniforms.ringSoft.value = 1 - smooth(radius, 22, 95)
    uniforms.opacity.value = opacity
    uniforms.ringPlane.value[0] = Math.cos(planeAngle)
    uniforms.ringPlane.value[1] = Math.sin(planeAngle)
    uniforms.ringPlane.value[2] = tilt
    gl.renderer.render({ scene: mesh, clear: false })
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
      let cx = slotHeroX
      let cy = slotHeroY
      let radius = baseRadius
      let opacity = 1
      let haze = 0
      let intensity = 1
      let planeAngle = 0.33
      let tilt = 0.295

      if (isActive && inDive) {
        // Active destination world diving into orbit / station / surface.
        const centerT = smooth(zoom, 0.25 / 2.45, 0.7 / 2.45)
        const entryT = smooth(zoom, 0.7 / 2.45, 2.1 / 2.45)
        radius =
          baseRadius *
          (1 + 0.03 * hover) *
          Math.pow(Math.max(2, (Math.hypot(width, height) * 0.77) / baseRadius), entryT)
        cx = slotHeroX * (1 - centerT) - 0.29 * entryT
        cy = slotHeroY * (1 - centerT) - 0.2 * entryT
        intensity = 1 + 0.45 * hover + 0.8 * smooth(zoom, 0, 0.12)
        if (w.station) {
          const approach = smooth(zoom, 0.08, 0.51)
          const dock = smooth(zoom, 0.53, 0.92)
          const flyby = approach * (1 - dock)
          const short = Math.min(width, height)
          const near = short * (w.rings ? 0.62 : 0.73)
          const finalRadius = portrait
            ? Math.min(width * (w.rings ? 0.32 : 0.4), height * 0.19)
            : Math.min(width * (w.rings ? 0.131 : 0.222), height * 0.34)
          const start = baseRadius * (1 + 0.03 * hover)
          radius = start * (1 - approach) + near * flyby + finalRadius * dock
          cx = cx * (1 - approach) + (w.rings ? -0.18 : 0.65) * flyby + (portrait ? 0 : 0.57) * dock
          cy = cy * (1 - approach) + 0.23 * flyby + (portrait ? -0.21 : 0.17) * dock
          planeAngle = 0.33 - 0.29 * flyby - 0.12 * dock
          tilt = 0.295 - 0.215 * flyby
          opacity = 1
        } else {
          opacity = 1 - smooth(zoom, 0.63, 0.86)
        }
      } else {
        // Real continuous 3D corridor perspective:
        // - deltaZ > 0: planet ahead in deep space, clearly visible on its alternating side
        // - deltaZ < 0: planet sweeping past the camera toward its own outer edge
        const pScale =
          deltaZ >= 0
            ? FOCAL_Z / (FOCAL_Z + deltaZ)
            : Math.min(2.3, FOCAL_Z / Math.max(195, FOCAL_Z + deltaZ))

        const hoverBoost = isActive ? 1 + 0.03 * hover : 1

        if (deltaZ >= 0) {
          const farT = smooth(deltaZ, 0, WORLD_SPACING * 0.88)
          // Match ASTRAL's vast sense of scale: small distant jewel far down the corridor.
          const farBalance = w.rings ? 1 : 1 - 0.28 * farT
          radius = baseRadius * pScale * hoverBoost * farBalance
          const depthParallax = farT * 0.0022
          // Keep the upcoming world deeper toward center corridor so there's wide space between worlds.
          const vpX = portrait ? sideSign * 0.16 : sideSign * 0.08
          const vpY = portrait ? 0.07 : 0.05 + Math.cos(slot * 1.5 + 0.4) * 0.10
          // Subtle orbital float so the distant world feels alive.
          const bobX = reduced ? 0 : Math.sin(time * 0.18 + slot * 1.9) * 0.01 * farT
          const bobY = reduced ? 0 : Math.cos(time * 0.14 + slot * 2.3) * 0.008 * farT

          cx = slotHeroX * (1 - farT) + vpX * farT + bobX - camAim.x * depthParallax
          cy = slotHeroY * (1 - farT) + vpY * farT + bobY - camAim.y * depthParallax

          // Only the single next planet (deltaZ ~ 2400) is visible; anything further emerges softly during travel.
          const horizonFade = 1 - smooth(deltaZ, WORLD_SPACING * 1.08, PLANET_HORIZON)
          const depthDim = 1 - 0.16 * smooth(deltaZ, 0, PLANET_HORIZON)
          haze = smooth(deltaZ, 1200, PLANET_HORIZON) * 0.26
          opacity = horizonFade * depthDim * (isActive ? 1 : diveFadeOthers)
          intensity = isActive ? 1 + 0.45 * hover : 0.92 + 0.25 * (1 - farT)
        } else {
          radius = baseRadius * pScale * hoverBoost
          // Planet leaving behind the camera: sweeps smoothly past its own outer corner
          // (right planets sweep up-right; left planets sweep up-left like ASTRAL's Jupiter).
          const pastT = clamp(-deltaZ / 720, 0, 1)
          const easePast = pastT * pastT * (1.2 - 0.2 * pastT)
          if (portrait) {
            cx = slotHeroX + sideSign * easePast * 0.72
            cy = slotHeroY - easePast * 1.05
          } else {
            cx = slotHeroX + sideSign * easePast * 0.95
            cy = slotHeroY + easePast * 0.62
          }
          opacity = (1 - smooth(pastT, 0.55, 1.0)) * (isActive ? 1 : diveFadeOthers)
          haze = 0
          intensity = 1.05
        }
      }

      // Give each world a deterministic base rotation phase so it never resets abruptly.
      const spinOffset = 0.125 + (worldIndex * 0.17) % 1
      renderWorld(w, cx, cy, radius, width, height, spinOffset, opacity, intensity, haze, planeAngle, tilt, time)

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
      const centerT = smooth(zoom, 0.25 / 2.45, 0.7 / 2.45)
      const entryT = smooth(zoom, 0.7 / 2.45, 2.1 / 2.45)
      let radius =
        baseRadius * Math.pow(Math.max(2, (Math.hypot(width, height) * 0.77) / baseRadius), entryT)
      let cx = slotHeroX * (1 - centerT) - 0.29 * entryT
      let cy = slotHeroY * (1 - centerT) - 0.2 * entryT
      let planeAngle = 0.33
      let tilt = 0.295
      let opacity = 1 - smooth(zoom, 0.63, 0.86)
      if (world.station) {
        const approach = smooth(zoom, 0.08, 0.51)
        const dock = smooth(zoom, 0.53, 0.92)
        const flyby = approach * (1 - dock)
        const short = Math.min(width, height)
        const near = short * (world.rings ? 0.62 : 0.73)
        const finalRadius = portrait
          ? Math.min(width * (world.rings ? 0.32 : 0.4), height * 0.19)
          : Math.min(width * (world.rings ? 0.131 : 0.222), height * 0.34)
        radius = baseRadius * (1 - approach) + near * flyby + finalRadius * dock
        cx = cx * (1 - approach) + (world.rings ? -0.18 : 0.65) * flyby + (portrait ? 0 : 0.57) * dock
        cy = cy * (1 - approach) + 0.23 * flyby + (portrait ? -0.21 : 0.17) * dock
        planeAngle = 0.33 - 0.29 * flyby - 0.12 * dock
        tilt = 0.295 - 0.215 * flyby
        opacity = 1
      }
      renderWorld(world, cx, cy, radius, width, height, 0.125 + (world.index * 0.17) % 1, opacity, 1, 0, planeAngle, tilt, time)
    }
  }

  return {
    draw,
    dispose() {
      disposed = true
      for (const img of images) img.onload = img.onerror = null
      for (const tex of textureCache.values()) gl.deleteTexture(tex.texture)
      textureCache.clear()
      ringPass?.dispose()
      program.remove()
    },
  }
}
