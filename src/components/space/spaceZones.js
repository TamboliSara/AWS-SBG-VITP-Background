import { Geometry, Mesh, Program, Texture } from 'ogl'
import { worlds } from '../../data/worlds'
import { WORLD_SPACING } from '../../utils/spaceCamera'

const LOOP_LENGTH = worlds.length * WORLD_SPACING // 14400

// Wrap signed corridor delta into [-LOOP_LENGTH/2, +LOOP_LENGTH/2] so every
// zone (Moon debris, Hubble, Asteroid Belt, Io Torus, Kuiper Belt, Voyager 1)
// repeats cleanly as the user loops infinitely forward or backward.
function wrappedDelta(targetZ, camZ) {
  let d = (targetZ - camZ) % LOOP_LENGTH
  if (d > LOOP_LENGTH * 0.5) d -= LOOP_LENGTH
  if (d < -LOOP_LENGTH * 0.5) d += LOOP_LENGTH
  return d
}

function seeded(seed) {
  let t = (seed + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const smooth = (v, lo, hi) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

// ---------------------------------------------------------------------------
// Shared ultra-lightweight OGL mesh builder (zero external deps, ~0 KB textures)
// ---------------------------------------------------------------------------
function makePropBuilder() {
  const pos = []
  const norm = []
  const mat = [] // x = kind (0=dark hull, 1=silver, 2=solar blue, 3=gold, 4=white dish, 5=beacon, 6=rock)
  const idx = []

  function addBox(cx, cy, cz, w, h, d, kind, rx = 0, ry = 0, rz = 0) {
    const hw = w * 0.5
    const hh = h * 0.5
    const hd = d * 0.5
    const crx = Math.cos(rx), srx = Math.sin(rx)
    const cry = Math.cos(ry), sry = Math.sin(ry)
    const crz = Math.cos(rz), srz = Math.sin(rz)
    const rot = (x, y, z) => {
      // Rz * Ry * Rx
      const y1 = y * crx - z * srx
      const z1 = y * srx + z * crx
      const x2 = x * cry + z1 * sry
      const z2 = -x * sry + z1 * cry
      return [x2 * crz - y1 * srz, x2 * srz + y1 * crz, z2]
    }
    const faces = [
      [[0, 0, 1], [-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]],
      [[0, 0, -1], [hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]],
      [[1, 0, 0], [hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]],
      [[-1, 0, 0], [-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]],
      [[0, 1, 0], [-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]],
      [[0, -1, 0], [-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]],
    ]
    for (const [n, a, b, c, e] of faces) {
      const start = pos.length / 3
      const rn = rot(n[0], n[1], n[2])
      for (const v of [a, b, c, e]) {
        const rv = rot(v[0], v[1], v[2])
        pos.push(cx + rv[0], cy + rv[1], cz + rv[2])
        norm.push(rn[0], rn[1], rn[2])
        mat.push(kind)
      }
      idx.push(start, start + 1, start + 2, start, start + 2, start + 3)
    }
  }

  function addCylinder(cx, cy, cz, rTop, rBot, len, segs, kind, axis = 'z') {
    const hl = len * 0.5
    const toWorld = (x, y, z) => {
      if (axis === 'x') return [cx + z, cy + y, cz - x]
      if (axis === 'y') return [cx + x, cy + z, cz - y]
      return [cx + x, cy + y, cz + z]
    }
    const normWorld = (x, y, z) => {
      if (axis === 'x') return [z, y, -x]
      if (axis === 'y') return [x, z, -y]
      return [x, y, z]
    }
    // Side walls
    const base = pos.length / 3
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2
      const ct = Math.cos(th), st = Math.sin(th)
      const p0 = toWorld(ct * rBot, st * rBot, -hl)
      const p1 = toWorld(ct * rTop, st * rTop, hl)
      const n0 = normWorld(ct, st, (rBot - rTop) / Math.max(0.001, len))
      const nl = Math.hypot(n0[0], n0[1], n0[2]) || 1
      pos.push(...p0, ...p1)
      norm.push(n0[0] / nl, n0[1] / nl, n0[2] / nl, n0[0] / nl, n0[1] / nl, n0[2] / nl)
      mat.push(kind, kind)
    }
    for (let i = 0; i < segs; i++) {
      const a = base + i * 2
      idx.push(a, a + 2, a + 3, a, a + 3, a + 1)
    }
    // Caps
    for (const [end, r, sgn] of [
      [-hl, rBot, -1],
      [hl, rTop, 1],
    ]) {
      if (r <= 0.001) continue
      const cIdx = pos.length / 3
      const cp = toWorld(0, 0, end)
      const cn = normWorld(0, 0, sgn)
      pos.push(...cp)
      norm.push(...cn)
      mat.push(kind)
      for (let i = 0; i <= segs; i++) {
        const th = (i / segs) * Math.PI * 2
        pos.push(...toWorld(Math.cos(th) * r, Math.sin(th) * r, end))
        norm.push(...cn)
        mat.push(kind)
      }
      for (let i = 0; i < segs; i++) {
        if (sgn > 0) idx.push(cIdx, cIdx + 1 + i, cIdx + 2 + i)
        else idx.push(cIdx, cIdx + 2 + i, cIdx + 1 + i)
      }
    }
  }

  function addDish(cx, cy, cz, radius, depth, segs, kind) {
    // Open concave parabolic dish facing +Z (front & back rings so it reads solidly from any angle)
    for (const side of [1, -1]) {
      const cIdx = pos.length / 3
      pos.push(cx, cy, cz - depth * 0.5)
      norm.push(0, 0, side)
      mat.push(kind)
      for (let i = 0; i <= segs; i++) {
        const th = (i / segs) * Math.PI * 2
        const ct = Math.cos(th), st = Math.sin(th)
        pos.push(cx + ct * radius, cy + st * radius, cz + depth * 0.5)
        const n = [ct * -side * 0.45, st * -side * 0.45, side]
        const nl = Math.hypot(n[0], n[1], n[2]) || 1
        norm.push(n[0] / nl, n[1] / nl, n[2] / nl)
        mat.push(kind)
      }
      for (let i = 0; i < segs; i++) {
        if (side > 0) idx.push(cIdx, cIdx + 1 + i, cIdx + 2 + i)
        else idx.push(cIdx, cIdx + 2 + i, cIdx + 1 + i)
      }
    }
  }

  return {
    addBox,
    addCylinder,
    addDish,
    build(gl) {
      return new Geometry(gl, {
        position: { size: 3, data: new Float32Array(pos) },
        normal: { size: 3, data: new Float32Array(norm) },
        material: { size: 1, data: new Float32Array(mat) },
        index: { data: new Uint16Array(idx) },
      })
    },
  }
}

// Low-poly displaced rocky sphere (~96 faces) reused for Moon meteoroids & Asteroid Belt.
function buildRockGeometry(gl, seedOffset = 1) {
  const lat = 6
  const lon = 8
  const pos = []
  const norm = []
  const mat = []
  const idx = []

  const displace = (x, y, z) => {
    const n1 = Math.sin(x * 3.1 + seedOffset) * Math.cos(y * 2.7 - seedOffset * 0.7)
    const n2 = Math.cos(z * 3.9 + x * 2.1 + seedOffset * 1.3)
    const n3 = Math.sin(y * 5.2 - z * 4.4 + seedOffset * 0.4)
    return 1 + n1 * 0.19 + n2 * 0.12 + n3 * 0.06
  }

  for (let i = 0; i <= lat; i++) {
    const phi = (i / lat) * Math.PI
    const sp = Math.sin(phi), cp = Math.cos(phi)
    for (let j = 0; j <= lon; j++) {
      const th = (j / lon) * Math.PI * 2
      const x = sp * Math.cos(th)
      const y = cp
      const z = sp * Math.sin(th)
      const r = displace(x, y, z)
      pos.push(x * r, y * r, z * r)
      // Approximate outward normal pushed slightly by displacement
      const nx = x + Math.sin(x * 5 + seedOffset) * 0.15
      const ny = y + Math.cos(y * 5 - seedOffset) * 0.15
      const nz = z + Math.sin(z * 5 + seedOffset) * 0.15
      const nl = Math.hypot(nx, ny, nz) || 1
      norm.push(nx / nl, ny / nl, nz / nl)
      mat.push(6)
    }
  }
  const stride = lon + 1
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const a = i * stride + j
      const b = a + stride
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(pos) },
    normal: { size: 3, data: new Float32Array(norm) },
    material: { size: 1, data: new Float32Array(mat) },
    index: { data: new Uint16Array(idx) },
  })
}

