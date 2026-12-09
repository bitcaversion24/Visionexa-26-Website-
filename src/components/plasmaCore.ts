import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface CinematicPlasmaCore {
  group: THREE.Group;
  update: (
    elapsed: number,
    delta: number,
    stress: number,
    explodeFade: number,
    camera: THREE.Camera
  ) => void;
  dispose: () => void;
}

/**
 * Photorealistic, cinema-grade 3D Stellar Quark-Gluon Plasma Core:
 *  0. Volumetric Diagonal Fiery Copper-Amber Cosmic Nebula with photoionization rim fronts
 *     sweeping behind the core (upper-right to lower-left), carved by dark cosmic dust lanes.
 *  1. High-resolution 3D Boiling Blue-White Stellar Photosphere featuring:
 *     - Dual-scale domain-warped 3D Worley cellular granulation (smoky slate-blue & subtle
 *       muted-russet convective domes surrounded by glowing powdery ice-blue plasma froth)
 *     - 3-layer subsurface optical parallax depth (incandescent filaments glowing up from beneath)
 *     - Analytical 3D micro-relief normal perturbation so billowing plasma clouds catch
 *       oblique internal rim-light and self-shadow like IMAX space-telescope photography
 *     - Razor-sharp branching incandescent white lightning veins & localized boiling flare knots
 *     - Physically inspired chromospheric limb scattering & subtle optical dispersion
 *  2. Ultra-fine braided 3D magnetic reconnection prominence arcs with glowing footpoint flares.
 *  3. Seamless 3D-noise MHD smoky ice-blue coronal streamers, fine spicules & wide atmospheric scatter.
 *  4. Crisp pinpoint star-dust & ionized micro-ember halo.
 */
