import * as T from '/three.js';

/**
 * Physically principled PS2 / Y2K Cinema GPU Post-Processing Pipeline & Handheld Camera Rig.
 * Linear HDR -> ACES Filmic -> sRGB -> MGS2/Silent Hill 2 color grade -> subtle Bayer PS2
 * dithering -> 8-tap warm halation bloom -> radial CA -> kinetic zoom blur -> 35mm/DV grain.
 */
export class PostFX {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;

    const rtOpts = {
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      format: T.RGBAFormat,
      type: T.HalfFloatType,
      samples: 2,
    };
    this.rtMain = new T.WebGLRenderTarget(width, height, rtOpts);
    this.rtPrev = new T.WebGLRenderTarget(width, height, rtOpts);

    this.orthoCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new T.Scene();

    this.uniforms = {
      tMain: { value: this.rtMain.texture },
      tPrev: { value: this.rtPrev.texture },
      uMix: { value: 1.0 },
      uTime: { value: 0.0 },
      uRes: { value: new T.Vector2(width, height) },
      uExposure: { value: 1.24 },
      uCA: { value: 0.0028 },
      uBloom: { value: 0.36 },
      uGrain: { value: 0.058 },
      uZoomBlur: { value: 0.0 },
      uFlash: { value: 0.0 },
      uFogVeil: { value: 0.0 },
      uFogColor: { value: new T.Color(0x131a1f) },
      uWarmth: { value: 0.0 },
    };

    this.material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMain;
        uniform sampler2D tPrev;
        uniform float uMix;
        uniform float uTime;
        uniform vec2 uRes;
        uniform float uExposure;
        uniform float uCA;
        uniform float uBloom;
        uniform float uGrain;
        uniform float uZoomBlur;
        uniform float uFlash;
        uniform float uFogVeil;
        uniform vec3 uFogColor;
        uniform float uWarmth;
        varying vec2 vUv;

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float bayer4(vec2 pos) {
          vec2 p = mod(floor(pos), 4.0);
          int idx = int(p.x) + int(p.y) * 4;
          if (idx == 0) return 0.0/16.0;  if (idx == 1) return 8.0/16.0;
          if (idx == 2) return 2.0/16.0;  if (idx == 3) return 10.0/16.0;
          if (idx == 4) return 12.0/16.0; if (idx == 5) return 4.0/16.0;
          if (idx == 6) return 14.0/16.0; if (idx == 7) return 6.0/16.0;
          if (idx == 8) return 3.0/16.0;  if (idx == 9) return 11.0/16.0;
          if (idx == 10) return 1.0/16.0; if (idx == 11) return 9.0/16.0;
          if (idx == 12) return 15.0/16.0;if (idx == 13) return 7.0/16.0;
          if (idx == 14) return 13.0/16.0;return 5.0/16.0;
        }