// Procedural Hubble Space Telescope (~430 tris, 0 textures)
function buildHubbleGeometry(gl) {
  const b = makePropBuilder()
  // Forward silver tube & aft equipment shroud
  b.addCylinder(0, 0, 0.35, 0.62, 0.62, 2.35, 12, 1, 'z')
  b.addCylinder(0, 0, -1.25, 0.88, 0.84, 1.05, 12, 1, 'z')
  // Gold thermal collar bands
  b.addCylinder(0, 0, -0.76, 0.89, 0.89, 0.14, 12, 3, 'z')
  b.addCylinder(0, 0, 1.48, 0.65, 0.65, 0.10, 12, 3, 'z')
  // Aperture sunshield door hinged open
  b.addBox(0, 0.68, 1.88, 1.18, 0.07, 0.92, 1, -0.58, 0, 0)
  // Twin dark-blue solar wings with thin truss arms
  for (const s of [-1, 1]) {
    b.addBox(s * 1.15, 0, -0.25, 0.95, 0.08, 0.08, 1)
    b.addBox(s * 2.55, 0, -0.25, 2.05, 0.05, 0.92, 2)
    b.addBox(s * 2.55, 0.03, -0.25, 2.05, 0.02, 0.05, 1)
    // High-gain antenna masts
    b.addBox(s * 0.65, s > 0 ? 0.92 : -0.92, -0.95, 0.05, 0.88, 0.05, 1)
    b.addDish(s * 0.65, s > 0 ? 1.38 : -1.38, -0.95, 0.28, 0.08, 8, 4)
  }
  return b.build(gl)
}

