import { Camera, Geometry, Mesh, Program } from 'ogl'

// One indexed mesh for the hull, solar arrays, approach tunnel and lookout.
// The forward window adapts to the viewport while the entry collar stays round.
const vertex = /* glsl */ `
  attribute vec3 position, normal;
  attribute vec2 material;
  uniform mat4 modelViewMatrix, projectionMatrix;
  uniform mat3 normalMatrix;
  uniform float aspect;
  varying vec3 vNormal, vView, vLocal;
  varying float kind;
  void main() {
    vec3 p = position;
    float stretch = mix(1., aspect, material.y);
    p.x *= stretch;
    vec4 view = modelViewMatrix * vec4(p,1.);
    gl_Position = projectionMatrix * view;
    vView = -view.xyz;
    vNormal = normalMatrix * vec3(normal.x/stretch,normal.yz);
    vLocal = position;
    kind = material.x;
  }
`

const fragment = /* glsl */ `
  precision highp float;
  varying vec3 vNormal, vView, vLocal;
  varying float kind;
  uniform vec3 accent;
  uniform float time, opacity;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 eye = normalize(vView);
    if (dot(n, eye) < 0.) n = -n;
    vec3 light = normalize(vec3(.72,.83,.4));
    vec3 fillLight = normalize(vec3(-.55,-.65,.3));
    float key = max(.0,dot(n,light));
    float fill = max(.0,dot(n,fillLight));
    float rim = pow(1.-max(0.,dot(n,eye)),3.);
    float shine = pow(max(0.,dot(n,normalize(light+eye))),42.);
    float panel = smoothstep(.46,.5,abs(fract(vLocal.z*1.4)-.5));
    float brushed = .94 + .06*sin(vLocal.z*40.+vLocal.x*18.);
    vec3 alloy = mix(vec3(.085,.115,.17),vec3(.56,.64,.74),clamp(kind,0.,1.)) * brushed * (1.-panel*.18);
    vec3 col = alloy*(.26+.82*key) + vec3(.14,.25,.42)*fill*.28 + accent*(.18*rim+.48*shine);
    if (kind>1.5) {
      vec2 cell = abs(fract(vLocal.xy*vec2(2.4,4.8))-.5);
      vec2 sub = abs(fract(vLocal.xy*vec2(9.6,4.8))-.5);
      vec3 silicon = vec3(.028,.11,.31) + vec3(.04,.08,.2)*rim;
      col = mix(silicon,vec3(.48,.68,.92),max(smoothstep(.43,.49,max(cell.x,cell.y)), smoothstep(.46,.495,sub.x)*.35));
      col = col*(.35+.75*key) + vec3(.95,.98,1.)*pow(max(0.,dot(n,normalize(light+eye))),64.)*.72;
    }
    if (kind>2.5) col = accent*(.94+.06*sin(time*2.4+vLocal.z)) + vec3(.08);
    if (kind>3.5) col = vec3(1.,.15,.04)*(.65+.35*sin(time*4.));
    gl_FragColor = vec4(col,opacity);
  }
`

