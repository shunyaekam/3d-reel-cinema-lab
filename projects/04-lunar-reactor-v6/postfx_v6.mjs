import * as T from '/three.js';

/**
 * V6 True-3D Spatial Cinema Post-Processing Pipeline (1080x1920 Native HDR).
 * - 4x MSAA HalfFloatType Linear HDR RenderTargets (dual-RT for seamless whip-pan bridges!)
 * - Directional Whip-Pan Motion Blur (uWhipVec) + Radial Zoom Blur (uZoomBlur)
 * - Soft Optical Specular Halation Bloom + Subtle Edge Chromatic Aberration
 * - Narkowicz ACES Filmic Tone Mapping + Cinema Color Grade + Ultra-fine 35mm Grain
 */
export class PostFXV6 {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;

    const rtOpts = {
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      format: T.RGBAFormat,
      type: T.HalfFloatType,
      samples: 4,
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
      uExposure: { value: 1.15 },
      uCA: { value: 0.0012 },
      uBloom: { value: 0.34 },
      uGrain: { value: 0.020 },
      uZoomBlur: { value: 0.0 },
      uWhipVec: { value: new T.Vector2(0, 0) },
      uFlash: { value: 0.0 },
      uVignette: { value: 0.28 },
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
        uniform vec2 uWhipVec;
        uniform float uFlash;
        uniform float uVignette;
        varying vec2 vUv;

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        vec3 acesFilmic(vec3 x) {
          const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        vec3 toSRGB(vec3 lin) {
          return pow(max(lin, vec3(0.0)), vec3(1.0 / 2.2));
        }

        vec3 sampleLinear(vec2 uv) {
          vec2 c = clamp(uv, vec2(0.0005), vec2(0.9995));
          vec3 cur = texture2D(tMain, c).rgb;
          if (uMix < 0.999) {
            vec3 prev = texture2D(tPrev, c).rgb;
            return mix(prev, cur, uMix);
          }
          return cur;
        }

        vec3 sampleMotion(vec2 uv) {
          vec2 dir = (uv - vec2(0.5)) * uZoomBlur + uWhipVec;
          if (dot(dir, dir) <= 0.000001) return sampleLinear(uv);
          vec3 acc = vec3(0.0);
          float wSum = 0.0;
          for (int i = -4; i <= 4; i++) {
            float fi = float(i) / 4.0;
            float w = 1.0 - abs(fi) * 0.42;
            acc += sampleLinear(uv - dir * fi) * w;
            wSum += w;
          }
          return acc / wSum;
        }

        void main() {
          vec2 uv = vUv;
          vec2 centered = uv - vec2(0.5);
          float dist2 = dot(centered, centered);

          vec2 caOff = centered * (uCA * (0.25 + 2.0 * dist2));
          float r = sampleMotion(uv + caOff).r;
          float g = sampleMotion(uv).g;
          float b = sampleMotion(uv - caOff).b;
          vec3 lin = vec3(r, g, b) * uExposure;

          // Multi-ring optical specular & emissive halation bloom
          vec2 px = 1.0 / uRes;
          vec3 bloom = vec3(0.0);
          for (int i = 0; i < 8; i++) {
            float ang = float(i) * 0.78539816;
            vec2 o1 = vec2(cos(ang), sin(ang)) * px * 5.0;
            vec2 o2 = vec2(cos(ang + 0.39), sin(ang + 0.39)) * px * 13.5;
            vec2 o3 = vec2(cos(ang + 0.19), sin(ang + 0.19)) * px * 26.0;
            vec3 s1 = sampleLinear(uv + o1) * uExposure;
            vec3 s2 = sampleLinear(uv + o2) * uExposure;
            vec3 s3 = sampleLinear(uv + o3) * uExposure;
            float l1 = dot(s1, vec3(0.2126, 0.7152, 0.0722));
            float l2 = dot(s2, vec3(0.2126, 0.7152, 0.0722));
            float l3 = dot(s3, vec3(0.2126, 0.7152, 0.0722));
            bloom += s1 * smoothstep(0.72, 1.80, l1) * 0.56;
            bloom += s2 * smoothstep(0.80, 1.95, l2) * 0.30;
            bloom += s3 * smoothstep(0.92, 2.20, l3) * 0.14;
          }
          lin += (bloom * 0.125) * uBloom * vec3(1.06, 1.01, 0.93);
          if (uFlash > 0.001) lin += vec3(1.15, 0.96, 0.70) * uFlash;

          vec3 col = toSRGB(acesFilmic(lin));

          // Refined A24/Octane cinema tonal balance (rich shadows, clean highlights)
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(vec3(luma), col, 0.98);
          float shadowW = pow(1.0 - clamp(luma, 0.0, 1.0), 2.5);
          col += vec3(0.007, 0.013, 0.022) * shadowW * 0.40;
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.12);

          // Ultra-fine 35mm cinema grain
          vec2 gCoord = floor(gl_FragCoord.xy) + vec2(fract(uTime * 37.13) * 193.0, fract(uTime * 71.7) * 241.0);
          float grain = (hash12(gCoord) + hash12(gCoord * 1.37 + 19.7)) - 1.0;
          col += vec3(grain * uGrain * (0.50 + 0.50 * (1.0 - luma)));

          // Subtle cinematic vignette + gentle bottom caption readability falloff
          float vig = 1.0 - smoothstep(0.42, 1.08, length(centered * vec2(1.02, 0.88)));
          col *= mix(1.0 - uVignette, 1.0, vig);

          // Gentle lower-third atmospheric gradient so bottom captions always pop cleanly
          float botScrim = smoothstep(0.40, 0.08, uv.y) * 0.24;
          col *= (1.0 - botScrim);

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
    u.uExposure.value = params.exposure ?? 1.15;
    u.uCA.value = params.ca ?? 0.0012;
    u.uBloom.value = params.bloom ?? 0.34;
    u.uGrain.value = params.grain ?? 0.020;
    u.uZoomBlur.value = params.zoomBlur ?? 0.0;
    const wv = params.whipVec ?? [0, 0];
    u.uWhipVec.value.set(wv[0], wv[1]);
    u.uFlash.value = params.flash ?? 0.0;
    u.uVignette.value = params.vignette ?? 0.28;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.orthoCam);
  }
}

