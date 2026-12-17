import { TOPOLOGIES, type GenerationRecord, type Network } from './neuroevolution.ts'
import { WORLD, getNextPipe, type Bird, type Pipe } from './simulation.ts'

export type FlappyMode = 'train' | 'benchmark' | 'versus'

export interface DrawGameParams {
  ctx: CanvasRenderingContext2D
  mode: FlappyMode
  birds: readonly Bird[]
  pipes: readonly Pipe[]
  bgOffset: number
  generation: number
  tick: number
  stepCap: number
  benchmarkSeed: number
}

function drawPipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isTop: boolean,
): void {
  if (h <= 0) return
  const grad = ctx.createLinearGradient(x, 0, x + w, 0)
  grad.addColorStop(0, '#0f766e')
  grad.addColorStop(0.3, '#14b8a6')
  grad.addColorStop(1, '#115e59')
  ctx.fillStyle = grad
  ctx.fillRect(x, y, w, h)

  ctx.strokeStyle = '#0b4a46'
  ctx.lineWidth = 2
  ctx.strokeRect(x + 1, y + 1, w - 2, Math.max(0, h - 2))

  const capH = 16
  const capY = isTop ? Math.max(0, h - capH) : y
  ctx.fillStyle = '#0d9488'
  ctx.fillRect(x - 4, capY, w + 8, capH)
  ctx.strokeRect(x - 4, capY, w + 8, capH)
}

function drawBird(
  ctx: CanvasRenderingContext2D,
  bird: Bird,
  mode: FlappyMode,
  isLeader: boolean,
): void {
  ctx.save()
  ctx.translate(bird.x, bird.y)
  const angle = Math.max(-0.55, Math.min(0.85, bird.vy * 0.08))
  ctx.rotate(angle)

  const alpha = mode === 'train' && !isLeader ? 0.52 : 1.0
  ctx.globalAlpha = alpha

  let bodyColor = bird.color
  if (mode === 'train') {
    bodyColor = isLeader ? '#f59e0b' : '#0f766e'
  }

  ctx.beginPath()
  ctx.ellipse(0, 0, WORLD.birdR + 2, WORLD.birdR - 1, 0, 0, Math.PI * 2)
  ctx.fillStyle = bodyColor
  ctx.fill()
  ctx.lineWidth = isLeader || mode !== 'train' ? 2.2 : 1.2
  ctx.strokeStyle = '#18222f'
  ctx.stroke()

  ctx.beginPath()
  const wingY = bird.flapped ? -4 : 3
  ctx.ellipse(-4, wingY, 7, 4.5, bird.flapped ? -0.35 : 0.2, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.fill()

  ctx.beginPath()
  ctx.arc(6, -4, 3.6, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(7.2, -4, 1.7, 0, Math.PI * 2)
  ctx.fillStyle = '#18222f'
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(13, -1)
  ctx.lineTo(20, 2)
  ctx.lineTo(13, 5)
  ctx.closePath()
  ctx.fillStyle = '#ea580c'
  ctx.fill()

  ctx.restore()

  if (bird.label) {
    ctx.save()
    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, sans-serif'
    const w = ctx.measureText(bird.label).width + 10
    ctx.fillStyle = 'rgba(24, 34, 47, 0.82)'
    ctx.fillRect(bird.x - w / 2, bird.y - 31, w, 17)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.fillText(bird.label, bird.x, bird.y - 19)
    ctx.restore()
  }
}

export function drawGame({
  ctx,
  mode,
  birds,
  pipes,
  bgOffset,
  generation,
  tick,
  stepCap,
  benchmarkSeed,
}: DrawGameParams): void {
  const W = WORLD.width
  const playH = WORLD.playH

  const skyGrad = ctx.createLinearGradient(0, 0, 0, playH)
  skyGrad.addColorStop(0, '#cfe8f3')
  skyGrad.addColorStop(0.65, '#e7f4f8')
  skyGrad.addColorStop(1, '#f7f3e8')
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, W, playH)

  ctx.strokeStyle = 'rgba(15, 118, 110, 0.06)'
  ctx.lineWidth = 1
  for (let y = 60; y < playH; y += 60) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }

  ctx.fillStyle = '#d3e5df'
  ctx.beginPath()
  ctx.moveTo(0, playH)
  for (let x = 0; x <= W; x += 26) {
    const hill = Math.sin((x + bgOffset * 1.4) * 0.015) * 18 + 30
    ctx.lineTo(x, playH - hill)
  }
  ctx.lineTo(W, playH)
  ctx.closePath()
  ctx.fill()

  const nextPipe = getNextPipe(pipes, WORLD.birdX)
  const leadBird = birds.find((b) => b.alive && b.network) ?? birds[0]
  if (leadBird && leadBird.alive && nextPipe) {
    ctx.save()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(leadBird.x, leadBird.y)
    ctx.lineTo(nextPipe.x, nextPipe.gapTop)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(15, 118, 110, 0.35)'
    ctx.beginPath()
    ctx.moveTo(leadBird.x, leadBird.y)
    ctx.lineTo(nextPipe.x, (nextPipe.gapTop + nextPipe.gapBottom) * 0.5)
    ctx.stroke()
    ctx.restore()
  }

  for (let i = 0; i < pipes.length; i++) {
    const p = pipes[i]
    drawPipe(ctx, p.x, 0, WORLD.pipeWidth, p.gapTop, true)
    drawPipe(ctx, p.x, p.gapBottom, WORLD.pipeWidth, playH - p.gapBottom, false)
  }

  ctx.fillStyle = '#334155'
  ctx.fillRect(0, playH, W, WORLD.groundH)
  ctx.fillStyle = '#0f766e'
  ctx.fillRect(0, playH, W, 6)
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 2
  for (let x = -bgOffset; x < W + 48; x += 24) {
    ctx.beginPath()
    ctx.moveTo(x, playH + 14)
    ctx.lineTo(x - 10, playH + 30)
    ctx.stroke()
  }

  let leaderIndex = -1
  let bestFit = -1
  for (let i = 0; i < birds.length; i++) {
    const b = birds[i]
    if (b.alive && b.fitness > bestFit) {
      bestFit = b.fitness
      leaderIndex = i
    }
  }

  for (let i = 0; i < birds.length; i++) {
    if (i === leaderIndex) continue
    if (birds[i].alive) {
      drawBird(ctx, birds[i], mode, false)
    }
  }
  if (leaderIndex >= 0 && birds[leaderIndex].alive) {
    drawBird(ctx, birds[leaderIndex], mode, true)
  }

  ctx.fillStyle = 'rgba(24, 34, 47, 0.72)'
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'left'
  const modeTag =
    mode === 'train'
      ? `TRAIN · GEN ${generation} · STEP ${tick}${stepCap ? '/' + stepCap : ''}`
      : mode === 'benchmark'
        ? `UNSEEN BENCHMARK · SEED #${benchmarkSeed} · STEP ${tick}`
        : `HUMAN VS CHAMPION AI · STEP ${tick}`
  ctx.fillText(modeTag, 14, 24)
}