// Procedural Voyager 1 (~370 tris, 0 textures)
function buildVoyagerGeometry(gl) {
  const b = makePropBuilder()
  // Large iconic white parabolic High-Gain Antenna dish
  b.addDish(0, 0, 0.52, 1.95, 0.42, 14, 4)
  // Tripod feed horn struts + center feed cap
  b.addCylinder(0, 0, 1.25, 0.14, 0.18, 0.22, 8, 0, 'z')
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    b.addBox(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.94, 0.05, 0.05, 0.98, 1, Math.sin(a) * 0.52, -Math.cos(a) * 0.52, 0)
  }
  // Dark decagonal bus housing behind the dish + Golden Record badge
  b.addCylinder(0, 0, -0.28, 0.72, 0.72, 0.52, 10, 0, 'z')
  b.addCylinder(0.73, 0, -0.28, 0.18, 0.18, 0.04, 10, 3, 'x') // Golden Record
  // Long thin magnetometer boom stretching far left
  b.addBox(-2.65, 0.25, -0.35, 3.9, 0.045, 0.045, 1)
  b.addBox(-4.6, 0.25, -0.35, 0.16, 0.16, 0.16, 0)
  // RTG power boom on right with 3 fuel cylinders
  b.addBox(1.55, -0.25, -0.38, 1.75, 0.07, 0.07, 0)
  for (let k = 0; k < 3; k++) {
    b.addCylinder(1.85 + k * 0.42, -0.25, -0.38, 0.16, 0.16, 0.36, 8, 1, 'x')
  }
  // Science scan platform boom angled downward-left
  b.addBox(-0.65, -0.95, -0.38, 0.08, 1.3, 0.08, 1, 0, 0, 0.48)
  b.addBox(-0.98, -1.48, -0.38, 0.38, 0.32, 0.28, 0)
  // Tiny pulsing status beacon
  b.addBox(0, 0.45, -0.58, 0.10, 0.10, 0.10, 5)
  return b.build(gl)
}