export function applyCameraRig(camera, pose, t, opts = {}) {
  const { shake = 0.55, joltTimes = [], joltStrength = 0.055 } = opts;
  const breathY = Math.sin(t * 1.85) * 0.008 + Math.sin(t * 0.78 + 1.1) * 0.004;
  const swayX = Math.sin(t * 1.25 + 0.4) * 0.009;
  const microX = (Math.sin(t * 10.7) * 0.5 + Math.cos(t * 18.3) * 0.5) * 0.0018;
  const microY = (Math.cos(t * 11.9) * 0.5 + Math.sin(t * 20.1) * 0.5) * 0.0016;

  let joltX = 0, joltY = 0, joltRoll = 0, joltCA = 0;
  for (const jt of joltTimes) {
    const dt = t - jt;
    if (dt >= 0 && dt < 1.2) {
      const env = Math.exp(-5.5 * dt);
      joltX += env * Math.sin(46 * dt) * joltStrength;
      joltY += env * Math.cos(39 * dt) * joltStrength * 0.8;
      joltRoll += env * Math.sin(31 * dt) * joltStrength * 0.22;
      joltCA += env * 0.0032;
    }
  }

  camera.fov = pose.fov ?? 40;
  camera.position.set(
    pose.pos[0] + (swayX + microX) * shake + joltX,
    pose.pos[1] + (breathY + microY) * shake + joltY,
    pose.pos[2]
  );
  camera.up.set(0, 1, 0);
  camera.lookAt(pose.look[0], pose.look[1], pose.look[2]);
  if (pose.roll || joltRoll) {
    camera.rotateZ((pose.roll ?? 0) + joltRoll);
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return { joltCA };
}
