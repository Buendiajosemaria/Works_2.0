// Real-time volumetric smoke: raymarched, self-shadowed, animated noise shaped into a
// low burnout bank around the rear wheels. Not a fluid solver: a tileable 3D noise texture
// (baked on the GPU once) is advected and domain-warped over time, then lit toward one key light.
import {
  WebGL3DRenderTarget, WebGLRenderTarget, RawShaderMaterial, Mesh, BufferGeometry, Float32BufferAttribute,
  OrthographicCamera, Scene, Vector2, Vector3, Matrix4, HalfFloatType, LinearFilter, RepeatWrapping,
  RGBAFormat, UnsignedByteType, GLSL3
} from 'three';

const FULLSCREEN_VERT = /* glsl */`
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// --- Noise bake: one layer of a 64³ tileable texture per draw ---------------------------
const NOISE_FRAG = /* glsl */`
precision highp float;
uniform float uZ;
in vec2 vUv;
out vec4 outColor;
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float grad(vec3 x, float P) {
  vec3 i = floor(x), f = fract(x);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n000 = dot(hash33(mod(i, P)) * 2.0 - 1.0, f);
  float n100 = dot(hash33(mod(i + vec3(1,0,0), P)) * 2.0 - 1.0, f - vec3(1,0,0));
  float n010 = dot(hash33(mod(i + vec3(0,1,0), P)) * 2.0 - 1.0, f - vec3(0,1,0));
  float n110 = dot(hash33(mod(i + vec3(1,1,0), P)) * 2.0 - 1.0, f - vec3(1,1,0));
  float n001 = dot(hash33(mod(i + vec3(0,0,1), P)) * 2.0 - 1.0, f - vec3(0,0,1));
  float n101 = dot(hash33(mod(i + vec3(1,0,1), P)) * 2.0 - 1.0, f - vec3(1,0,1));
  float n011 = dot(hash33(mod(i + vec3(0,1,1), P)) * 2.0 - 1.0, f - vec3(0,1,1));
  float n111 = dot(hash33(mod(i + vec3(1,1,1), P)) * 2.0 - 1.0, f - vec3(1,1,1));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
             mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
float worley(vec3 x, float P) {
  vec3 i = floor(x), f = fract(x);
  float d = 1.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) {
    vec3 o = vec3(float(k), float(y), float(z));
    vec3 r = o + hash33(mod(i + o, P)) - f;
    d = min(d, dot(r, r));
  }
  return 1.0 - sqrt(d);
}
float remap(float v, float a, float b, float c, float d) { return c + (v - a) * (d - c) / (b - a); }
void main() {
  vec3 p = vec3(vUv, uZ);
  float perlin = grad(p * 4.0, 4.0) * 0.6 + grad(p * 8.0, 8.0) * 0.3 + grad(p * 16.0, 16.0) * 0.15;
  perlin = perlin * 0.7 + 0.5;
  float w1 = worley(p * 4.0, 4.0) * 0.625 + worley(p * 8.0, 8.0) * 0.25 + worley(p * 16.0, 16.0) * 0.125;
  float w2 = worley(p * 8.0, 8.0) * 0.625 + worley(p * 16.0, 16.0) * 0.25 + worley(p * 32.0, 32.0) * 0.125;
  float pw = clamp(remap(perlin, w1 - 1.0, 1.0, 0.0, 1.0), 0.0, 1.0);
  float warp = grad(p * 2.0, 2.0) * 0.6 + grad(p * 4.0, 4.0) * 0.3;
  outColor = vec4(pw, w1, w2, warp * 0.7 + 0.5);
}`;

// --- Raymarch ----------------------------------------------------------------------------
const SMOKE_FRAG = /* glsl */`
precision highp float;
precision highp sampler3D;
uniform sampler2D tDepth;
uniform sampler3D tNoise;
uniform mat4 uProjInv, uViewInv;
uniform vec3 uCamPos, uLightDir, uLightColor, uAmbient, uBoxMin, uBoxMax;
uniform vec2 uWheelL, uWheelR, uCenter, uExtent;
uniform float uTime, uSigma, uCoverage, uBank, uFrame;
uniform int uSteps;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outDepth;   // x: view depth where smoke starts, y: opacity-weighted mean depth

float remap(float v, float a, float b, float c, float d) { return c + (v - a) * (d - c) / (b - a); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }

