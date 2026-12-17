import {
  SEG_SPAN,
  clamp,
  contourAtWorld,
  contourY,
  currentMode,
  glyphWorldX,
  hazardWorldX,
  isGlyphInPhase,
  isPlatformSolid,
  moonGuideWorldX,
  platformWorldX,
  totalProgress,
  totalSpan,
  wonderWorldX,
  worldX,
  type JourneyState,
} from './engine.ts'
import {
  scrollAsset,
  type AlchemyEffect,
  type AtmosphereId,
  type MasterScroll,
  type MotifKind,
  type ScrollHazard,
} from './scrolls.ts'
import { drawTravellerOrBoat } from './traveller.ts'

export interface ScrollSprites {
  tiles: HTMLImageElement[]
  totalNaturalWidth: number
  naturalHeight: number
  mistPuff: HTMLCanvasElement
  lanternGlow: HTMLCanvasElement
  inkGlow: HTMLCanvasElement
}

const scrollCache = new Map<string, Promise<ScrollSprites>>()
let sharedSprites: {
  mistPuff: HTMLCanvasElement
  lanternGlow: HTMLCanvasElement
  inkGlow: HTMLCanvasElement
} | null = null

function makeRadialSprite(size: number, stops: [number, string][]): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')!
  const r = size / 2
  const grad = g.createRadialGradient(r, r, 0, r, r, r)
  for (const [offset, color] of stops) grad.addColorStop(offset, color)
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return c
}

