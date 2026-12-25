import { Mesh, Program, Texture } from 'ogl'
import { worlds } from '../../data/worlds'
import { planetFragment, planetVertex } from './planetShaders'

/**
 * Single-planet OGL renderer: owns the shader program, its quad mesh, and the
 * preloaded equirectangular surface maps. Knows nothing about corridor layout
 * or flight state — callers pass the computed screen-space placement per frame.
 */
export function createPlanet(gl, geometry, { wake, onTextureError } = {}) {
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
    vertex: planetVertex,
    fragment: planetFragment,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
  const mesh = new Mesh(gl, { geometry, program, frustumCulled: false })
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
      wake?.()
    }
    img.onerror = () => {
      if (!disposed) onTextureError?.(w)
    }
    img.src = w.texture
  }

  function render({
    world,
    cx,
    cy,
    radius,
    width,
    height,
    spinOffset,
    opacity,
    intensity,
    haze,
    planeAngle,
    tilt,
    ringSoft,
    time,
  }) {
    const tex = textureCache.get(world.id)
    if (!tex || opacity <= 0.004 || radius <= 1.2) return
    uniforms.surfaceMap.value = tex
    uniforms.center.value[0] = cx
    uniforms.center.value[1] = cy
    uniforms.scale.value[0] = (radius * 2) / width
    uniforms.scale.value[1] = (radius * 2) / height
    uniforms.extent.value = world.rings ? 2.06 : 1.19
    uniforms.air.value = world.color
    uniforms.spin.value = spinOffset + (time * world.speed) / 6.283
    uniforms.intensity.value = intensity
    uniforms.rings.value = Number(!!world.rings)
    uniforms.edge.value = Math.min(0.06, 0.9 / radius)
    uniforms.haze.value = haze
    uniforms.ringSoft.value = ringSoft
    uniforms.opacity.value = opacity
    uniforms.ringPlane.value[0] = Math.cos(planeAngle)
    uniforms.ringPlane.value[1] = Math.sin(planeAngle)
    uniforms.ringPlane.value[2] = tilt
    gl.renderer.render({ scene: mesh, clear: false })
  }

  return {
    render,
    dispose() {
      disposed = true
      for (const img of images) img.onload = img.onerror = null
      for (const tex of textureCache.values()) gl.deleteTexture(tex.texture)
      textureCache.clear()
      program.remove()
    },
  }
}