export function drawBrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  net: Network | null,
): number {
  ctx.clearRect(0, 0, width, height)
  if (!net) return 0.5

  const spec = TOPOLOGIES[net.topologyId] ?? TOPOLOGIES.classic
  const layerCount = net.layerSizes.length
  const padX = 104
  const padRight = 68
  const usableW = width - padX - padRight

  const positions: { x: number; y: number }[][] = []
  for (let l = 0; l < layerCount; l++) {
    const count = net.layerSizes[l]
    const x = padX + (usableW * l) / (layerCount - 1)
    const col: { x: number; y: number }[] = []
    const topPad = 36
    const bottomPad = 34
    const usableH = height - topPad - bottomPad
    for (let i = 0; i < count; i++) {
      const y = count === 1 ? height / 2 : topPad + (usableH * i) / (count - 1)
      col.push({ x, y })
    }
    positions.push(col)
  }

  for (let l = 0; l < net.weights.length; l++) {
    const layerW = net.weights[l]
    for (let j = 0; j < layerW.length; j++) {
      for (let i = 0; i < layerW[j].length; i++) {
        const w = layerW[j][i]
        const from = positions[l][i]
        const to = positions[l + 1][j]
        const mag = Math.min(1, Math.abs(w) / 1.8)
        ctx.beginPath()
        ctx.moveTo(from.x, from.y)
        ctx.lineTo(to.x, to.y)
        ctx.lineWidth = 1 + mag * 3.4
        ctx.strokeStyle =
          w >= 0
            ? `rgba(13, 148, 136, ${0.25 + mag * 0.72})`
            : `rgba(225, 29, 72, ${0.25 + mag * 0.72})`
        ctx.stroke()
      }
    }
  }

  for (let l = 0; l < layerCount; l++) {
    const acts = net.lastActivations[l] ?? []
    for (let i = 0; i < positions[l].length; i++) {
      const pt = positions[l][i]
      const val = acts[i] ?? 0
      const isOut = l === layerCount - 1
      const firing = isOut && val > 0.5

      ctx.beginPath()
      ctx.arc(pt.x, pt.y, isOut ? 15 : 12, 0, Math.PI * 2)
      if (firing) {
        ctx.fillStyle = '#f59e0b'
      } else {
        const intensity = Math.max(0, Math.min(1, (val + 1) * 0.5))
        ctx.fillStyle = `rgba(15, 118, 110, ${0.12 + intensity * 0.45})`
      }
      ctx.fill()
      ctx.lineWidth = firing ? 2.5 : 1.5
      ctx.strokeStyle = firing ? '#b45309' : '#18222f'
      ctx.stroke()

      ctx.fillStyle = firing ? '#ffffff' : '#18222f'
      ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(val.toFixed(2), pt.x, pt.y)

      if (l === 0 && spec.inputLabels[i]) {
        ctx.fillStyle = '#475569'
        ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, sans-serif'
        ctx.textAlign = 'right'
        ctx.fillText(spec.inputLabels[i], pt.x - 19, pt.y)
      } else if (isOut && spec.outputLabels[i]) {
        ctx.fillStyle = '#18222f'
        ctx.font = '700 10.5px -apple-system, BlinkMacSystemFont, sans-serif'
        ctx.textAlign = 'left'
        ctx.fillText(val > 0.5 ? '扇翅!' : '滑翔', pt.x + 19, pt.y)
      }
    }
  }

  return net.lastActivations[layerCount - 1]?.[0] ?? 0.5
}