function getSharedSprites() {
  if (!sharedSprites) {
    sharedSprites = {
      mistPuff: makeRadialSprite(160, [
        [0, 'rgba(252, 244, 226, 0.52)'],
        [0.45, 'rgba(248, 238, 216, 0.24)'],
        [1, 'rgba(248, 238, 216, 0)'],
      ]),
      lanternGlow: makeRadialSprite(128, [
        [0, 'rgba(255, 228, 150, 0.92)'],
        [0.32, 'rgba(248, 178, 86, 0.42)'],
        [0.7, 'rgba(235, 134, 52, 0.11)'],
        [1, 'rgba(235, 134, 52, 0)'],
      ]),
      inkGlow: makeRadialSprite(128, [
        [0, 'rgba(255, 246, 215, 0.95)'],
        [0.45, 'rgba(245, 224, 172, 0.36)'],
        [1, 'rgba(245, 224, 172, 0)'],
      ]),
    }
  }
  return sharedSprites
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${src}`))
    img.src = src
  })
}

export function loadScrollSprites(scroll: MasterScroll): Promise<ScrollSprites> {
  const existing = scrollCache.get(scroll.id)
  if (existing) return existing

  const promise = Promise.all(scroll.tiles.map((t) => loadImage(scrollAsset(t))))
    .then((tiles) => {
      const totalNaturalWidth = tiles.reduce((sum, img) => sum + img.naturalWidth, 0)
      const naturalHeight = tiles[0]?.naturalHeight ?? 760
      return {
        tiles,
        totalNaturalWidth,
        naturalHeight,
        ...getSharedSprites(),
      }
    })
    .catch((err) => {
      scrollCache.delete(scroll.id)
      throw err
    })

  scrollCache.set(scroll.id, promise)
  return promise
}

const seed = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export interface CanvasMetrics {
  waterlineY: number
  worldLeftX: number
  scrollPixelSpan: number
}

export function renderScrollScene(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  sprites: ScrollSprites,
  w: number,
  h: number,
): CanvasMetrics {
  const { scroll, atmosphere, time, cameraZoom, shakeTimer } = run
  const { palette } = scroll
  const isNight = atmosphere === 'night'
  const isRain = atmosphere === 'rain'

  const waterlineY = h * 0.72
  const paintHeight = waterlineY
  const aspect = sprites.totalNaturalWidth / sprites.naturalHeight
  const basePaintWidth = Math.max(w * 2.15, paintHeight * aspect)
  const paintWidth = basePaintWidth * cameraZoom
  const drawHeight = paintHeight * cameraZoom
  const scrollTop = waterlineY - drawHeight

  const progress = totalProgress(run)
  const maxPan = Math.max(0, paintWidth - w)
  const paintOffsetX = -progress * maxPan

  const playerWX = worldX(run)
  const anchorX = w * 0.3
  const worldLeftX = playerWX - anchorX

  ctx.save()
  // Soft damped tactile shiver on stumbling into a rock/reef/branch/squall
  if (shakeTimer > 0) {
    const amp = (shakeTimer / 0.24) * 3.8
    ctx.translate(Math.sin(time * 58) * amp, Math.cos(time * 46) * amp * 0.6)
  }

  // LAYER 0: Sky & paper extension
  ctx.fillStyle = isNight ? '#15222e' : palette.skyTop
  ctx.fillRect(-8, -8, w + 16, h + 16)

  if (scrollTop > 0) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, scrollTop + 40)
    skyGrad.addColorStop(0, isNight ? '#111c26' : palette.skyTop)
    skyGrad.addColorStop(1, isNight ? '#1c2f3f' : palette.skyEdge)
    ctx.fillStyle = skyGrad
    ctx.fillRect(0, 0, w, scrollTop + 40)
  }

  // LAYER 1: Authentic public-domain museum horizontal handscroll
  drawScrollTiles(ctx, sprites, paintOffsetX, scrollTop, paintWidth, drawHeight, w)

  if (paintOffsetX > -24) {
    drawSilkMounting(ctx, paintOffsetX - 36, scrollTop, 36, drawHeight, isNight)
  }
  const endEdge = paintOffsetX + paintWidth
  if (endEdge < w + 24) {
    drawSilkMounting(ctx, endEdge, scrollTop, 36, drawHeight, isNight)
  }

  if (isNight) {
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = 'rgba(44, 72, 102, 0.86)'
    ctx.fillRect(0, 0, w, waterlineY + 2)
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = 'rgba(26, 46, 68, 0.24)'
    ctx.fillRect(0, 0, w, waterlineY + 2)
    ctx.restore()

    const moonX = w * 0.64 - progress * 48
    const moonY = h * 0.19
    drawPaintedMoon(ctx, moonX, moonY, sprites.inkGlow)
  } else if (isRain) {
    ctx.save()
    ctx.fillStyle = 'rgba(206, 214, 212, 0.24)'
    ctx.fillRect(0, 0, w, waterlineY + 2)
    ctx.restore()
  } else {
    const sunGrad = ctx.createLinearGradient(0, 0, w, waterlineY)
    sunGrad.addColorStop(0, 'rgba(255, 240, 200, 0.10)')
    sunGrad.addColorStop(0.5, 'rgba(255, 248, 224, 0.03)')
    sunGrad.addColorStop(1, 'rgba(255, 232, 185, 0.09)')
    ctx.fillStyle = sunGrad
    ctx.fillRect(0, 0, w, waterlineY)
  }

  // LAYER 2: Wild geese, drifting mist ribbons, startled egrets, rising wind updrafts
  drawWildGeese(ctx, w, h, time, progress, isNight)
  drawMistRibbons(ctx, sprites.mistPuff, w, waterlineY, time, progress, isNight, isRain)
  drawStartledEgrets(ctx, run, worldLeftX, waterlineY, isNight)
  drawUpdrafts(ctx, run, worldLeftX, waterlineY, w, time, isNight)

  // LAYER 3: Live reflective 2.5D water plane, feathered shoreline & ripples
  drawReflectiveWater(
    ctx,
    sprites,
    paintOffsetX,
    paintWidth,
    w,
    h,
    waterlineY,
    time,
    progress,
    palette,
    atmosphere,
  )

  const mode = currentMode(run)
  drawSoftShoreline(ctx, run, worldLeftX, waterlineY, w, palette, isNight)
  drawWaterRipples(ctx, run, worldLeftX, waterlineY, h, isNight)
  drawSignatureEffects(ctx, run, worldLeftX, waterlineY, w, h, time, isNight, sprites.lanternGlow)

  // LAYER 4: Scenic milepost plaques, upper-tier platforms, wonders, hazards, motifs, boat/scholar, ink trails & callouts
  const segCount = scroll.stops.length
  const firstVisSeg = clamp(Math.floor((worldLeftX - 160) / SEG_SPAN), 0, segCount - 1)
  const lastVisSeg = clamp(Math.floor((worldLeftX + w + 160) / SEG_SPAN), 0, segCount - 1)

  drawScenicPlatforms(
    ctx,
    run,
    firstVisSeg,
    lastVisSeg,
    worldLeftX,
    waterlineY,
    w,
    time,
    isNight,
    sprites.mistPuff,
  )

  drawPaintingWonders(ctx, run, worldLeftX, waterlineY, w, time, isNight, sprites.lanternGlow)

  // Draw subtle scenic mileposts at zone starts (seg 1..3) and grand closing plaque at totalSpan
  for (let seg = Math.max(1, firstVisSeg); seg <= lastVisSeg; seg++) {
    const markerX = seg * SEG_SPAN - worldLeftX
    if (markerX > -120 && markerX < w + 120) {
      drawScenicBeacon(
        ctx,
        markerX,
        waterlineY - contourAtWorld(scroll, seg * SEG_SPAN, time),
        scroll.stops[seg].name,
        time,
        isNight,
        sprites.lanternGlow,
        seg <= run.reachedLeg,
      )
    }
  }
  const scrollEndX = totalSpan(scroll) + 88 - worldLeftX
  if (scrollEndX > -120 && scrollEndX < w + 120) {
    drawScenicBeacon(
      ctx,
      scrollEndX,
      waterlineY - contourAtWorld(scroll, totalSpan(scroll), time),
      '题诗落印',
      time,
      isNight,
      sprites.lanternGlow,
      true,
    )
  }

  if (run.playStyle === 'challenge') {
    drawPainterlyHazards(
      ctx,
      run,
      firstVisSeg,
      lastVisSeg,
      worldLeftX,
      waterlineY,
      w,
      time,
      palette,
      isNight,
    )
  }

  drawPoeticMotifs(
    ctx,
    run,
    firstVisSeg,
    lastVisSeg,
    worldLeftX,
    waterlineY,
    w,
    time,
    isNight,
    sprites.inkGlow,
    sprites.lanternGlow,
  )

  const playerScreenX = anchorX
  const groundY = waterlineY - contourAtWorld(scroll, run.x, time) + (mode === 'boat' ? 24 : 2)
  const actorY = groundY - run.altitude

  if (mode === 'boat') {
    drawBoatWaterInteraction(ctx, playerScreenX, groundY + 4, run, time, isNight, sprites.lanternGlow)
  } else {
    ctx.save()
    ctx.fillStyle = isNight ? 'rgba(8, 14, 22, 0.36)' : 'rgba(34, 30, 24, 0.22)'
    const shadowScale = Math.max(0.28, 1 - run.altitude / 230)
    ctx.beginPath()
    ctx.ellipse(playerScreenX, groundY + 3, 24 * shadowScale, 5.5 * shadowScale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Calligraphic dash afterimages during 「清风疾掠」
  drawDashGhosts(ctx, run, worldLeftX, waterlineY, isNight)

  ctx.save()
  ctx.translate(playerScreenX, actorY)
  drawTravellerOrBoat(ctx, run, mode === 'boat', atmosphere, sprites.lanternGlow)
  ctx.restore()

  // Flying calligraphic ink trails streaking from collected motifs into top poem bar!
  drawInkTrails(ctx, run, worldLeftX, waterlineY, w, isNight)

  // Subtle calligraphic dodge / combo callouts
  drawInkCallouts(ctx, run, worldLeftX, waterlineY, isNight)

  // LAYER 5: Foreground reeds, atmosphere particles, live poetic-eye alchemy, scroll vignette
  drawForegroundReeds(ctx, w, h, playerWX, time, isNight)
  drawWeatherParticles(ctx, w, h, waterlineY, time, atmosphere, palette.petal, sprites.lanternGlow)
  if (run.alchemyEffect) {
    drawAlchemyTransform(
      ctx,
      run.alchemyEffect,
      clamp((time - run.alchemyStartedAt) / 1.1, 0, 1),
      time,
      w,
      h,
      waterlineY,
      sprites,
    )
  }
  if (run.dullTimer > 0) {
    ctx.save()
    ctx.fillStyle = `rgba(54, 52, 48, ${clamp(run.dullTimer / 1.35, 0, 1) * 0.24})`
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }
  drawScrollVignette(ctx, w, h, isNight)

  ctx.restore()

  return {
    waterlineY,
    worldLeftX,
    scrollPixelSpan: paintWidth,
  }
}

function drawScrollTiles(
  ctx: CanvasRenderingContext2D,
  sprites: ScrollSprites,
  offsetX: number,
  topY: number,
  totalWidth: number,
  drawHeight: number,
  viewportW: number,
) {
  const scale = totalWidth / sprites.totalNaturalWidth
  let cursorX = offsetX
  for (const img of sprites.tiles) {
    const tileW = img.naturalWidth * scale
    if (cursorX + tileW > -4 && cursorX < viewportW + 4) {
      ctx.drawImage(img, cursorX, topY, tileW + 0.8, drawHeight)
    }
    cursorX += tileW
  }
}

function drawSilkMounting(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  isNight: boolean,
) {
  ctx.save()
  ctx.fillStyle = isNight ? '#1b2730' : '#d5c4a1'
  ctx.fillRect(x, y, width, height)
  ctx.strokeStyle = isNight ? 'rgba(218, 198, 152, 0.32)' : 'rgba(112, 88, 56, 0.45)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(x + 2, y + 2, width - 4, height - 4)
  ctx.restore()
}

function drawPaintedMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  glowSprite: HTMLCanvasElement,
) {
  ctx.save()
  ctx.globalAlpha = 0.72
  ctx.drawImage(glowSprite, cx - 105, cy - 105, 210, 210)
  ctx.globalAlpha = 0.94
  ctx.fillStyle = '#fff5dc'
  ctx.beginPath()
  ctx.arc(cx, cy, 24, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(210, 196, 168, 0.25)'
  ctx.beginPath()
  ctx.arc(cx - 5, cy + 4, 10, 0, Math.PI * 2)
  ctx.arc(cx + 8, cy - 4, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawWildGeese(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  progress: number,
  isNight: boolean,
) {
  ctx.save()
  ctx.strokeStyle = isNight ? 'rgba(205, 218, 232, 0.42)' : 'rgba(42, 38, 32, 0.48)'
  ctx.lineWidth = 1.65
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const gx =
      (((w * 0.85 - time * 18 - progress * 220 + i * 32) % (w + 180)) + (w + 180)) % (w + 180) -
      90
    const gy = h * 0.14 + Math.abs(i - 2.5) * 9 + Math.sin(time * 2.2 + i) * 3.5
    const flap = Math.sin(time * 4.8 + i * 0.9) * 4.2
    const span = 8.5 - Math.abs(i - 2.5) * 0.7
    ctx.moveTo(gx - span, gy + flap)
    ctx.quadraticCurveTo(gx - span * 0.35, gy - 4, gx, gy)
    ctx.quadraticCurveTo(gx + span * 0.35, gy - 4, gx + span, gy + flap)
  }
  ctx.stroke()
  ctx.restore()
}

function drawMistRibbons(
  ctx: CanvasRenderingContext2D,
  mistPuff: HTMLCanvasElement,
  w: number,
  waterlineY: number,
  time: number,
  progress: number,
  isNight: boolean,
  isRain: boolean,
) {
  ctx.save()
  const baseAlpha = isNight ? 0.16 : isRain ? 0.44 : 0.3
  for (let i = 0; i < 10; i++) {
    const speed = 10 + (i % 3) * 6
    const pw = 300 + (i % 4) * 95
    const ph = 54 + (i % 3) * 20
    const rawX = i * 240 - progress * 380 - time * speed
    const px = ((rawX % (w + pw * 1.4)) + (w + pw * 1.4)) % (w + pw * 1.4) - pw * 0.7
    const py = waterlineY - 38 - (i % 4) * 26 + Math.sin(time * 0.45 + i) * 7
    ctx.globalAlpha = baseAlpha * (0.65 + 0.35 * Math.sin(time * 0.6 + i * 1.7))
    ctx.drawImage(mistPuff, px, py, pw, ph)
  }

  const feather = ctx.createLinearGradient(0, waterlineY - 26, 0, waterlineY + 18)
  if (isNight) {
    feather.addColorStop(0, 'rgba(24, 40, 56, 0)')
    feather.addColorStop(0.55, 'rgba(26, 44, 60, 0.38)')
    feather.addColorStop(1, 'rgba(20, 34, 48, 0)')
  } else {
    feather.addColorStop(0, 'rgba(244, 232, 206, 0)')
    feather.addColorStop(
      0.55,
      isRain ? 'rgba(226, 232, 228, 0.56)' : 'rgba(244, 232, 206, 0.42)',
    )
    feather.addColorStop(1, 'rgba(244, 232, 206, 0)')
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = feather
  ctx.fillRect(0, waterlineY - 26, w, 44)
  ctx.restore()
}

function drawStartledEgrets(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  isNight: boolean,
) {
  if (!run.egrets.length) return
  ctx.save()
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  for (const bird of run.egrets) {
    const sx = bird.x - worldLeftX
    const sy = waterlineY - bird.y
    const alpha = Math.sin(clamp(bird.age / bird.maxAge, 0, 1) * Math.PI)
    const flap = Math.sin(bird.age * 9.5 + bird.phase) * 7
    ctx.strokeStyle = isNight
      ? `rgba(232, 240, 248, ${alpha * 0.85})`
      : `rgba(255, 252, 244, ${alpha * 0.92})`
    ctx.beginPath()
    ctx.moveTo(sx - 11, sy + flap)
    ctx.quadraticCurveTo(sx - 4, sy - 6, sx, sy)
    ctx.quadraticCurveTo(sx + 5, sy - 6, sx + 12, sy + flap)
    ctx.stroke()
  }
  ctx.restore()
}

/** Rising mountain/river mist updraft columns (清风扶摇) across all visible segments */
function drawUpdrafts(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  w: number,
  time: number,
  isNight: boolean,
) {
  const segCount = run.scroll.stops.length
  const firstVis = clamp(Math.floor((worldLeftX - 160) / SEG_SPAN), 0, segCount - 1)
  const lastVis = clamp(Math.floor((worldLeftX + w + 160) / SEG_SPAN), 0, segCount - 1)

  ctx.save()
  ctx.lineCap = 'round'
  for (let seg = firstVis; seg <= lastVis; seg++) {
    const stop = run.scroll.stops[seg]
    for (const u of stop.updrafts) {
      const ux = seg * SEG_SPAN + u.t * SEG_SPAN
      const sx = ux - worldLeftX
      if (sx < -u.width || sx > w + u.width) continue
      const baseY = waterlineY - contourAtWorld(run.scroll, ux, time) + 8

      for (let i = 0; i < 3; i++) {
        const phase = (time * 0.65 + i / 3) % 1
        const yBot = baseY - phase * 195
        const ribbonLen = 58
        const alpha = Math.sin(phase * Math.PI) * (isNight ? 0.45 : 0.56)
        const ox = (i - 1) * (u.width * 0.24) + Math.sin(time * 2.5 + i * 2) * 8

        ctx.strokeStyle = isNight
          ? `rgba(210, 232, 246, ${alpha})`
          : `rgba(255, 248, 226, ${alpha})`
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(sx + ox, yBot)
        ctx.bezierCurveTo(
          sx + ox - 14,
          yBot - ribbonLen * 0.35,
          sx + ox + 14,
          yBot - ribbonLen * 0.72,
          sx + ox - 4,
          yBot - ribbonLen,
        )
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

function drawReflectiveWater(
  ctx: CanvasRenderingContext2D,
  sprites: ScrollSprites,
  paintOffsetX: number,
  paintWidth: number,
  w: number,
  h: number,
  waterlineY: number,
  time: number,
  progress: number,
  palette: MasterScroll['palette'],
  atmosphere: AtmosphereId,
) {
  const waterH = h - waterlineY
  const isNight = atmosphere === 'night'
  const isRain = atmosphere === 'rain'

  const baseGrad = ctx.createLinearGradient(0, waterlineY, 0, h)
  if (isNight) {
    baseGrad.addColorStop(0, '#1e3242')
    baseGrad.addColorStop(0.5, '#172836')
    baseGrad.addColorStop(1, '#101d28')
  } else if (isRain) {
    baseGrad.addColorStop(0, '#9fa59f')
    baseGrad.addColorStop(1, '#58625d')
  } else {
    baseGrad.addColorStop(0, palette.waterSurface)
    baseGrad.addColorStop(1, palette.waterDeep)
  }
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, waterlineY, w, waterH)

  const strips = 20
  const scale = paintWidth / sprites.totalNaturalWidth
  const stripH = waterH / strips
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, waterlineY, w, waterH)
  ctx.clip()

  for (let s = 0; s < strips; s++) {
    const frac = s / strips
    const destY = waterlineY + s * stripH
    const srcNormFromBottom = 0.04 + frac * 0.42
    const waveShift = Math.sin(time * 2.1 + s * 0.65 + progress * 12) * (2.5 + frac * 7.5)
    ctx.globalAlpha = (isNight ? 0.24 : 0.42) * (1 - frac * 0.72)

    let cursorX = paintOffsetX + waveShift
    for (const img of sprites.tiles) {
      const tileW = img.naturalWidth * scale
      if (cursorX + tileW > -12 && cursorX < w + 12) {
        const srcY = clamp(
          Math.floor(img.naturalHeight * (1 - srcNormFromBottom)),
          0,
          img.naturalHeight - 16,
        )
        const srcH = Math.max(8, Math.floor((img.naturalHeight * 0.44) / strips))
        ctx.save()
        ctx.translate(0, destY + stripH * 0.5)
        ctx.scale(1, -1)
        ctx.drawImage(
          img,
          0,
          srcY,
          img.naturalWidth,
          srcH,
          cursorX,
          -stripH * 0.55,
          tileW + 0.8,
          stripH * 1.15,
        )
        ctx.restore()
      }
      cursorX += tileW
    }
  }
  ctx.restore()

  const washGrad = ctx.createLinearGradient(0, waterlineY, 0, h)
  if (isNight) {
    washGrad.addColorStop(0, 'rgba(20, 36, 48, 0.35)')
    washGrad.addColorStop(1, 'rgba(12, 22, 32, 0.78)')
  } else if (isRain) {
    washGrad.addColorStop(0, 'rgba(176, 184, 180, 0.32)')
    washGrad.addColorStop(1, 'rgba(72, 80, 76, 0.62)')
  } else {
    washGrad.addColorStop(0, 'rgba(244, 232, 206, 0.18)')
    washGrad.addColorStop(1, 'rgba(42, 46, 38, 0.44)')
  }
  ctx.fillStyle = washGrad
  ctx.fillRect(0, waterlineY, w, waterH)

  if (isNight) {
    const moonX = w * 0.64 - progress * 48
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 240, 198, 0.34)'
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i < 14; i++) {
      const f = i / 14
      const ry = waterlineY + 12 + f * (waterH - 22)
      const halfW = 14 + f * 32 + Math.sin(time * 3.1 + i * 1.3) * 8
      const cx = moonX + Math.sin(time * 1.8 + i * 0.9) * (4 + f * 12)
      ctx.moveTo(cx - halfW, ry)
      ctx.lineTo(cx + halfW, ry)
    }
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.restore()
  }

  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = isNight
    ? 'rgba(195, 218, 235, 0.16)'
    : isRain
      ? 'rgba(244, 248, 246, 0.25)'
      : 'rgba(255, 246, 222, 0.26)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  for (let i = 0; i < 34; i++) {
    const f = (i * 0.6180339) % 1
    const ry = waterlineY + 10 + f * (waterH - 18)
    const drift = time * (10 + (i % 4) * 5) + progress * (260 + f * 320)
    const rx =
      (((seed(i * 19) * (w + 200) - drift) % (w + 200)) + (w + 200)) % (w + 200) - 100
    const len = 30 + (i % 5) * 18 + f * 24
    ctx.moveTo(rx, ry)
    ctx.lineTo(rx + len, ry)
  }
  ctx.stroke()

  ctx.strokeStyle = isNight ? 'rgba(8, 14, 22, 0.36)' : 'rgba(34, 34, 28, 0.14)'
  ctx.lineWidth = 1.15
  ctx.beginPath()
  for (let i = 0; i < 24; i++) {
    const f = (i * 0.7548 + 0.13) % 1
    const ry = waterlineY + 16 + f * (waterH - 24)
    const drift = time * (8 + (i % 3) * 4) + progress * (200 + f * 260)
    const rx =
      (((seed(i * 31 + 7) * (w + 180) - drift) % (w + 180)) + (w + 180)) % (w + 180) - 90
    const len = 24 + (i % 4) * 15
    ctx.moveTo(rx, ry)
    ctx.lineTo(rx + len, ry)
  }
  ctx.stroke()
  ctx.restore()
}

function drawSoftShoreline(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  w: number,
  palette: MasterScroll['palette'],
  isNight: boolean,
) {
  const segCount = run.scroll.stops.length
  const firstVis = clamp(Math.floor((worldLeftX - 80) / SEG_SPAN), 0, segCount - 1)
  const lastVis = clamp(Math.floor((worldLeftX + w + 80) / SEG_SPAN), 0, segCount - 1)

  for (let seg = firstVis; seg <= lastVis; seg++) {
    if (run.scroll.stops[seg].mode !== 'shore') continue

    const legStartX = seg * SEG_SPAN
    const startScreen = Math.max(-60, legStartX - worldLeftX)
    const endScreen = Math.min(w + 60, legStartX + SEG_SPAN - worldLeftX)
    if (endScreen <= startScreen) continue

    ctx.save()
    ctx.beginPath()
    const step = 28
    for (let sx = startScreen; sx <= endScreen + step; sx += step) {
      const lx = clamp(sx + worldLeftX - legStartX, 0, SEG_SPAN)
      const cy = waterlineY - contourY('shore', lx, run.time)
      if (sx === startScreen) ctx.moveTo(sx, cy)
      else ctx.lineTo(sx, cy)
    }
    for (let sx = endScreen + step; sx >= startScreen; sx -= step) {
      const lx = clamp(sx + worldLeftX - legStartX, 0, SEG_SPAN)
      const edgeTaper = Math.sin(Math.PI * clamp(lx / SEG_SPAN, 0, 1)) ** 0.35
      const cy =
        waterlineY - contourY('shore', lx, run.time) + (24 + Math.sin(lx * 0.015) * 5) * edgeTaper
      ctx.lineTo(sx, cy)
    }
    ctx.closePath()

    const shoreGrad = ctx.createLinearGradient(0, waterlineY - 42, 0, waterlineY + 26)
    if (isNight) {
      shoreGrad.addColorStop(0, 'rgba(66, 82, 90, 0.56)')
      shoreGrad.addColorStop(0.5, 'rgba(34, 48, 56, 0.28)')
      shoreGrad.addColorStop(1, 'rgba(20, 32, 42, 0)')
    } else {
      shoreGrad.addColorStop(0, palette.shoreTop)
      shoreGrad.addColorStop(0.42, 'rgba(136, 128, 96, 0.34)')
      shoreGrad.addColorStop(1, 'rgba(110, 108, 86, 0)')
    }
    ctx.globalAlpha = 0.68
    ctx.fillStyle = shoreGrad
    ctx.fill()

    ctx.globalAlpha = isNight ? 0.36 : 0.44
    ctx.strokeStyle = isNight ? '#101a24' : palette.ink
    ctx.lineWidth = 1.65
    ctx.beginPath()
    for (let sx = startScreen; sx <= endScreen + step; sx += step) {
      const lx = clamp(sx + worldLeftX - legStartX, 0, SEG_SPAN)
      const cy = waterlineY - contourY('shore', lx, run.time)
      if (sx === startScreen) ctx.moveTo(sx, cy)
      else ctx.lineTo(sx, cy)
    }
    ctx.stroke()

    ctx.strokeStyle = isNight ? 'rgba(98, 128, 124, 0.45)' : palette.shoreEdge
    ctx.lineWidth = 1.25
    ctx.beginPath()
    const firstTuft = Math.floor(Math.max(0, worldLeftX - legStartX) / 46) * 46
    const lastTuft = Math.min(SEG_SPAN, worldLeftX - legStartX + w + 46)
    for (let lx = firstTuft; lx <= lastTuft; lx += 46) {
      if (seed(lx * 0.17 + seg * 7) < 0.42) continue
      const sx = legStartX + lx - worldLeftX
      const sy = waterlineY - contourY('shore', lx, run.time) + 1
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx - 4, sy - 8)
      ctx.moveTo(sx + 2, sy)
      ctx.lineTo(sx + 5, sy - 9)
    }
    ctx.stroke()
    ctx.restore()
  }
}

/** Curated Chinese ink-wash hazards across all visible segments */
function drawPainterlyHazards(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  firstVisSeg: number,
  lastVisSeg: number,
  worldLeftX: number,
  waterlineY: number,
  w: number,
  time: number,
  palette: MasterScroll['palette'],
  isNight: boolean,
) {
  for (let seg = firstVisSeg; seg <= lastVisSeg; seg++) {
    const stop = run.scroll.stops[seg]
    const states = run.hazardState[seg]

    for (let i = 0; i < stop.hazards.length; i++) {
      const hz = stop.hazards[i]
      const hx = hazardWorldX(seg, hz)
      const sx = hx - worldLeftX
      if (sx < -120 || sx > w + 120) continue

      const baseFloor =
        waterlineY - contourAtWorld(run.scroll, hx, time) + (stop.mode === 'boat' ? 24 : 2)
      const state = states[i]

      ctx.save()
      if (state === 'cleared') ctx.globalAlpha = 0.62
      if (hz.kind === 'rock') drawMossyRock(ctx, sx, baseFloor, hz, palette, isNight)
      else if (hz.kind === 'reef') drawFoamingReef(ctx, sx, baseFloor, hz, time, isNight)
      else if (hz.kind === 'branch') drawHangingPineBranch(ctx, sx, baseFloor, hz, time, isNight)
      else drawDriftingSquall(ctx, sx, baseFloor, hz, time, isNight)
      ctx.restore()
    }
  }
}

function drawMossyRock(
  ctx: CanvasRenderingContext2D,
  sx: number,
  baseY: number,
  hz: ScrollHazard,
  palette: MasterScroll['palette'],
  isNight: boolean,
) {
  const hw = hz.width * 0.52
  const hh = hz.height
  ctx.save()
  ctx.translate(sx, baseY + 3)

  // Ground shadow
  ctx.fillStyle = isNight ? 'rgba(8, 14, 22, 0.42)' : 'rgba(32, 28, 22, 0.25)'
  ctx.beginPath()
  ctx.ellipse(0, 1, hw * 1.08, 5.5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Layered ink-wash scholar's crag rock (皴法山石)
  const fill = ctx.createLinearGradient(-hw, -hh, hw, 0)
  fill.addColorStop(0, isNight ? '#5c6c78' : '#857d6c')
  fill.addColorStop(0.55, isNight ? '#354552' : '#555246')
  fill.addColorStop(1, isNight ? '#212e38' : '#35342d')
  ctx.fillStyle = fill
  ctx.strokeStyle = isNight ? '#111a22' : palette.ink
  ctx.lineWidth = 1.65
  ctx.beginPath()
  ctx.moveTo(-hw, 0)
  ctx.lineTo(-hw * 0.72, -hh * 0.68)
  ctx.lineTo(-hw * 0.16, -hh)
  ctx.lineTo(hw * 0.38, -hh * 0.84)
  ctx.lineTo(hw * 0.86, -hh * 0.42)
  ctx.lineTo(hw, 0)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Cunfa chisel strokes & warm rim light so jump readability is instant
  ctx.strokeStyle = isNight ? 'rgba(186, 206, 222, 0.35)' : 'rgba(246, 232, 198, 0.42)'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(-hw * 0.62, -hh * 0.62)
  ctx.lineTo(-hw * 0.14, -hh * 0.92)
  ctx.lineTo(hw * 0.28, -hh * 0.78)
  ctx.stroke()

  // Classical ink moss dots (苔点) along upper ridge
  ctx.fillStyle = isNight ? '#3b5954' : '#3d543c'
  for (const [mx, my, r] of [
    [-hw * 0.4, -hh * 0.74, 2.8],
    [-hw * 0.15, -hh * 0.94, 3.1],
    [hw * 0.18, -hh * 0.82, 2.6],
    [hw * 0.48, -hh * 0.54, 2.3],
  ]) {
    ctx.beginPath()
    ctx.ellipse(mx, my, r, r * 0.68, -0.3, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawFoamingReef(
  ctx: CanvasRenderingContext2D,
  sx: number,
  baseY: number,
  hz: ScrollHazard,
  time: number,
  isNight: boolean,
) {
  const hw = hz.width * 0.5
  const hh = hz.height
  const pulse = Math.sin(time * 3.8 + sx * 0.02)

  ctx.save()
  ctx.translate(sx, baseY + 4)

  // Jagged dark ink river reef
  ctx.fillStyle = isNight ? '#21303c' : '#3a3b34'
  ctx.strokeStyle = isNight ? '#0e1720' : '#22241f'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-hw * 0.88, 0)
  ctx.lineTo(-hw * 0.46, -hh * 0.76)
  ctx.lineTo(-hw * 0.05, -hh)
  ctx.lineTo(hw * 0.42, -hh * 0.68)
  ctx.lineTo(hw * 0.84, 0)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Animated Song-style curling foam crests lapping against reef (激浪白沫)
  ctx.strokeStyle = isNight ? 'rgba(212, 232, 246, 0.75)' : 'rgba(255, 250, 236, 0.86)'
  ctx.lineWidth = 2.1
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-hw * 1.15, 2)
  ctx.quadraticCurveTo(-hw * 0.6, -7 - pulse * 2.5, -hw * 0.1, -3 + pulse * 1.5)
  ctx.quadraticCurveTo(hw * 0.45, -9 + pulse * 2.2, hw * 1.12, 1)
  ctx.stroke()

  ctx.lineWidth = 1.25
  ctx.strokeStyle = isNight ? 'rgba(182, 208, 228, 0.45)' : 'rgba(255, 248, 228, 0.55)'
  ctx.beginPath()
  ctx.ellipse(0, 4, hw * (1.05 + pulse * 0.08), 5.5, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

function drawHangingPineBranch(
  ctx: CanvasRenderingContext2D,
  sx: number,
  baseY: number,
  hz: ScrollHazard,
  time: number,
  isNight: boolean,
) {
  const hw = hz.width * 0.52
  const botY = baseY - hz.altitude
  const midY = botY - hz.height * 0.5
  const sway = Math.sin(time * 2.1 + sx * 0.02) * 2.6

  ctx.save()
  ctx.translate(sx, midY + sway)

  // Subtle horizontal ink bough arching down from upper right
  ctx.strokeStyle = isNight ? '#1b262d' : '#3a2e22'
  ctx.lineWidth = 4.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(hw + 22, -26)
  ctx.quadraticCurveTo(hw * 0.35, -8, -hw * 0.88, 6)
  ctx.stroke()

  ctx.strokeStyle = isNight ? '#465864' : '#7b6248'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(hw + 18, -26)
  ctx.quadraticCurveTo(hw * 0.35, -9, -hw * 0.82, 4)
  ctx.stroke()

  // Layered classical ink pine-needle fans (古松针簇)
  const fans = [
    [-hw * 0.65, 8, 24],
    [-hw * 0.12, 2, 28],
    [hw * 0.42, -5, 26],
  ]
  for (const [fx, fy, rad] of fans) {
    ctx.fillStyle = isNight ? 'rgba(28, 48, 52, 0.88)' : 'rgba(42, 66, 48, 0.86)'
    ctx.beginPath()
    ctx.ellipse(fx, fy - 4, rad, 11, 0, Math.PI, Math.PI * 2)
    ctx.fill()

    // Crisp needle rays
    ctx.strokeStyle = isNight ? 'rgba(130, 168, 164, 0.55)' : 'rgba(26, 42, 30, 0.72)'
    ctx.lineWidth = 1.15
    ctx.beginPath()
    for (let n = -3; n <= 3; n++) {
      const ang = -Math.PI * 0.5 + n * 0.28
      ctx.moveTo(fx, fy - 2)
      ctx.lineTo(fx + Math.cos(ang) * rad * 0.95, fy - 2 + Math.sin(ang) * 14)
    }
    ctx.stroke()
  }

  // Subtle dashed air-flow cue below showing clean ducking passage (伏避通道)
  ctx.strokeStyle = isNight ? 'rgba(218, 232, 246, 0.25)' : 'rgba(168, 52, 34, 0.28)'
  ctx.lineWidth = 1.1
  ctx.setLineDash([4, 5])
  ctx.beginPath()
  ctx.moveTo(-hw * 0.75, hz.height * 0.48)
  ctx.lineTo(hw * 0.75, hz.height * 0.48)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
}

function drawDriftingSquall(
  ctx: CanvasRenderingContext2D,
  sx: number,
  baseY: number,
  hz: ScrollHazard,
  time: number,
  isNight: boolean,
) {
  const hw = hz.width * 0.5
  const midY = baseY - hz.altitude - hz.height * 0.5
  const drift = Math.sin(time * 2.8 + sx * 0.03) * 4

  ctx.save()
  ctx.translate(sx, midY + drift)

  // Translucent dark-ink wind squall body (横江飞岚)
  const grad = ctx.createLinearGradient(-hw, 0, hw, 0)
  grad.addColorStop(0, 'rgba(38, 48, 54, 0)')
  grad.addColorStop(0.25, isNight ? 'rgba(166, 198, 222, 0.34)' : 'rgba(46, 56, 58, 0.34)')
  grad.addColorStop(0.75, isNight ? 'rgba(166, 198, 222, 0.34)' : 'rgba(46, 56, 58, 0.34)')
  grad.addColorStop(1, 'rgba(38, 48, 54, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.ellipse(0, 0, hw, hz.height * 0.46, 0, 0, Math.PI * 2)
  ctx.fill()

  // Expressive Song-style curling gale spirals (卷岚风纹)
  ctx.strokeStyle = isNight ? 'rgba(222, 238, 250, 0.72)' : 'rgba(38, 46, 48, 0.68)'
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = -1; i <= 1; i++) {
    const wy = i * 9
    const shift = ((time * 55 + i * 28) % 34) - 17
    ctx.moveTo(hw * 0.78 + shift * 0.4, wy)
    ctx.bezierCurveTo(
      hw * 0.2,
      wy - 7,
      -hw * 0.3,
      wy + 7,
      -hw * 0.75 + shift * 0.4,
      wy - 1,
    )
    // Cloud curl tip
    ctx.arc(-hw * 0.75 + shift * 0.4, wy - 4, 4, Math.PI * 0.5, Math.PI * 1.85)
  }
  ctx.stroke()
  ctx.restore()
}

function drawWaterRipples(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  h: number,
  isNight: boolean,
) {
  if (!run.ripples.length) return
  const waterH = h - waterlineY
  ctx.save()
  for (const rip of run.ripples) {
    const sx = rip.x - worldLeftX
    const sy = waterlineY + rip.depth * waterH
    const t = clamp(rip.age / rip.maxAge, 0, 1)
    const ease = 1 - (1 - t) ** 2
    const rx = 8 + ease * rip.radius
    const ry = rx * 0.25
    const alpha =
      (1 - t) *
      (rip.kind === 'touch'
        ? 0.62
        : rip.kind === 'breeze'
          ? 0.7
          : rip.kind === 'splash'
            ? 0.58
            : 0.42)
    ctx.strokeStyle =
      rip.kind === 'breeze'
        ? `rgba(116, 198, 134, ${alpha})`
        : isNight
          ? `rgba(218, 232, 245, ${alpha})`
          : `rgba(255, 247, 228, ${alpha})`
    ctx.lineWidth = rip.kind === 'touch' || rip.kind === 'splash' || rip.kind === 'breeze' ? 1.75 : 1.2
    ctx.beginPath()
    ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2)
    ctx.stroke()
    if ((rip.kind === 'touch' || rip.kind === 'splash' || rip.kind === 'breeze') && t > 0.16) {
      ctx.beginPath()
      ctx.ellipse(sx, sy, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawBoatWaterInteraction(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  run: JourneyState,
  time: number,
  isNight: boolean,
  lanternGlow: HTMLCanvasElement,
) {
  const speedNorm = clamp(Math.abs(run.speed) / 240, 0, 1)
  ctx.save()

  const dir = -run.facing
  ctx.strokeStyle = isNight ? 'rgba(195, 218, 236, 0.34)' : 'rgba(255, 248, 228, 0.48)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  for (let i = 0; i < 3; i++) {
    const dist = 28 + i * 24 + ((time * 48) % 24)
    const spread = 6 + i * 4.5 + speedNorm * 5
    const len = 18 + speedNorm * 22
    ctx.moveTo(sx + dir * dist, sy + spread)
    ctx.lineTo(sx + dir * (dist + len), sy + spread + 2)
    ctx.moveTo(sx + dir * dist, sy - spread * 0.45)
    ctx.lineTo(sx + dir * (dist + len * 0.8), sy - spread * 0.55)
  }
  ctx.stroke()

  const lx = sx + run.facing * 64
  ctx.globalAlpha = isNight ? 0.68 : 0.22
  ctx.drawImage(lanternGlow, lx - 48, sy + 2, 96, 36)
  ctx.restore()
}

function drawScenicBeacon(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  name: string,
  time: number,
  isNight: boolean,
  lanternGlow: HTMLCanvasElement,
  lit = false,
) {
  const pulse = 0.85 + 0.15 * Math.sin(time * 2.6)
  ctx.save()
  ctx.translate(sx, sy - 64)
  ctx.globalAlpha = (lit ? (isNight ? 0.72 : 0.48) : isNight ? 0.36 : 0.24) * pulse
  ctx.drawImage(lanternGlow, -54, -54, 108, 108)

  ctx.globalAlpha = lit ? 0.96 : 0.84
  ctx.fillStyle = isNight ? 'rgba(26, 38, 48, 0.88)' : 'rgba(250, 240, 216, 0.92)'
  ctx.strokeStyle = lit ? '#a63424' : 'rgba(132, 102, 62, 0.58)'
  ctx.lineWidth = lit ? 1.8 : 1.3
  const ph = Math.max(82, name.length * 20 + 22)
  ctx.beginPath()
  ctx.roundRect(-17, -ph * 0.5, 34, ph, 4)
  ctx.fill()
  ctx.stroke()

  ctx.strokeStyle = lit ? 'rgba(166, 52, 36, 0.38)' : 'rgba(132, 102, 62, 0.22)'
  ctx.lineWidth = 0.8
  ctx.strokeRect(-13.5, -ph * 0.5 + 3.5, 27, ph - 7)

  ctx.fillStyle = isNight ? '#f6e8c8' : '#28241e'
  ctx.font = '16px "Scroll Brush", "Songti SC", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const chars = Array.from(name)
  chars.forEach((ch, idx) => {
    const cy = -((chars.length - 1) * 19) * 0.5 + idx * 19
    ctx.fillText(ch, 0, cy)
  })
  ctx.restore()
}

/** Living scenic poetic motifs (触景生诗) + weather-phased glyphs + water-reflection glyphs + poetic forks */
function drawPoeticMotifs(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  firstVisSeg: number,
  lastVisSeg: number,
  worldLeftX: number,
  waterlineY: number,
  w: number,
  time: number,
  isNight: boolean,
  inkGlow: HTMLCanvasElement,
  lanternGlow: HTMLCanvasElement,
) {
  const phaseLabels: Record<AtmosphereId, string> = {
    clear: '按V切晴岚',
    rain: '按V切烟雨',
    night: '按V切夜泊',
  }

  for (let seg = firstVisSeg; seg <= lastVisSeg; seg++) {
    const stop = run.scroll.stops[seg]
    const times = run.pickups[seg]
    const chars = Array.from(stop.line)
    const forks = stop.forks ?? []

    for (let i = 0; i < chars.length; i++) {
      const gx = glyphWorldX(seg, i, chars.length)
      const sx = gx - worldLeftX
      if (sx < -100 || sx > w + 100) continue

      const baseFloor = waterlineY - contourAtWorld(run.scroll, gx, time)
      const lift = stop.lifts[i]
      const bob = Math.sin(time * 2.1 + seg * 2.7 + i * 1.15) * 5.5
      const targetY = baseFloor - lift - 56 + bob
      const pickedAt = times[i]
      const surfaced = run.glyphSurfaced[seg][i]
      const surfaceAge = run.glyphSurfaceAge[seg][i]
      const reqPhase = stop.glyphPhases?.[i]
      const inPhase = isGlyphInPhase(run, seg, i)
      const forkIdx = forks.findIndex((f) => f.glyphIndex === i)
      const fork = forkIdx >= 0 ? forks[forkIdx] : null
      const showFork =
        run.playStyle === 'challenge' && fork && run.forkState[seg][forkIdx] === 'pending' && pickedAt < 0

      // Sunken water-reflection glyph (《潇湘图》点水寻影 / 《富春山居图》提灯逐月)
      if (!surfaced && pickedAt < 0) {
        const mirrorY = waterlineY + 36 + Math.sin(time * 2.6 + i) * 3
        ctx.save()
        // Rippling rings on water surface right above the sunken glyph
        const pulse = (time * 0.8 + i * 0.37) % 1
        ctx.strokeStyle = isNight
          ? `rgba(245, 224, 168, ${(1 - pulse) * 0.65})`
          : `rgba(255, 248, 225, ${(1 - pulse) * 0.72})`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.ellipse(sx, mirrorY, 16 + pulse * 26, 6 + pulse * 8, 0, 0, Math.PI * 2)
        ctx.stroke()

        // Shimmering reflected ink medallion beneath the water
        ctx.globalAlpha = isNight ? 0.74 : 0.62
        ctx.fillStyle = isNight ? 'rgba(230, 220, 192, 0.25)' : 'rgba(252, 246, 228, 0.42)'
        ctx.beginPath()
        ctx.ellipse(sx, mirrorY, 20, 14, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = isNight ? 'rgba(245, 220, 155, 0.7)' : 'rgba(130, 96, 54, 0.6)'
        ctx.setLineDash([4, 3])
        ctx.stroke()
        ctx.setLineDash([])

        ctx.save()
        ctx.translate(sx, mirrorY)
        ctx.scale(1, -0.78)
        ctx.fillStyle = isNight ? '#f6e4b2' : '#2a241d'
        ctx.font = '20px "Scroll Brush", "STKaiti", serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(chars[i], 0, 0)
        ctx.restore()

        // Helpful subtle cue pill right above waterline
        const cueText = run.scroll.mechanic.id === 'moon_lantern' ? '逐月' : '点水'
        ctx.globalAlpha = 0.86
        ctx.fillStyle = isNight ? 'rgba(18, 30, 42, 0.8)' : 'rgba(250, 241, 218, 0.88)'
        ctx.beginPath()
        ctx.roundRect(sx - 20, waterlineY - 12, 40, 18, 9)
        ctx.fill()
        ctx.fillStyle = isNight ? '#f2cf84' : '#8c3222'
        ctx.font = '11px "PingFang SC", sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(cueText, sx, waterlineY - 3)
        ctx.restore()
        continue
      }

      const riseEase = surfaceAge < 1 ? 1 - (1 - surfaceAge) ** 3 : 1
      const sy = surfaceAge < 1 ? waterlineY + 34 + (targetY - (waterlineY + 34)) * riseEase : targetY

      if (pickedAt < 0) {
        // Draw poetic fork bridge & decoy draft twin first
        if (showFork && fork) {
          const decoyY = baseFloor - fork.decoyLift - 56 - bob * 0.7
          ctx.save()
          ctx.strokeStyle = isNight ? 'rgba(240, 212, 148, 0.48)' : 'rgba(166, 78, 42, 0.42)'
          ctx.lineWidth = 1.4
          ctx.setLineDash([4, 4])
          ctx.beginPath()
          ctx.moveTo(sx, Math.min(sy, decoyY) + 23)
          ctx.lineTo(sx, Math.max(sy, decoyY) - 23)
          ctx.stroke()
          ctx.setLineDash([])

          // Midpoint 「辨」 badge
          const midY = (sy + decoyY) * 0.5
          ctx.fillStyle = isNight ? 'rgba(22, 34, 46, 0.88)' : 'rgba(166, 52, 36, 0.88)'
          ctx.beginPath()
          ctx.arc(sx, midY, 10, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#fff5e0'
          ctx.font = '11px "Songti SC", serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('辨', sx, midY + 0.5)

          // Decoy draft medallion (same calm Xuan-paper style so player judges by poem!)
          ctx.globalAlpha = isNight ? 0.72 : 0.62
          ctx.drawImage(inkGlow, sx - 38, decoyY - 38, 76, 76)
          ctx.globalAlpha = 0.92
          ctx.fillStyle = isNight ? 'rgba(246, 232, 198, 0.92)' : 'rgba(253, 245, 226, 0.9)'
          ctx.beginPath()
          ctx.arc(sx, decoyY, 20.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = 'rgba(130, 96, 54, 0.72)'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(sx, decoyY, 21, -0.4, Math.PI * 1.72)
          ctx.stroke()
          ctx.fillStyle = '#24201b'
          ctx.font = '22px "Scroll Brush", "STKaiti", "KaiTi", serif'
          ctx.fillText(fork.decoyChar, sx, decoyY + 1.5)
          ctx.restore()
        }

        ctx.save()
        if (lift > 20 && !showFork) {
          const lineGrad = ctx.createLinearGradient(sx, sy + 24, sx, baseFloor - 4)
          lineGrad.addColorStop(
            0,
            isNight ? 'rgba(240, 214, 152, 0.32)' : 'rgba(126, 98, 58, 0.25)',
          )
          lineGrad.addColorStop(1, 'rgba(126, 98, 58, 0)')
          ctx.strokeStyle = lineGrad
          ctx.lineWidth = 1
          ctx.setLineDash([3, 5])
          ctx.beginPath()
          ctx.moveTo(sx, sy + 24)
          ctx.lineTo(sx, baseFloor - 4)
          ctx.stroke()
          ctx.setLineDash([])
        }

        if (inPhase) {
          if (!showFork) {
            drawMotifOrnament(
              ctx,
              sx,
              sy,
              stop.motif,
              lift >= 140,
              time + seg + i,
              isNight,
              lanternGlow,
            )
          }

          const haloSize = lift >= 140 ? 94 : 80
          ctx.globalAlpha = isNight ? 0.78 : 0.68
          ctx.drawImage(inkGlow, sx - haloSize * 0.5, sy - haloSize * 0.5, haloSize, haloSize)

          ctx.globalAlpha = 0.94
          ctx.fillStyle = isNight ? 'rgba(246, 232, 198, 0.94)' : 'rgba(253, 245, 226, 0.92)'
          ctx.beginPath()
          ctx.arc(sx, sy, 21, 0, Math.PI * 2)
          ctx.fill()

          ctx.strokeStyle =
            reqPhase === 'rain'
              ? '#2e7d74'
              : reqPhase === 'clear'
                ? '#c98828'
                : lift >= 140
                  ? '#b23e27'
                  : 'rgba(130, 96, 54, 0.72)'
          ctx.lineWidth = reqPhase ? 2.1 : 1.6
          ctx.beginPath()
          ctx.arc(sx, sy, 21.5, -0.4, Math.PI * 1.72)
          ctx.stroke()

          ctx.fillStyle = '#24201b'
          ctx.font = '23px "Scroll Brush", "STKaiti", "KaiTi", serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(chars[i], sx, sy + 1.5)
        } else if (reqPhase) {
          // Out-of-phase ethereal ghost glyph with clear 「按V切晴岚/烟雨」 cue!
          ctx.globalAlpha = 0.45
          ctx.fillStyle = reqPhase === 'rain' ? 'rgba(182, 214, 210, 0.42)' : 'rgba(252, 232, 180, 0.42)'
          ctx.beginPath()
          ctx.arc(sx, sy, 21, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = reqPhase === 'rain' ? '#2c766e' : '#b8761c'
          ctx.lineWidth = 1.6
          ctx.setLineDash([4, 4])
          ctx.stroke()
          ctx.setLineDash([])

          ctx.globalAlpha = 0.62
          ctx.fillStyle = isNight ? '#f0e2c2' : '#3a342c'
          ctx.font = '21px "Scroll Brush", "STKaiti", serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(chars[i], sx, sy + 1)

          ctx.globalAlpha = 0.92
          ctx.fillStyle = reqPhase === 'rain' ? 'rgba(26, 78, 74, 0.9)' : 'rgba(150, 88, 22, 0.9)'
          ctx.beginPath()
          ctx.roundRect(sx - 34, sy - 38, 68, 18, 9)
          ctx.fill()
          ctx.fillStyle = '#fff6e4'
          ctx.font = '10.5px "PingFang SC", sans-serif'
          ctx.fillText(phaseLabels[reqPhase], sx, sy - 29)
        }
        ctx.restore()
      } else {
        const age = time - pickedAt
        if (age >= 0 && age < 0.95) {
          const t = age / 0.95
          const ease = 1 - (1 - t) ** 3
          ctx.save()
          ctx.globalAlpha = (1 - t) * 0.62
          ctx.strokeStyle = isNight ? '#f3d286' : '#2d2924'
          ctx.lineWidth = 2.4 * (1 - t * 0.6)
          ctx.beginPath()
          ctx.arc(sx, sy - ease * 14, 20 + ease * 44, 0, Math.PI * 2)
          ctx.stroke()

          ctx.fillStyle = isNight ? '#f6d88c' : '#a93424'
          for (let p = 0; p < 8; p++) {
            const ang = (p / 8) * Math.PI * 2 + i
            const dist = 16 + ease * (38 + (p % 3) * 12)
            ctx.globalAlpha = (1 - t) * 0.72
            ctx.beginPath()
            ctx.arc(
              sx + Math.cos(ang) * dist,
              sy - ease * 18 + Math.sin(ang) * dist * 0.72,
              2.8 * (1 - t * 0.7),
              0,
              Math.PI * 2,
            )
            ctx.fill()
          }
          ctx.restore()
        }
      }
    }
  }
}

/** Upper-tier scenic stepping platforms (高远路线：云阶 / 苍松枝 / 亭桥 / 凌波莲叶 / 春风柳枝). */
function drawScenicPlatforms(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  firstVisSeg: number,
  lastVisSeg: number,
  worldLeftX: number,
  waterlineY: number,
  w: number,
  time: number,
  isNight: boolean,
  mistPuff: HTMLCanvasElement,
) {
  for (let seg = firstVisSeg; seg <= lastVisSeg; seg++) {
    const plats = run.scroll.stops[seg].platforms ?? []
    for (let pi = 0; pi < plats.length; pi++) {
      const p = plats[pi]
      const px = platformWorldX(seg, p)
      const sx = px - worldLeftX
      if (sx < -p.width - 40 || sx > w + p.width + 40) continue

      const solid = isPlatformSolid(run, seg, pi)
      const baseFloor = waterlineY - contourAtWorld(run.scroll, px, time)
      const bob = p.bouncy ? Math.sin(time * 2.8 + seg + pi * 1.7) * 2.5 : 0
      const py = baseFloor - p.altitude + bob
      const halfW = p.width * 0.5

      ctx.save()
      ctx.globalAlpha = solid ? 0.94 : 0.36

      if (p.kind === 'cloud') {
        if (solid) {
          ctx.drawImage(mistPuff, sx - halfW - 18, py - 24, p.width + 36, 48)
        }
        ctx.fillStyle = isNight ? 'rgba(205, 224, 236, 0.65)' : 'rgba(252, 246, 232, 0.86)'
        ctx.strokeStyle = isNight ? 'rgba(235, 220, 180, 0.55)' : 'rgba(120, 102, 74, 0.45)'
        ctx.lineWidth = 1.4
        if (!solid) ctx.setLineDash([5, 5])
        ctx.beginPath()
        ctx.moveTo(sx - halfW + 10, py + 6)
        ctx.quadraticCurveTo(sx - halfW, py - 10, sx - halfW * 0.4, py - 8)
        ctx.quadraticCurveTo(sx, py - 18, sx + halfW * 0.42, py - 8)
        ctx.quadraticCurveTo(sx + halfW, py - 10, sx + halfW - 10, py + 6)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.setLineDash([])

        if (!solid && p.phase === 'rain') {
          ctx.globalAlpha = 0.78
          ctx.fillStyle = '#2c766e'
          ctx.font = '10.5px "PingFang SC", sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('烟雨显云阶', sx, py - 18)
        }
      } else if (p.kind === 'lotus') {
        // Broad floating lotus leaf / jade wave crest
        ctx.fillStyle = isNight ? '#285249' : '#4a7b5c'
        ctx.strokeStyle = isNight ? '#82bda8' : '#264432'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.ellipse(sx, py + 2, halfW * 0.82, 10, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        // Delicate leaf veins + lotus bud
        ctx.strokeStyle = 'rgba(240, 246, 220, 0.42)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(sx - halfW * 0.55, py + 2)
        ctx.lineTo(sx + halfW * 0.55, py + 2)
        ctx.stroke()
        ctx.fillStyle = '#dc7568'
        ctx.beginPath()
        ctx.ellipse(sx + halfW * 0.45, py - 6, 5, 8, 0.25, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.kind === 'pavilion') {
        // Song-dynasty timber bridge terrace with vermilion balustrade
        ctx.fillStyle = isNight ? '#44362a' : '#7b5a3c'
        ctx.strokeStyle = isNight ? '#211912' : '#3a291b'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.roundRect(sx - halfW, py - 4, p.width, 10, 3)
        ctx.fill()
        ctx.stroke()
        ctx.strokeStyle = isNight ? 'rgba(196, 92, 68, 0.7)' : 'rgba(166, 52, 36, 0.72)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(sx - halfW + 8, py - 12)
        ctx.lineTo(sx + halfW - 8, py - 12)
        for (let k = -2; k <= 2; k++) {
          const postX = sx + k * (p.width * 0.2)
          ctx.moveTo(postX, py - 13)
          ctx.lineTo(postX, py - 4)
        }
        ctx.stroke()
      } else if (p.kind === 'willow') {
        // Dormant dry willow twig -> blooms lush emerald green on 「春风染绿」 dash!
        ctx.strokeStyle = solid
          ? isNight
            ? '#64b878'
            : '#3d7c4c'
          : isNight
            ? 'rgba(154, 146, 128, 0.75)'
            : 'rgba(116, 102, 78, 0.72)'
        ctx.lineWidth = solid ? 4.2 : 2.6
        ctx.lineCap = 'round'
        if (!solid) ctx.setLineDash([6, 4])
        ctx.beginPath()
        ctx.moveTo(sx - halfW, py + 4)
        ctx.quadraticCurveTo(sx, py - 5, sx + halfW, py + 3)
        ctx.stroke()
        ctx.setLineDash([])

        if (solid) {
          ctx.strokeStyle = isNight ? 'rgba(130, 216, 144, 0.72)' : 'rgba(84, 152, 86, 0.78)'
          ctx.lineWidth = 1.5
          for (let k = -3; k <= 3; k++) {
            const lx = sx + k * (p.width * 0.13)
            const sway = Math.sin(time * 2.5 + k) * 4
            ctx.beginPath()
            ctx.moveTo(lx, py)
            ctx.quadraticCurveTo(lx + sway * 0.5, py + 12, lx + sway, py + 22)
            ctx.stroke()
          }
        } else {
          ctx.globalAlpha = 0.82
          ctx.fillStyle = '#3d6e47'
          ctx.font = '10.5px "PingFang SC", sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('Shift春风染绿', sx, py - 12)
        }
      } else {
        // 'bough': gnarled ink pine limb with needle pads
        ctx.strokeStyle = isNight ? '#3d3328' : '#4a3a2a'
        ctx.lineWidth = 5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(sx - halfW, py + 4)
        ctx.quadraticCurveTo(sx, py - 4, sx + halfW, py + 2)
        ctx.stroke()
        ctx.fillStyle = isNight ? '#24453d' : '#355c47'
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath()
          ctx.ellipse(sx + k * (p.width * 0.18), py - 4, 16, 6, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Subtle upward chevron sheen on bouncy spring platforms
      if (solid && p.bouncy) {
        ctx.globalAlpha = 0.65
        ctx.strokeStyle = isNight ? '#f6d98a' : '#fff7e0'
        ctx.lineWidth = 1.35
        const cy = py - 8 + Math.sin(time * 4 + pi) * 2
        ctx.beginPath()
        ctx.moveTo(sx - 6, cy + 3)
        ctx.lineTo(sx, cy - 2)
        ctx.lineTo(sx + 6, cy + 3)
        ctx.stroke()
      }

      ctx.restore()
    }
  }
}

/** Per-scroll signature visual effects (激流 / 水中明月 / 春风波纹). */
function drawSignatureEffects(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  w: number,
  h: number,
  time: number,
  isNight: boolean,
  lanternGlow: HTMLCanvasElement,
) {
  const mech = run.scroll.mechanic.id

  if (mech === 'current_surge' && run.leg >= 2) {
    // Flowing cyan-gold Yangtze river rapids streamlines
    ctx.save()
    ctx.strokeStyle = isNight ? 'rgba(136, 206, 204, 0.34)' : 'rgba(92, 168, 148, 0.36)'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const rx = (((seed(i * 41) * (w + 220) - time * 260) % (w + 220)) + (w + 220)) % (w + 220) - 110
      const ry = waterlineY + 14 + (i % 5) * ((h - waterlineY - 36) / 5)
      ctx.moveTo(rx, ry)
      ctx.quadraticCurveTo(rx + 36, ry - 4, rx + 72, ry)
    }
    ctx.stroke()
    ctx.restore()
  } else if (mech === 'moon_lantern') {
    // Gliding luminous river moon reflection illuminating sunken glyphs
    const moonSX = moonGuideWorldX(run) - worldLeftX
    const moonY = waterlineY + 38
    ctx.save()
    ctx.globalAlpha = isNight ? 0.85 : 0.42
    ctx.drawImage(lanternGlow, moonSX - 74, moonY - 46, 148, 92)
    ctx.fillStyle = isNight ? 'rgba(255, 246, 212, 0.88)' : 'rgba(255, 250, 232, 0.56)'
    ctx.beginPath()
    ctx.ellipse(moonSX, moonY, 22, 8, 0, 0, Math.PI * 2)
    ctx.fill()
    // Soft vertical moonbeam reflection shimmer
    const beam = ctx.createLinearGradient(moonSX, waterlineY - 120, moonSX, moonY + 16)
    beam.addColorStop(0, 'rgba(255, 244, 206, 0)')
    beam.addColorStop(1, isNight ? 'rgba(255, 238, 186, 0.22)' : 'rgba(255, 242, 206, 0.1)')
    ctx.fillStyle = beam
    ctx.fillRect(moonSX - 34, waterlineY - 120, 68, 136)
    ctx.restore()
  }

  if (run.breezeWaveTimer > 0) {
    const t = 1 - run.breezeWaveTimer / 0.78
    const ease = 1 - (1 - t) ** 3
    const originX = run.x - worldLeftX
    const originY = waterlineY - run.altitude - 36
    ctx.save()
    ctx.globalAlpha = (1 - t) * 0.72
    ctx.strokeStyle = '#5eb676'
    ctx.lineWidth = 3.2 * (1 - t * 0.5)
    ctx.beginPath()
    ctx.arc(originX, originY, 30 + ease * 260, -0.7, 0.7)
    ctx.stroke()
    ctx.strokeStyle = '#a4dfb0'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(originX, originY, 18 + ease * 210, -0.55, 0.55)
    ctx.stroke()
    ctx.restore()
  }
}

/** Hidden real-painting wonder starlights (画中奇遇). */
function drawPaintingWonders(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  w: number,
  time: number,
  isNight: boolean,
  lanternGlow: HTMLCanvasElement,
) {
  run.scroll.wonders.forEach((wonder, wi) => {
    const wx = wonderWorldX(wonder.leg, wonder.t)
    const sx = wx - worldLeftX
    if (sx < -90 || sx > w + 90) return
    const baseFloor = waterlineY - contourAtWorld(run.scroll, wx, time)
    const sy = baseFloor - wonder.altitude - 42 + Math.sin(time * 2.2 + wi * 2) * 4
    const found = run.wondersFound[wi]

    ctx.save()
    if (!found) {
      const pulse = 0.8 + 0.2 * Math.sin(time * 3.4 + wi)
      ctx.globalAlpha = 0.65 * pulse
      ctx.drawImage(lanternGlow, sx - 42, sy - 42, 84, 84)

      // 4-point golden ink starlight
      ctx.globalAlpha = 0.94
      ctx.fillStyle = isNight ? '#ffe9a8' : '#b84224'
      ctx.beginPath()
      const rOuter = 11 * pulse
      const rInner = 3.6
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4 + time * 0.45
        const r = k % 2 === 0 ? rOuter : rInner
        const px = sx + Math.cos(ang) * r
        const py = sy + Math.sin(ang) * r
        if (k === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fill()

      if (Math.abs(run.x - wx) < 250) {
        ctx.fillStyle = isNight ? 'rgba(18, 30, 42, 0.84)' : 'rgba(250, 240, 216, 0.9)'
        ctx.strokeStyle = 'rgba(166, 52, 36, 0.45)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(sx - 44, sy - 34, 88, 20, 10)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = isNight ? '#f6e0a4' : '#7b2c1d'
        ctx.font = '10.5px "PingFang SC", sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(`奇遇 · ${wonder.title}`, sx, sy - 24)
      }
    } else {
      // Discovered miniature vermilion seal mark
      ctx.globalAlpha = 0.72
      ctx.fillStyle = '#a83422'
      ctx.beginPath()
      ctx.roundRect(sx - 10, sy - 10, 20, 20, 3)
      ctx.fill()
      ctx.fillStyle = '#fff5e0'
      ctx.font = '11px "Scroll Brush", serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('赏', sx, sy + 0.5)
    }
    ctx.restore()
  })
}

/** Calligraphic afterimages & tapered ink speedlines during 「清风疾掠」 dash. */
function drawDashGhosts(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  isNight: boolean,
) {
  if (run.dashGhosts.length === 0) return
  ctx.save()
  const isSpring = run.scroll.mechanic.id === 'spring_breeze'
  for (const ghost of run.dashGhosts) {
    const t = clamp(ghost.age / ghost.maxAge, 0, 1)
    const sx = ghost.worldX - worldLeftX
    const gy =
      waterlineY -
      contourAtWorld(run.scroll, ghost.worldX, run.time) +
      (ghost.mode === 'boat' ? 24 : 2) -
      ghost.altitude
    const alpha = (1 - t) * 0.46
    ctx.fillStyle = isSpring
      ? `rgba(88, 174, 114, ${alpha})`
      : isNight
        ? `rgba(182, 224, 232, ${alpha})`
        : `rgba(42, 66, 60, ${alpha})`
    ctx.beginPath()
    if (ghost.mode === 'boat') {
      ctx.ellipse(sx, gy - 12, 36 * (1 - t * 0.2), 11, 0, 0, Math.PI * 2)
    } else {
      ctx.ellipse(sx, gy - 36, 15 * (1 - t * 0.15), 28, 0.16 * ghost.facing, 0, Math.PI * 2)
    }
    ctx.fill()

    // Tapered ink wind streaks
    ctx.strokeStyle = isSpring
      ? `rgba(146, 218, 162, ${alpha * 1.1})`
      : `rgba(248, 240, 218, ${alpha * 1.1})`
    ctx.lineWidth = 1.6 * (1 - t)
    ctx.beginPath()
    ctx.moveTo(sx, gy - 32)
    ctx.lineTo(sx - ghost.facing * (34 + t * 24), gy - 30)
    ctx.moveTo(sx, gy - 18)
    ctx.lineTo(sx - ghost.facing * (26 + t * 18), gy - 16)
    ctx.stroke()
  }
  ctx.restore()
}

function drawMotifOrnament(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  motif: MotifKind,
  isHigh: boolean,
  t: number,
  isNight: boolean,
  lanternGlow: HTMLCanvasElement,
) {
  ctx.save()
  ctx.translate(sx, sy)
  if (motif === 'lotus' || motif === 'lantern') {
    // Floating lotus petals or glowing lantern tassel beneath the glyph
    if (isNight || motif === 'lantern') {
      ctx.globalAlpha = isNight ? 0.6 : 0.32
      ctx.drawImage(lanternGlow, -36, -30, 72, 72)
      ctx.globalAlpha = 0.85
    }
    ctx.fillStyle = motif === 'lotus' ? '#d86d60' : '#c64b2e'
    for (const ang of [-0.65, 0, 0.65]) {
      ctx.save()
      ctx.translate(0, 19)
      ctx.rotate(ang)
      ctx.beginPath()
      ctx.ellipse(0, 4, 5.5, 9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    ctx.strokeStyle = '#a83422'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(0, 26)
    ctx.lineTo(Math.sin(t * 2.5) * 3, 38)
    ctx.stroke()
  } else if (motif === 'sail') {
    // Delicate ink-outlined river sail silhouette behind glyph
    ctx.fillStyle = isNight ? 'rgba(235, 224, 196, 0.35)' : 'rgba(248, 236, 206, 0.58)'
    ctx.strokeStyle = isNight ? 'rgba(220, 210, 185, 0.5)' : 'rgba(90, 74, 52, 0.45)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(-4, -27)
    ctx.quadraticCurveTo(18, -8, 12, 24)
    ctx.lineTo(-10, 24)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (motif === 'pine' || motif === 'reed') {
    // Minimalist ink twig/reed leaf cradling the right rim
    ctx.strokeStyle = isNight ? 'rgba(182, 212, 206, 0.62)' : 'rgba(46, 68, 52, 0.65)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(-22, 16)
    ctx.quadraticCurveTo(0, 28, 26, 12)
    ctx.moveTo(16, 16)
    ctx.lineTo(27, 4)
    ctx.moveTo(18, 17)
    ctx.lineTo(29, 15)
    ctx.stroke()
  } else {
    // Drifting spring blossom petals orbiting softly
    ctx.fillStyle = isHigh ? 'rgba(202, 76, 56, 0.72)' : 'rgba(238, 166, 152, 0.78)'
    for (let k = 0; k < 3; k++) {
      const a = t * 1.1 + (k * Math.PI * 2) / 3
      ctx.beginPath()
      ctx.ellipse(Math.cos(a) * 27, Math.sin(a) * 23, 4.5, 2.2, a, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Curved calligraphic ink trail flying from collected motif straight into the top poem bar (飞墨入笺) */
function drawInkTrails(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  w: number,
  isNight: boolean,
) {
  if (!run.inkTrails.length) return
  ctx.save()
  for (const trail of run.inkTrails) {
    const t = clamp(trail.age / trail.maxAge, 0, 1)
    const ease = 1 - (1 - t) ** 3
    const startX = trail.worldX - worldLeftX
    const startY = waterlineY - trail.altitude
    // Aim smoothly into the exact slot inside the 2x2 full-poem top-center HUD grid
    const colSide = trail.leg % 2 === 0 ? -1 : 1
    const rowIdx = Math.floor(trail.leg / 2)
    const slotW = 22
    const endX =
      w * 0.5 + colSide * 92 + (trail.slotIndex - (trail.slotCount - 1) * 0.5) * slotW
    const endY = 26 + rowIdx * 28
    const ctrlX = (startX + endX) * 0.5 - 48
    const ctrlY = Math.min(startY, endY) - 42

    // Tapered fading brush arc
    const px = (1 - ease) ** 2 * startX + 2 * (1 - ease) * ease * ctrlX + ease ** 2 * endX
    const py = (1 - ease) ** 2 * startY + 2 * (1 - ease) * ease * ctrlY + ease ** 2 * endY

    ctx.strokeStyle = isNight
      ? `rgba(246, 212, 134, ${(1 - t) * 0.72})`
      : `rgba(168, 52, 34, ${(1 - t) * 0.68})`
    ctx.lineWidth = 2.6 * (1 - t * 0.55)
    ctx.lineCap = 'round'
    ctx.beginPath()
    const segStart = Math.max(0, ease - 0.34)
    for (let s = 0; s <= 10; s++) {
      const u = segStart + ((ease - segStart) * s) / 10
      const bx = (1 - u) ** 2 * startX + 2 * (1 - u) * u * ctrlX + u ** 2 * endX
      const by = (1 - u) ** 2 * startY + 2 * (1 - u) * u * ctrlY + u ** 2 * endY
      if (s === 0) ctx.moveTo(bx, by)
      else ctx.lineTo(bx, by)
    }
    ctx.stroke()

    // Soaring brush character head
    ctx.globalAlpha = Math.min(1, (1 - t) * 1.45)
    ctx.fillStyle = isNight ? '#fff0c4' : '#a93424'
    ctx.font = `${Math.round(24 - ease * 6)}px "Scroll Brush", "STKaiti", serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(trail.char, px, py)
  }
  ctx.restore()
}

