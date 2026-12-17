import * as THREE from 'three'
import { boatArt, INK_STYLES, type InkStyleId, type InkStylePreset } from './poems.ts'

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  return [canvas, ctx]
}

/** Load an image texture cleanly with sRGB color space */
export function loadArtTexture(
  url: string,
  repeatX = 1,
  repeatY = 1,
  mirrored = false,
): THREE.Texture {
  const loader = new THREE.TextureLoader()
  const tex = loader.load(url)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = mirrored ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping
  tex.wrapT = mirrored ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 4
  return tex
}

export interface InkBotanicalTextures {
  willow: THREE.CanvasTexture
  pine: THREE.CanvasTexture
  maple: THREE.CanvasTexture
  reeds: THREE.CanvasTexture
  dispose: () => void
}

/**
 * Slices the hand-painted 2x2 Song-Yuan ink botanical sheet (`/jiangnan-boat/trees-ink.jpg`)
 * into 4 crisp transparent alpha-masked CanvasTextures (zero white background halo!).
 */
export function loadInkBotanicalTextures(): InkBotanicalTextures {
  const size = 512
  const makeSlot = () => {
    const [canvas, ctx] = createCanvas(size, size)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    return { canvas, ctx, tex }
  }

  const slots = {
    willow: makeSlot(),
    pine: makeSlot(),
    maple: makeSlot(),
    reeds: makeSlot(),
  }

  const textures: InkBotanicalTextures = {
    willow: slots.willow.tex,
    pine: slots.pine.tex,
    maple: slots.maple.tex,
    reeds: slots.reeds.tex,
    dispose: () => {
      textures.willow.dispose()
      textures.pine.dispose()
      textures.maple.dispose()
      textures.reeds.dispose()
    },
  }

  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    const halfW = Math.floor(img.width / 2)
    const halfH = Math.floor(img.height / 2)
    const quadrants: Array<{ key: 'willow' | 'pine' | 'maple' | 'reeds'; sx: number; sy: number }> = [
      { key: 'willow', sx: 0, sy: 0 },
      { key: 'pine', sx: halfW, sy: 0 },
      { key: 'maple', sx: 0, sy: halfH },
      { key: 'reeds', sx: halfW, sy: halfH },
    ]

    for (const q of quadrants) {
      const { ctx, tex } = slots[q.key]
      ctx.clearRect(0, 0, size, size)
      // Slight inward crop (3%) so neighboring quadrant edges never bleed
      const padX = Math.floor(halfW * 0.03)
      const padY = Math.floor(halfH * 0.03)
      ctx.drawImage(
        img,
        q.sx + padX,
        q.sy + padY,
        halfW - padX * 2,
        halfH - padY * 2,
        0,
        0,
        size,
        size,
      )

      const imgData = ctx.getImageData(0, 0, size, size)
      const d = imgData.data
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i] / 255
        const g = d[i + 1] / 255
        const b = d[i + 2] / 255
        // Extract ink density relative to pure white background (#FFFFFF)
        const minC = Math.min(r, g, b)
        const maxC = Math.max(r, g, b)
        const lum = 0.299 * r + 0.587 * g + 0.114 * b
        const sat = maxC - minC
        const inkStrength = Math.max(1 - lum, (1 - minC) * 0.85, sat * 1.45)

        // Smooth feather from white background (<= 0.05) to opaque ink (>= 0.26)
        const t = Math.max(0, Math.min(1, (inkStrength - 0.045) / 0.22))
        const alpha = t * t * (3 - 2 * t)

        if (alpha <= 0.01) {
          d[i + 3] = 0
        } else {
          // De-halo semi-transparent fringe against white paper
          const unmix = Math.max(alpha, 0.28)
          const nr = Math.max(0, Math.min(1, (r - (1 - unmix)) / unmix))
          const ng = Math.max(0, Math.min(1, (g - (1 - unmix)) / unmix))
          const nb = Math.max(0, Math.min(1, (b - (1 - unmix)) / unmix))
          d[i] = Math.round(nr * 255)
          d[i + 1] = Math.round(ng * 255)
          d[i + 2] = Math.round(nb * 255)
          d[i + 3] = Math.round(alpha * 255)
        }
      }
      ctx.putImageData(imgData, 0, 0)
      tex.needsUpdate = true
    }
  }
  img.src = boatArt('trees-ink')

  return textures
}

