import { Mesh, Program, Texture } from 'ogl'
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

// Orthographic ray/sphere intersection. The ring plane is tilted towards the
// viewer at its lower edge. Compare the two intersections before compositing.
const fragment = /* glsl */ `
  precision highp float;
  varying vec2 p;
  uniform sampler2D surfaceMap;
  uniform float spin, rings, intensity, opacity, edge;
  uniform vec3 ringPlane;
  uniform vec3 air;
  void main(){
    float r = length(p);
    vec2 q = mat2(ringPlane.x,-ringPlane.y,ringPlane.y,ringPlane.x)*p;
    float orbit = length(vec2(q.x,q.y/ringPlane.z));
    float ringDepth = -q.y*sqrt(1.-ringPlane.z*ringPlane.z)/ringPlane.z;
    bool band = rings>.5 && orbit>1.19 && orbit<2.04;
    if(r>1.18 && !band) discard;
    float z = sqrt(max(0.,1.-r*r));
    vec3 n = vec3(p,z);
    vec3 light = normalize(vec3(.84,.49,.42));
    float incidence = dot(light,n);
    float day = smoothstep(-.22,.26,incidence);
    float rim = pow(1.-z,3.);
    vec2 axis = rings>.5 ? vec2(q.x,q.y*sqrt(1.-ringPlane.z*ringPlane.z)+z*ringPlane.z)
                         : mat2(.972,-.235,.235,.972)*p;
    float axisZ = rings>.5 ? z*sqrt(1.-ringPlane.z*ringPlane.z)-q.y*ringPlane.z : z;
    vec2 uv = vec2(.5+atan(axis.x,axisZ)/6.283185+spin,.5+asin(clamp(axis.y,-1.,1.))/3.141593);
    vec3 albedo = texture2D(surfaceMap,uv).rgb;
    vec3 color = albedo*(.055+day*(.28+.88*max(incidence,0.)));
    color += air*(.055+.35*day)*rim*intensity;
    float halo = exp(-max(r-1.,0.)*32.)*(.08+.44*day)*intensity;
    float disk = 1.-smoothstep(1.-edge,1.+edge,r);
    float alpha = mix(halo,1.,disk);
    color = mix(air,color,disk);
    if(band && (ringDepth>z || r>1.)) {
      float bands = .72+.08*sin(orbit*70.)+.05*sin(orbit*198.)+.055*sin(orbit*293.);
      float gap = smoothstep(.008,.024,abs(orbit-1.74));
      float density = bands*gap*smoothstep(1.19,1.31,orbit)*(1.-smoothstep(1.98,2.04,orbit));
      vec3 hit = vec3(p,ringDepth);
      float shade = smoothstep(.94,1.06,length(hit+light*max(0.,-dot(hit,light))));
      vec3 dust = mix(vec3(.68,.51,.34),vec3(1.,.91,.74),bands)*(.27+.72*shade);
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

export function makePlanet(gl, geometry, flight, target, wake) {
  const uniforms = {
    center: { value: [0, 0] },
    scale: { value: [1, 1] },
    extent: { value: 1 },
    spin: { value: 0 },
    rings: { value: 0 },
    ringPlane: { value: [1, 0, 0.295] },
    air: { value: [1, 1, 1] },
    intensity: { value: 1 },
    opacity: { value: 1 },
    edge: { value: 0.005 },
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
  let selected,
    image,
    hover = 0
  function release() {
    if (image) image.onload = image.onerror = null
    if (uniforms.surfaceMap.value) gl.deleteTexture(uniforms.surfaceMap.value.texture)
    uniforms.surfaceMap.value = selected = image = null
  }
  function draw(width, height, time, dt) {
    const { world, zoom, visibility, reduced } = flight
    if (flight.phase === 'LANDED' && (!world.station || (!reduced && window.scrollY >= height))) {
      if (selected) release()
      return
    }
    if (selected !== world) {
      release()
      selected = world
      image = new Image()
      image.onload = () => {
        uniforms.surfaceMap.value = new Texture(gl, { image, wrapS: gl.REPEAT })
        wake()
      }
      image.onerror = () => target.current?.closest('.flight').classList.add('fallback')
      image.src = world.texture
    }
    if (!uniforms.surfaceMap.value || !target.current) return
    const box = target.current.getBoundingClientRect()
    const center = smooth(zoom, 0.25 / 2.45, 0.7 / 2.45)
    const entry = smooth(zoom, 0.7 / 2.45, 2.1 / 2.45)
    hover += ((flight.hover && !reduced ? 1 : 0) - hover) * (1 - Math.exp(-dt * 11))
    const base = Math.min(box.width, box.height) * (world.rings ? 0.233 : 0.476)
    if (base <= 0) return
    let radius =
      base *
      (1 + 0.03 * hover) *
      Math.pow(Math.max(2, (Math.hypot(width, height) * 0.77) / base), entry) *
      (0.7 + 0.3 * visibility)
    uniforms.center.value[0] = (((box.left + box.width * 0.5) * 2) / width - 1) * (1 - center) - 0.29 * entry
    uniforms.center.value[1] = (1 - ((box.top + box.height * 0.5) * 2) / height) * (1 - center) - 0.2 * entry
    if (world.station) {
      const approach = smooth(zoom, 0.08, 0.51)
      const dock = smooth(zoom, 0.53, 0.92)
      const flyby = approach * (1 - dock)
      const portrait = width <= height
      const short = Math.min(width, height)
      const near = short * (world.rings ? 0.62 : 0.73)
      const finalRadius = portrait
        ? Math.min(width * (world.rings ? 0.32 : 0.4), height * 0.19)
        : Math.min(width * (world.rings ? 0.131 : 0.222), height * 0.34)
      const start = base * (1 + 0.03 * hover)
      radius = (start * (1 - approach) + near * flyby + finalRadius * dock) * (0.7 + 0.3 * visibility)
      const position = uniforms.center.value
      position[0] =
        position[0] * (1 - approach) + (world.rings ? -0.18 : 0.65) * flyby + (portrait ? 0 : 0.57) * dock
      position[1] = position[1] * (1 - approach) + 0.23 * flyby + (portrait ? -0.21 : 0.17) * dock
      const angle = 0.33 - 0.29 * flyby - 0.12 * dock
      const plane = uniforms.ringPlane.value
      plane[0] = Math.cos(angle)
      plane[1] = Math.sin(angle)
      plane[2] = 0.295 - 0.215 * flyby
    }
    uniforms.scale.value[0] = (radius * 2) / width
    uniforms.scale.value[1] = (radius * 2) / height
    uniforms.extent.value = world.rings ? 2.06 : 1.19
    uniforms.air.value = world.color
    uniforms.spin.value = 0.125 + (time * world.speed) / 6.283
    uniforms.intensity.value = 1 + 0.45 * hover + 0.8 * smooth(zoom, 0, 0.12)
    uniforms.rings.value = Number(!!world.rings)
    uniforms.edge.value = 0.85 / radius
    uniforms.opacity.value = world.station ? visibility : visibility * (1 - smooth(zoom, 0.63, 0.86))
    if (uniforms.opacity.value > 0) gl.renderer.render({ scene: mesh, clear: false })
    if (world.rings && !reduced && zoom > 0.28 && zoom < 0.75) {
      ringPass ??= makeRingPass(gl)
      ringPass.draw((zoom - 0.28) / 0.47, width, height)
    }
  }
  return {
    draw,
    dispose() {
      release()
      ringPass?.dispose()
      program.remove()
    },
  }
}