float shape(vec3 p, float lift) {
  float dl = length((p.xz - uWheelL) * vec2(1.0, 0.5));
  float dr = length((p.xz - uWheelR) * vec2(1.0, 0.5));
  float near = exp(-min(dl, dr) * 0.6);
  float h = uBank * (0.32 + 1.7 * near) * lift;
  float fall = 1.0 - smoothstep(h * 0.2, h, p.y);
  float floorFade = smoothstep(0.0, 0.08, p.y);
  float ext = 1.0 - smoothstep(0.45, 1.0, length((p.xz - uCenter) / uExtent));
  return fall * floorFade * ext;
}
vec3 flowOffset() { return vec3(0.0, -0.05, 0.07) * uTime; }
float density(vec3 p, bool detail) {
  if (p.y > uBank * 2.8) return 0.0;
  vec3 flow = flowOffset();
  vec4 lo = texture(tNoise, p * 0.06 + flow * 0.35);
  vec3 warp = (vec3(lo.a, lo.g, lo.r) - 0.5) * 1.6;
  // Shape is evaluated on the warped position, so the top of the bank rolls instead of
  // ending on a flat lid; low-frequency noise lifts some columns into taller plumes.
  float s = shape(p + warp * vec3(0.5, 0.35, 0.5), 0.45 + 1.1 * lo.r);
  if (s < 0.02) return 0.0;
  vec3 q = p + warp;
  vec4 n = texture(tNoise, q * 0.19 + flow);
  float base = mix(n.r, n.g, 0.4);                       // perlin-worley + worley: rounder masses
  float d = remap(base, 1.0 - s * uCoverage, 1.0, 0.0, 1.0);
  if (detail && d > 0.0) {
    // Erode along worley cell borders (1 - w), which leaves rounded cauliflower billows.
    float det = 1.0 - texture(tNoise, q * 0.85 + flow * 1.9).b;
    d = remap(d, det * 0.5, 1.0, 0.0, 1.0);
  }
  return clamp(d, 0.0, 1.0);
}
float lightTransmittance(vec3 p) {
  float sum = 0.0;
  const float stepL = 0.3;
  for (int i = 1; i <= 4; i++) sum += density(p + uLightDir * stepL * float(i), false);
  return exp(-sum * stepL * uSigma * 2.6);
}
void main() {
  vec4 far = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize((uViewInv * vec4(normalize(far.xyz / far.w), 0.0)).xyz);
  vec3 ro = uCamPos;

  vec3 inv = 1.0 / rd;
  vec3 t0s = (uBoxMin - ro) * inv, t1s = (uBoxMax - ro) * inv;
  vec3 tmin = min(t0s, t1s), tmax = max(t0s, t1s);
  float tNear = max(max(tmin.x, tmin.y), max(tmin.z, 0.0));
  float tFar = min(min(tmax.x, tmax.y), tmax.z);

  float z = texture(tDepth, vUv).x;
  if (z < 1.0) {
    vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
    tFar = min(tFar, length(v.xyz / v.w));
  }
  if (tFar <= tNear) { outColor = vec4(0.0, 0.0, 0.0, 1.0); outDepth = vec4(1e4, 1e4, 0.0, 1.0); return; }

  float dt = (tFar - tNear) / float(uSteps);
  float t = tNear + dt * fract(ign(gl_FragCoord.xy) + 0.6180339 * uFrame);   // new offset each frame; accumulated below
  float cosT = dot(rd, uLightDir);
  float phase = mix(hg(cosT, 0.25), hg(cosT, -0.15), 0.3) * 12.566;
  float cosF = dot(rd, -normalize(uViewInv[2].xyz));      // ray distance -> view depth
  vec3 L = vec3(0.0);
  float T = 1.0, zStart = 1e4, zSum = 0.0, wSum = 0.0;
  for (int i = 0; i < 64; i++) {
    if (i >= uSteps) break;
    vec3 p = ro + rd * t;
    float d = density(p, true);
    if (d > 0.002) {
      float sigma = d * uSigma;
      float Tl = lightTransmittance(p);
      float powder = 1.0 - exp(-sigma * 1.6);
      float hgt = clamp(p.y / (uBank * 1.4), 0.0, 1.0);
      // Direct + a cheap multiple-scattering lobe so shadowed cores read slate grey, not black.
      float direct = Tl * phase * mix(1.0, powder, 0.6) + 0.035 * pow(Tl, 0.35);
      vec3 S = uLightColor * direct + uAmbient * mix(0.35, 1.0, hgt);
      float Ts = exp(-sigma * dt);
      float w = T * (1.0 - Ts);
      L += S * w;
      if (zStart > 9e3 && T * Ts < 0.97) zStart = t * cosF;
      zSum += w * t * cosF; wSum += w;
      T *= Ts;
      if (T < 0.02) break;
    }
    t += dt;
  }
  outColor = vec4(L, T);
  float zAvg = wSum > 1e-4 ? zSum / wSum : 1e4;
  outDepth = vec4(min(zStart, zAvg), zAvg, 0.0, 1.0);   // faint smoke never crosses the threshold: start = mean
}`;

// --- Temporal accumulation --------------------------------------------------------------
// Each frame marches with a different jitter offset; blending with the reprojected history
// turns the per-pixel noise into smooth smoke. History is clamped to the current 3x3
// neighbourhood, so fast changes do not ghost.
const ACCUM_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tCur, tCurZ, tHist, tHistZ;
uniform mat4 uProjInv, uViewInv, uPrevViewProj;
uniform vec2 uTexel;
uniform float uBlend;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outDepth;
void main() {
  vec4 c = texture(tCur, vUv);
  vec2 cz = texture(tCurZ, vUv).xy;
  vec4 mn = c, mx = c;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec4 s = texture(tCur, vUv + vec2(float(x), float(y)) * uTexel);
    mn = min(mn, s); mx = max(mx, s);
  }
  float z = cz.y < 9e3 ? cz.y : 20.0;
  vec4 far = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dirV = far.xyz / far.w;
  vec3 posW = (uViewInv * vec4(dirV * (z / -dirV.z), 1.0)).xyz;
  vec4 pc = uPrevViewProj * vec4(posW, 1.0);
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  bool valid = uBlend < 1.0 && pc.w > 0.0 && all(greaterThan(puv, vec2(0.0))) && all(lessThan(puv, vec2(1.0)));
  vec4 h = texture(tHist, puv);
  vec2 hz = texelFetch(tHistZ, ivec2(puv / uTexel), 0).xy;   // nearest: filtering would blend in the 1e4 'no smoke' value
  if (!valid || any(isnan(h)) || any(isinf(h)) || any(isnan(hz))) { outColor = c; outDepth = vec4(cz, 0.0, 1.0); return; }
  h = clamp(h, mn, mx);
  outColor = mix(h, c, uBlend);
  // Colour keeps history even when this frame saw no smoke here, so depth must as well.
  vec2 z2 = cz.x < 9e3 ? (hz.x < 9e3 ? mix(hz, cz, uBlend) : cz) : hz;
  outDepth = vec4(z2, 0.0, 1.0);
}`;