export function createCinematicPlasmaCore(isSoftwareGl: boolean): CinematicPlasmaCore {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // Pre-allocated math helpers for zero GC in update()
  const parentWorldQuat = new THREE.Quaternion();
  const billboardLocalQuat = new THREE.Quaternion();

  const seededRand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  };

  // =========================================================================
  // 0. PHOTOIONIZED DIAGONAL COPPER-AMBER COSMIC NEBULA (Behind Core)
  //    Billowing volumetric dust clouds & dark absorption lanes illuminated
  //    from within along the inner edge facing the blazing blue-white star.
  // =========================================================================
  const nebulaGeo = new THREE.PlaneGeometry(6.4, 6.4, 1, 1);
  disposables.push(nebulaGeo);

  const nebulaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStress: { value: 0 },
      uExplodeFade: { value: 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;

      uniform float uTime;
      uniform float uStress;
      uniform float uExplodeFade;
      varying vec2 vUv;

      float hash21(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      const mat2 ROT2 = mat2(0.80, -0.60, 0.60, 0.80);

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 5; i++) {
          v += a * noise2(p);
          p = ROT2 * p * 2.04 + vec2(14.1, -9.7);
          a *= 0.49;
        }
        return v;
      }

      float ridged(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        float w = 1.0;
        for (int i = 0; i < 4; i++) {
          float n = 1.0 - abs(noise2(p) * 2.0 - 1.0);
          n = n * n * w;
          w = clamp(n * 1.85, 0.0, 1.0);
          v += n * a;
          p = ROT2 * p * 2.10 + vec2(-13.4, 15.2);
          a *= 0.48;
        }
        return clamp(v, 0.0, 1.0);
      }

      void main() {
        if (uExplodeFade <= 0.001) discard;
        float r = length(vUv);
        // Sphere radius 1.0 on 6.4 plane (half = 3.2) -> limb at r = 0.3125
        if (r > 1.0 || r < 0.27) discard;

        const float rLimb = 0.3125;
        float t = uTime * (0.032 + uStress * 0.18);

        // Diagonal axis from lower-left (-,-) to upper-right (+,+)
        float ca = 0.743;
        float sa = 0.669;
        vec2 diag = vec2(vUv.x * ca + vUv.y * sa, -vUv.x * sa + vUv.y * ca);
        vec2 sampleUv = vUv + vec2(23.7, 41.3);

        // 2-stage fluid dust warp
        vec2 q = vec2(
          fbm(sampleUv * 2.8 + vec2(t * 0.65, -t * 0.40)),
          fbm(sampleUv * 2.8 + vec2(-t * 0.50, t * 0.55) + vec2(5.2, 1.3))
        ) - 0.5;

        float bodyCloud = fbm(sampleUv * 3.8 + q * 1.65 + vec2(t * 0.30, t * 0.22));
        float fineDust  = fbm(sampleUv * 8.2 - q * 1.45 - vec2(t * 0.25, -t * 0.20));
        float ionFronts = ridged(sampleUv * 5.2 + q * 1.85 + vec2(t * 0.18, -t * 0.14));

        // Realistic dark absorption dust lanes carved through the glowing copper nebula
        float dustCarve = smoothstep(0.26, 0.68, fbm(sampleUv * 6.0 + q * 1.1 + vec2(8.4, -3.2)));

        float dy1 = (diag.y - 0.03) / 0.26;
        float dy2 = (diag.y + 0.04) / 0.24;
        float upperRightLobe = smoothstep(0.06, 0.38, diag.x) * exp(-dy1 * dy1);
        float lowerLeftLobe  = smoothstep(-0.06, -0.38, diag.x) * exp(-dy2 * dy2);
        float diagonalMask = clamp(upperRightLobe * 0.96 + lowerLeftLobe * 0.90, 0.0, 1.0);

        // Strictly outside the opaque core silhouette
        float outsideCore = smoothstep(rLimb - 0.015, rLimb + 0.04, r);
        float outerRadial = exp(-max(0.0, r - rLimb) * 3.1) * smoothstep(0.98, 0.44, r);

        // Intense UV photoionization rim right where stellar radiation blasts the inner nebula wall
        float dPhoto = max(0.0, r - rLimb) / 0.125;
        float photoIonRim = exp(-dPhoto * dPhoto);

        float wisp = smoothstep(0.22, 0.80, bodyCloud * 0.58 + fineDust * 0.42) * (0.38 + 0.88 * ionFronts);
        wisp *= mix(0.42, 1.0, dustCarve);
        float energy = wisp * diagonalMask * outerRadial * outsideCore;

        // Subtle deep ultramarine cosmic ionization veil framing the realistic blue EUV star
        vec3 deepMidnight  = vec3(0.008, 0.022, 0.11);
        vec3 royalIndigo   = vec3(0.022, 0.055, 0.26);
        vec3 cobaltMist    = vec3(0.045, 0.125, 0.48);
        vec3 sapphireRim   = vec3(0.120, 0.260, 0.72);
        vec3 ionHighlight  = vec3(0.320, 0.480, 0.88);

        vec3 col = mix(deepMidnight, royalIndigo, smoothstep(0.08, 0.38, bodyCloud));
        col = mix(col, cobaltMist, smoothstep(0.24, 0.64, ionFronts * 0.65 + fineDust * 0.42));
        col = mix(col, sapphireRim, smoothstep(0.54, 0.90, ionFronts * 0.68 + photoIonRim * 0.52));
        col = mix(col, ionHighlight, clamp(photoIonRim * pow(max(ionFronts, 1e-4), 1.6) * 0.35, 0.0, 1.0));

        float intensity = energy * (0.24 + photoIonRim * 0.24) * (1.0 + uStress * 0.55);
        gl_FragColor = vec4(col * intensity * 0.92, clamp(intensity, 0.0, 0.28) * uExplodeFade);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(nebulaMat);

  const nebulaMesh = new THREE.Mesh(nebulaGeo, nebulaMat);
  nebulaMesh.renderOrder = 0;
  nebulaMesh.frustumCulled = false;
  group.add(nebulaMesh);

  // =========================================================================
  // 1. PHOTOREALISTIC 3D BOILING STELLAR PLASMA CORE
  //    - Dual-scale 3D Worley cellular granulation (smoky slate-blue & subtle
  //      muted-russet domes framed by powdery ice-blue convective foam)
  //    - 3-layer subsurface optical parallax depth (deep glowing veins beneath)
  //    - 3D analytical micro-relief normal perturbation & internal oblique rim-light
  //    - Crisp branching incandescent white plasma filaments & localized flares
  //    - Natural optical chromospheric limb & ACES filmic contrast
  // =========================================================================
  const coreGeo = new THREE.IcosahedronGeometry(1.0, isSoftwareGl ? 18 : 28);
  disposables.push(coreGeo);

  const fbmOctaves = isSoftwareGl ? 3 : 4;
  const ridgeOctaves = isSoftwareGl ? 3 : 4;

  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStress: { value: 0 },
      uExplodeFade: { value: 1 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uStress;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalViewDir;

      float hash31(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float vnoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 nPos = normalize(position);
        vLocalPos = nPos;

        float t = uTime * (0.20 + uStress * 1.15);
        vec3 flow = vec3(t * 0.42, -t * 0.34, t * 0.26);

        // Organic boiling convective turbulence along the spherical silhouette
        float boilA = vnoise(nPos * 5.6 + flow + vec3(17.3, 9.1, 23.4)) - 0.5;
        float boilB = (vnoise(nPos * 13.5 - flow * 1.4 + vec3(4.2, 13.8, 7.6)) - 0.5) * 0.42;
        float disp = (boilA * 0.62 + boilB * 0.38) * (0.014 + uStress * 0.068);

        vec3 tremor = vec3(
          sin(uTime * 46.0 + position.y * 15.0),
          cos(uTime * 42.0 + position.z * 15.0),
          sin(uTime * 50.0 + position.x * 15.0)
        ) * (uStress * uStress * 0.032);

        vec3 displaced = position + normal * disp + tremor;
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = wp.xyz;

        // WebGL1/2 safe world normal & local-space view ray
        vec3 col0 = modelMatrix[0].xyz;
        vec3 col1 = modelMatrix[1].xyz;
        vec3 col2 = modelMatrix[2].xyz;
        vWorldNormal = normalize(col0 * normal.x + col1 * normal.y + col2 * normal.z);

        vec3 worldView = normalize(cameraPosition - wp.xyz);
        vLocalViewDir = normalize(vec3(
          dot(worldView, col0),
          dot(worldView, col1),
          dot(worldView, col2)
        ));

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;

      uniform float uTime;
      uniform float uStress;
      uniform float uExplodeFade;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalViewDir;

      float hash31(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      vec3 hash33(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.xxy + p.yxx) * p.zyx);
      }

      float vnoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

        return mix(
          mix(
            mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), u.x),
            mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), u.x),
            u.y
          ),
          mix(
            mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), u.x),
            mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), u.x),
            u.y
          ),
          u.z
        );
      }

      const mat3 OCT_ROT = mat3(
         0.00,  0.80,  0.60,
        -0.80,  0.36, -0.48,
        -0.60, -0.48,  0.64
      );

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < ${fbmOctaves}; i++) {
          v += a * vnoise(p);
          p = OCT_ROT * p * 2.06 + vec3(9.2, -5.7, 3.4);
          a *= 0.49;
        }
        return v;
      }

      // Crisp branching electric-plasma filament noise
      float ridgedPlasma(vec3 p) {
        float v = 0.0;
        float a = 0.54;
        float w = 1.0;
        for (int i = 0; i < ${ridgeOctaves}; i++) {
          float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
          n = n * n * n * w;
          w = clamp(n * 2.05, 0.0, 1.0);
          v += n * a;
          p = OCT_ROT * p * 2.15 + vec3(-4.7, 8.3, -6.1);
          a *= 0.48;
        }
        return clamp(v, 0.0, 1.0);
      }

      // Fast billowing convective height field for 3D micro-relief bump normals
      float reliefField(vec3 p, float t) {
        float a = vnoise(p * 6.5 + vec3(t * 0.25, -t * 0.20, t * 0.18));
        float b = vnoise(p * 14.2 - vec3(t * 0.35, t * 0.28, -t * 0.22));
        float c = 1.0 - abs(vnoise(p * 24.0 + vec3(-t * 0.4, t * 0.3, t * 0.25)) * 2.0 - 1.0);
        return a * 0.55 + b * 0.30 + c * c * 0.15;
      }

      // 3D Worley cellular granulation: returns vec2(F1 dome center dist, F2-F1 luminous foam edge)
      vec2 cellular3D(vec3 x, float t) {
        vec3 n = floor(x);
        vec3 f = fract(x);
        float d1 = 8.0;
        float d2 = 8.0;
        for (int k = -1; k <= 1; k++) {
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec3 g = vec3(float(i), float(j), float(k));
              vec3 o = hash33(n + g);
              o = 0.5 + 0.40 * sin(t + 6.2831 * o);
              vec3 r = g + o - f;
              float d = dot(r, r);
              if (d < d1) {
                d2 = d1;
                d1 = d;
              } else if (d < d2) {
                d2 = d;
              }
            }
          }
        }
        float f1 = sqrt(d1);
        float edge = sqrt(d2) - f1;
        return vec2(f1, edge);
      }

      // Cinema ACES Filmic Tone Curve with rich mid-tone contrast & natural highlight rolloff
      vec3 acesFilm(vec3 x) {
        vec3 num = x * (2.51 * x + 0.03);
        vec3 den = x * (2.43 * x + 0.59) + 0.14;
        return clamp(num / den, 0.0, 1.0);
      }

      void main() {
        if (uExplodeFade <= 0.001) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float limb = 1.0 - ndotv;

        vec3 p = normalize(vLocalPos);
        vec3 viewLocal = normalize(vLocalViewDir);
        float t = uTime * (0.11 + uStress * 0.62);

        // 3-layer subsurface optical parallax coordinates along the refracted view ray
        vec3 pSub1 = normalize(p - viewLocal * 0.055);
        vec3 pSub2 = normalize(p - viewLocal * 0.125);
        vec3 pSub3 = normalize(p - viewLocal * 0.210);

        // 2-stage fluid turbulence warp so boiling plasma flows with lifelike vorticity
        vec3 offset = vec3(19.3, 31.7, 11.9);
        vec3 flow = vec3(t * 0.28, -t * 0.22, t * 0.18);
        vec3 q = vec3(
          fbm(p * 2.5 + offset + flow),
          fbm(p * 2.5 + offset - flow * 0.8 + vec3(5.2, 1.7, 3.1)),
          fbm(p * 2.5 + offset + flow * 0.6 + vec3(2.4, 6.1, -4.3))
        ) - 0.5;

        // 1. REALISTIC SOLAR CHROMOSPHERE GRANULATION & CORONAL HOLES (NASA SDO EUV aesthetic)
        vec2 macroCell = cellular3D(p * 6.2 + offset * 0.25 + q * 1.55, t * 0.65);
        vec2 microCell = cellular3D(p * 14.0 + offset * 0.50 - q * 1.35, t * 1.05);

        // Fine mottled chromospheric magnetic network + dark absorption filaments
        float domeBody = clamp(
          smoothstep(0.10, 0.58, macroCell.y) * 0.58 +
          smoothstep(0.08, 0.54, microCell.y) * 0.46,
          0.0,
          1.0
        );
        float cellFoam = clamp(
          exp(-macroCell.y * 5.8) * 0.56 +
          exp(-microCell.y * 7.6) * 0.44,
          0.0,
          1.0
        );

        // Deep dark coronal holes & magnetic absorption canyons creating rich sculptural contrast
        float coronalHoleField = fbm(p * 2.35 + offset * 0.6 + q * 1.65 - vec3(t * 0.06, t * 0.05, -t * 0.04));
        float darkFilament = fbm(p * 5.2 + offset * 0.3 - q * 1.90 + vec3(3.1, -4.2, t * 0.08));
        float coronalHoleMask = smoothstep(0.30, 0.66, coronalHoleField * 0.72 + darkFilament * 0.28);

        // 2. 3D MICRO-RELIEF CLOUD LIGHTING (Sculptural EUV plasma depth)
        vec3 rp = p + q * 0.30 + offset * 0.15;
        const float eps = 0.020;
        float hC = reliefField(rp, t);
        float hX = reliefField(rp + vec3(eps, 0.0, 0.0), t);
        float hY = reliefField(rp + vec3(0.0, eps, 0.0), t);
        float hZ = reliefField(rp + vec3(0.0, 0.0, eps), t);
        vec3 gradLocal = vec3(hX - hC, hY - hC, hZ - hC) / eps;
        vec3 tangentGrad = gradLocal - p * dot(gradLocal, p);
        vec3 reliefNormal = normalize(p - tangentGrad * 0.42);

        float reliefRim = pow(max(1.0 - clamp(dot(reliefNormal, viewLocal), 0.0, 1.0), 1e-4), 1.85);
        float reliefCavity = clamp(0.45 + 0.72 * (hC - 0.42), 0.22, 1.15);

        // 3. FIBROUS MAGNETIC CORONAL LOOPS & ARCHED STRIATIONS (SDO AIA 171A magnetic field lines!)
        vec3 magWarp = q * 2.15 + vec3(sin(p.y * 5.0 + t * 0.12), cos(p.z * 5.0 - t * 0.10), sin(p.x * 5.0)) * 0.16;
        float veinSurface = ridgedPlasma(p * 4.2 + offset + magWarp + vec3(0.0, t * 0.14, -t * 0.12));
        float veinFine    = ridgedPlasma(p * 10.5 + offset - magWarp * 1.15 + vec3(t * 0.18, -t * 0.16, t * 0.14));
        float veinMicro   = ridgedPlasma(p * 22.0 + offset + q * 1.45 - vec3(t * 0.24, t * 0.18, -t * 0.15));

        // Subsurface coronal arcade depth shining subtly through overlying dark absorption lanes
        float deepVein1 = ridgedPlasma(pSub1 * 4.8 + offset + magWarp * 0.85 - vec3(t * 0.15, t * 0.10, -t * 0.12));
        float deepVein2 = ridgedPlasma(pSub2 * 3.8 + offset - q * 1.15 + vec3(t * 0.10, -t * 0.14, t * 0.09));
        float deepFurnace = fbm(pSub3 * 2.9 + offset + q * 1.05 - vec3(t * 0.08, -t * 0.10, 0.0));

        float crustTrans = mix(0.22, 0.95, (1.0 - domeBody * 0.65) * (0.35 + 0.65 * coronalHoleMask));
        float subsurfaceGlow = (pow(max(deepVein1, 1e-4), 2.1) * 0.58 + pow(max(deepVein2, 1e-4), 2.4) * 0.42) * crustTrans;

        // Delicate fibrous magnetic fan strands (instead of thick cartoon lightning!)
        float magneticFibers = clamp(
          smoothstep(0.28, 0.82, veinSurface) * 0.55 +
          smoothstep(0.32, 0.86, veinFine) * 0.48 +
          smoothstep(0.38, 0.90, veinMicro) * 0.30,
          0.0,
          1.25
        );
        float brightArcStrands = pow(max(clamp(veinSurface * 0.55 + veinFine * 0.52 + veinMicro * 0.28, 0.0, 1.2), 1e-4), 3.6);

        // 4. COMPACT MICROSCOPIC ACTIVE REGIONS (Tight, textured flare knots — NO broad white fog!)
        vec3 ar1 = normalize(vec3(-0.84, 0.34, 0.42));
        vec3 ar2 = normalize(vec3(-0.46, 0.52, 0.72));
        vec3 ar3 = normalize(vec3(0.76, -0.32, 0.56));
        vec3 ar4 = normalize(vec3(0.24, -0.18, -0.95));
        vec3 ar5 = normalize(vec3(-0.74, -0.30, -0.60));

        float d1 = clamp(dot(p, ar1), 0.0, 1.0);
        float d2 = clamp(dot(p, ar2), 0.0, 1.0);
        float d3 = clamp(dot(p, ar3), 0.0, 1.0);
        float d4 = clamp(dot(p, ar4), 0.0, 1.0);
        float d5 = clamp(dot(p, ar5), 0.0, 1.0);

        // Tight magnetic loop fans strictly sculpted by fibrous veins (never a smooth circular blob)
        float arFan = clamp(
          pow(max(d1, 1e-4), 30.0) * 0.95 +
          pow(max(d2, 1e-4), 38.0) * 0.72 +
          pow(max(d3, 1e-4), 40.0) * 0.78 +
          pow(max(d4, 1e-4), 34.0) * 0.82 +
          pow(max(d5, 1e-4), 38.0) * 0.75,
          0.0,
          1.1
        );
        // Compact pinpoint flare hearts (intense & sharp, never a broad white fog)
        float arCore = clamp(
          pow(max(d1, 1e-4), 95.0) * 1.05 +
          pow(max(d2, 1e-4), 115.0) * 0.78 +
          pow(max(d3, 1e-4), 110.0) * 0.82 +
          pow(max(d4, 1e-4), 100.0) * 0.85 +
          pow(max(d5, 1e-4), 110.0) * 0.75,
          0.0,
          1.05
        );

        // Organic bright filament knots driven by high-frequency turbulence
        float regionNoise = fbm(p * 3.1 + offset + q * 1.3 - vec3(t * 0.08, -t * 0.09, 0.0));
        float organicHotspot = smoothstep(0.73, 0.90, regionNoise * 0.58 + deepFurnace * 0.24 + veinSurface * 0.28);
        float flareFans = arFan * pow(max(magneticFibers, 1e-4), 1.25) * 0.95;
        float hotFlare = clamp(arCore * (0.50 + 0.75 * veinFine) + organicHotspot * veinFine * 0.48, 0.0, 1.05);

        // 5. REALISTIC OPTICALLY-THIN EUV LIMB BRIGHTENING (Intense electric-sapphire horizon, zero white glare wall)
        float sphericalVolume = 0.78 + 0.22 * pow(max(ndotv, 1e-4), 0.60);
        float chromoHaze = pow(max(limb, 1e-4), 3.2) * (0.34 + 0.44 * veinSurface);
        float chromoRim  = pow(max(limb, 1e-4), 8.2) * (0.80 + 0.42 * veinFine);

        // 6. INTENSE NASA SDO EUV DEEP ULTRAMARINE / ELECTRIC SAPPHIRE PALETTE (High-energy royal blue, zero cyan/white washout)
        vec3 abyssUltramarine = vec3(0.0006, 0.0024, 0.048);  // Deep dark coronal hole canyons for fierce contrast
        vec3 midnightCobalt   = vec3(0.0038, 0.0165, 0.235);  // Velvety deep cobalt absorption troughs
        vec3 royalSapphire    = vec3(0.0220, 0.0950, 0.820);  // Intense electric EUV royal-blue chromosphere
        vec3 luminousCobalt   = vec3(0.0880, 0.2550, 1.550);  // Blazing high-energy sapphire magnetic plumes
        vec3 periwinkleArc    = vec3(0.3200, 0.5600, 2.250);  // Crackling luminous blue-white magnetic arcade strands
        vec3 activeFlareWhite = vec3(1.9500, 2.3500, 3.800);  // Sharp pinpoint incandescent blue-white flare hearts

        // Sculpted deep-blue chromosphere base with high contrast & intense energy
        vec3 holeBase = mix(abyssUltramarine, midnightCobalt, coronalHoleMask * reliefCavity);
        float plasmaDensity = clamp(
          (cellFoam * 0.40 + (1.0 - domeBody) * 0.20 + reliefRim * 0.36 + magneticFibers * 0.40) * (0.30 + 0.70 * coronalHoleMask),
          0.0,
          1.0
        );
        vec3 hdrCol = mix(holeBase, royalSapphire * sphericalVolume, smoothstep(0.10, 0.54, plasmaDensity));
        hdrCol = mix(hdrCol, luminousCobalt, smoothstep(0.46, 0.86, plasmaDensity + subsurfaceGlow * 0.34 + flareFans * 0.40));

        // Intense subsurface sapphire furnace glow + crackling fibrous magnetic strands
        hdrCol += mix(royalSapphire, luminousCobalt, 0.55) * subsurfaceGlow * 0.82;
        hdrCol += periwinkleArc * (brightArcStrands * 0.56 + flareFans * 0.52 + chromoHaze * 0.48);

        // Electrifying sapphire EUV limb & sharp localized flare sparks (no broad white patch)
        hdrCol += mix(luminousCobalt, periwinkleArc, 0.68) * (chromoRim * 1.08);
        hdrCol += activeFlareWhite * (
          hotFlare * 0.50 +
          pow(max(brightArcStrands, 1e-4), 1.95) * 0.22 +
          pow(max(limb, 1e-4), 12.5) * (0.20 + 0.55 * arFan) * 0.48
        );

        // Supercritical pre-detonation surge toward blinding Planck white-blue radiance (safe for uStress == 0.0)
        float stressSafe = max(uStress, 0.0);
        float stressSurge = stressSafe * stressSafe * (0.25 + 0.75 * stressSafe);
        hdrCol = mix(hdrCol, activeFlareWhite * 2.8, stressSurge * 0.92);

        // True HDR pipeline: Linear Radiance -> ACES Filmic Rolloff -> sRGB Gamma Encoding
        vec3 mapped = acesFilm(hdrCol * (1.12 + stressSafe * 0.72));
        vec3 finalRgb = pow(max(mapped, vec3(1e-5)), vec3(1.0 / 2.2));

        // Ultra-crisp anti-aliased horizon edge
        float edgeAlpha = smoothstep(0.0, 0.036, ndotv);
        gl_FragColor = vec4(finalRgb, edgeAlpha * uExplodeFade);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
  disposables.push(coreMat);

  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 2;
  coreMesh.frustumCulled = false;
  group.add(coreMesh);

  // =========================================================================
  // 2. ULTRA-FINE 3D BRAIDED MAGNETIC PROMINENCE LOOPS (Real 3D Limb Depth)
  //    Gossamer ionized plasma filaments arcing off active photosphere regions
  //    with glowing footpoint flares where magnetic flux pierces the surface.
  // =========================================================================
  const spiculeArcsGroup = new THREE.Group();
  group.add(spiculeArcsGroup);

  const arcMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStress: { value: 0 },
      uExplodeFade: { value: 1 },
    },
    vertexShader: `
      attribute float aArcSeed;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying float vSeed;

      uniform float uTime;
      uniform float uStress;

      void main() {
        vUv = uv;
        vSeed = aArcSeed;

        float archPin = sin(uv.x * 3.14159265);
        float freq = 1.4 + fract(aArcSeed * 3.17) * 1.3 + uStress * 4.5;
        float amp = (0.014 + uStress * 0.038) * archPin;
        vec3 offset = normal * (
          sin(uv.x * 11.0 - uTime * freq + aArcSeed * 12.0) * amp +
          cos(uv.x * 19.0 + uTime * (freq * 1.35) + aArcSeed * 7.0) * (amp * 0.45)
        );

        vec3 displaced = position + offset;
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = wp.xyz;

        vec3 col0 = modelMatrix[0].xyz;
        vec3 col1 = modelMatrix[1].xyz;
        vec3 col2 = modelMatrix[2].xyz;
        vNormalWorld = normalize(col0 * normal.x + col1 * normal.y + col2 * normal.z);

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;

      uniform float uTime;
      uniform float uStress;
      uniform float uExplodeFade;

      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying float vSeed;

      float hash21(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        if (uExplodeFade <= 0.001) discard;

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float coreAlign = abs(dot(normalize(vNormalWorld), viewDir));
        // Razor-soft volumetric filament cross-section so it reads as glowing plasma vapor
        float radialFeather = pow(max(coreAlign, 1e-4), 2.8);
        float archTaper = pow(max(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265), 1e-4), 1.35);
        // Brighter magnetic footpoint reconnection knots near the photosphere roots
        float footFlare = (exp(-vUv.x * 9.0) + exp(-(1.0 - vUv.x) * 9.0)) * 0.55;

        float speed = (0.38 + fract(vSeed * 2.71) * 0.48 + uStress * 1.6) * (fract(vSeed * 5.3) > 0.5 ? 1.0 : -1.0);
        float flowA = noise2(vec2(vUv.x * 9.0 - uTime * speed + 17.0, vUv.y * 4.0 + vSeed * 11.0 + 9.0));
        float flowB = noise2(vec2(vUv.x * 18.0 - uTime * speed * 1.55 + 31.0, vUv.y * 6.0 - vSeed * 7.0 + 13.0));
        float lifeCycle = 0.36 + 0.64 * (0.5 + 0.5 * sin(uTime * (0.32 + fract(vSeed * 1.9) * 0.38) + vSeed * 6.28));

        float strands = pow(max(clamp(flowA * 0.58 + flowB * 0.52, 0.0, 1.2), 1e-4), 1.40);
        float intensity = radialFeather * (archTaper + footFlare * archTaper) * strands * lifeCycle * (0.58 + uStress * 0.95);

        vec3 electricBlue = vec3(0.08, 0.22, 0.95);
        vec3 iceWhite = vec3(0.68, 0.80, 1.00);
        vec3 col = mix(electricBlue, iceWhite, clamp(pow(max(coreAlign, 1e-4), 2.4) * strands + footFlare * 0.45 + 0.12, 0.0, 1.0));

        gl_FragColor = vec4(col * intensity * 1.15, clamp(intensity * 0.84, 0.0, 0.72) * uExplodeFade);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(arcMat);

  const arcCount = 14;
  const arcGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < arcCount; i++) {
    const basePhi = (i / arcCount) * Math.PI * 2 + (seededRand(i * 3.1) - 0.5) * 0.28;
    const baseTheta = (seededRand(i * 7.3) - 0.5) * Math.PI * 0.78;

    const spanAngle = 0.27 + seededRand(i * 11.7) * 0.38;
    const tiltAngle = (seededRand(i * 17.9) - 0.5) * 1.35;
    const apexRadius = 1.05 + seededRand(i * 23.3) * 0.105;
    const tubeRadius = 0.007 + seededRand(i * 29.1) * 0.011;

    const centerDir = new THREE.Vector3(
      Math.cos(baseTheta) * Math.cos(basePhi),
      Math.sin(baseTheta),
      Math.cos(baseTheta) * Math.sin(basePhi)
    ).normalize();

    const upRef = Math.abs(centerDir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const tangentA = new THREE.Vector3().crossVectors(upRef, centerDir).normalize();
    const tangentB = new THREE.Vector3().crossVectors(centerDir, tangentA).normalize();

    const dirAlong = tangentA
      .clone()
      .multiplyScalar(Math.cos(tiltAngle))
      .addScaledVector(tangentB, Math.sin(tiltAngle))
      .normalize();
    const dirSide = new THREE.Vector3().crossVectors(centerDir, dirAlong).normalize();

    const anchorR = 0.94;
    const halfSpan = spanAngle * 0.5;
    const p0 = centerDir
      .clone()
      .multiplyScalar(Math.cos(halfSpan) * anchorR)
      .addScaledVector(dirAlong, -Math.sin(halfSpan) * anchorR);
    const p3 = centerDir
      .clone()
      .multiplyScalar(Math.cos(halfSpan) * anchorR)
      .addScaledVector(dirAlong, Math.sin(halfSpan) * anchorR);

    const twistSide = (seededRand(i * 41.3) - 0.5) * 0.20;
    const p1 = centerDir
      .clone()
      .multiplyScalar(apexRadius * 1.03)
      .addScaledVector(dirAlong, -Math.sin(halfSpan * 0.55) * apexRadius)
      .addScaledVector(dirSide, twistSide);
    const p2 = centerDir
      .clone()
      .multiplyScalar(apexRadius * 1.03)
      .addScaledVector(dirAlong, Math.sin(halfSpan * 0.55) * apexRadius)
      .addScaledVector(dirSide, -twistSide);

    const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
    const tubeGeo = new THREE.TubeGeometry(curve, isSoftwareGl ? 20 : 32, tubeRadius, isSoftwareGl ? 6 : 8, false);
    const vertCount = tubeGeo.attributes.position.count;
    const seedArray = new Float32Array(vertCount).fill(i * 1.37 + 0.5);
    tubeGeo.setAttribute('aArcSeed', new THREE.BufferAttribute(seedArray, 1));
    arcGeos.push(tubeGeo);
  }

  const mergedArcGeo = mergeGeometries(arcGeos, false);
  if (mergedArcGeo) {
    arcGeos.forEach((g) => g.dispose());
    disposables.push(mergedArcGeo);
    const mergedArcMesh = new THREE.Mesh(mergedArcGeo, arcMat);
    mergedArcMesh.renderOrder = 3;
    mergedArcMesh.frustumCulled = false;
    spiculeArcsGroup.add(mergedArcMesh);
  } else {
    arcGeos.forEach((tubeGeo) => {
      disposables.push(tubeGeo);
      const arcMesh = new THREE.Mesh(tubeGeo, arcMat);
      arcMesh.renderOrder = 3;
      arcMesh.frustumCulled = false;
      spiculeArcsGroup.add(arcMesh);
    });
  }

  // =========================================================================
  // 3. SEAMLESS MHD SMOKY ICE-BLUE CORONAL STREAMERS, SPICULES & OPTICAL BLOOM
  //    Curling smoke-like glacial-blue plasma flames + fine solar spicules
  //    + wide cinematic Rayleigh scatter grounding the star into deep space.
  // =========================================================================
  const coronaGeo = new THREE.PlaneGeometry(3.8, 3.8, 1, 1);
  disposables.push(coronaGeo);

  const coronaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStress: { value: 0 },
      uExplodeFade: { value: 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;

      uniform float uTime;
      uniform float uStress;
      uniform float uExplodeFade;
      varying vec2 vUv;

      float hash31(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float vnoise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(
            mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), u.x),
            mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), u.x),
            u.y
          ),
          mix(
            mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), u.x),
            mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), u.x),
            u.y
          ),
          u.z
        );
      }

      const mat3 OCT_ROT = mat3(
         0.00,  0.80,  0.60,
        -0.80,  0.36, -0.48,
        -0.60, -0.48,  0.64
      );

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise3(p);
          p = OCT_ROT * p * 2.05 + vec3(7.3, -4.1, 5.9);
          a *= 0.49;
        }
        return v;
      }

      float ridged3(vec3 p) {
        float v = 0.0;
        float a = 0.54;
        float w = 1.0;
        for (int i = 0; i < 4; i++) {
          float n = 1.0 - abs(vnoise3(p) * 2.0 - 1.0);
          n = n * n * w;
          w = clamp(n * 1.85, 0.0, 1.0);
          v += n * a;
          p = OCT_ROT * p * 2.12 + vec3(-5.2, 6.8, -3.7);
          a *= 0.48;
        }
        return clamp(v, 0.0, 1.0);
      }

      void main() {
        if (uExplodeFade <= 0.001) discard;
        float r = length(vUv);
        if (r > 1.0) discard;

        // Sphere radius 1.0 on 3.8 plane (half = 1.9) -> exact limb at r = 0.5263
        const float rLimb = 0.524;
        float dist = max(0.0, r - rLimb);
        vec2 dir = vUv / max(r, 1e-4);
        float t = uTime * (0.16 + uStress * 0.78);

        // Seamless 3D coordinates around the unit circle (zero axis seams!)
        vec3 baseOff = vec3(31.4, 47.9, 19.2);
        vec3 curl = vec3(
          fbm3(vec3(vUv * 5.0, t * 0.30) + baseOff),
          fbm3(vec3(vUv * 5.0, -t * 0.28) + baseOff + vec3(9.1, 4.3, 2.7)),
          fbm3(vec3(vUv * 5.0, t * 0.24) + baseOff + vec3(3.6, 8.2, 6.1))
        ) - 0.5;

        // Magnetic swirl giving medium-range coronal streamers organic flame-like curvature
        vec2 tangent = vec2(-dir.y, dir.x);
        vec2 curledDir = normalize(dir + tangent * (curl.x * 0.28 * smoothstep(0.0, 0.20, dist)));

        // 1. Medium-range crisp EUV magnetic coronal rays & polar plumes
        float spiculeA = ridged3(vec3(curledDir * 8.6, dist * 3.4 - t * 0.42) + baseOff + curl * 0.95);
        float spiculeB = ridged3(vec3(curledDir * 16.5, dist * 5.2 - t * 0.60) + baseOff - curl * 0.78);
        float fineSpicules = pow(max(clamp(spiculeA * 0.58 + spiculeB * 0.50, 0.0, 1.0), 1e-4), 2.45);

        // 2. Energetic deep-blue coronal veil & medium-reach streamer plumes
        float plumeCloud = fbm3(vec3(curledDir * 3.8, dist * 3.0 - t * 0.26) + baseOff + curl * 1.30);
        float plumeRidge = ridged3(vec3(curledDir * 5.2, dist * 3.3 - t * 0.30) + baseOff + curl * 1.20);
        float smokyPlumes = pow(max(clamp(plumeCloud * 0.58 + plumeRidge * 0.48, 0.0, 1.0), 1e-4), 2.15);

        // Balanced localized limb active-region prominence fans (medium range & dynamic!)
        float rotA = uTime * 0.034;
        float ca = cos(rotA);
        float sa = sin(rotA);
        vec2 rDir = vec2(dir.x * ca - dir.y * sa, dir.x * sa + dir.y * ca);
        float burstL1 = pow(max(dot(rDir, normalize(vec2(-0.96, 0.26))), 1e-4), 18.0);
        float burstL2 = pow(max(dot(rDir, normalize(vec2(-0.94, -0.34))), 1e-4), 22.0);
        float burstR1 = pow(max(dot(rDir, normalize(vec2(0.97, 0.14))), 1e-4), 24.0);
        float burstB1 = pow(max(dot(rDir, normalize(vec2(-0.18, -0.98))), 1e-4), 16.0) * 0.42;
        float limbActivity = clamp(burstL1 * 1.05 + burstL2 * 0.82 + burstR1 * 0.70 + burstB1, 0.0, 1.15);

        // Medium-range radial decay (~25-50% of sphere radius: clearly visible, never oversized!)
        float outsideMask = smoothstep(rLimb - 0.012, rLimb + 0.010, r);
        float spiculeEnv  = exp(-dist * (14.0 - 4.2 * limbActivity - 2.4 * spiculeA)) * outsideMask;
        float plumeEnv    = exp(-dist * (9.8 - 2.6 * plumeCloud - 2.4 * limbActivity)) * outsideMask;

        // 3. Intense crisp sapphire chromospheric horizon (vivid blue energy, zero thick white wall)
        float dLimb = (r - rLimb) / 0.013;
        float limbBloom = exp(-dLimb * dLimb) * (0.44 + 0.34 * spiculeA + 0.55 * limbActivity) * 0.34;

        // 4. Intense velvety deep-ultramarine atmosphere framing the star cleanly into space
        float nearAtmo  = exp(-dist * 10.5) * smoothstep(rLimb - 0.008, rLimb + 0.018, r) * (0.36 + 0.30 * limbActivity);
        float wideAtmo  = exp(-dist * 5.8) * smoothstep(rLimb - 0.006, rLimb + 0.044, r) * 0.24;

        // Intense ultramarine & electric-sapphire palette (rich vivid blue, controlled green so it never turns cyan!)
        vec3 deepUltramarine = vec3(0.020, 0.065, 0.58);
        vec3 royalCobalt     = vec3(0.075, 0.210, 0.96);
        vec3 sapphirePlume   = vec3(0.280, 0.480, 1.00);
        vec3 flareWhiteBlue  = vec3(0.840, 0.900, 1.00);

        float stressSq = max(uStress, 0.0) * max(uStress, 0.0);
        float limbFlareErupt = limbActivity * (fineSpicules * spiculeEnv * 1.20 + smokyPlumes * plumeEnv * 0.78 + limbBloom * 0.80);
        vec3 col =
          deepUltramarine * (wideAtmo * 1.65 + nearAtmo * 1.35 + smokyPlumes * plumeEnv * 1.15) +
          royalCobalt * (smokyPlumes * plumeEnv * 1.05 + fineSpicules * spiculeEnv * 0.92 + nearAtmo * 0.72 + limbBloom * 0.90) +
          sapphirePlume * (limbBloom * 0.72 + fineSpicules * spiculeEnv * 0.46 + limbFlareErupt * 0.72) +
          flareWhiteBlue * (limbFlareErupt * 0.45 + stressSq * limbBloom * 1.55);

        float quadVignette = smoothstep(0.98, 0.70, r);
        float stressBoost = 1.0 + uStress * 0.90;

        col = min(col * quadVignette * stressBoost, vec3(0.92, 0.95, 1.00));
        float alpha = clamp(
          (limbBloom * 0.82 + fineSpicules * spiculeEnv * 0.62 + smokyPlumes * plumeEnv * 0.55 + limbFlareErupt * 0.52 + nearAtmo + wideAtmo) *
          quadVignette * stressBoost,
          0.0,
          0.86
        ) * uExplodeFade;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(coronaMat);

  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.renderOrder = 4;
  coronaMesh.frustumCulled = false;
  group.add(coronaMesh);

  // =========================================================================
  // 4. CRISP PINPOINT STELLAR SPARKS & MICRO-EMBER HALO
  // =========================================================================
  const sparkCount = isSoftwareGl ? 115 : 220;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkPhase = new Float32Array(sparkCount);
  const sparkSize = new Float32Array(sparkCount);
  const sparkTilt = new Float32Array(sparkCount);

  for (let i = 0; i < sparkCount; i++) {
    const u = seededRand(i * 4.7) * 2.0 - 1.0;
    const theta = seededRand(i * 9.3) * Math.PI * 2.0;
    const sinPhi = Math.sqrt(Math.max(0.0, 1.0 - u * u));
    const rad = 1.09 + Math.pow(seededRand(i * 13.9), 1.45) * 1.25;
    sparkPos[i * 3] = rad * sinPhi * Math.cos(theta);
    sparkPos[i * 3 + 1] = rad * u * 0.92;
    sparkPos[i * 3 + 2] = rad * sinPhi * Math.sin(theta);
    sparkPhase[i] = seededRand(i * 19.1) * Math.PI * 2.0;
    sparkSize[i] = 0.38 + Math.pow(seededRand(i * 27.3), 2.0) * 1.05;
    sparkTilt[i] = (seededRand(i * 31.7) - 0.5) * 1.2;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparkPhase, 1));
  sparkGeo.setAttribute('aScale', new THREE.BufferAttribute(sparkSize, 1));
  sparkGeo.setAttribute('aTilt', new THREE.BufferAttribute(sparkTilt, 1));
  disposables.push(sparkGeo);

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStress: { value: 0 },
      uExplodeFade: { value: 1 },
    },
    vertexShader: `
      attribute float aPhase;
      attribute float aScale;
      attribute float aTilt;

      uniform float uTime;
      uniform float uStress;

      varying float vAlpha;
      varying float vTone;

      void main() {
        float speed = 0.07 + fract(aPhase * 1.37) * 0.12 + uStress * 0.95;
        float angle = uTime * speed + aPhase;
        float c = cos(angle);
        float s = sin(angle);

        float radBoost = 1.0 + sin(uTime * 0.60 + aPhase * 3.0) * 0.03 + uStress * 0.16;
        vec3 p = position * radBoost;

        vec3 rot = vec3(
          p.x * c - p.z * s,
          p.y + sin(uTime * 0.65 + aPhase * 2.5) * 0.025,
          p.x * s + p.z * c
        );

        float ct = cos(aTilt);
        float st = sin(aTilt);
        vec3 tilted = vec3(rot.x, rot.y * ct - rot.z * st, rot.y * st + rot.z * ct);

        vec4 mv = modelViewMatrix * vec4(tilted, 1.0);
        gl_Position = projectionMatrix * mv;

        float twinkleBase = max(0.5 + 0.5 * sin(uTime * (1.8 + fract(aPhase) * 2.4) + aPhase * 6.0), 1e-4);
        float twinkle = 0.25 + 0.75 * pow(twinkleBase, 2.2);
        vAlpha = twinkle * (0.48 + uStress * 0.52);
        vTone = fract(aPhase * 2.31);

        gl_PointSize = clamp((11.0 * aScale * (0.65 + 0.45 * twinkle)) / max(1.0, -mv.z), 1.0, 3.5);
      }
    `,
    fragmentShader: `
      precision highp float;

      uniform float uExplodeFade;
      varying float vAlpha;
      varying float vTone;

      void main() {
        if (uExplodeFade <= 0.001) discard;
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;

        float hotCore = exp(-d * d * 78.0);
        float softHalo = exp(-d * 7.8) * 0.40;
        float glow = clamp(hotCore + softHalo, 0.0, 1.0);

        vec3 iceBlue = vec3(0.24, 0.48, 1.00);
        vec3 deepSapphire = vec3(0.10, 0.28, 0.95);
        vec3 white = vec3(0.92, 0.96, 1.00);

        vec3 baseTint = vTone > 0.78 ? deepSapphire : iceBlue;
        vec3 col = mix(baseTint, white, clamp(hotCore * 0.82 + 0.16, 0.0, 1.0));

        gl_FragColor = vec4(col, glow * vAlpha * 0.42 * uExplodeFade);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(sparkMat);

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.renderOrder = 5;
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);

  return {
    group,
    update(elapsed, _delta, stress, explodeFade, camera) {
      const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;
      const safeStress = Number.isFinite(stress) ? THREE.MathUtils.clamp(stress, 0, 1.5) : 0;
      const safeFade = Number.isFinite(explodeFade) ? THREE.MathUtils.clamp(explodeFade, 0, 1) : 1;

      nebulaMat.uniforms.uTime.value = safeElapsed;
      nebulaMat.uniforms.uStress.value = safeStress;
      nebulaMat.uniforms.uExplodeFade.value = safeFade;

      coreMat.uniforms.uTime.value = safeElapsed;
      coreMat.uniforms.uStress.value = safeStress;
      coreMat.uniforms.uExplodeFade.value = safeFade;

      arcMat.uniforms.uTime.value = safeElapsed;
      arcMat.uniforms.uStress.value = safeStress;
      arcMat.uniforms.uExplodeFade.value = safeFade;

      coronaMat.uniforms.uTime.value = safeElapsed;
      coronaMat.uniforms.uStress.value = safeStress;
      coronaMat.uniforms.uExplodeFade.value = safeFade;

      sparkMat.uniforms.uTime.value = safeElapsed;
      sparkMat.uniforms.uStress.value = safeStress;
      sparkMat.uniforms.uExplodeFade.value = safeFade;

      spiculeArcsGroup.rotation.y = safeElapsed * 0.055;
      spiculeArcsGroup.rotation.z = Math.sin(safeElapsed * 0.11) * 0.045;

      // Screen-aligned orientation on nebula backdrop & radial corona (immune to parent Y/X rotation)
      group.updateWorldMatrix(true, false);
      group.getWorldQuaternion(parentWorldQuat);
      billboardLocalQuat.copy(parentWorldQuat).invert().multiply(camera.quaternion);
      nebulaMesh.quaternion.copy(billboardLocalQuat);
      coronaMesh.quaternion.copy(billboardLocalQuat);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
