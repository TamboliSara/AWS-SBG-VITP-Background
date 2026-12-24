// Earth land mask from Natural Earth, public domain, 1:110m.
// Pass the GeoJSON as an argument to rebuild without a network connection.
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'

const source =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson'
const data = process.argv[2]
  ? JSON.parse(await readFile(process.argv[2], 'utf8'))
  : await (await fetch(source)).json()
const w = 1920,
  h = 960
const paths = data.features
  .flatMap((f) =>
    f.geometry.coordinates.map(
      (ring) =>
        'M' + ring.map(([x, y]) => [((x + 180) * w) / 360, ((90 - y) * h) / 180].join(',')).join('L') + 'Z',
    ),
  )
  .join('')
const mask = await sharp(
  Buffer.from('<svg width="1920" height="960"><path fill-rule="evenodd" d="' + paths + '"/></svg>'),
)
  .extractChannel(3)
  .raw()
  .toBuffer()
const coast = await sharp(mask, { raw: { width: w, height: h, channels: 1 } })
  .blur(6)
  .greyscale()
  .raw()
  .toBuffer()
const pixels = Buffer.alloc(w * h * 3)
let seed = 712
const noise = Float32Array.from(
  { length: 65536 },
  () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
)
const val = (x, y) => noise[(x & 255) + ((y & 255) << 8)]
const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => Math.min(1, Math.max(0, x))
function fbm(x, y) {
  let sum = 0
  for (let k = 128; k >= 1; k /= 2) {
    const u = x / k,
      v = y / k,
      i = Math.floor(u),
      j = Math.floor(v)
    sum +=
      mix(mix(val(i, j), val(i + 1, j), u - i), mix(val(i, j + 1), val(i + 1, j + 1), u - i), v - j) *
      Math.sqrt(k)
  }
  return sum / 36
}
const blue = [9, 42, 97],
  turquoise = [20, 133, 164],
  green = [44, 91, 54],
  sand = [203, 166, 108],
  white = [247, 251, 255]
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const i = y * w + x,
      lat = 90 - (180 * y) / h,
      lon = (x * 360) / w - 180
    const n = fbm(x, y),
      elevation = fbm(x * 4, y * 4)
    const dry = clamp(
      1 -
        Math.abs(Math.abs(lat) - 25) / 15 +
        (n - 0.55) * 3 +
        (lon < 60 && lon > -17 && lat > 0 ? 0.44 : -0.4),
    )
    const ice = clamp((Math.abs(lat) - 68 + 15 * (n - 0.45)) * 0.11)
    const curl = fbm(x + 1900, y * 1.4) * 120
    const storm = fbm(x + curl, y * 2.2 + 45 * Math.sin(x / 126) + curl * 0.8)
    const cloud = clamp((storm - 0.47) * 4.8) ** 1.4 * 0.92
    for (let c = 0; c < 3; c++) {
      const sea = mix(blue[c], turquoise[c], clamp(coast[i] / 145)) * (0.63 + n * 0.74)
      const land = mix(green[c], sand[c], dry) * (0.43 + elevation * 1.14)
      const base = mix(sea, land, mask[i] / 255)
      pixels[i * 3 + c] = Math.min(255, mix(mix(base, white[c], ice), white[c], cloud))
    }
  }
await sharp(pixels, { raw: { width: w, height: h, channels: 3 } })
  .resize(1536, 768)
  .webp({ quality: 80 })
  .toFile('public/textures/earth.webp')