// --- Composite + grade -------------------------------------------------------------------
const COMPOSITE_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tScene, tSmoke, tSmokeZ, tDepth;
uniform float uExposure, uTime, uAlpha;
uniform vec2 uResolution, uSmokeSize, uNearFar;
in vec2 vUv;
out vec4 outColor;
vec3 aces(vec3 color) {
  const mat3 inM = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 outM = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= uExposure / 0.6;
  color = inM * color;
  vec3 a = color * (color + 0.0245786) - 0.000090537;
  vec3 b = color * (0.983729 * color + 0.4329510) + 0.238081;
  color = outM * (a / b);
  return clamp(color, 0.0, 1.0);
}
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float linDepth(float z) { float n = uNearFar.x, f = uNearFar.y; return 2.0 * n * f / (f + n - (z * 2.0 - 1.0) * (f - n)); }
// Depth-aware upsample. Each nearby smoke texel is weighted by how close its surface depth is
// to this pixel's, then tested against this pixel's depth: smoke that starts behind the surface
// is dropped (thin parts like wing slats can fall between texels). Blending the per-texel
// decisions over a 4x4 footprint keeps those transitions soft.
vec4 smokeAt(vec2 uv) {
  vec2 p = uv * uSmokeSize - 0.5;
  vec2 i = floor(p), f = p - i;
  float dc = linDepth(texture(tDepth, uv).x);
  vec4 sum = vec4(0.0); float wsum = 0.0;
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 tuv = (i + o + 0.5) / uSmokeSize;
    vec2 dd = o - f;
    float bw = exp(-dot(dd, dd) * 1.1);
    float d = linDepth(texture(tDepth, tuv).x);
    float w = bw / (0.002 + abs(d - dc) / max(dc, 0.1) * 30.0);
    vec4 s = texture(tSmoke, tuv);
    vec2 z = texture(tSmokeZ, tuv).xy;
    float vis = z.x < 9e3 ? smoothstep(min(z.x, z.y) - 0.45, z.y + 0.3, dc) : 1.0;
    sum += mix(vec4(0.0, 0.0, 0.0, 1.0), s, vis) * w; wsum += w;
  }
  return sum / max(wsum, 1e-5);
}
void main() {
  vec4 sm = smokeAt(vUv);
  vec4 sc = texture(tScene, vUv);
  vec3 col = sc.rgb * sm.a + sm.rgb;
  if (uAlpha > 0.5) {
    // Diorama: a transparent canvas. The scene's colour is premultiplied by its coverage; the
    // smoke adds its own. Tone-map the straight colour, then premultiply again.
    float a = clamp(sc.a * sm.a + (1.0 - sm.a), 0.0, 1.0);
    vec3 c = srgb(aces(col / max(a, 1e-3)));
    c += (hash(vUv * uResolution + fract(uTime) * 100.0) - 0.5) / 255.0 * 2.0;
    outColor = vec4(c * a, a);
    return;
  }
  col = aces(col);
  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * 0.55;                       // vignette
  col = srgb(col);
  col += (hash(vUv * uResolution + fract(uTime) * 100.0) - 0.5) / 255.0 * 2.0;   // dither, hides banding
  outColor = vec4(col, 1.0);
}`;

function fullscreenTriangle() {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  return g;
}

export class SmokePipeline {
  constructor(renderer, { scale = 0.5, steps = 44, alpha = false } = {}) {
    this.renderer = renderer;
    this.scale = scale;
    this.steps = steps;
    this.quad = new Mesh(fullscreenTriangle());
    this.quad.frustumCulled = false;
    this.quadScene = new Scene();
    this.quadScene.add(this.quad);
    this.quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.noise = this.bakeNoise(64);

    this.smokeMat = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: FULLSCREEN_VERT, fragmentShader: SMOKE_FRAG,
      uniforms: {
        tDepth: { value: null }, tNoise: { value: this.noise },
        uProjInv: { value: new Matrix4() }, uViewInv: { value: new Matrix4() }, uCamPos: { value: new Vector3() },
        uLightDir: { value: new Vector3(-0.25, 0.93, -0.27).normalize() },
        uLightColor: { value: new Vector3(0.62, 0.53, 0.34) },
        uAmbient: { value: new Vector3(0.022, 0.025, 0.031) },
        uBoxMin: { value: new Vector3(-5.5, 0, -7.5) }, uBoxMax: { value: new Vector3(5.5, 3.0, 5.5) },
        uWheelL: { value: new Vector2(-0.75, -1.6) }, uWheelR: { value: new Vector2(0.75, -1.6) },
        uCenter: { value: new Vector2(0, -1.0) }, uExtent: { value: new Vector2(3.6, 6.0) },
        uTime: { value: 0 }, uSigma: { value: 8.5 }, uCoverage: { value: 0.6 }, uBank: { value: 1.0 },
        uSteps: { value: steps }, uFrame: { value: 0 }
      },
      depthTest: false, depthWrite: false
    });
    this.accumMat = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: FULLSCREEN_VERT, fragmentShader: ACCUM_FRAG,
      uniforms: {
        tCur: { value: null }, tCurZ: { value: null }, tHist: { value: null }, tHistZ: { value: null },
        uProjInv: { value: new Matrix4() }, uViewInv: { value: new Matrix4() }, uPrevViewProj: { value: new Matrix4() },
        uTexel: { value: new Vector2() }, uBlend: { value: 0.15 }
      },
      depthTest: false, depthWrite: false
    });
    this.prevViewProj = new Matrix4();
    this.frame = 0;
    this.reset = true;
    this.compositeMat = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: FULLSCREEN_VERT, fragmentShader: COMPOSITE_FRAG,
      uniforms: {
        tScene: { value: null }, tSmoke: { value: null }, tSmokeZ: { value: null }, tDepth: { value: null },
        uExposure: { value: 1.0 }, uTime: { value: 0 }, uResolution: { value: new Vector2() },
        uSmokeSize: { value: new Vector2(1, 1) }, uNearFar: { value: new Vector2(0.1, 100) },
        uAlpha: { value: alpha ? 1 : 0 }
      },
      depthTest: false, depthWrite: false
    });
  }

  bakeNoise(size) {
    const rt = new WebGL3DRenderTarget(size, size, size, { format: RGBAFormat, type: UnsignedByteType, depthBuffer: false });
    const tex = rt.texture;
    tex.wrapS = tex.wrapT = tex.wrapR = RepeatWrapping;
    tex.minFilter = tex.magFilter = LinearFilter;
    tex.generateMipmaps = false;
    const mat = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: FULLSCREEN_VERT, fragmentShader: NOISE_FRAG, uniforms: { uZ: { value: 0 } } });
    this.quad.material = mat;
    const prev = this.renderer.getRenderTarget();
    for (let z = 0; z < size; z++) {
      mat.uniforms.uZ.value = (z + 0.5) / size;
      this.renderer.setRenderTarget(rt, z);
      this.renderer.render(this.quadScene, this.quadCam);
    }
    this.renderer.setRenderTarget(prev);
    mat.dispose();
    this.noiseTarget = rt;
    return tex;
  }

  setSize(w, h) {
    this.width = w; this.height = h;
    const opts = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
    const sw = Math.max(1, Math.round(w * this.scale)), sh = Math.max(1, Math.round(h * this.scale));
    for (const rt of [this.smokeRT, this.histA, this.histB]) if (rt) rt.dispose();
    this.smokeRT = new WebGLRenderTarget(sw, sh, { ...opts, count: 2 });
    this.histA = new WebGLRenderTarget(sw, sh, { ...opts, count: 2 });
    this.histB = new WebGLRenderTarget(sw, sh, { ...opts, count: 2 });
    this.accumMat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
    const prev = this.renderer.getRenderTarget();
    for (const rt of [this.histA, this.histB]) { this.renderer.setRenderTarget(rt); this.renderer.clear(); }
    this.renderer.setRenderTarget(prev);
    this.reset = true;
    this.compositeMat.uniforms.uResolution.value.set(w, h);
    this.compositeMat.uniforms.uSmokeSize.value.set(this.smokeRT.width, this.smokeRT.height);
  }

  setQuality(scale, steps) {
    this.scale = scale; this.steps = steps;
    this.smokeMat.uniforms.uSteps.value = steps;
    if (this.width) this.setSize(this.width, this.height);
  }

  render(sceneRT, camera, time, exposure) {
    const u = this.smokeMat.uniforms;
    u.tDepth.value = sceneRT.depthTexture;
    u.uProjInv.value.copy(camera.projectionMatrixInverse);
    u.uViewInv.value.copy(camera.matrixWorld);
    u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    u.uTime.value = time;
    u.uFrame.value = this.frame = (this.frame + 1) % 64;
    this.quad.material = this.smokeMat;
    this.renderer.setRenderTarget(this.smokeRT);
    this.renderer.render(this.quadScene, this.quadCam);

    const a = this.accumMat.uniforms;
    a.tCur.value = this.smokeRT.textures[0]; a.tCurZ.value = this.smokeRT.textures[1];
    a.tHist.value = this.histA.textures[0]; a.tHistZ.value = this.histA.textures[1];
    a.uProjInv.value.copy(camera.projectionMatrixInverse);
    a.uViewInv.value.copy(camera.matrixWorld);
    a.uPrevViewProj.value.copy(this.prevViewProj);
    a.uBlend.value = this.reset ? 1.0 : 0.15;
    this.quad.material = this.accumMat;
    this.renderer.setRenderTarget(this.histB);
    this.renderer.render(this.quadScene, this.quadCam);
    [this.histA, this.histB] = [this.histB, this.histA];
    this.prevViewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.reset = false;

    const c = this.compositeMat.uniforms;
    c.tScene.value = sceneRT.texture;
    c.tSmoke.value = this.histA.textures[0];
    c.tSmokeZ.value = this.histA.textures[1];
    c.tDepth.value = sceneRT.depthTexture;
    c.uNearFar.value.set(camera.near, camera.far);
    c.uExposure.value = exposure;
    c.uTime.value = time;
    this.quad.material = this.compositeMat;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCam);
  }
}
