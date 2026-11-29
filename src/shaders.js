/* GLSL sources */

export const skyChunk = /* glsl */ `
vec3 skyColor(vec3 dir, vec3 top, vec3 hor, float night) {
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 c = mix(hor, top, pow(h, 0.45));
  // faint stars, only in the dark
  vec2 sp = dir.xz / (abs(dir.y) + 0.35) * 90.0;
  float s = fract(sin(dot(floor(sp), vec2(12.9898, 78.233))) * 43758.5453);
  float star = step(0.9965, s) * smoothstep(0.15, 0.5, dir.y) * night;
  return c + vec3(star) * 0.6;
}`;

export const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w; // always at far plane
}`;

export const skyFrag = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHor; uniform float uNight;
varying vec3 vDir;
${skyChunk}
void main() { gl_FragColor = vec4(skyColor(normalize(vDir), uTop, uHor, uNight), 1.0); }`;

/* ---- Lake: Gerstner waves + fresnel + warm pavilion reflection ---- */
export const lakeVert = /* glsl */ `
uniform float uTime; uniform float uWave;
varying vec3 vWorld; varying vec3 vNormal;

vec3 gerstner(vec4 w, vec3 p, inout vec3 tangent, inout vec3 binormal) {
  float steep = w.z * uWave;
  float k = 6.28318 / w.w;
  float c = sqrt(9.8 / k) * 0.55;
  vec2 d = normalize(w.xy);
  float f = k * (dot(d, p.xz) - c * uTime);
  float a = steep / k;
  tangent += vec3(-d.x * d.x * steep * sin(f), d.x * steep * cos(f), -d.x * d.y * steep * sin(f));
  binormal += vec3(-d.x * d.y * steep * sin(f), d.y * steep * cos(f), -d.y * d.y * steep * sin(f));
  return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
}

void main() {
  vec3 p = position;
  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  vec3 g = p;
  vec3 pw = (modelMatrix * vec4(p, 1.0)).xyz;
  g += gerstner(vec4(1.0, 0.3, 0.12, 14.0), pw, tangent, binormal);
  g += gerstner(vec4(-0.6, 1.0, 0.10, 8.0), pw, tangent, binormal);
  g += gerstner(vec4(0.4, -0.9, 0.08, 4.5), pw, tangent, binormal);
  g += gerstner(vec4(-1.0, -0.2, 0.05, 2.4), pw, tangent, binormal);
  vNormal = normalize(cross(binormal, tangent));
  vec4 world = modelMatrix * vec4(g, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const lakeFrag = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHor; uniform float uNight;
uniform vec3 uFogColor; uniform float uFog;
uniform float uGlow; uniform float uTime; uniform float uWave;
uniform vec3 uGlowColor;
varying vec3 vWorld; varying vec3 vNormal;
${skyChunk}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  // fine ripple detail, scales with wave height
  vec2 q = vWorld.xz * 1.3 + uTime * 0.12;
  vec2 dn = vec2(noise(q) - 0.5, noise(q + 17.0) - 0.5) * 0.08 * uWave;
  vec3 N = normalize(vNormal + vec3(dn.x, 0.0, dn.y));
  float cosT = max(dot(N, V), 0.0);
  float fres = 0.03 + 0.97 * pow(1.0 - cosT, 4.0);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 sky = skyColor(R, uTop, uHor, uNight);
  // far tree line reflection (dark band near the horizon)
  float az = atan(R.z, R.x);
  float tree = 0.045 + 0.035 * noise(vec2(az * 38.0, 1.0)) + 0.02 * noise(vec2(az * 120.0, 3.0));
  sky = mix(sky, vec3(0.012, 0.018, 0.022), smoothstep(tree + 0.01, tree - 0.01, R.y));
  vec3 base = vec3(0.012, 0.025, 0.032);
  vec3 col = mix(base, sky, fres);

  // warm reflection of the pavilion glow: streak toward the viewer, broken up by ripples
  float dz = vWorld.z - 3.0;
  float sx = (vWorld.x + dn.x * 90.0 * uWave) / 5.5;
  float streak = exp(-sx * sx) * smoothstep(0.0, 1.5, dz) * exp(-max(dz, 0.0) / 16.0);
  float wob = 0.75 + 0.25 * noise(vec2(vWorld.x * 2.2, vWorld.z * 6.0 - uTime * 0.4));
  col += uGlowColor * streak * wob * uGlow * (0.1 + 0.6 * fres) * 0.6;

  // exp2 fog
  float d = length(cameraPosition - vWorld);
  float ff = 1.0 - exp(-pow(d * uFog, 2.0));
  col = mix(col, uFogColor, clamp(ff, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

/* ---- Mist / dust motes with Brownian drift ---- */
export const moteVert = /* glsl */ `
uniform float uT; uniform float uNoise; uniform float uSize; uniform float uPx;
attribute vec3 aSeed;
varying float vA;
void main() {
  vec3 p = position;
  float t = uT;
  p += uNoise * 0.9 * vec3(sin(t * 0.7 + aSeed.x * 6.28), sin(t * 0.55 + aSeed.y * 6.28) * 0.6, cos(t * 0.63 + aSeed.z * 6.28));
  p.x += sin(t * 0.13 + aSeed.y * 6.28) * 1.4;
  p.y += mod(t * 0.04 * (0.3 + aSeed.z) + aSeed.x * 6.0, 6.0) - 3.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(uSize * uPx * (0.5 + aSeed.y) / max(0.6, -mv.z * 0.12), 10.0 * uPx);
  vA = (0.25 + 0.75 * aSeed.z) * smoothstep(60.0, 8.0, -mv.z);
}`;

export const moteFrag = /* glsl */ `
uniform vec3 uColor; uniform float uAlpha;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor, a * a * vA * uAlpha);
}`;

/* ---- Film grain + vignette ---- */
export const GrainShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrainAmount: { value: 0.035 }, uVignette: { value: 0.55 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrainAmount; uniform float uVignette;
    varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float g = rnd(vUv * 1000.0 + fract(uTime) * 100.0) - 0.5;
      c.rgb += g * uGrainAmount;
      vec2 d = vUv - 0.5;
      float v = smoothstep(0.85, 0.2, length(d * vec2(1.0, 0.9)));
      c.rgb *= mix(1.0 - uVignette, 1.0, v);
      gl_FragColor = c;
    }`,
};

/* ---- Project image planes (hover displacement) ---- */
export const planeVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
export const planeFrag = /* glsl */ `
uniform sampler2D uTex; uniform vec2 uScale; uniform vec2 uMouse; uniform float uHover; uniform float uTime; uniform float uOpacity;
varying vec2 vUv;
void main(){
  vec2 uv = (vUv - 0.5) * uScale + 0.5;
  vec2 d = vUv - uMouse;
  float dist = length(d);
  float r = exp(-dist * 5.0) * uHover;
  uv += normalize(d + 1e-4) * sin(dist * 28.0 - uTime * 3.0) * 0.012 * r;
  float s = 0.004 * uHover;
  vec3 col = vec3(texture2D(uTex, uv + vec2(s, 0.0)).r, texture2D(uTex, uv).g, texture2D(uTex, uv - vec2(s, 0.0)).b);
  float gray = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(gray), col, uHover);
  col *= 0.92 + 0.08 * uHover;
  gl_FragColor = vec4(col, uOpacity);
}`;
