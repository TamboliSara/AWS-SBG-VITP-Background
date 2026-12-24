import { Texture } from 'ogl'

/**
 * Generates high-detail seamless equirectangular planetary surface maps on an
 * offscreen canvas (used as zero-latency procedural textures with automatic
 * optional upgrade from /textures/<name>.webp if present in public/).
 */

const textureCache = new Map()

function hash3(x, y, z, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(seed, 1274126177)
  n = (n ^ (n >>> 13)) >>> 0
  n = Math.imul(n, 1274126177) >>> 0
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function smooth(t) {
  return t * t * (3 - 2 * t)
}

function noise3(x, y, z, seed) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const iz = Math.floor(z)
  const fx = smooth(x - ix)
  const fy = smooth(y - iy)
  const fz = smooth(z - iz)

  const n000 = hash3(ix, iy, iz, seed)
  const n100 = hash3(ix + 1, iy, iz, seed)
  const n010 = hash3(ix, iy + 1, iz, seed)
  const n110 = hash3(ix + 1, iy + 1, iz, seed)
  const n001 = hash3(ix, iy, iz + 1, seed)
  const n101 = hash3(ix + 1, iy, iz + 1, seed)
  const n011 = hash3(ix, iy + 1, iz + 1, seed)
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed)

  const nx00 = n000 + (n100 - n000) * fx
  const nx10 = n010 + (n110 - n010) * fx
  const nx01 = n001 + (n101 - n001) * fx
  const nx11 = n011 + (n111 - n011) * fx
  const nxy0 = nx00 + (nx10 - nx00) * fy
  const nxy1 = nx01 + (nx11 - nx01) * fy
  return nxy0 + (nxy1 - nxy0) * fz
}

function fbm3(x, y, z, seed, octaves = 4) {
  let val = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < octaves; i++) {
    val += amp * noise3(x * freq, y * freq, z * freq, seed + i * 31)
    freq *= 2.07
    amp *= 0.5
  }
  return val
}

function lerpColor(a, b, t) {
  const k = Math.max(0, Math.min(1, t))
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ]
}

export const PLANET_SPECS = {
  hero: {
    name: 'hero',
    atmoColor: [0.22, 0.74, 0.97],
    atmoIntensity: 1.05,
    specStrength: 0.42,
    rotSpeed: 0.045,
    tilt: 0.22,
    seed: 11,
  },
  earth: {
    name: 'earth',
    textureFile: '/textures/earth.webp',
    atmoColor: [0.32, 0.68, 1.0],
    atmoIntensity: 0.98,
    specStrength: 0.35,
    rotSpeed: 0.055,
    tilt: 0.41,
    seed: 23,
  },
  moon: {
    name: 'moon',
    atmoColor: [0.68, 0.76, 0.88],
    atmoIntensity: 0.24,
    specStrength: 0.04,
    rotSpeed: 0.025,
    tilt: 0.12,
    seed: 37,
  },
  mars: {
    name: 'mars',
    textureFile: '/textures/mars.webp',
    atmoColor: [0.85, 0.42, 0.25],
    atmoIntensity: 0.46,
    specStrength: 0.06,
    rotSpeed: 0.052,
    tilt: 0.44,
    seed: 51,
  },
  jupiter: {
    name: 'jupiter',
    textureFile: '/textures/jupiter.webp',
    atmoColor: [0.82, 0.72, 0.58],
    atmoIntensity: 0.48,
    specStrength: 0.12,
    rotSpeed: 0.088,
    tilt: 0.06,
    seed: 67,
  },
  saturn: {
    name: 'saturn',
    textureFile: '/textures/saturn.webp',
    atmoColor: [0.88, 0.78, 0.56],
    atmoIntensity: 0.52,
    specStrength: 0.1,
    rotSpeed: 0.078,
    tilt: 0.46,
    hasRings: true,
    ringColors: [
      [0.72, 0.66, 0.54],
      [0.44, 0.39, 0.33],
    ],
    seed: 83,
  },
  neptune: {
    name: 'neptune',
    textureFile: '/textures/neptune.webp',
    atmoColor: [0.24, 0.48, 0.98],
    atmoIntensity: 0.95,
    specStrength: 0.22,
    rotSpeed: 0.062,
    tilt: 0.49,
    seed: 101,
  },
  uranus: {
    name: 'uranus',
    textureFile: '/textures/uranus.webp',
    atmoColor: [0.48, 0.85, 0.92],
    atmoIntensity: 0.85,
    specStrength: 0.18,
    rotSpeed: -0.054,
    tilt: 1.38,
    hasRings: true,
    ringColors: [
      [0.52, 0.78, 0.88],
      [0.24, 0.44, 0.58],
    ],
    seed: 113,
  },
  venus: {
    name: 'venus',
    textureFile: '/textures/venus.webp',
    atmoColor: [0.92, 0.72, 0.42],
    atmoIntensity: 0.78,
    specStrength: 0.12,
    rotSpeed: -0.022,
    tilt: 0.05,
    seed: 127,
  },
  mercury: {
    name: 'mercury',
    textureFile: '/textures/mercury.webp',
    atmoColor: [0.58, 0.60, 0.64],
    atmoIntensity: 0.16,
    specStrength: 0.05,
    rotSpeed: 0.028,
    tilt: 0.03,
    seed: 149,
  },
}