/** Delicate dark ink-wash Jiangnan roof tile pattern (水墨小青瓦) */
export function createRoofTileTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256)
  ctx.fillStyle = '#383d3d'
  ctx.fillRect(0, 0, 256, 256)

  // Soft ink wash mottling across roof tiles
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 256
    const y = Math.random() * 256
    const r = 16 + Math.random() * 32
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r)
    grad.addColorStop(0, 'rgba(225, 222, 210, 0.07)')
    grad.addColorStop(1, 'rgba(225, 222, 210, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }

  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(225, 224, 214, 0.14)'
    ctx.fillRect(0, y, 256, 2)
    ctx.fillStyle = 'rgba(15, 19, 21, 0.34)'
    ctx.fillRect(0, y + 13, 256, 3)
  }

  for (let x = 0; x < 256; x += 14) {
    ctx.fillStyle = 'rgba(232, 228, 216, 0.09)'
    ctx.fillRect(x + 2, 0, 3, 256)
    ctx.fillStyle = 'rgba(14, 18, 20, 0.28)'
    ctx.fillRect(x + 11, 0, 2, 256)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Antique Xuan-paper cloth shop banner (酒 / 茶 / 诗 / 画 / 禅) */
export function createBannerTexture(char: string, accent = '#a6342a'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 256)
  ctx.fillStyle = '#efe5cf'
  ctx.fillRect(0, 0, 128, 256)

  ctx.strokeStyle = '#4a3d31'
  ctx.lineWidth = 5
  ctx.strokeRect(10, 10, 108, 236)

  ctx.strokeStyle = 'rgba(74, 61, 49, 0.45)'
  ctx.lineWidth = 2
  ctx.strokeRect(17, 17, 94, 222)

  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(64, 128, 36, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#f8f0df'
  ctx.font = '700 48px "Songti SC", "STKaiti", "SimSun", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(char, 64, 131)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Antique vermilion seal tablet texture (朱砂篆印) */
export function createSealTabletTexture(char: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128)
  ctx.fillStyle = '#b4352a'
  ctx.fillRect(0, 0, 128, 128)

  ctx.strokeStyle = '#f4e8d2'
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, 108, 108)

  ctx.fillStyle = '#faf1e0'
  ctx.font = '700 66px "Songti SC", "STKaiti", "SimSun", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(char, 64, 67)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Museum-Grade 360° Painted Chinese Landscape Panorama Sky Dome!
 * Uses our bespoke Song/Yuan scroll paintings (`pano-fuchun.jpg`, `pano-qianli.jpg`, `pano-night.jpg`)
 * with seamless mirrored azimuthal tiling and misty horizon blending.
 */
export function createPaintedSkyMaterial(
  style: InkStylePreset,
): { material: THREE.ShaderMaterial; textures: Record<InkStyleId, THREE.Texture> } {
  const textures = {} as Record<InkStyleId, THREE.Texture>
  for (const preset of INK_STYLES) {
    const tex = loadArtTexture(preset.panoUrl, 1, 1, false)
    tex.wrapS = THREE.MirroredRepeatWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    textures[preset.id] = tex
  }

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uPanoMap: { value: textures[style.id] },
      uSkyTop: { value: new THREE.Color(style.skyTop) },
      uFogColor: { value: new THREE.Color(style.fogColor) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uPanoMap;
      uniform vec3 uSkyTop;
      uniform vec3 uFogColor;
      uniform float uTime;
      varying vec3 vDir;

      void main() {
        vec3 dir = normalize(vDir);
        // Azimuth [0..1] wrapped twice with mirror so there is ZERO 360° seam
        float az = atan(dir.x, -dir.z) / (2.0 * 3.14159265) + 0.5;
        float u = az * 2.0;

        // Map elevation [0..0.46] onto the scroll height [0.02..0.98], smoothly fading into sky top above
        float elev = clamp(dir.y, -0.05, 1.0);
        float v = clamp((elev + 0.035) / 0.52, 0.01, 0.99);

        vec3 pano = texture2D(uPanoMap, vec2(u, v)).rgb;

        // Smooth blend toward antique sky paper tone overhead
        float zenithBlend = smoothstep(0.38, 0.72, elev);
        vec3 col = mix(pano, uSkyTop, zenithBlend);

        // Soft drifting mist veil right at the water-sky seam so distant water dissolves like a handscroll
        float horizonMist = 1.0 - smoothstep(-0.01, 0.065, elev);
        col = mix(col, uFogColor, horizonMist * 0.78);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })

  return { material, textures }
}

/**
 * Traditional Song-Yuan Silky Ink-Wash Water Shader
 * Fine horizontal brush-stroke ripples, warm sky reflection, & feathered V-shaped boat wake (no bullseye rings!).
 */
export function createInkWaterMaterial(style: InkStylePreset): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaterDeep: { value: new THREE.Color(style.waterDeep) },
      uWaterShallow: { value: new THREE.Color(style.waterShallow) },
      uWaterFoam: { value: new THREE.Color(style.waterFoam) },
      uSkyHorizon: { value: new THREE.Color(style.skyHorizon) },
      uFogColor: { value: new THREE.Color(style.fogColor) },
      uFogDensity: { value: style.fogDensity },
      uSunDir: { value: new THREE.Vector3(...style.sunPosition).normalize() },
      uSunColor: { value: new THREE.Color(style.sunColor) },
      uBoatPos: { value: new THREE.Vector2(0, 66) },
      uBoatDir: { value: new THREE.Vector2(0, -1) },
      uBoatSpeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float w = sin(worldPos.x * 0.16 + uTime * 0.95) * cos(worldPos.z * 0.19 - uTime * 0.8) * 0.045;
        worldPos.y += w;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uWaterDeep;
      uniform vec3 uWaterShallow;
      uniform vec3 uWaterFoam;
      uniform vec3 uSkyHorizon;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec2 uBoatPos;
      uniform vec2 uBoatDir;
      uniform float uBoatSpeed;

      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 viewVec = cameraPosition - vWorldPos;
        float dist = length(viewVec);
        vec3 V = viewVec / max(dist, 0.001);

        // Delicate traditional Chinese horizontal water-brush ripples (水波纹)
        vec2 brushUV1 = vec2(vWorldPos.x * 0.11 + uTime * 0.08, vWorldPos.z * 0.55 - uTime * 0.06);
        vec2 brushUV2 = vec2(vWorldPos.x * 0.24 - uTime * 0.09, vWorldPos.z * 0.95 + uTime * 0.05);
        float n1 = noise(brushUV1);
        float n2 = noise(brushUV2);
        float waveStroke = smoothstep(0.62, 0.80, n1 * 0.6 + n2 * 0.4);
        float darkStroke = smoothstep(0.66, 0.84, (1.0 - n1) * 0.55 + n2 * 0.45);

        vec3 N = normalize(vec3((n1 - 0.5) * 0.09, 1.0, (n2 - 0.5) * 0.14));
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

        // Warm silk-river base (blends gently from clear canal jade to misty parchment reflection)
        float openLake = smoothstep(24.0, 120.0, length(vWorldPos.xz));
        vec3 col = mix(uWaterShallow, uWaterDeep, 0.28 + openLake * 0.42);

        // Subtle fine ink-line water strokes
        col = mix(col, uWaterDeep * 0.82, darkStroke * 0.16);
        col = mix(col, uWaterFoam, waveStroke * 0.22);

        // Luminous silk sky reflection
        col = mix(col, uSkyHorizon, clamp(0.18 + fresnel * 0.62, 0.0, 0.82));

        // Soft diffused sun / moon reflection shimmer
        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(N, H), 0.0), 26.0);
        col += uSunColor * spec * 0.26;

        // Delicate V-shaped feathered ink-wash wake trailing BEHIND the Wupeng boat
        vec2 rel = vWorldPos.xz - uBoatPos;
        vec2 fwd = normalize(uBoatDir + vec2(0.0001, 0.0001));
        vec2 right = vec2(-fwd.y, fwd.x);
        float behind = -dot(rel, fwd); // positive behind the stern
        float side = abs(dot(rel, right));

        if (behind > -2.5 && behind < 24.0 && side < 9.5) {
          float wakeCone = 0.95 + max(0.0, behind) * 0.28;
          float edgeDist = abs(side - wakeCone);
          float vArm = exp(-edgeDist * edgeDist * 2.4) * smoothstep(-2.0, 2.5, behind) * (1.0 - smoothstep(4.0, 23.0, behind));
          float centerFoam = exp(-side * side * 1.4) * smoothstep(-1.0, 1.5, behind) * (1.0 - smoothstep(2.0, 14.0, behind));
          float rippleTex = 0.55 + 0.45 * sin(behind * 2.2 - uTime * 5.2 + n2 * 3.0);
          float speedScale = 0.18 + clamp(uBoatSpeed * 0.042, 0.0, 0.72);
          float wakeAlpha = (vArm * 0.58 + centerFoam * 0.32) * rippleTex * speedScale;
          col = mix(col, uWaterFoam, clamp(wakeAlpha, 0.0, 0.65));
        }

        // Smooth handscroll mist fog dissolving seamlessly into the painted panorama
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.9));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

