import { Geometry, Mesh, Program } from 'ogl'

// The camera retraces the same strip of debris when undocking.
const vertex = /* glsl */ `
  attribute vec3 position;
  uniform float progress, aspect, pixelScale;
  varying float alpha, mineral;
  void main() {
    float depth = position.z - progress * 4.5;
    float z = max(.06,depth);
    float bank = .18 * (1.-progress);
    vec2 uv = vec2(position.x + .36 * (progress-.5), position.y-.22)/z;
    uv.y += .07 + uv.x*bank;
    gl_Position = vec4(uv.x/aspect,uv.y,0.,1.);
    mineral = fract(position.z*27.19);
    float diameter = .85+pow(mineral,6.)*5.;
    gl_PointSize = clamp(diameter*pixelScale/z,1.,52.);
    alpha = smoothstep(.07,.38,depth)*(1.-smoothstep(2.,4.,depth))
          * smoothstep(0.,.28,progress)*(1.-smoothstep(.64,1.,progress));
  }
`
const fragment = /* glsl */ `
  precision mediump float;
  varying float alpha, mineral;
  void main() {
    vec2 p = gl_PointCoord*2.-1.;
    p.x += p.y*(mineral-.5);
    float d = max(length(p),abs(p.x)*1.24);
    if(d>1.) discard;
    float shade = .48+.45*(p.x-p.y)+.27*step(.08,p.x+p.y*.6);
    vec3 tint = mix(vec3(.68,.57,.43),vec3(.88,.95,1.),mineral);
    gl_FragColor = vec4(tint*shade,alpha*(1.-smoothstep(.72,1.,d)));
  }
`

export function makeRingPass(gl) {
  const points = new Float32Array(1800 * 3)
  let seed = 913
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < points.length; i += 3) {
    points[i] = (random() - 0.5) * 6
    points[i + 1] = (random() - 0.5) * 0.24
    points[i + 2] = random() * 5.5 + 0.3
  }
  const geometry = new Geometry(gl, { position: { size: 3, data: points } })
  const uniforms = { progress: { value: 0 }, aspect: { value: 1 }, pixelScale: { value: 1 } }
  const program = new Program(gl, {
    vertex,
    fragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  })
  const scene = new Mesh(gl, { geometry, program, mode: gl.POINTS, frustumCulled: false })
  return {
    draw(progress, width, height) {
      uniforms.progress.value = progress
      uniforms.aspect.value = width / height
      uniforms.pixelScale.value = gl.renderer.dpr * Math.min(1.4, height / 740)
      gl.renderer.render({ scene, clear: false })
    },
    dispose() {
      geometry.remove()
      program.remove()
    },
  }
}
