// Original deterministic height fields and station silhouettes. No external assets.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

await mkdir('public/horizons', { recursive: true })
let seed = 20261224
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const grid = Float32Array.from({ length: 65536 }, random)
const at = (x, y) => grid[(x & 255) + ((y & 255) << 8)]
const mix = (a, b, t) => a + (b - a) * t
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y)
  return mix(mix(at(i, j), at(i + 1, j), x - i), mix(at(i, j + 1), at(i + 1, j + 1), x - i), y - j)
}
function terrain(x, y) {
  let sum = 0
  for (let scale = 128; scale >= 1; scale /= 2) sum += (noise(x / scale, y / scale) - 0.5) * scale ** 0.88
  return sum
}
function raster(width, height) {
  const data = Buffer.alloc(width * height * 4)
  return {
    pixel(x, y, rgb, light, alpha = 255) {
      const i = (y * width + x) * 4
      for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, Math.max(0, rgb[c] * light))
      data[i + 3] = alpha
    },
    export() {
      return sharp(data, { raw: { width, height, channels: 4 } })
    },
  }
}

const moon = raster(1024, 512)
const heights = new Float32Array(1024 * 512)
for (let i = 0; i < heights.length; i++) heights[i] = terrain(i % 1024, i >> 10) * 0.37
for (let k = 0; k < 2200; k++) {
  const r = 2 + random() ** 6 * 29,
    cx = Math.floor(random() * 1024),
    cy = Math.floor(random() * 512)
  for (let y = -Math.ceil(r); y <= r; y++)
    for (let x = -Math.ceil(r); x <= r; x++) {
      const d = Math.hypot(x, y) / r
      if (d < 1)
        heights[(cy + y) * 1024 + ((cx + x) & 1023)] +=
          r * (0.23 * Math.exp(-((d - 0.81) ** 2) * 110) - 0.32 * Math.max(0, 1 - d * d * 1.5))
    }
}
for (let i = 0; i < heights.length; i++)
  moon.pixel(
    i % 1024,
    i >> 10,
    [185, 184, 181],
    0.83 + heights[i] * 0.009 + (heights[i] - heights[i + 1] || 0) * 0.19 + random() * 0.12,
  )
await moon.export().webp({ quality: 84 }).toFile('public/textures/moon.webp')

const width = 1920,
  height = 480
const palettes = {
  team: [88, 171, 246],
  about: [189, 197, 211],
  events: [245, 109, 65],
}

function station(index) {
  const color = ['#ffd17f', '#ffceb1', '#77dcff'][index]
  const deck = [352, 398, 332][index]
  let paths = '<rect y="' + deck + '" width="1920" height="160" fill="#070c15"/>'
  for (let x = 0; x < 1920; x += 60) {
    paths += '<path stroke="#374353" d="M' + x + ' ' + deck + 'l' + (x - 960) * 0.9 + ' 160"/>'
    paths += '<rect x="' + x + '" y="' + (deck + 9) + '" width="32" height="3" fill="' + color + '"/>'
  }
  for (const x of [0, 1920]) {
    paths += '<g transform="translate(' + x + ' ' + deck + ') scale(' + (x ? -1 : 1) + ' 1)">'
    const count = [6, 2, 4][index]
    for (let j = 0; j < count; j++) {
      const h = Math.round(70 + random() * 156),
        pos = 130 + j * 108
      paths +=
        '<g transform="translate(' +
        pos +
        ' ' +
        -h +
        ')"><path fill="#0d1421" stroke="#485063" d="M0 0h42l14 24v' +
        h +
        'h-66V36z"/>'
      paths +=
        '<path stroke="#8196a6" stroke-width="3" d="M18 0v-51M34 0v-21"/><circle cx="18" cy="-51" r="3" fill="' +
        color +
        '"/>'
      for (let y = 26; y < h; y += 16)
        paths += '<path stroke="' + color + '" stroke-width="3" stroke-dasharray="9 5" d="M6 ' + y + 'h38"/>'
      paths += '</g>'
    }
    paths +=
      '<path stroke="#111b2b" stroke-width="12" fill="none" d="M0 -80h750l70 80M460 -80v80M654 -80v80"/><path fill="none" stroke="' +
      color +
      '" stroke-width="2" d="M0 -87h750l70 80"/></g>'
  }
  return Buffer.from('<svg width="1920" height="480" xmlns="http://www.w3.org/2000/svg">' + paths + '</svg>')
}

for (const [index, [name, rgb]] of Object.entries(palettes).entries()) {
  const img = raster(width, height)

  // Project successive ridgelines, with directional rock shading and aerial perspective.
  for (let depth = 0; depth < 460; depth++) {
    let prev = 0
    for (let x = 0; x < width; x++) {
      const value = terrain(x + index * 1541, depth * 2 + index * 914)
      const slope = value - prev
      prev = value
      const cliff = (Math.abs(x - 960) / 960) ** 1.5 * 78
      const ridge = Math.max(0, Math.round(165 + depth * 0.91 - cliff + value * (depth < 180 ? 2.5 : 0.85)))
      const lit = 0.13 + Math.min(0.56, Math.max(0, slope * 0.17)) + 0.46 * Math.exp(-depth / 60)
      for (let y = ridge; y < Math.min(ridge + 20, height); y++) {
        img.pixel(x, y, rgb, (lit + random() * 0.08) * (1 - y / 550))
      }
    }
  }
  if (index === 1)
    for (let i = 0; i < 80; i++) {
      const cx = Math.floor(random() * width),
        cy = Math.floor(315 + random() * 160),
        r = 6 + Math.floor(random() * 95)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          const d = Math.hypot(x, y * 6) / r
          if (d < 1 && cx + x >= 0 && cx + x < width)
            img.pixel(cx + x, cy + y, rgb, 0.08 + (0.04 * x) / r + 0.18 * (d > 0.9) + random() * 0.05)
        }
    }
  const info = await img
    .export()
    .webp({ quality: 82 })
    .toFile('public/horizons/' + name + '.webp')
  console.log(name, info.size)
}

// Leave the sky transparent so the live planet stays visible from the deck.
for (const [i, name] of ['home', 'gallery', 'join'].entries()) {
  const info = await sharp(station(i))
    .webp({ quality: 90 })
    .toFile('public/horizons/' + name + '.webp')
  console.log(name, info.size)
}