        vec3 acesFilmic(vec3 x) {
          const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        vec3 toSRGB(vec3 lin) {
          return pow(max(lin, vec3(0.0)), vec3(1.0 / 2.2));
        }

        vec3 sampleLinear(vec2 uv) {
          vec2 c = clamp(uv, vec2(0.001), vec2(0.999));
          vec3 cur = texture2D(tMain, c).rgb;
          if (uMix < 0.999) {
            vec3 prv = texture2D(tPrev, c).rgb;
            return mix(prv, cur, uMix);
          }
          return cur;
        }

        vec3 sampleWithMotion(vec2 uv) {
          if (uZoomBlur <= 0.0005) return sampleLinear(uv);
          vec2 dir = (uv - vec2(0.5)) * uZoomBlur;
          vec3 acc = vec3(0.0);
          float wSum = 0.0;
          for (int i = -3; i <= 3; i++) {
            float fi = float(i) / 3.0;
            float w = 1.0 - abs(fi) * 0.45;
            acc += sampleLinear(uv - dir * fi) * w;
            wSum += w;
          }
          return acc / wSum;
        }

        void main() {
          vec2 uv = vUv;
          vec2 centered = uv - vec2(0.5);
          float dist2 = dot(centered, centered);
          vec2 lensUv = vec2(0.5) + centered * (1.0 + 0.032 * dist2);

          vec2 caOffset = centered * (uCA * (0.50 + 1.9 * dist2));
          float r = sampleWithMotion(lensUv + caOffset).r;
          float g = sampleWithMotion(lensUv).g;
          float b = sampleWithMotion(lensUv - caOffset).b;
          vec3 lin = vec3(r, g, b) * uExposure;

          // 8-tap PS2/Y2K soft halation bloom
          vec2 px = 1.0 / uRes;
          vec3 bloom = vec3(0.0);
          for (int i = 0; i < 8; i++) {
            float ang = float(i) * 0.78539816;
            vec2 off1 = vec2(cos(ang), sin(ang)) * px * 5.0;
            vec2 off2 = vec2(cos(ang + 0.39), sin(ang + 0.39)) * px * 11.5;
            vec3 s1 = sampleLinear(lensUv + off1) * uExposure;
            vec3 s2 = sampleLinear(lensUv + off2) * uExposure;
            float l1 = dot(s1, vec3(0.2126, 0.7152, 0.0722));
            float l2 = dot(s2, vec3(0.2126, 0.7152, 0.0722));
            bloom += s1 * smoothstep(0.55, 1.40, l1) * 0.65;
            bloom += s2 * smoothstep(0.65, 1.65, l2) * 0.35;
          }
          bloom *= 0.125;
          lin += bloom * uBloom * vec3(1.06, 1.02, 0.86);

          if (uFlash > 0.001) lin += vec3(1.25, 0.95, 0.55) * uFlash;

          vec3 col = toSRGB(acesFilmic(lin));
          col = mix(col, uFogColor, clamp(uFogVeil, 0.0, 0.85));

          // MGS2 / Y2K Cyber-Industrial Split-Tone Grade
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(vec3(luma), col, 0.84);
          vec3 shadowTint = mix(vec3(0.028, 0.072, 0.074), vec3(0.062, 0.056, 0.044), clamp(uWarmth * 0.5 + 0.5, 0.0, 1.0));
          vec3 hiTint = mix(vec3(0.92, 1.02, 0.98), vec3(1.06, 0.98, 0.85), clamp(uWarmth * 0.45 + 0.55, 0.0, 1.0));
          float shadowW = pow(1.0 - clamp(luma, 0.0, 1.0), 2.1);
          float hiW = smoothstep(0.35, 0.92, luma);
          col = col * mix(vec3(1.0), hiTint, hiW * 0.40) + shadowTint * shadowW * 0.42;

          col = clamp(col, 0.0, 1.0);
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
          col = col * 0.97 + vec3(0.015, 0.020, 0.022);

          // Subtle PS2 Bayer shadow dithering
          float dither = (bayer4(gl_FragCoord.xy * 0.5) - 0.5) / 36.0;
          vec3 ps2Quant = floor((col + dither) * 44.0 + 0.5) / 44.0;
          col = mix(col, ps2Quant, 0.30);

          // Subtle CRT / Y2K micro-scanline
          col *= 0.982 + 0.018 * sin(uv.y * uRes.y * 1.5707);

          // Living spatiotemporal 35mm/DV grain over everything
          vec2 grainCoord = floor(gl_FragCoord.xy * 0.92) + vec2(fract(uTime * 37.13) * 193.0, fract(uTime * 71.7) * 241.0);
          float grain = (hash12(grainCoord) + hash12(grainCoord * 1.37 + 19.7)) - 1.0;
          float grainWeight = (0.48 + 0.82 * (1.0 - abs(luma - 0.35))) * uGrain;
          col += vec3(grain * grainWeight * 1.02, grain * grainWeight, grain * grainWeight * 0.96);

          // Optical vignette
          float vig = 1.0 - smoothstep(0.28, 0.96, length(centered * vec2(1.06, 0.90)));
          col *= mix(0.66, 1.0, vig);

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });

    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
  }

  renderTo(target, scene, camera) {
    this.renderer.setRenderTarget(target);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
  }

  composite(params = {}) {
    const u = this.uniforms;
    u.uMix.value = params.mix ?? 1.0;
    u.uTime.value = params.time ?? 0.0;
    u.uExposure.value = params.exposure ?? 1.24;
    u.uCA.value = params.ca ?? 0.0028;
    u.uBloom.value = params.bloom ?? 0.36;
    u.uGrain.value = params.grain ?? 0.058;
    u.uZoomBlur.value = params.zoomBlur ?? 0.0;
    u.uFlash.value = params.flash ?? 0.0;
    u.uFogVeil.value = params.fogVeil ?? 0.0;
    if (params.fogColor !== undefined) u.uFogColor.value.set(params.fogColor);
    u.uWarmth.value = params.warmth ?? 0.0;

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.orthoCam);
  }
}