function paintPlanetCanvas(type, seed, width = 384, height = 192) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(width, height)
  const data = img.data

  for (let py = 0; py < height; py++) {
    const v = py / (height - 1)
    const lat = (v - 0.5) * Math.PI
    const cosLat = Math.cos(lat)
    const sinLat = Math.sin(lat)

    for (let px = 0; px < width; px++) {
      const u = px / width
      const lon = u * Math.PI * 2
      const sx = cosLat * Math.cos(lon)
      const sy = sinLat
      const sz = cosLat * Math.sin(lon)

      let rgb = [20, 40, 80]

      if (type === 'hero') {
        const base = fbm3(sx * 1.9, sy * 2.2, sz * 1.9, seed, 4)
        const swirl = fbm3(sx * 3.1 + base * 0.9, sy * 2.6, sz * 3.1 - base * 0.8, seed + 19, 3)
        const clouds = fbm3(sx * 3.6 + 1.4, sy * 5.2, sz * 3.6, seed + 47, 3)
        rgb = lerpColor([4, 24, 58], [14, 116, 178], base * 1.1)
        rgb = lerpColor(rgb, [56, 189, 248], Math.max(0, swirl - 0.42) * 1.7)
        rgb = lerpColor(rgb, [196, 238, 255], Math.max(0, clouds - 0.62) * 1.45)
        const polar = Math.pow(Math.abs(sinLat), 5.5)
        rgb = lerpColor(rgb, [186, 230, 253], polar * 0.45)
      } else if (type === 'earth') {
        const cont = fbm3(sx * 2.1, sy * 2.1, sz * 2.1, seed, 4)
        const detail = fbm3(sx * 5.2, sy * 5.2, sz * 5.2, seed + 12, 3)
        const clouds = fbm3(sx * 3.4 + 2.0, sy * 4.4, sz * 3.4, seed + 71, 3)
        const land = cont + (detail - 0.5) * 0.25
        if (land < 0.51) {
          rgb = lerpColor([5, 22, 62], [18, 86, 152], land / 0.51)
        } else {
          rgb = lerpColor([28, 78, 56], [108, 120, 88], Math.min(1, (land - 0.51) * 3.2))
        }
        const polar = Math.pow(Math.abs(sinLat), 6.2)
        rgb = lerpColor(rgb, [215, 232, 245], polar * 0.85)
        rgb = lerpColor(rgb, [235, 244, 255], Math.max(0, clouds - 0.56) * 1.65)
      } else if (type === 'mars') {
        const rock = fbm3(sx * 2.6, sy * 2.6, sz * 2.6, seed, 4)
        const dust = fbm3(sx * 5.5, sy * 5.5, sz * 5.5, seed + 29, 3)
        rgb = lerpColor([68, 28, 18], [182, 92, 52], rock * 1.15)
        rgb = lerpColor(rgb, [214, 132, 86], Math.max(0, dust - 0.52) * 0.9)
        const cap = Math.pow(Math.abs(sinLat), 9.0)
        rgb = lerpColor(rgb, [222, 210, 200], cap * 0.65)
      } else if (type === 'jupiter') {
        const warp = fbm3(sx * 2.2, sy * 3.4, sz * 2.2, seed, 3)
        const band = Math.sin((sy * 12 + warp * 2.1) * Math.PI) * 0.5 + 0.5
        const fine = fbm3(sx * 4.5, sy * 9.0, sz * 4.5, seed + 41, 3)
        rgb = lerpColor([102, 74, 52], [208, 178, 138], band * 0.72 + fine * 0.28)
        // Subtle Great Red Spot hint
        const spotDist = Math.hypot((u - 0.62) * 6.5, (v - 0.62) * 10.0)
        if (spotDist < 1.0) {
          rgb = lerpColor(rgb, [168, 76, 52], Math.pow(1 - spotDist, 1.8) * 0.75)
        }
      } else if (type === 'saturn') {
        const warp = fbm3(sx * 1.8, sy * 2.8, sz * 1.8, seed, 3)
        const band = Math.sin((sy * 10 + warp * 1.1) * Math.PI) * 0.5 + 0.5
        rgb = lerpColor([136, 118, 84], [220, 198, 148], band * 0.8 + warp * 0.2)
      } else if (type === 'neptune') {
        const storm = fbm3(sx * 2.4, sy * 4.2, sz * 2.4, seed, 4)
        const band = Math.sin((sy * 7 + storm * 1.4) * Math.PI) * 0.5 + 0.5
        rgb = lerpColor([14, 38, 118], [46, 108, 224], band * 0.65 + storm * 0.35)
        const streak = fbm3(sx * 4.0, sy * 8.0, sz * 4.0, seed + 55, 2)
        rgb = lerpColor(rgb, [132, 192, 255], Math.max(0, streak - 0.66) * 1.4)
      } else if (type === 'uranus') {
        const haze = fbm3(sx * 1.6, sy * 3.0, sz * 1.6, seed, 3)
        const band = Math.sin((sy * 5.0 + haze * 0.6) * Math.PI) * 0.5 + 0.5
        rgb = lerpColor([72, 148, 168], [156, 224, 232], band * 0.45 + haze * 0.55)
      } else if (type === 'venus') {
        const swirl = fbm3(sx * 2.2, sy * 3.6, sz * 2.2, seed, 4)
        const band = Math.sin((sy * 6.5 + swirl * 2.4) * Math.PI) * 0.5 + 0.5
        rgb = lerpColor([134, 92, 46], [228, 194, 128], band * 0.58 + swirl * 0.42)
      } else {
        // Moon / Mercury rocky cratered surface
        const regolith = fbm3(sx * 3.4, sy * 3.4, sz * 3.4, seed, 4)
        const craters = fbm3(sx * 8.5, sy * 8.5, sz * 8.5, seed + 33, 3)
        const pit = craters < 0.34 ? -0.18 : craters > 0.7 ? 0.08 : 0
        const baseL = Math.max(0.12, Math.min(0.92, regolith * 0.75 + 0.14 + pit))
        const tint = type === 'mercury' ? [1.0, 0.96, 0.92] : [0.92, 0.96, 1.04]
        rgb = [baseL * 210 * tint[0], baseL * 212 * tint[1], baseL * 222 * tint[2]]
      }

      const idx = (py * width + px) * 4
      data[idx] = Math.max(0, Math.min(255, Math.round(rgb[0])))
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(rgb[1])))
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(rgb[2])))
      data[idx + 3] = 255
    }
  }

  ctx.putImageData(img, 0, 0)
  return canvas
}

export function getPlanetTexture(gl, type) {
  const key = `${type}`
  if (textureCache.has(key)) {
    return textureCache.get(key)
  }

  const spec = PLANET_SPECS[type] || PLANET_SPECS.hero
  const canvas = paintPlanetCanvas(type, spec.seed)
  const texture = new Texture(gl, {
    image: canvas,
    generateMipmaps: true,
    minFilter: gl.LINEAR_MIPMAP_LINEAR,
    magFilter: gl.LINEAR,
    wrapS: gl.REPEAT,
    wrapT: gl.CLAMP_TO_EDGE,
  })
  textureCache.set(key, texture)

  // Optionally upgrade seamlessly if the user places photographic maps in /public/textures/
  if (spec.textureFile && typeof Image !== 'undefined') {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (texture && img.naturalWidth > 0) {
        texture.image = img
        texture.needsUpdate = true
      }
    }
    img.onerror = () => {
      // Keep procedural fallback silently
    }
    img.src = spec.textureFile
  }

  return texture
}

export function clearPlanetTextureCache() {
  textureCache.clear()
}
