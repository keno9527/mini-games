import { BOAT_PACE, SHORE_PACE, type JourneyState } from './engine.ts'
import type { AtmosphereId } from './scrolls.ts'

const INK = '#2a251f'
const GOLD = '#e6b868'
const SILK = '#fff3d6'
const paths = new Map<string, Path2D>()

function cachedPath(d: string): Path2D {
  let p = paths.get(d)
  if (!p) {
    p = new Path2D(d)
    paths.set(d, p)
  }
  return p
}

function drawPart(
  ctx: CanvasRenderingContext2D,
  d: string,
  fill: string,
  stroke = INK,
  width = 1.35,
) {
  const path = cachedPath(d)
  ctx.fillStyle = fill
  ctx.fill(path)
  if (width > 0) {
    ctx.lineWidth = width
    ctx.strokeStyle = stroke
    ctx.stroke(path)
  }
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  color: string,
  width: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

/**
 * Draw the scholar either strolling / crouching along the shoreline
 * or gliding / trimming low in a painted Shaoxing Wupeng awning boat.
 */
export function drawTravellerOrBoat(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  onBoat: boolean,
  atmosphere: AtmosphereId,
  lanternGlowSprite: HTMLCanvasElement,
) {
  const { time, stride, altitude, floating, oarPhase, ducking, stumbleTimer, invulnTimer } = run
  const airborne = altitude > 0
  const speedRatio = Math.min(1, Math.abs(run.speed) / (onBoat ? BOAT_PACE : SHORE_PACE))

  ctx.save()
  // Soft translucent ink shimmer during post-stumble invulnerability grace frames
  if (invulnTimer > 0 && Math.floor(time * 14) % 2 === 0) {
    ctx.globalAlpha = 0.62
  }
  ctx.scale(run.facing, 1)
  if (stumbleTimer > 0) {
    ctx.rotate(-0.14 * (stumbleTimer / 0.46))
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // Swirling silk cloud ribbons when riding mountain mist currents (御风)
  if (floating) {
    for (let i = 0; i < 5; i++) {
      const drift = (time * 1.35 + i / 5) % 1
      ctx.save()
      ctx.translate(22 - drift * 165, 6 + Math.sin(drift * 6.8 + i) * 10)
      ctx.globalAlpha = Math.sin(drift * Math.PI) * 0.85
      drawPart(
        ctx,
        'M-62 0 Q4 5 7 -3 C10 -12 -2 -11 0 -5 Q2 -2 4 -6 Q5 -3 2 -3 C-6 -3 1 -17 8 -9 Q18 5 -62 0',
        atmosphere === 'night' ? '#d8e3ef' : SILK,
        atmosphere === 'night' ? '#b8cde2' : SILK,
        0.75,
      )
      ctx.restore()
    }
  }

  if (onBoat) {
    drawWupengBoatWithScholar(
      ctx,
      run,
      speedRatio,
      airborne,
      ducking,
      oarPhase,
      atmosphere,
      lanternGlowSprite,
    )
  } else {
    drawWalkingScholar(ctx, run, speedRatio, airborne, ducking, stride)
  }

  ctx.restore()
}

function drawWupengBoatWithScholar(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  speedRatio: number,
  airborne: boolean,
  ducking: boolean,
  oarPhase: number,
  atmosphere: AtmosphereId,
  lanternGlowSprite: HTMLCanvasElement,
) {
  const { time } = run
  const bob = airborne ? 0 : Math.sin(time * 2.4) * 2.2
  const pitch = airborne ? -0.09 : Math.sin(time * 1.9 + 0.6) * 0.025 - speedRatio * 0.032

  ctx.save()
  ctx.translate(0, bob)
  ctx.rotate(pitch)

  // Stern sculling oar (摇橹)
  const oarSwing = Math.sin(oarPhase * 2.6) * (0.28 + speedRatio * 0.36)
  ctx.save()
  ctx.translate(-34, -18)
  ctx.rotate(0.42 + oarSwing)
  drawLine(ctx, '#4f3a29', 3.4, 0, -10, -24, 34)
  drawLine(ctx, '#c79b5c', 1.2, 0, -10, -24, 34)
  drawPart(ctx, 'M-27 28 L-20 25 L-24 44 L-31 41 Z', '#5b4330', INK, 1)
  ctx.restore()

  // Seated scholar in stern (ducks gracefully beside the canopy when `ducking`)
  ctx.save()
  ctx.translate(-19, ducking ? -2 : -15)
  if (ducking) {
    ctx.scale(1, 0.72)
    ctx.rotate(0.22)
  }
  drawScarf(ctx, time, speedRatio, airborne, -3, -36)
  drawPart(ctx, 'M-9 -34 Q2 -39 10 -28 L12 -4 L-12 -4 Z', '#1d5156', INK, 1.2)
  drawPart(ctx, 'M0 -31 Q4 -18 -5 -5 L10 -5 Q5 -18 5 -29 Z', '#347378', INK, 0)
  drawPart(ctx, 'M-4 -45 Q2 -51 9 -45 Q10 -37 3 -36 Q-4 -37 -4 -45 Z', '#e8b982', INK, 1.1)
  drawPart(
    ctx,
    'M-22 -42 Q-9 -55 1 -61 L7 -61 Q19 -54 29 -45 Q4 -42 -22 -42 Z',
    '#d49a48',
    INK,
    1.25,
  )
  for (let i = 0; i < 7; i++) {
    drawLine(ctx, '#925f2a', 0.8, 3, -59, -17 + i * 6.5, -43)
  }
  drawPart(ctx, 'M-23 -43 Q4 -43 29 -47 L30 -44 Q2 -40 -23 -41 Z', GOLD, INK, 0.8)
  ctx.restore()

  // Arched woven bamboo awning canopy (乌篷)
  drawPart(
    ctx,
    'M-12 -14 Q-12 -46 14 -46 Q34 -46 36 -14 Z',
    atmosphere === 'night' ? '#252625' : '#3a3731',
    INK,
    1.5,
  )
  for (const rx of [-3, 7, 17, 26]) {
    ctx.strokeStyle = 'rgba(220, 198, 160, 0.32)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(rx, -15)
    ctx.quadraticCurveTo(rx + 2, -43, rx + 5, -44)
    ctx.stroke()
  }
  drawPart(ctx, 'M30 -14 Q34 -37 36 -14 Z', '#1d1c19', INK, 0.8)
  drawLine(ctx, '#b98f52', 1.5, -12, -14, 36, -14)

  // Bow lantern pole & warm glowing paper lantern (船头渔火)
  const sway = Math.sin(time * 2.8) * 2.2 - speedRatio * 3.5
  drawLine(ctx, '#5c422c', 2.2, 46, -15, 58, -42)
  drawLine(ctx, '#5c422c', 1.6, 58, -42, 65 + sway * 0.4, -39)
  const lx = 65 + sway
  const ly = -29

  const glowAlpha = atmosphere === 'night' ? 0.92 : atmosphere === 'rain' ? 0.56 : 0.34
  const glowSize = atmosphere === 'night' ? 92 : 54
  ctx.save()
  ctx.globalAlpha = glowAlpha
  ctx.drawImage(lanternGlowSprite, lx - glowSize * 0.5, ly - glowSize * 0.5, glowSize, glowSize)
  ctx.restore()

  drawLine(ctx, INK, 1, 65 + sway * 0.4, -39, lx, ly - 7)
  drawPart(
    ctx,
    `M${lx - 5} ${ly - 6} Q${lx} ${ly - 9} ${lx + 5} ${ly - 6} Q${lx + 7} ${ly} ${lx + 5} ${ly + 6} Q${lx} ${ly + 9} ${lx - 5} ${ly + 6} Q${lx - 7} ${ly} ${lx - 5} ${ly - 6} Z`,
    atmosphere === 'night' ? '#ffd584' : '#f09446',
    '#87311a',
    1.1,
  )
  drawLine(ctx, '#b33822', 1.2, lx, ly + 8, lx - sway * 0.3, ly + 14)

  // Curved wooden hull
  drawPart(
    ctx,
    'M-56 -22 Q-48 -11 -26 -9 L32 -9 Q50 -10 62 -23 Q52 2 32 4 L-28 4 Q-48 2 -56 -22 Z',
    '#4d3929',
    INK,
    1.6,
  )
  drawLine(ctx, '#b68c53', 1.6, -50, -16, 56, -16)
  drawPart(ctx, 'M-44 -1 L42 -1 Q34 5 24 5 L-26 5 Q-37 5 -44 -1 Z', '#241c16', INK, 0)

  ctx.restore()
}

function drawWalkingScholar(
  ctx: CanvasRenderingContext2D,
  run: JourneyState,
  walk: number,
  air: boolean,
  ducking: boolean,
  stride: number,
) {
  const { time } = run
  const swing = air ? 0 : Math.sin(stride) * walk
  const bob = Math.sin(time * 3) * 1.1 - Math.abs(swing) * 2.8

  ctx.save()
  if (ducking) {
    // Graceful low crouch (`伏身`) beneath low-hanging ink pine boughs
    ctx.scale(1.04, 0.62)
  }

  for (const side of [-1, 1]) {
    const phase = stride + (side === 1 ? 0 : Math.PI)
    ctx.save()
    ctx.translate(-2, -37 + bob)
    ctx.rotate(air ? (side === 1 ? -0.34 : 0.8) : Math.sin(phase) * walk * 0.58 + side * 0.15)
    drawPart(ctx, 'M-6 0 L6 1 L5 22 L-5 21 Z', side === 1 ? '#364644' : '#232c2f')
    ctx.translate(0, 19)
    ctx.rotate(air ? 0.5 : walk * Math.max(0, Math.cos(phase)) * 0.88)
    drawPart(ctx, 'M-4.5 -2 L4.5 -1 L4 15 L-4 15 Z', '#d7bd92')
    drawPart(ctx, 'M-5 13 L4 12 Q7 15 12 14 Q15 16 12 19 L-5 19 Z', '#262828')
    ctx.restore()
  }

  ctx.save()
  ctx.translate(0, bob)
  ctx.rotate(ducking ? 0.24 : air ? -0.05 : walk * 0.065)

  drawPart(ctx, 'M3 -72 Q10 -74 18 -59 L26 -55 L22 -42 L7 -47 Z', '#a76432')
  drawPart(
    ctx,
    'M-6 -78 Q7 -82 14 -69 L13 -50 Q14 -36 22 -23 Q4 -14 -26 -23 Q-16 -32 -14 -59 Z',
    '#194a4f',
  )
  drawPart(ctx, 'M3 -72 Q6 -46 -13 -23 L18 -25 Q8 -44 9 -68 Z', '#34747a', INK, 0)
  drawPart(ctx, 'M-15 -53 L12 -51 L13 -46 L-15 -47 Z', '#99422b')
  drawLine(ctx, GOLD, 1, -14, -48, 12, -47)

  ctx.save()
  ctx.translate(-20, -61)
  ctx.rotate(-0.16)
  drawPart(ctx, 'M-12 -28 L-6 -28 L-4 -3 L-10 -3 Z', SILK)
  drawPart(ctx, 'M-3 -33 L3 -33 L5 -5 L-2 -5 Z', GOLD)
  drawLine(ctx, '#ae3b23', 2.8, -3, -27, 3, -27)
  drawPart(ctx, 'M-15 -19 L7 -19 L6 14 L-12 14 Z', '#bc813c')
  for (let i = 0; i < 5; i++) drawLine(ctx, '#694121', 0.9, -12 + i * 4, -17, -10 + i * 3.8, 13)
  drawPart(ctx, 'M-16 -20 H8 V-16 H-16 Z M-14 9 H7 V13 H-14 Z', '#66462d')
  ctx.restore()

  drawPart(
    ctx,
    'M-5 -88 Q0 -96 11 -90 L12 -85 L15 -82 L12 -81 Q14 -74 5 -76 L4 -72 L-7 -78 Z',
    '#e9bb84',
  )
  drawPart(ctx, 'M-8 -82 Q-13 -90 -6 -95 L9 -91 L6 -84 L3 -85 L4 -78 L-5 -76 Z', '#282320')
  drawPart(ctx, 'M-26 -84 Q-12 -99 -2 -106 L7 -106 Q20 -98 33 -89 Q5 -84 -26 -84 Z', '#d49946')
  for (let i = 0; i < 9; i++) drawLine(ctx, '#97622b', 0.8, 2, -104, -21 + i * 6, -85 - i * 0.35)
  drawPart(ctx, 'M-27 -86 Q4 -85 33 -91 L34 -88 Q1 -83 -27 -84 Z', GOLD)

  drawScarf(ctx, time, walk, air, -5, -75)
  drawPart(ctx, 'M-8 -77 L9 -74 L7 -68 L-9 -72 Z', '#c84527', '#712517', 1)

  const handX = 21 + swing * 10
  const handY = -56 + (air ? -9 : swing * 5)
  const endX = handX + (air ? -44 : swing * 14)
  const endY = air ? -10 : -bob - 2
  const topX = handX + (handX - endX) * 0.46
  const topY = handY + (handY - endY) * 0.46
  drawLine(ctx, INK, 3.8, endX, endY, topX, topY)
  drawLine(ctx, GOLD, 1.4, endX, endY, topX, topY)

  ctx.save()
  ctx.translate(-2, -69)
  ctx.rotate(Math.atan2(handY + 69, handX + 2))
  const arm = Math.hypot(handY + 69, handX + 2)
  drawLine(ctx, '#633722', 9, arm - 8, 0, arm, 0)
  drawLine(ctx, '#f0bb84', 6.5, arm - 8, 0, arm, 0)
  ctx.scale(arm / 27, 1)
  drawPart(ctx, 'M-4 -3 Q0 -11 10 -4 L23 -5 L23 7 L14 16 Q8 18 2 13 Z', '#e4aa56')
  drawPart(ctx, 'M14 -4 L21 -5 L22 7 L16 11 Z', SILK)
  ctx.restore()

  ctx.restore()
  ctx.restore()
}

function drawScarf(
  ctx: CanvasRenderingContext2D,
  time: number,
  speedRatio: number,
  air: boolean,
  ox: number,
  oy: number,
) {
  ctx.fillStyle = '#bd3722'
  ctx.strokeStyle = '#75271a'
  ctx.lineWidth = 0.95
  ctx.beginPath()
  for (const side of [1, -1]) {
    for (let i = 0; i <= 14; i++) {
      const t = (side === 1 ? i : 14 - i) / 14
      const flutter = Math.sin(t * 7.5 - time * 5.8) * 6.5 * t
      ctx.lineTo(
        ox - t * (42 + speedRatio * 24 + (air ? 30 : 0)),
        oy + t * (speedRatio > 0.1 || air ? 3 : 20) + flutter + side * (3.6 - t * 2.6),
      )
    }
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
}