/** Understated floating calligraphic callouts ("轻跃 +20", "伏避 +20", "清韵 ×2") */
function drawInkCallouts(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  worldLeftX: number,
  waterlineY: number,
  isNight: boolean,
) {
  if (!run.callouts.length) return
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const c of run.callouts) {
    const t = clamp(c.age / c.maxAge, 0, 1)
    const sx = c.worldX - worldLeftX
    const sy = waterlineY - c.altitude - t * 34
    const alpha = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82
    ctx.globalAlpha = clamp(alpha, 0, 1)

    const bg =
      c.accent === 'vermilion'
        ? 'rgba(168, 52, 34, 0.9)'
        : c.accent === 'ink'
          ? 'rgba(34, 40, 44, 0.86)'
          : isNight
            ? 'rgba(24, 44, 52, 0.88)'
            : 'rgba(251, 241, 219, 0.92)'
    const fg =
      c.accent === 'vermilion' || c.accent === 'ink' || isNight ? '#fff4dc' : '#1e423d'

    ctx.font = '600 13px "Songti SC", "STSong", serif'
    const tw = ctx.measureText(c.text).width + 18
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.roundRect(sx - tw * 0.5, sy - 11, tw, 22, 11)
    ctx.fill()
    ctx.fillStyle = fg
    ctx.fillText(c.text, sx, sy + 0.5)
  }
  ctx.restore()
}

