import { pace, type Journey } from './engine'

const ink = '#302b23'
const gold = '#e8b660'
const silk = '#fff0c8'
const paths = new Map<string, Path2D>()

// Body parts are drawn in local coordinates about the ankles, knees and shoulders.
export function drawTraveller(ctx: CanvasRenderingContext2D, run: Journey, afloat: boolean) {
  function part(d: string, fill: string, stroke = ink, width = 1.4) {
    if (!paths.has(d)) paths.set(d, new Path2D(d))
    const path = paths.get(d)!
    ctx.fillStyle = fill
    ctx.fill(path)
    if (!width) return
    ctx.lineWidth = width
    ctx.strokeStyle = stroke
    ctx.stroke(path)
  }
  function line(color: string, width: number, x: number, y: number, x2: number, y2: number) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  const { time, stride, altitude, floating } = run
  const air = altitude > 0
  const walk = air || afloat ? 0 : Math.abs(run.speed) / pace
  const swing = Math.sin(stride) * walk
  const bob = Math.sin(time * 3) * 1.2 - Math.abs(swing) * 3
  ctx.save()
  ctx.scale(run.facing, 1)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (floating) {
    for (let i = 0; i < 5; i++) {
      const drift = (time * 1.4 + i / 5) % 1
      ctx.save()
      ctx.translate(25 - drift * 170, 5 + Math.sin(drift * 7 + i) * 9)
      ctx.globalAlpha = Math.sin(drift * Math.PI) * 0.9
      part(
        'M-65 0 Q4 5 7 -3 C10 -12 -2 -11 0 -5 Q2 -2 4 -6 Q5 -3 2 -3 C-6 -3 1 -17 8 -9 Q19 5 -65 0',
        silk,
        silk,
        0.8,
      )
      ctx.restore()
    }
  }

  for (const side of [-1, 1]) {
    const phase = stride + (side === 1 ? 0 : Math.PI)
    ctx.save()
    ctx.translate(-2, -39 + bob)
    ctx.rotate(air ? (side === 1 ? -0.36 : 0.86) : Math.sin(phase) * walk * 0.62 + side * 0.17)
    part('M-7 0 L7 1 L5 23 L-6 22 Z', side === 1 ? '#394644' : '#232c30')
    ctx.translate(0, 20)
    ctx.rotate(air ? 0.52 : walk * Math.max(0, Math.cos(phase)) * 0.94)
    part('M-5 -3 L5 -2 L4 16 L-4 16 Z', '#d7ba8b')
    for (let i = 0; i < 3; i++) line('#70503b', 1, -4, i * 4, 4, 4 + i * 4)
    part('M-5 14 L4 13 Q7 16 13 15 Q16 17 13 20 L-5 20Z', '#242727')
    line('#d0aa74', 1, -5, 20, 13, 20)
    ctx.restore()
  }
  ctx.translate(0, bob)
  ctx.rotate(air ? -0.06 : walk * 0.075)
  // Far sleeve, split tunic, ink-blue folds and sash.
  part('M3 -76 Q10 -78 19 -62 L28 -58 L23 -44 L7 -49 Z', '#ac6631')
  part('M-6 -82 Q7 -86 14 -73 L13 -53 Q14 -38 23 -25 Q4 -15 -28 -24 Q-17 -33 -15 -62 Z', '#15494e')
  part('M3 -76 Q6 -48 -14 -24 L19 -26 Q8 -46 9 -72 Z', '#34757a', ink, 0)
  part('M-14 -67 Q-13 -39 -29 -27 L-18 -25 Q-1 -43 -5 -70 Z', '#26636e', ink, 0)
  part('M-16 -56 L12 -54 L13 -49 L-16 -50 Z', '#99442d')
  line(gold, 1, -15, -51, 13, -50)
  // Woven bamboo pack and rolled field maps.
  ctx.save()
  ctx.translate(-21, -64)
  ctx.rotate(-0.17)
  part('M-13 -30 L-7 -30 L-5 -3 L-11 -3 Z', silk)
  part('M-4 -35 L2 -35 L4 -5 L-3 -5 Z', gold)
  line('#ae3b23', 3, -4, -29, 2, -29)
  part('M-16 -20 L7 -20 L6 15 L-13 15 Z', '#bf823b')
  for (let i = 0; i < 6; i++) line('#694021', 1, -13 + i * 3.3, -18, -11 + i * 3, 14)
  for (let i = 0; i < 7; i++) line('#eac078', 1.3, -14 + i * 0.34, -17 + i * 4.9, 5, -17 + i * 4.9)
  part('M-17 -21 H8 V-17 H-17 Z M-15 10 H7 V14 H-15Z', '#66462d')
  ctx.restore()

  // Head under a ribbed bamboo rain hat.
  part('M-5 -92 Q0 -100 12 -94 L13 -89 L16 -86 L13 -85 Q15 -77 6 -79 L4 -75 L-7 -81 Z', '#eaba82')
  part('M-9 -86 Q-14 -94 -7 -99 L10 -95 L6 -88 L3 -89 L4 -82 L-6 -79 Z', '#282320')
  line(ink, 1.4, 10, -89, 11, -89)
  part('M-27 -88 Q-13 -103 -2 -111 L7 -111 Q21 -102 34 -93 Q5 -88 -27 -88Z', '#d69a46')
  for (let i = 0; i < 10; i++) line('#99632c', 0.85, 2, -109, -22 + i * 5.6, -89 - i * 0.39)
  part('M-28 -90 Q4 -89 34 -95 L35 -92 Q1 -87 -28 -88Z', gold)
  line('#4d3728', 3, -1, -111, 6, -111)

  // The scarf follows the traveller's speed and the changing wind.
  ctx.fillStyle = '#bf3721'
  ctx.strokeStyle = '#79291c'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const side of [1, -1]) {
    for (let i = 0; i <= 18; i++) {
      const t = (side === 1 ? i : 18 - i) / 18
      const flutter = Math.sin(t * 8 - time * 6) * 7 * t
      ctx.lineTo(
        -5 - t * (48 + walk * 22 + (air ? 34 : 0)),
        -78 + t * (walk || air ? 4 : 23) + flutter + side * (4 - t * 3),
      )
    }
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  part('M-9 -81 L10 -78 L7 -71 L-10 -75Z', '#cb4627', '#712517', 1)

  // The near hand plants a walking staff on every second step.
  const handX = 22 + swing * 10
  const handY = -59 + (air ? -9 : swing * 5)
  const endX = handX + (air ? -47 : afloat ? -12 : swing * 14)
  const endY = air ? -12 : afloat ? 28 : -bob - 3
  const topX = handX + (handX - endX) * 0.46
  const topY = handY + (handY - endY) * 0.46
  line(ink, 4.1, endX, endY, topX, topY)
  line(gold, 1.6, endX, endY, topX, topY)
  ctx.save()
  ctx.translate(-2, -73)
  ctx.rotate(Math.atan2(handY + 73, handX + 2))
  const arm = Math.hypot(handY + 73, handX + 2)
  line('#633722', 10, arm - 8, 0, arm, 0)
  line('#f0bb84', 7, arm - 8, 0, arm, 0)
  ctx.scale(arm / 28, 1)
  part('M-4 -3 Q0 -12 11 -4 L24 -5 L24 7 L15 17 Q8 19 2 14 Z', '#e6ac56')
  part('M15 -4 L22 -5 L23 7 L17 12 Z', silk)
  ctx.restore()
  ctx.restore()
}
