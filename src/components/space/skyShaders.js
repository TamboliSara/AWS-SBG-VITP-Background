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
  uniform float uAge, uLength, uBrightness, uKind;

  float hash12(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec2 point = vec2((vUv.x - 1.0) * (uLength + 20.0) + 10.0, (vUv.y - 0.5) * 18.0);
    float taper = clamp(1.0 + point.x / max(uLength, 1.0), 0.0, 1.0);
    float d = length(vec2(max(0.0, point.x), point.y));

    // Incandescent razor core + wide atmospheric ionized plasma sheath + round spark flecks
    float coreLine = exp(-d * d / (0.09 + 0.18 * taper));
    float sheath = 0.32 * exp(-d * d / (1.45 + 2.1 * taper));
    vec2 sUv = vec2((point.x - uAge * 110.0) * 0.52, point.y * 1.5);
    vec2 sCell = floor(sUv);
    float sDot = exp(-dot(fract(sUv) - 0.5, fract(sUv) - 0.5) * 24.0);
    float embers = smoothstep(0.76, 0.98, hash12(sCell)) * sDot * exp(-abs(point.y) * 0.82) * (1.0 - taper * 0.35) * taper;

    // uKind < 0.5: Crisp astronomical white-cyan shooting star
    // uKind >= 0.5: Subtle pale magnesium-gold meteor (restrained, photorealistic)
    float isWarm = step(0.5, uKind);
    vec3 headTint = vec3(1.0, 0.985, 0.96);
    vec3 plasmaMid = mix(vec3(0.68, 0.88, 1.0), vec3(0.98, 0.82, 0.62), isWarm);
    vec3 tailCool = mix(vec3(0.42, 0.52, 0.92), vec3(0.76, 0.44, 0.24), isWarm);
    vec3 emberColor = mix(vec3(0.86, 0.94, 1.0), vec3(1.0, 0.82, 0.56), isWarm);
    vec3 tailColor = mix(tailCool, plasmaMid, smoothstep(0.10, 0.78, taper));

    // Razor-fine incandescent head + subtle pinhole star flare
    float head = exp(-dot(point, point) * 1.05);
    float headHalo = 0.22 * exp(-dot(point, point) * 0.16);
    float crossSpike = (exp(-abs(point.y) * 8.0) * exp(-abs(point.x) * 0.42) +
                        exp(-abs(point.x) * 6.5) * exp(-abs(point.y) * 0.85)) * 0.28;

    float edgeFade = smoothstep(0.0, 0.16, 1.0 - abs(vUv.y - 0.5) * 2.0);
    float fade = smoothstep(0.0, 0.10, uAge) * (1.0 - smoothstep(0.65, 1.0, uAge)) * edgeFade;

    vec3 col =
      (tailColor * (coreLine * 0.95 + sheath * 0.55) * taper * taper) +
      (headTint * (head * 1.25 + headHalo + crossSpike)) +
      (emberColor * embers * 0.45);

    gl_FragColor = vec4(col * uBrightness * fade, 1.0);
  }
`