function stationGeometry(gl) {
  const vertices = [],
    normals = [],
    materials = [],
    indices = []
  // Build six outward-facing quads per beam, rotated around the docking axis.
  function beam(x, y, z, w, h, d, kind, angle = 0, window = false) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const axis = [
      [c, s, 0],
      [-s, c, 0],
      [0, 0, 1],
    ]
    const size = [w / 2, h / 2, d / 2]
    for (let face = 0; face < 3; face++) {
      const u = (face + 1) % 3,
        v = (face + 2) % 3
      for (const sign of [-1, 1]) {
        const start = vertices.length / 3
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          for (let k = 0; k < 3; k++) {
            const n = axis[face][k] * sign
            vertices.push(
              [x, y, z][k] + n * size[face] + axis[u][k] * a * size[u] + axis[v][k] * sign * b * size[v],
            )
            normals.push(n)
          }
          materials.push(kind, Number(window))
        }
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
      }
    }
  }

  // A hollow, segmented pressure hull. Recessed hoops pass the lens in sequence.
  for (let i = 0; i < 24; i++) {
    const angle = (i * Math.PI) / 12
    const segment = (r, z, w, h, d, kind) =>
      beam(-r * Math.sin(angle), r * Math.cos(angle), z, w, h, d, kind, angle)
    segment(2.84, 2.9, 0.75, 0.58, 5.1, i % 3 === 0 ? 0.48 : 0.24)
    segment(3.18, 4.4, 0.8, 0.32, 1.6, 0.72)
    segment(2.69, 5.54, 0.68, 0.42, 0.28, 0.84)
    segment(2.68, 5.69, 0.52, 0.085, 0.04, 3)
    for (const z of [0.6, 2.15, 3.7, 5.15]) {
      segment(2.49, z, 0.67, 0.17, 0.2, 0.38)
      if (i % 3 !== 0) segment(2.4, z, 0.45, 0.035, 0.11, 3)
    }
  }

  for (const side of [-1, 1]) {
    beam(side * 6, 0, 2.1, 6.7, 1.95, 2.25, 0.56)
    beam(side * 12, 0, 2, 10, 0.38, 0.44, 0.82)
    for (let i = 0; i < 5; i++) {
      beam(side * (3.65 + i * 1.18), 0, 2.1, 0.19, 2.1, 2.42, 0.17)
      beam(side * (4.08 + i * 1.18), 0.23, 3.24, 0.5, 0.23, 0.08, 3)
    }
    for (const row of [-1, 1]) {
      beam(side * 13.5, row * 1.85, 2, 7.5, 3.18, 0.16, 2)
      for (const offset of [-1, 1]) beam(side * 13.5, row * 1.85 + offset * 1.6, 2, 7.6, 0.09, 0.24, 0.93)
      beam(side * 5.15, row * 2.5, 2.3, 0.12, 3.4, 0.12, 0.86)
      beam(side * 5.15, row * 4.25, 2.3, 0.16, 0.18, 0.16, 4)
    }

    // Near window ribs and distant sill have distinct parallax at the final camera position.
    for (const z of [-4.8, -3.65]) {
      const x = -z * 0.555,
        y = -z * 0.505
      beam(side * x, 0, z, 0.19, 2 * y, 0.32, 0.33, 0, true)
      beam(0, side * y, z, 2 * x, 0.19, 0.32, 0.24, 0, true)
      for (const end of [-1, 1]) {
        beam(
          side * (x - 0.22),
          end * (y - 0.22),
          z,
          0.83,
          0.23,
          0.34,
          0.55,
          (-side * end * Math.PI) / 4,
          true,
        )
        beam(
          side * (x - 0.22),
          end * (y - 0.22),
          z + 0.18,
          0.48,
          0.035,
          0.035,
          3,
          (-side * end * Math.PI) / 4,
          true,
        )
      }
      for (const yPos of [-0.75, 0.75]) beam(side * x, yPos, z + 0.17, 0.042, 0.8, 0.04, 3, 0, true)
    }
    // Recessed consoles on either side of the clear central walkway.
    beam(side * 1.53, -1.72, -3.6, 0.84, 0.49, 0.44, 0.25, 0, true)
    beam(side * 1.53, -1.46, -3.6, 0.76, 0.03, 0.39, 0.03, 0, true)
    for (let i = 0; i < 7; i++) {
      const x = side * (1.24 + i * 0.095)
      beam(x, -1.44, -3.68, 0.075, 0.017, 0.09, i % 3 ? 3 : 0.8, 0, true)
      beam(x, -1.63, -3.37, 0.054, 0.12, 0.02, 0, 0, true)
    }
    beam(side * 1.53, -1.44, -3.51, 0.62, 0.017, 0.045, 3, 0, true)
    beam(side * 1.53, -1.76, -3.37, 0.68, 0.015, 0.02, 3, 0, true)
  }
  beam(0, -1.99, -2.9, 6, 0.14, 3.8, 0.08, 0, true)
  for (let i = -8; i <= 8; i++)
    beam(i * 0.33, -1.91, -2.9, 0.018, 0.018, 3.8, Math.abs(i) === 3 ? 3 : 0.48, 0, true)
  for (let i = 0; i < 6; i++) beam(0, -1.91, -1.5 - i * 0.6, 6, 0.015, 0.02, 0.41, 0, true)

  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(vertices) },
    normal: { size: 3, data: new Float32Array(normals) },
    material: { size: 2, data: new Float32Array(materials) },
    index: { data: new Uint16Array(indices) },
  })
}

const ease = (t) => {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

export function createStation(gl) {
  const camera = new Camera(gl, { fov: 60, near: 0.08, far: 500 })
  const geometry = stationGeometry(gl)
  const uniforms = {
    aspect: { value: 1 },
    accent: { value: [1, 1, 1] },
    time: { value: 0 },
    opacity: { value: 1 },
  }
  const program = new Program(gl, {
    vertex,
    fragment,
    uniforms,
    transparent: true,
    depthWrite: true,
    depthTest: true,
  })
  const scene = new Mesh(gl, { geometry, program, frustumCulled: false })
  const aim = [0, 0, -4]
  let tiltX = 0,
    tiltY = 0
  return {
    draw(flight, aspect, time, dt, pointer) {
      const { zoom, world, reduced } = flight
      const t = Math.min(1, Math.max(0, (zoom - 0.37) / 0.59))
      const align = 1 - ease((t - 0.18) / 0.59)
      const follow = pointer.active && !reduced && t === 1
      const damping = reduced ? 1 : 1 - Math.exp(-dt * 5)
      tiltX += ((follow ? pointer.ndcX : 0) - tiltX) * damping
      tiltY += ((follow ? pointer.ndcY : 0) - tiltY) * damping
      const distance = ((118 / Math.min(1, aspect)) * align + 43) * (1 - t) ** 1.62
      const x = distance * 0.43 * align + aspect * tiltX * 0.115
      const y = distance * 0.19 * align + tiltY * 0.075
      camera.position.set(x, y, distance)
      camera.lookAt(aim)
      camera.rotation.z += align * 0.24
      if (camera.aspect !== aspect) camera.perspective({ aspect })
      uniforms.aspect.value = aspect
      uniforms.time.value = time
      uniforms.accent.value = world.color
      uniforms.opacity.value = ease((zoom - 0.37) / 0.105)
      gl.renderer.render({ scene, camera, clear: false })
    },
    dispose() {
      geometry.remove()
      program.remove()
    },
  }
}