/**
 * Custom 3D Chinese Shan-Shui Mountain Shader (水墨皴法 & 青绿设色山峦)
 * Combines hand-painted `rock-cunfa.jpg` brushwork with height-based mineral gradients,
 * cloud-mist foothills, and subtle ink-brush silhouette contours!
 */
export function createShanShuiMountainMaterial(
  rockTex: THREE.Texture,
  style: InkStylePreset,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRockMap: { value: rockTex },
      uBaseColor: { value: new THREE.Color(style.mountainBase) },
      uMidColor: { value: new THREE.Color(style.mountainMid) },
      uPeakColor: { value: new THREE.Color(style.mountainPeak) },
      uFogColor: { value: new THREE.Color(style.fogColor) },
      uFogDensity: { value: style.fogDensity },
      uInkColor: { value: new THREE.Color(style.inkContourColor) },
      uSunDir: { value: new THREE.Vector3(...style.sunPosition).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRockMap;
      uniform vec3 uBaseColor;
      uniform vec3 uMidColor;
      uniform vec3 uPeakColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uInkColor;
      uniform vec3 uSunDir;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float dist = length(cameraPosition - vWorldPos);

        // Hand-painted pimacun rock brushstrokes
        vec2 rockUV = vWorldPos.xz * 0.032 + vec2(0.0, vWorldPos.y * 0.045);
        vec3 cunfa = texture2D(uRockMap, rockUV).rgb;
        float brushLum = dot(cunfa, vec3(0.3, 0.59, 0.11));

        // Height-graded traditional Chinese mineral pigment (麓赭 -> 腰绿 -> 顶青 / 淡墨 -> 焦墨)
        float h = clamp(vWorldPos.y / 28.0, 0.0, 1.0);
        vec3 pigment = mix(uBaseColor, uMidColor, smoothstep(0.08, 0.52, h));
        pigment = mix(pigment, uPeakColor, smoothstep(0.45, 0.92, h));

        // Soft diffused painting shading (avoid harsh plastic specular!)
        float ndl = dot(N, normalize(uSunDir)) * 0.5 + 0.5;
        vec3 col = pigment * (0.72 + 0.35 * ndl);
        // Modulate by hand-painted dry-brush ink strokes
        col = mix(col * 0.72, col * 1.12, brushLum);

        // Delicate ink-brush silhouette contour along grazing ridge edges
        float rim = 1.0 - max(dot(N, V), 0.0);
        float inkLine = smoothstep(0.62, 0.92, rim) * smoothstep(0.15, 0.55, h);
        col = mix(col, uInkColor, inkLine * 0.52);

        // Soft white mountain-base cloud mist (留白云岚)
        float baseMist = 1.0 - smoothstep(0.0, 5.2, vWorldPos.y);
        col = mix(col, uFogColor, baseMist * 0.65);

        // Atmospheric distance fog into scroll background
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.9));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