function drawForegroundReeds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  playerWX: number,
  time: number,
  isNight: boolean,
) {
  ctx.save()
  ctx.strokeStyle = isNight ? 'rgba(10, 18, 26, 0.72)' : 'rgba(34, 32, 26, 0.44)'
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  ctx.beginPath()

  const clusters = [0.06, 0.13, 0.87, 0.94]
  for (let c = 0; c < clusters.length; c++) {
    const base = ((clusters[c] * w - ((playerWX * 0.22) % (w * 0.25))) + w) % w
    if (base > w * 0.21 && base < w * 0.79) continue
    for (let b = 0; b < 5; b++) {
      const rx = base + (b - 2) * 9
      const height = 46 + ((c * 13 + b * 17) % 36)
      const sway = Math.sin(time * 1.4 + c + b * 0.7) * 8 + (b - 2) * 5
      ctx.moveTo(rx, h + 4)
      ctx.quadraticCurveTo(rx + sway * 0.5, h - height * 0.55, rx + sway, h - height)
    }
  }
  ctx.stroke()
  ctx.restore()
}

function drawWeatherParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  waterlineY: number,
  time: number,
  atmosphere: AtmosphereId,
  petalColor: string,
  lanternGlow: HTMLCanvasElement,
) {
  ctx.save()
  if (atmosphere === 'rain') {
    ctx.strokeStyle = 'rgba(236, 242, 240, 0.34)'
    ctx.lineWidth = 1.05
    ctx.beginPath()
    for (let i = 0; i < 68; i++) {
      const speed = 340 + (i % 5) * 65
      const y = ((seed(i * 11) * h + time * speed) % (h + 40)) - 20
      const x =
        (((seed(i * 23) * (w + 140) - time * (speed * 0.22)) % (w + 140)) + (w + 140)) %
          (w + 140) -
        70
      const len = 14 + (i % 4) * 5
      ctx.moveTo(x, y)
      ctx.lineTo(x - len * 0.24, y + len)
    }
    ctx.stroke()

    ctx.strokeStyle = 'rgba(244, 248, 246, 0.28)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let i = 0; i < 12; i++) {
      const cycle = (time * 0.9 + seed(i * 41)) % 1
      const rx = seed(i * 53 + Math.floor(time * 0.9 + seed(i * 41))) * w
      const ry = waterlineY + 14 + seed(i * 67) * (h - waterlineY - 26)
      const rad = 4 + cycle * 20
      ctx.moveTo(rx + rad, ry)
      ctx.ellipse(rx, ry, rad, rad * 0.26, 0, 0, Math.PI * 2)
    }
    ctx.stroke()
  } else if (atmosphere === 'night') {
    for (let i = 0; i < 18; i++) {
      const fx =
        (((seed(i * 17) * w + Math.sin(time * 0.45 + i * 2.1) * 48 - time * 12) % w) + w) % w
      const fy =
        waterlineY - 60 + seed(i * 29) * (h - waterlineY + 30) + Math.cos(time * 0.9 + i) * 16
      const pulse = 0.28 + 0.72 * Math.abs(Math.sin(time * 1.4 + i * 1.9))
      ctx.globalAlpha = pulse * 0.85
      ctx.drawImage(lanternGlow, fx - 14, fy - 14, 28, 28)
      ctx.fillStyle = '#fff3be'
      ctx.beginPath()
      ctx.arc(fx, fy, 1.8, 0, Math.PI * 2)
      ctx.fill()
    }
  } else {
    ctx.fillStyle = petalColor
    for (let i = 0; i < 18; i++) {
      const px =
        (((seed(i * 19) * w - time * (24 + (i % 4) * 8)) % (w + 60)) + (w + 60)) % (w + 60) - 30
      const py = ((seed(i * 37) * h + time * (16 + (i % 3) * 7)) % (h + 40)) - 20
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(time * 1.3 + i)
      ctx.globalAlpha = 0.56
      ctx.beginPath()
      ctx.ellipse(0, 0, 4.2, 1.9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.restore()
}

/**
 * Live visual alchemy for 「炼字推敲 · 词变景移」:
 * transforms light, pigment wash, celestial elements, and dynamic particles across the living scroll.
 */
function drawAlchemyTransform(
  ctx: CanvasRenderingContext2D,
  effect: AlchemyEffect,
  bloom: number,
  time: number,
  w: number,
  h: number,
  waterlineY: number,
  sprites: ScrollSprites,
) {
  const ease = 1 - (1 - bloom) ** 3
  ctx.save()

  switch (effect) {
    case 'spring_green': {
      // 「春风又绿江南岸」: lush mineral malachite-spring-green tide blooming across shore & river!
      const rad = Math.max(w, h) * (0.2 + ease * 0.95)
      const g = ctx.createRadialGradient(w * 0.5, waterlineY - 40, 20, w * 0.5, waterlineY - 40, rad)
      g.addColorStop(0, `rgba(62, 168, 114, ${0.34 * ease})`)
      g.addColorStop(0.55, `rgba(98, 186, 126, ${0.22 * ease})`)
      g.addColorStop(1, 'rgba(98, 186, 126, 0)')
      ctx.globalCompositeOperation = 'soft-light'
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = `rgba(116, 198, 134, ${0.14 * ease})`
      ctx.fillRect(0, waterlineY - 120, w, h - waterlineY + 120)
      // Cascading willow leaves & spring blossoms
      for (let i = 0; i < 28; i++) {
        const px = (((seed(i * 13) * w - time * (68 + (i % 4) * 14)) % (w + 60)) + (w + 60)) % (w + 60) - 30
        const py = ((seed(i * 29) * h + time * (26 + (i % 3) * 10)) % (h + 40)) - 20
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(time * 2 + i)
        ctx.fillStyle = i % 3 === 0 ? 'rgba(248, 188, 182, 0.82)' : 'rgba(138, 212, 146, 0.76)'
        ctx.beginPath()
        ctx.ellipse(0, 0, 5.2, 2.2, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      break
    }

    case 'sunburst': {
      // 「孤帆一片日边来」: radiant golden dawn sun rising over horizon + warm light rays
      const sunX = w * 0.78
      const sunY = waterlineY * 0.42
      ctx.globalAlpha = 0.85 * ease
      ctx.drawImage(sprites.lanternGlow, sunX - 180, sunY - 180, 360, 360)
      const rayGrad = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, w * 0.85)
      rayGrad.addColorStop(0, `rgba(255, 224, 140, ${0.46 * ease})`)
      rayGrad.addColorStop(0.45, `rgba(255, 196, 108, ${0.18 * ease})`)
      rayGrad.addColorStop(1, 'rgba(255, 196, 108, 0)')
      ctx.fillStyle = rayGrad
      ctx.fillRect(0, 0, w, h)
      // Golden water glint sparkles
      ctx.strokeStyle = `rgba(255, 236, 172, ${0.52 * ease})`
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let i = 0; i < 16; i++) {
        const rx = sunX - 140 + seed(i * 41) * 280
        const ry = waterlineY + 12 + seed(i * 61) * (h - waterlineY - 28)
        const len = 18 + Math.sin(time * 4 + i) * 10
        ctx.moveTo(rx - len, ry)
        ctx.lineTo(rx + len, ry)
      }
      ctx.stroke()
      break
    }

    case 'moon_near': {
      // 「江清月近人」: enlarged luminous silver moon descending close above the river + firefly dance
      const mx = w * 0.56
      const my = waterlineY * (0.28 + ease * 0.24)
      ctx.fillStyle = `rgba(14, 28, 44, ${0.26 * ease})`
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 0.92 * ease
      ctx.drawImage(sprites.inkGlow, mx - 160, my - 160, 320, 320)
      ctx.fillStyle = '#fff7e0'
      ctx.beginPath()
      ctx.arc(mx, my, 34 * (0.7 + 0.3 * ease), 0, Math.PI * 2)
      ctx.fill()
      // Bright silver-gold river reflection directly below the lowered moon
      ctx.strokeStyle = `rgba(255, 245, 210, ${0.58 * ease})`
      ctx.lineWidth = 2.6
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (let i = 0; i < 14; i++) {
        const f = i / 14
        const ry = waterlineY + 10 + f * (h - waterlineY - 22)
        const hw = 24 + f * 48 + Math.sin(time * 3.4 + i) * 9
        ctx.moveTo(mx - hw, ry)
        ctx.lineTo(mx + hw, ry)
      }
      ctx.stroke()
      break
    }

    case 'moon_high': {
      const mx = w * 0.68
      const my = h * 0.12
      ctx.fillStyle = `rgba(18, 30, 44, ${0.28 * ease})`
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 0.68 * ease
      ctx.drawImage(sprites.inkGlow, mx - 76, my - 76, 152, 152)
      ctx.fillStyle = '#edf3fa'
      ctx.beginPath()
      ctx.arc(mx, my, 15, 0, Math.PI * 2)
      ctx.fill()
      break
    }

    case 'emerald_rain': {
      // 「山色空蒙雨亦奇」: jewel-like West Lake misty turquoise + sunlit fine drizzle
      const g = ctx.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, `rgba(138, 196, 178, ${0.22 * ease})`)
      g.addColorStop(0.5, `rgba(255, 240, 198, ${0.14 * ease})`)
      g.addColorStop(1, `rgba(98, 156, 142, ${0.22 * ease})`)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = `rgba(248, 252, 246, ${0.42 * ease})`
      ctx.lineWidth = 1.15
      ctx.beginPath()
      for (let i = 0; i < 55; i++) {
        const y = ((seed(i * 17) * h + time * 260) % (h + 30)) - 15
        const x = (((seed(i * 31) * w - time * 50) % w) + w) % w
        ctx.moveTo(x, y)
        ctx.lineTo(x - 4, y + 16)
      }
      ctx.stroke()
      break
    }

    case 'tranquil_rain': {
      // 「画船听雨眠」: soft warm lantern haze + gentle silky slow rain
      ctx.fillStyle = `rgba(244, 224, 186, ${0.14 * ease})`
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 0.56 * ease
      ctx.drawImage(sprites.lanternGlow, w * 0.22, waterlineY - 120, 260, 260)
      ctx.strokeStyle = `rgba(250, 244, 228, ${0.32 * ease})`
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let i = 0; i < 42; i++) {
        const y = ((seed(i * 19) * h + time * 200) % (h + 30)) - 15
        const x = (((seed(i * 23) * w - time * 30) % w) + w) % w
        ctx.moveTo(x, y)
        ctx.lineTo(x - 2.5, y + 13)
      }
      ctx.stroke()
      break
    }

    case 'storm': {
      // 「喧」: intense slanted rain & turbulent water spray
      ctx.fillStyle = `rgba(34, 44, 52, ${0.34 * ease})`
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = `rgba(226, 236, 244, ${0.55 * ease})`
      ctx.lineWidth = 1.4
      ctx.beginPath()
      for (let i = 0; i < 110; i++) {
        const y = ((seed(i * 7) * h + time * 680) % (h + 50)) - 25
        const x = (((seed(i * 11) * w - time * 240) % w) + w) % w
        ctx.moveTo(x, y)
        ctx.lineTo(x - 12, y + 26)
      }
      ctx.stroke()
      break
    }

    case 'golden_flow': {
      // 「门前流水尚能西」: sparkling golden-amber upstream ripples sweeping leftward!
      ctx.fillStyle = `rgba(246, 220, 152, ${0.15 * ease})`
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = `rgba(255, 226, 138, ${0.58 * ease})`
      ctx.lineWidth = 2.2
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (let i = 0; i < 24; i++) {
        const ry = waterlineY + 12 + seed(i * 29) * (h - waterlineY - 24)
        const rx = (((seed(i * 43) * (w + 140) - time * 130) % (w + 140)) + (w + 140)) % (w + 140) - 70
        const len = 36 + (i % 4) * 14
        ctx.moveTo(rx, ry)
        ctx.quadraticCurveTo(rx + len * 0.5, ry - 4, rx + len, ry)
      }
      ctx.stroke()
      break
    }

    case 'autumn_drift': {
      ctx.fillStyle = `rgba(184, 138, 86, ${0.18 * ease})`
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 16; i++) {
        const px = (((seed(i * 21) * w + time * 32) % (w + 40)) + (w + 40)) % (w + 40) - 20
        const py = ((seed(i * 37) * h + time * 28) % (h + 30)) - 15
        ctx.fillStyle = `rgba(196, 108, 56, ${0.72 * ease})`
        ctx.beginPath()
        ctx.ellipse(px, py, 5, 2.5, time + i, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }

    case 'swift_gale': {
      ctx.strokeStyle = `rgba(245, 240, 224, ${0.44 * ease})`
      ctx.lineWidth = 1.6
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (let i = 0; i < 16; i++) {
        const ry = 60 + seed(i * 33) * (waterlineY - 80)
        const rx = (((seed(i * 51) * (w + 220) - time * 360) % (w + 220)) + (w + 220)) % (w + 220) - 110
        ctx.moveTo(rx, ry)
        ctx.lineTo(rx + 95, ry + 6)
      }
      ctx.stroke()
      break
    }

    case 'dusk': {
      ctx.fillStyle = `rgba(68, 52, 46, ${0.32 * ease})`
      ctx.fillRect(0, 0, w, h)
      break
    }

    case 'mist': {
      ctx.fillStyle = `rgba(238, 232, 218, ${0.42 * ease})`
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 8; i++) {
        ctx.globalAlpha = 0.55 * ease
        ctx.drawImage(sprites.mistPuff, (i * 170) % w - 90, waterlineY - 160 + (i % 3) * 55, 340, 95)
      }
      break
    }

    case 'chill':
    case 'frost': {
      ctx.fillStyle = `rgba(82, 114, 138, ${0.3 * ease})`
      ctx.fillRect(0, 0, w, h)
      break
    }

    case 'still_ink': {
      ctx.fillStyle = `rgba(220, 216, 206, ${0.22 * ease})`
      ctx.fillRect(0, 0, w, h)
      break
    }

    case 'plain_wind': {
      ctx.fillStyle = `rgba(235, 228, 210, ${0.08 * ease})`
      ctx.fillRect(0, 0, w, h)
      break
    }
  }

  ctx.restore()
}

function drawScrollVignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isNight: boolean,
) {
  const grad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.48,
    Math.min(w, h) * 0.34,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.74,
  )
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)')
  grad.addColorStop(1, isNight ? 'rgba(6, 12, 18, 0.52)' : 'rgba(42, 34, 22, 0.24)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
}
