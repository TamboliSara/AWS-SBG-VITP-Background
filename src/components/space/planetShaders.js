export const planetVertex = /* glsl */ `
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

// Orthographic ray/sphere intersection with subtle distance haze & anti-aliased rings.
export const planetFragment = /* glsl */ `
  precision highp float;
  varying vec2 p;
  uniform sampler2D surfaceMap;
  uniform float spin, rings, intensity, opacity, edge, haze, ringSoft;
  uniform vec3 ringPlane;
  uniform vec3 air;
  uniform vec3 fogColor;
  void main(){
    float r = length(p);
    vec2 q = mat2(ringPlane.x,-ringPlane.y,ringPlane.y,ringPlane.x)*p;
    float orbit = length(vec2(q.x,q.y/ringPlane.z));
    float ringDepth = -q.y*sqrt(1.-ringPlane.z*ringPlane.z)/ringPlane.z;
    bool band = rings>.5 && orbit>1.19 && orbit<2.04;
    if(r>1.22 && !band) discard;
    float z = sqrt(max(0.,1.-r*r));
    vec3 n = vec3(p,z);
    vec3 light = normalize(vec3(.82,.47,.44));
    float incidence = dot(light,n);
    float day = smoothstep(-.24,.28,incidence);
    float rim = pow(1.-z,3.1);
    vec2 axis = rings>.5 ? vec2(q.x,q.y*sqrt(1.-ringPlane.z*ringPlane.z)+z*ringPlane.z)
                         : mat2(.972,-.235,.235,.972)*p;
    float axisZ = rings>.5 ? z*sqrt(1.-ringPlane.z*ringPlane.z)-q.y*ringPlane.z : z;
    vec2 uv = vec2(fract(.5+atan(axis.x,axisZ)/6.2831853+spin),.5+asin(clamp(axis.y,-1.,1.))/3.1415926);
    vec3 albedo = texture2D(surfaceMap,uv).rgb;
    vec3 color = albedo*(.065+day*(.30+.92*max(incidence,0.)));
    color += air*(.07+.36*day)*rim*intensity;
    color = mix(color, fogColor, haze);
    float halo = exp(-max(r-1.,0.)*28.)*(.10+.42*day)*intensity*(1.-haze*0.35);
    float disk = 1.-smoothstep(1.-edge,1.+edge,r);
    float alpha = mix(halo,1.,disk);
    color = mix(mix(air,fogColor,haze*0.6),color,disk);
    if(band && (ringDepth>z || r>1.)) {
      float fine = (.08*sin(orbit*70.)+.05*sin(orbit*198.)+.055*sin(orbit*293.))*(1.-ringSoft);
      float bands = .74 + fine;
      float gap = mix(smoothstep(.008,.024,abs(orbit-1.74)), .78, ringSoft*0.45);
      float density = bands*gap*smoothstep(1.19,1.31,orbit)*(1.-smoothstep(1.98,2.04,orbit));
      vec3 hit = vec3(p,ringDepth);
      float shade = smoothstep(.94,1.06,length(hit+light*max(0.,-dot(hit,light))));
      vec3 dust = mix(vec3(.68,.51,.34),vec3(1.,.91,.74),bands)*(.28+.72*shade);
      dust = mix(dust, fogColor, haze*0.85);
      color = mix(color,dust,density/max(.001,density+alpha*(1.-density)));
      alpha = density+alpha*(1.-density);
    }
    gl_FragColor = vec4(color,alpha*opacity);
  }
`
