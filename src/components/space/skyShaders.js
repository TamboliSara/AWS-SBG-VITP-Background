// Deep-space backdrop gradient matching ASTRAL's navy / obsidian / indigo sky.
export const backdropFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  void main() {
    float diag = clamp(vUv.x * 0.55 + (1.0 - vUv.y) * 0.45, 0.0, 1.0);
    vec3 topLeft = vec3(0.011, 0.022, 0.056);     // darker navy
    vec3 mid = vec3(0.007, 0.011, 0.029);         // near-obsidian core
    vec3 botRight = vec3(0.020, 0.013, 0.046);    // deep dark indigo
    vec3 col = diag < 0.55
      ? mix(topLeft, mid, diag / 0.55)
      : mix(mid, botRight, (diag - 0.55) / 0.45);
    // Gentle edge vignette to keep deep space crisp and dark
    vec2 c = vUv - 0.5;
    float vig = smoothstep(0.32, 0.85, length(c));
    col *= 1.0 - vig * 0.36;
    gl_FragColor = vec4(col, 1.0);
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
    gl_FragColor = vec4((vec3(.78,.89,1.)*tail*taper*taper+head)*uBrightness*fade,1.);
  }
`
