// Shared quad geometry. Coordinates are local to each distant galaxy.
export const galaxyFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y);
  }

  void main() {
    vec2 p = vUv*2.0-1.0;
    float r = length(p);
    if (r > 1.0) discard;
    // Rotate the entire disk with bounded shear so the arms never wind up.
    float spin = uTime * .15 + .28 * sin(uTime * .22) * (1.0-r);
    float c = cos(spin), s = sin(spin);
    p = mat2(c,s,-s,c)*p;
    float dust = noise(p*9.0+uSeed)*.6 + noise(p*31.0)*.28 + noise(p*93.0)*.12;
    float angle = atan(p.y,p.x) + 4.6*log(r+.22) + uSeed;
    float arms = .5+.5*cos(2.0*angle + dust*4.5);
    float knots = pow(hash(floor(p*180.0)), 14.0);
    float disk = (.14+arms*arms) * (.24+dust*dust*2.8+knots*1.8);
    float core = exp(-r*8.0);
    vec3 outer = mix(vec3(.24,.57,1.), vec3(.73,.48,1.), dust);
    vec3 light = outer*disk*exp(-r*2.7) + vec3(1.,.81,.62)*core*1.55;
    float edge = 1.0-smoothstep(.65,1.,r);
    gl_FragColor = vec4(light*edge*uOpacity, 1.);
  }
`

export const meteorFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uAge, uLength, uBrightness;
  void main() {
    vec2 point = vec2((vUv.x-1.)*(uLength+8.)+4.,(vUv.y-.5)*10.);
    float taper = clamp(1.+point.x/uLength,0.,1.);
    float d = length(vec2(max(0.,point.x),point.y));
    float tail = exp(-d*d/(.15+.28*taper))+.13*exp(-d*d/2.1);
    float head = exp(-dot(point,point)*.88);
    float fade = smoothstep(0.,.14,uAge)*(1.-smoothstep(.62,1.,uAge));
    gl_FragColor = vec4((vec3(.66,.81,1.)*tail*taper*taper+head)*uBrightness*fade,1.);
  }
`