export function applyCameraRig(camera, pose, t, opts = {}) {
  const { shake = 1.1, joltTimes = [], joltStrength = 0.09, roll = 0.0 } = opts;

  const breathY = Math.sin(t * 2.25) * 0.012 + Math.sin(t * 0.91 + 1.4) * 0.007;
  const swayX = Math.sin(t * 1.53 + 0.5) * 0.015 + Math.cos(t * 3.31) * 0.005;
  const microX = (Math.sin(t * 12.3) * 0.45 + Math.cos(t * 20.9 + 2.1) * 0.35 + Math.sin(t * 30.7) * 0.2) * 0.0046;
  const microY = (Math.cos(t * 13.7 + 0.8) * 0.45 + Math.sin(t * 24.1) * 0.35 + Math.cos(t * 32.9) * 0.2) * 0.0042;

  let joltX = 0, joltY = 0, joltRoll = 0, joltCA = 0;
  for (const jt of joltTimes) {
    const dt = t - jt;
    if (dt >= 0 && dt < 1.8) {
      const env = Math.exp(-4.5 * dt);
      joltX += env * Math.sin(50.0 * dt) * joltStrength;
      joltY += env * Math.cos(43.0 * dt + 0.7) * joltStrength * 0.85;
      joltRoll += env * Math.sin(36.0 * dt) * 0.04;
      joltCA += env * 0.016;
    }
  }

  const eye = new T.Vector3(pose.x, pose.y, pose.z);
  const look = new T.Vector3(pose.lx, pose.ly, pose.lz);
  const dist = Math.max(0.5, eye.distanceTo(look));
  const scale = Math.min(1.15, dist * 0.18) * shake;

  camera.position.set(
    eye.x + (swayX + microX) * scale + joltX * 0.55,
    eye.y + (breathY + microY) * scale + joltY * 0.55,
    eye.z + Math.sin(t * 1.79 + 2.3) * 0.006 * scale,
  );

  const aimScale = Math.min(0.90, dist * 0.11) * shake;
  const tx = look.x + (Math.cos(t * 1.67) * 0.012 + microX * 1.3) * aimScale + joltX * 0.35;
  const ty = look.y + (Math.sin(t * 2.09 + 0.9) * 0.010 + microY * 1.3) * aimScale + joltY * 0.35;

  const bankAngle = roll + (Math.sin(t * 1.04 + 0.4) * 0.0095 + Math.cos(t * 6.9) * 0.0024) * shake + joltRoll;
  camera.up.set(Math.sin(bankAngle), Math.cos(bankAngle), 0);
  camera.fov = pose.fov ?? 38;
  camera.updateProjectionMatrix();
  camera.lookAt(tx, ty, look.z);

  return { joltCA };
}
