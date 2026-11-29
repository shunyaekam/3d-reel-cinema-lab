import * as T from '/three.js';

/**
 * Native 1080x1920 High-Definition Cinema Post-Processing Pipeline.
 * 4x MSAA HalfFloatType Linear HDR -> subtle optical halation -> Narkowicz ACES Filmic ->
 * sRGB -> crisp A24 cool-slate/warm-amber grade -> ultra-fine 35mm film grain (0.022) ->
 * ZERO muddy PS2 quantization or scanlines so engineering micro-detail stays razor-sharp!
 */
export class PostFXHD {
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
    this.orthoCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new T.Scene();

    this.uniforms = {
      tMain: { value: this.rtMain.texture },
      uTime: { value: 0.0 },
      uRes: { value: new T.Vector2(width, height) },
      uExposure: { value: 1.15 },
      uCA: { value: 0.0012 },
      uBloom: { value: 0.24 },
      uGrain: { value: 0.022 },
      uZoomBlur: { value: 0.0 },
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
        uniform float uTime;
        uniform vec2 uRes;
        uniform float uExposure;
        uniform float uCA;
        uniform float uBloom;
        uniform float uGrain;
        uniform float uZoomBlur;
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
          return texture2D(tMain, clamp(uv, vec2(0.0005), vec2(0.9995))).rgb;
        }

        vec3 sampleMotion(vec2 uv) {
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

          // Ultra-subtle optical chromatic aberration at corners only
          vec2 caOff = centered * (uCA * (0.25 + 2.2 * dist2));
          float r = sampleMotion(uv + caOff).r;
          float g = sampleMotion(uv).g;
          float b = sampleMotion(uv - caOff).b;
          vec3 lin = vec3(r, g, b) * uExposure;

          // Subtle physical specular halation bloom on bright highlights (>0.85)
          vec2 px = 1.0 / uRes;
          vec3 bloom = vec3(0.0);
          for (int i = 0; i < 8; i++) {
            float ang = float(i) * 0.78539816;
            vec2 o1 = vec2(cos(ang), sin(ang)) * px * 5.5;
            vec2 o2 = vec2(cos(ang + 0.39), sin(ang + 0.39)) * px * 13.0;
            vec3 s1 = sampleLinear(uv + o1) * uExposure;
            vec3 s2 = sampleLinear(uv + o2) * uExposure;
            float l1 = dot(s1, vec3(0.2126, 0.7152, 0.0722));
            float l2 = dot(s2, vec3(0.2126, 0.7152, 0.0722));
            bloom += s1 * smoothstep(0.80, 1.85, l1) * 0.65;
            bloom += s2 * smoothstep(0.90, 2.05, l2) * 0.35;
          }
          lin += (bloom * 0.125) * uBloom * vec3(1.04, 1.01, 0.94);

          vec3 col = toSRGB(acesFilmic(lin));

          // Clean A24 cinema color balance (preserve realistic material colors, rich shadow depth)
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(vec3(luma), col, 0.96);
          float shadowW = pow(1.0 - clamp(luma, 0.0, 1.0), 2.4);
          col += vec3(0.012, 0.022, 0.030) * shadowW * 0.45;
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);

          // Ultra-fine 35mm cinema grain (keeps HD edges razor-sharp!)
          vec2 gCoord = floor(gl_FragCoord.xy) + vec2(fract(uTime * 37.13) * 193.0, fract(uTime * 71.7) * 241.0);
          float grain = (hash12(gCoord) + hash12(gCoord * 1.37 + 19.7)) - 1.0;
          col += vec3(grain * uGrain * (0.55 + 0.45 * (1.0 - luma)));

          // Subtle optical vignette
          float vig = 1.0 - smoothstep(0.36, 1.05, length(centered * vec2(1.05, 0.90)));
          col *= mix(0.76, 1.0, vig);

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });

    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
  }

  renderTo(scene, camera) {
    this.renderer.setRenderTarget(this.rtMain);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
  }

  composite(params = {}) {
    const u = this.uniforms;
    u.uTime.value = params.time ?? 0.0;
    u.uExposure.value = params.exposure ?? 1.15;
    u.uCA.value = params.ca ?? 0.0012;
    u.uBloom.value = params.bloom ?? 0.24;
    u.uGrain.value = params.grain ?? 0.022;
    u.uZoomBlur.value = params.zoomBlur ?? 0.0;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.orthoCam);
  }
}

export function applyCameraRig(camera, pose, t, shake = 0.65) {
  const breathY = Math.sin(t * 1.85) * 0.008 + Math.sin(t * 0.78 + 1.1) * 0.005;
  const swayX = Math.sin(t * 1.28 + 0.4) * 0.010;
  const microX = (Math.sin(t * 11.3) * 0.5 + Math.cos(t * 19.1) * 0.5) * 0.0022;
  const microY = (Math.cos(t * 12.7) * 0.5 + Math.sin(t * 21.3) * 0.5) * 0.0020;

  const eye = new T.Vector3(pose.x, pose.y, pose.z);
  const look = new T.Vector3(pose.lx, pose.ly, pose.lz);
  const dist = Math.max(0.5, eye.distanceTo(look));
  const sc = Math.min(1.0, dist * 0.16) * shake;

  camera.position.set(eye.x + (swayX + microX) * sc, eye.y + (breathY + microY) * sc, eye.z);
  const bank = Math.sin(t * 0.92 + 0.3) * 0.0045 * shake;
  camera.up.set(Math.sin(bank), Math.cos(bank), 0);
  camera.fov = pose.fov ?? 36;
  camera.updateProjectionMatrix();
  camera.lookAt(look.x + microX * sc, look.y + microY * sc, look.z);
}