const PROP_VERTEX = /* glsl */ `
  attribute vec3 position;
  attribute vec3 normal;
  attribute float material;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform mat3 normalMatrix;
  varying vec3 vNormal;
  varying vec3 vLocal;
  varying float vKind;
  void main() {
    vNormal = normalMatrix * normal;
    vLocal = position;
    vKind = material;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const PROP_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vNormal;
  varying vec3 vLocal;
  varying float vKind;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uTint;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 light = normalize(vec3(0.76, 0.52, 0.48));
    float diff = max(0.0, dot(n, light));
    float rim = pow(1.0 - max(0.0, n.z), 2.6);
    vec3 base = vec3(0.14, 0.16, 0.22);
    if (vKind > 0.5 && vKind < 1.5) base = vec3(0.68, 0.72, 0.78);       // silver foil / truss
    else if (vKind > 1.5 && vKind < 2.5) {
      vec2 grid = abs(fract(vLocal.xz * 6.0) - 0.5);
      base = mix(vec3(0.06, 0.19, 0.44), vec3(0.32, 0.62, 0.90), smoothstep(0.43, 0.48, max(grid.x, grid.y)));
    }
    else if (vKind > 2.5 && vKind < 3.5) base = vec3(0.88, 0.66, 0.24);  // gold foil / Golden Record
    else if (vKind > 3.5 && vKind < 4.5) base = vec3(0.86, 0.89, 0.94);  // white Voyager dish
    else if (vKind > 4.5 && vKind < 5.5) {
      float pulse = 0.45 + 0.55 * sin(uTime * 3.8);
      gl_FragColor = vec4(vec3(1.0, 0.28, 0.12) * (0.7 + pulse * 0.9), uOpacity);
      return;
    }
    else if (vKind > 5.5) base = uTint;                                  // rock / asteroid
    vec3 col = base * (0.14 + diff * 0.92) + vec3(0.52, 0.68, 0.92) * rim * 0.24;
    gl_FragColor = vec4(col, uOpacity);
  }
`

const BELT_VERTEX = /* glsl */ `
  attribute vec3 position;
  attribute vec3 color;
  attribute float size;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uDpr;
  uniform float uTime;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    vColor = color;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 20.0);
    vFade = smoothstep(50.0, 260.0, dist) * (1.0 - smoothstep(1800.0, 2800.0, dist));
    float tw = 0.72 + 0.28 * sin(uTime * 2.1 + position.x * 0.03 + position.y * 0.05);
    gl_PointSize = clamp(size * uDpr * sqrt(900.0 / dist) * tw, 1.4 * uDpr, 12.0 * uDpr);
    gl_Position = projectionMatrix * mv;
  }
`

const BELT_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vFade;
  uniform float uOpacity;
  void main() {
    if (vFade * uOpacity <= 0.005) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 18.0);
    gl_FragColor = vec4(vColor, core * vFade * uOpacity);
  }
