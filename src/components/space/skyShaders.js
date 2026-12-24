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
    float dust = noise(p*9.0+uSeed)*.6 + noise(p*31.0)*.28 + noise(p*93.0)*.12;
    float angle = atan(p.y,p.x) + 4.6*log(r+.22) + uTime*.018 + uSeed;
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

// A tapered ion trail with a compact bright head and diverging fragments.
export const meteorFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uAge;
  uniform float uSpread;

  float streak(vec2 p, float len) {
    float x = clamp(-p.x/len,0.,1.);
    float d = length(vec2(max(p.x,0.), p.y));
    return (exp(-d*105.) + .26*exp(-d*26.))*(1.-x)*(1.-x)
         + 1.6*exp(-length(p)*48.);
  }

  void main() {
    vec2 p = (vUv-vec2(.88,.5))*vec2(1.,.36);
    float split = smoothstep(.36,.94,uAge);
    float light = streak(p,.81);
    for (int i=1; i<=5; i++) {
      float k = float(i);
      vec2 offset = vec2(-.091*k, .13*sin(k*2.4+uSpread))*split;
      light += split*.78*streak(p-offset,.24);
    }
    float fade = smoothstep(0.,.14,uAge)*(1.-smoothstep(.65,1.,uAge));
    gl_FragColor = vec4(mix(vec3(.33,.69,1.),vec3(1.),min(light,1.))*light*fade,1.);
  }
`