/**
 * Full-Screen Antique Xuan-Paper Grain & Soft Ink-Brush Contour Post-Processing Shader
 * Unifies all 3D geometry and painted skies into one cohesive Song-Yuan handscroll!
 */
export function createInkPostMaterial(style: InkStylePreset): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uInkColor: { value: new THREE.Color(style.inkContourColor) },
      uContourStrength: { value: style.inkContourStrength },
      uPaperStrength: { value: style.paperGrainStrength },
      uPaperTint: { value: new THREE.Color(style.paperBg) },
      uDarkMode: { value: style.isDarkTheme ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      uniform vec3 uInkColor;
      uniform float uContourStrength;
      uniform float uPaperStrength;
      uniform vec3 uPaperTint;
      uniform float uDarkMode;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float paperNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float luma(vec3 c) {
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      void main() {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        vec3 center = texture2D(tDiffuse, vUv).rgb;

        // Soft 3x3 Sobel edge detection for delicate hand-inked contours (工笔勾线)
        float tl = luma(texture2D(tDiffuse, vUv + texel * vec2(-1.0,  1.0)).rgb);
        float t  = luma(texture2D(tDiffuse, vUv + texel * vec2( 0.0,  1.0)).rgb);
        float tr = luma(texture2D(tDiffuse, vUv + texel * vec2( 1.0,  1.0)).rgb);
        float l  = luma(texture2D(tDiffuse, vUv + texel * vec2(-1.0,  0.0)).rgb);
        float r  = luma(texture2D(tDiffuse, vUv + texel * vec2( 1.0,  0.0)).rgb);
        float bl = luma(texture2D(tDiffuse, vUv + texel * vec2(-1.0, -1.0)).rgb);
        float b  = luma(texture2D(tDiffuse, vUv + texel * vec2( 0.0, -1.0)).rgb);
        float br = luma(texture2D(tDiffuse, vUv + texel * vec2( 1.0, -1.0)).rgb);

        float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
        float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
        float edge = sqrt(gx * gx + gy * gy);

        // Organic Xuan-paper fiber texture (fine vertical/horizontal silk weave + flecks)
        vec2 px = vUv * uResolution;
        float fineGrain = paperNoise(px * 0.28);
        float silkWeave = 0.5 * sin(px.x * 0.55) * 0.03 + 0.5 * sin(px.y * 0.55) * 0.03;
        float blotch = paperNoise(px * 0.025);
        float paperTex = (fineGrain - 0.5) * 0.08 + (blotch - 0.5) * 0.06 + silkWeave;

        // Soft ink contour line modulated by paper tooth so edges feel brush-drawn
        float inkMask = smoothstep(0.14, 0.42, edge) * uContourStrength * (0.78 + 0.38 * fineGrain);
        vec3 col = mix(center, uInkColor, clamp(inkMask, 0.0, 0.58));

        // Unify with antique Xuan paper / silk warmth
        col += paperTex * uPaperStrength * 1.4;
        col = mix(col, col * (0.94 + 0.12 * uPaperTint), 0.25);

        // Gentle museum scroll edge vignette
        vec2 centered = vUv - 0.5;
        float vig = smoothstep(0.32, 0.78, length(centered));
        vec3 vigTarget = mix(uPaperTint * 0.72, vec3(0.05, 0.08, 0.11), uDarkMode);
        col = mix(col, vigTarget, vig * 0.22);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

/** Update all custom shaders cleanly when switching between 富春烟雨 / 千里江山 / 枫桥夜泊 */
export function applyStyleToShaders(
  skyMat: THREE.ShaderMaterial,
  skyTextures: Record<InkStyleId, THREE.Texture>,
  waterMat: THREE.ShaderMaterial,
  mountainMat: THREE.ShaderMaterial,
  postMat: THREE.ShaderMaterial,
  style: InkStylePreset,
): void {
  const sunVec = new THREE.Vector3(...style.sunPosition).normalize()

  skyMat.uniforms.uPanoMap.value = skyTextures[style.id]
  skyMat.uniforms.uSkyTop.value.set(style.skyTop)
  skyMat.uniforms.uFogColor.value.set(style.fogColor)

  waterMat.uniforms.uWaterDeep.value.set(style.waterDeep)
  waterMat.uniforms.uWaterShallow.value.set(style.waterShallow)
  waterMat.uniforms.uWaterFoam.value.set(style.waterFoam)
  waterMat.uniforms.uSkyHorizon.value.set(style.skyHorizon)
  waterMat.uniforms.uFogColor.value.set(style.fogColor)
  waterMat.uniforms.uFogDensity.value = style.fogDensity
  waterMat.uniforms.uSunDir.value.copy(sunVec)
  waterMat.uniforms.uSunColor.value.set(style.sunColor)

  mountainMat.uniforms.uBaseColor.value.set(style.mountainBase)
  mountainMat.uniforms.uMidColor.value.set(style.mountainMid)
  mountainMat.uniforms.uPeakColor.value.set(style.mountainPeak)
  mountainMat.uniforms.uFogColor.value.set(style.fogColor)
  mountainMat.uniforms.uFogDensity.value = style.fogDensity
  mountainMat.uniforms.uInkColor.value.set(style.inkContourColor)
  mountainMat.uniforms.uSunDir.value.copy(sunVec)

  postMat.uniforms.uInkColor.value.set(style.inkContourColor)
  postMat.uniforms.uContourStrength.value = style.inkContourStrength
  postMat.uniforms.uPaperStrength.value = style.paperGrainStrength
  postMat.uniforms.uPaperTint.value.set(style.paperBg)
  postMat.uniforms.uDarkMode.value = style.isDarkTheme ? 1.0 : 0.0
}