`

// Pre-baked Io plasma torus glow texture (single lookup per pixel, zero noise cost)
function bakePlasmaTorusTexture(gl, size = 192) {
  const off = document.createElement('canvas')
  off.width = size
  off.height = size
  const ctx = off.getContext('2d')
  const img = ctx.createImageData(size, size)
  const data = img.data
  for (let py = 0; py < size; py++) {
    const ny = (py / size) * 2 - 1
    for (let px = 0; px < size; px++) {
      const nx = (px / size) * 2 - 1
      // Tilted flattened ring around Jupiter
      const rx = nx * 0.92 + ny * 0.38
      const ry = (ny * 0.92 - nx * 0.38) * 3.1
      const r = Math.hypot(rx, ry)
      const band = Math.exp(-Math.pow((r - 0.62) / 0.22, 2))
      const wispy = 0.72 + 0.28 * Math.sin(Math.atan2(ry, rx) * 3.0 + r * 8.0)
      const alpha = band * wispy * 0.22 * (1 - Math.min(1, Math.max(0, (Math.hypot(nx, ny) - 0.78) / 0.22)))
      // Electric cyan -> violet -> warm ionized sulfur amber
      const hue = 0.5 + 0.5 * Math.sin(nx * 2.5 - ny * 1.8)
      const rr = hue > 0.6 ? 0.68 : 0.20 + hue * 0.55
      const gg = hue > 0.6 ? 0.42 : 0.72 - hue * 0.35
      const bb = hue > 0.6 ? 0.96 : 0.98
      const i = (py * size + px) * 4
      data[i] = Math.round(rr * 255)
      data[i + 1] = Math.round(gg * 255)
      data[i + 2] = Math.round(bb * 255)
      data[i + 3] = Math.round(Math.min(1, alpha) * 255)
    }
  }
  ctx.putImageData(img, 0, 0)
  return new Texture(gl, {
    image: off,
    wrapS: gl.CLAMP_TO_EDGE,
    wrapT: gl.CLAMP_TO_EDGE,
    generateMipmaps: false,
    minFilter: gl.LINEAR,
    magFilter: gl.LINEAR,
  })
}

function createBandPoints(gl, count, colors, sizeRange, baseZ, spanZ, seedBase) {
  const pos = new Float32Array(count * 3)
  const col = new Float32Array(count * 3)
  const size = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const s = seedBase + i * 37
    const r1 = seeded(s)
    const r2 = seeded(s + 1)
    const r3 = seeded(s + 2)
    const r4 = seeded(s + 3)
    const r5 = seeded(s + 4)
    const angle = r1 * Math.PI * 2
    const rad = 180 + Math.pow(r2, 0.7) * 680
    pos[i * 3] = Math.cos(angle) * rad
    pos[i * 3 + 1] = Math.sin(angle) * rad * 0.42 + (r3 - 0.5) * 180
    pos[i * 3 + 2] = -(baseZ + (r4 - 0.5) * spanZ)
    const c = colors[Math.floor(r5 * colors.length)]
    col[i * 3] = c[0]
    col[i * 3 + 1] = c[1]
    col[i * 3 + 2] = c[2]
    size[i] = sizeRange[0] + r3 * (sizeRange[1] - sizeRange[0])
  }
  const geo = new Geometry(gl, {
    position: { size: 3, data: pos },
    color: { size: 3, data: col },
    size: { size: 1, data: size },
  })
  const prog = new Program(gl, {
    vertex: BELT_VERTEX,
    fragment: BELT_FRAGMENT,
    uniforms: { uDpr: { value: 1 }, uTime: { value: 0 }, uOpacity: { value: 0 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
  prog.setBlendFunc(gl.SRC_ALPHA, gl.ONE)
  return new Mesh(gl, { mode: gl.POINTS, frustumCulled: false, geometry: geo, program: prog })
}

export function createSpaceZones(gl, quadGeo) {
  const propProg = new Program(gl, {
    vertex: PROP_VERTEX,
    fragment: PROP_FRAGMENT,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uTint: { value: [0.46, 0.44, 0.42] } },
    transparent: true,
    depthTest: true,
    depthWrite: true,
  })

  const rockGeo = buildRockGeometry(gl, 1.3)
  const rockMesh = new Mesh(gl, { geometry: rockGeo, program: propProg, frustumCulled: false })

  const hubbleGeo = buildHubbleGeometry(gl)
  const hubbleMesh = new Mesh(gl, { geometry: hubbleGeo, program: propProg, frustumCulled: false })

  const voyagerGeo = buildVoyagerGeometry(gl)
  const voyagerMesh = new Mesh(gl, { geometry: voyagerGeo, program: propProg, frustumCulled: false })

  // Pre-baked Io plasma torus glow placed right around / after Jupiter (slot 4 -> 5)
  const plasmaTex = bakePlasmaTorusTexture(gl)
  const plasmaProg = new Program(gl, {
    vertex: /* glsl */ `
      attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 modelViewMatrix;
      uniform mat4 projectionMatrix;
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragment: /* glsl */ `
      precision highp float;
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() { vec4 c = texture2D(uMap, vUv); gl_FragColor = vec4(c.rgb, c.a * uOpacity); }
    `,
    uniforms: { uMap: { value: plasmaTex }, uOpacity: { value: 0 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
  plasmaProg.setBlendFunc(gl.SRC_ALPHA, gl.ONE)
  const plasmaMesh = new Mesh(gl, { geometry: quadGeo, program: plasmaProg, frustumCulled: false })

  // Zone particle bands (single draw call each, distance-culled outside their zone)
  // 1) Jupiter Io plasma ions & colorful energetic dust (after Jupiter, 9600 -> 11800)
  const ionBand = createBandPoints(
    gl,
    95,
    [
      [0.22, 0.85, 1.0], // electric cyan
      [0.68, 0.45, 1.0], // ultraviolet
      [0.98, 0.72, 0.25], // sulfur amber
      [0.95, 0.42, 0.74], // ionized magenta
    ],
    [2.4, 5.2],
    10600,
    2400,
    401,
  )
  // 2) Kuiper Belt cold icy specks (beyond Neptune, 12000 -> 14200)
  const kuiperBand = createBandPoints(
    gl,
    75,
    [
      [0.72, 0.90, 1.0],
      [0.52, 0.78, 0.98],
      [0.92, 0.97, 1.0],
    ],
    [1.8, 3.8],
    13200,
    2400,
    907,
  )

  // Moon micrometeoroid debris (near slot 1: Moon at z=2400)
  const moonRocks = Array.from({ length: 4 }, (_, i) => ({
    x: (seeded(21 + i * 7) - 0.5) * 680 + (i % 2 ? 220 : -220),
    y: (seeded(22 + i * 7) - 0.5) * 320,
    z: 1850 + i * 240,
    scale: 8 + seeded(23 + i * 7) * 9,
    spinX: 0.14 + seeded(24 + i * 7) * 0.2,
    spinY: 0.19 + seeded(25 + i * 7) * 0.25,
    phase: seeded(26 + i * 7) * 6.28,
    tint: [0.44, 0.44, 0.46],
  }))

  // Main Asteroid Belt rocks (approaching Jupiter from Earth, z=7800 -> 9500)
  const beltRocks = Array.from({ length: 16 }, (_, i) => ({
    x: (seeded(101 + i * 11) - 0.5) * 1100,
    y: (seeded(102 + i * 11) - 0.5) * 420,
    z: 7900 + seeded(103 + i * 11) * 1600,
    scale: 9 + seeded(104 + i * 11) * 18,
    spinX: 0.08 + seeded(105 + i * 11) * 0.22,
    spinY: 0.11 + seeded(106 + i * 11) * 0.26,
    phase: seeded(107 + i * 11) * 6.28,
    tint: i % 3 === 0 ? [0.54, 0.44, 0.36] : [0.44, 0.41, 0.39],
  }))

  const allRocks = [...moonRocks, ...beltRocks]

  function draw(camera, flight, time, dpr, camAim) {
    // Skip all extra zone props when landed or deep in docking transition.
    if (flight.zoom > 0.32 || flight.phase === 'LANDED') return
    const diveFade = 1 - smooth(flight.zoom, 0, 0.3)
    const camZ = flight.z
    propProg.uniforms.uTime.value = time

    // 1. Tumbling rocks (Moon meteoroids & Main Asteroid Belt), strictly distance-culled
    for (let i = 0; i < allRocks.length; i++) {
      const r = allRocks[i]
      const dz = wrappedDelta(r.z, camZ)
      if (dz < 140 || dz > 2200) continue
      const fade = smooth(dz, 140, 320) * (1 - smooth(dz, 1650, 2200)) * diveFade
      if (fade <= 0.01) continue
      rockMesh.position.set(r.x + Math.sin(time * 0.16 + r.phase) * 16, r.y + Math.cos(time * 0.13 + r.phase) * 12, camera.position.z - dz)
      rockMesh.rotation.set(time * r.spinX + r.phase, time * r.spinY + r.phase, r.phase * 0.5)
      rockMesh.scale.set(r.scale * 1.15, r.scale * 0.88, r.scale)
      propProg.uniforms.uOpacity.value = fade
      propProg.uniforms.uTint.value = r.tint
      gl.renderer.render({ scene: rockMesh, camera, clear: false })
    }

    // 2. Hubble Space Telescope orbiting near Earth (slot 3 = z 7200)
    const hubbleDz = wrappedDelta(7200 + 520, camZ)
    if (hubbleDz > 120 && hubbleDz < 2300) {
      const fade = smooth(hubbleDz, 120, 300) * (1 - smooth(hubbleDz, 1700, 2300)) * diveFade
      if (fade > 0.01) {
        hubbleMesh.position.set(
          camera.position.x + 35 - camAim.x * 0.55 + Math.sin(time * 0.25) * 10,
          camera.position.y + 92 - camAim.y * 0.35 + Math.cos(time * 0.22) * 8,
          camera.position.z - hubbleDz,
        )
        hubbleMesh.rotation.set(0.28 + Math.sin(time * 0.14) * 0.08, -0.58 + time * 0.06, -0.22)
        hubbleMesh.scale.set(22, 22, 22)
        propProg.uniforms.uOpacity.value = fade
        gl.renderer.render({ scene: hubbleMesh, camera, clear: false })
      }
    }

    // 3. Voyager 1 drifting in interstellar space beyond Neptune (between z 12000 -> 14400)
    const voyagerDz = wrappedDelta(13200, camZ)
    if (voyagerDz > 140 && voyagerDz < 2300) {
      const fade = smooth(voyagerDz, 140, 340) * (1 - smooth(voyagerDz, 1700, 2300)) * diveFade
      if (fade > 0.01) {
        voyagerMesh.position.set(
          camera.position.x - 45 - camAim.x * 0.45 + Math.sin(time * 0.18) * 10,
          camera.position.y + 42 - camAim.y * 0.35 + Math.cos(time * 0.15) * 8,
          camera.position.z - voyagerDz,
        )
        voyagerMesh.rotation.set(0.24 + Math.sin(time * 0.11) * 0.06, 0.52 + time * 0.045, 0.16)
        voyagerMesh.scale.set(13, 13, 13)
        propProg.uniforms.uOpacity.value = fade
        gl.renderer.render({ scene: voyagerMesh, camera, clear: false })
      }
    }

    // 4. Jupiter Io Plasma Torus glow (centered near/after Jupiter at z = 9950)
    const plasmaDz = wrappedDelta(10250, camZ)
    if (plasmaDz > 180 && plasmaDz < 3000) {
      const fade = smooth(plasmaDz, 180, 750) * (1 - smooth(plasmaDz, 2000, 3000)) * diveFade
      if (fade > 0.01) {
        plasmaMesh.position.set(0 - camAim.x * 0.4, 20 - camAim.y * 0.3, camera.position.z - plasmaDz)
        plasmaMesh.rotation.z = time * 0.025
        plasmaMesh.scale.set(1150, 950, 1)
        plasmaProg.uniforms.uOpacity.value = fade
        gl.renderer.render({ scene: plasmaMesh, camera, clear: false })
      }
    }

    // 5. Ionized colorful particles (after Jupiter) & cold icy Kuiper specks (after Neptune)
    const ionCenterDz = wrappedDelta(10600, camZ)
    if (Math.abs(ionCenterDz) < 2800) {
      const ionFade = (1 - smooth(Math.abs(ionCenterDz), 1400, 2800)) * diveFade
      if (ionFade > 0.01) {
        ionBand.program.uniforms.uDpr.value = dpr
        ionBand.program.uniforms.uTime.value = time
        ionBand.program.uniforms.uOpacity.value = ionFade * 0.85
        ionBand.position.z = camera.position.z + 10600 - ionCenterDz
        gl.renderer.render({ scene: ionBand, camera, clear: false })
      }
    }

    const kuiperCenterDz = wrappedDelta(13200, camZ)
    if (Math.abs(kuiperCenterDz) < 2800) {
      const kuiperFade = (1 - smooth(Math.abs(kuiperCenterDz), 1400, 2800)) * diveFade
      if (kuiperFade > 0.01) {
        kuiperBand.program.uniforms.uDpr.value = dpr
        kuiperBand.program.uniforms.uTime.value = time
        kuiperBand.program.uniforms.uOpacity.value = kuiperFade * 0.72
        kuiperBand.position.z = camera.position.z + 13200 - kuiperCenterDz
        gl.renderer.render({ scene: kuiperBand, camera, clear: false })
      }
    }
  }

  return {
    draw,
    dispose() {
      gl.deleteTexture(plasmaTex.texture)
      for (const geo of [rockGeo, hubbleGeo, voyagerGeo, ionBand.geometry, kuiperBand.geometry]) geo.remove()
      for (const prog of [propProg, plasmaProg, ionBand.program, kuiperBand.program]) prog.remove()
    },
  }
}