export function drawChart(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  history: readonly GenerationRecord[],
): void {
  ctx.clearRect(0, 0, width, height)

  const padL = 40
  const padR = 14
  const padT = 14
  const padB = 22
  const plotW = width - padL - padR
  const plotH = height - padT - padB

  ctx.strokeStyle = '#e5dfd3'
  ctx.lineWidth = 1
  for (let i = 0; i <= 3; i++) {
    const y = padT + (plotH * i) / 3
    ctx.beginPath()
    ctx.moveTo(padL, y)
    ctx.lineTo(width - padR, y)
    ctx.stroke()
  }

  if (history.length === 0) {
    ctx.fillStyle = '#64748b'
    ctx.font = '500 12px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('完成第 1 代后显示最高分与中位数进化趋势', width / 2, height / 2 + 4)
    return
  }

  const maxVal = Math.max(
    200,
    ...history.map((h) => h.bestSteps),
    ...history.map((h) => h.medianFitness),
  )

  ctx.fillStyle = '#64748b'
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'right'
  ctx.fillText(String(Math.round(maxVal)), padL - 6, padT + 4)
  ctx.fillText(String(Math.round(maxVal / 2)), padL - 6, padT + plotH / 2 + 3)
  ctx.fillText('0', padL - 6, padT + plotH + 3)

  const toX = (idx: number) =>
    history.length === 1 ? padL + plotW * 0.5 : padL + (plotW * idx) / (history.length - 1)
  const toY = (val: number) => padT + plotH - (Math.min(val, maxVal) / maxVal) * plotH

  ctx.beginPath()
  history.forEach((h, idx) => {
    const x = toX(idx)
    const y = toY(h.medianFitness)
    if (idx === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.strokeStyle = '#0f766e'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.beginPath()
  history.forEach((h, idx) => {
    const x = toX(idx)
    const y = toY(h.bestSteps)
    if (idx === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.strokeStyle = '#d97706'
  ctx.lineWidth = 2.4
  ctx.stroke()

  const last = history[history.length - 1]
  const lx = toX(history.length - 1)
  ctx.fillStyle = '#d97706'
  ctx.beginPath()
  ctx.arc(lx, toY(last.bestSteps), 3.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#0f766e'
  ctx.beginPath()
  ctx.arc(lx, toY(last.medianFitness), 3.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#64748b'
  ctx.textAlign = 'left'
  ctx.fillText(`G${history[0].generation}`, padL, height - 6)
  ctx.textAlign = 'right'
  ctx.fillText(`G${last.generation}`, width - padR, height - 6)
}
