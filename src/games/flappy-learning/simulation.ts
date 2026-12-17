import type { Network, TopologyId } from './neuroevolution.ts'

export const WORLD = {
  width: 520,
  height: 520,
  groundH: 52,
  playH: 468,
  birdX: 112,
  birdR: 14,
  gravity: 0.34,
  flapImpulse: -6.1,
  maxVy: 10.5,
  pipeWidth: 62,
  pipeGap: 128,
  pipeSpeed: 3.0,
  spawnInterval: 92,
  gapMargin: 64,
} as const

export type BirdKind = 'ai' | 'gen1' | 'champ' | 'human'

export interface Bird {
  x: number
  y: number
  vy: number
  alive: boolean
  steps: number
  pipes: number
  alignBonus: number
  fitness: number
  flapped: boolean
  lastOutput: number
  network: Network | null
  kind: BirdKind
  label: string
  color: string
}

export interface Pipe {
  x: number
  gapTop: number
  gapBottom: number
  passedBy: Set<number>
}

export function createBird(opts: {
  network?: Network | null
  kind?: BirdKind
  label?: string
  color?: string
}): Bird {
  return {
    x: WORLD.birdX,
    y: WORLD.playH * 0.45,
    vy: 0,
    alive: true,
    steps: 0,
    pipes: 0,
    alignBonus: 0,
    fitness: 0,
    flapped: false,
    lastOutput: 0.5,
    network: opts.network ?? null,
    kind: opts.kind ?? 'ai',
    label: opts.label ?? '',
    color: opts.color ?? '#f59e0b',
  }
}

export function createPipe(x: number, rng: () => number): Pipe {
  const minTop = WORLD.gapMargin
  const maxTop = WORLD.playH - WORLD.pipeGap - WORLD.gapMargin
  const gapTop = minTop + rng() * (maxTop - minTop)
  return {
    x,
    gapTop,
    gapBottom: gapTop + WORLD.pipeGap,
    passedBy: new Set<number>(),
  }
}

export function getNextPipe(pipes: readonly Pipe[], birdX: number): Pipe {
  for (let i = 0; i < pipes.length; i++) {
    if (pipes[i].x + WORLD.pipeWidth > birdX - WORLD.birdR) {
      return pipes[i]
    }
  }
  return (
    pipes[0] ?? {
      x: WORLD.width,
      gapTop: WORLD.playH * 0.35,
      gapBottom: WORLD.playH * 0.35 + WORLD.pipeGap,
      passedBy: new Set<number>(),
    }
  )
}

export function buildNetworkInputs(bird: Bird, nextPipe: Pipe, topologyId: TopologyId): number[] {
  const gapCenter = (nextPipe.gapTop + nextPipe.gapBottom) * 0.5
  const yNorm = (bird.y / WORLD.playH) * 2 - 1
  const gapNorm = (gapCenter / WORLD.playH) * 2 - 1
  if (topologyId === 'enhanced') {
    return [
      yNorm,
      (bird.y - gapCenter) / (WORLD.playH * 0.5),
      Math.max(-1, Math.min(1, ((nextPipe.x - bird.x) / WORLD.width) * 2 - 1)),
      Math.max(-1, Math.min(1, bird.vy / WORLD.maxVy)),
    ]
  }
  return [yNorm, gapNorm]
}

export function hitsPipeOrBounds(bird: Bird, pipes: readonly Pipe[]): boolean {
  if (bird.y - WORLD.birdR <= 0 || bird.y + WORLD.birdR >= WORLD.playH) {
    return true
  }
  for (let i = 0; i < pipes.length; i++) {
    const p = pipes[i]
    if (bird.x + WORLD.birdR - 2 > p.x && bird.x - WORLD.birdR + 2 < p.x + WORLD.pipeWidth) {
      if (bird.y - WORLD.birdR + 2 < p.gapTop || bird.y + WORLD.birdR - 2 > p.gapBottom) {
        return true
      }
    }
  }
  return false
}

export interface StepWorldResult {
  aliveCount: number
  leadBird: Bird | null
  humanPassedPipe: boolean
  humanDied: boolean
}

export function stepWorld(
  birds: Bird[],
  pipes: Pipe[],
  tick: number,
  trackRng: () => number,
): StepWorldResult {
  if (tick % WORLD.spawnInterval === 0) {
    pipes.push(createPipe(WORLD.width + 20, trackRng))
  }

  for (let i = pipes.length - 1; i >= 0; i--) {
    pipes[i].x -= WORLD.pipeSpeed
    if (pipes[i].x + WORLD.pipeWidth < -20) {
      pipes.splice(i, 1)
    }
  }

  const nextPipe = getNextPipe(pipes, WORLD.birdX)
  const gapCenter = (nextPipe.gapTop + nextPipe.gapBottom) * 0.5
  let aliveCount = 0
  let leadBird: Bird | null = null
  let humanPassedPipe = false
  let humanDied = false

  for (let i = 0; i < birds.length; i++) {
    const b = birds[i]
    if (!b.alive) continue

    b.flapped = false
    if (b.network) {
      const inputs = buildNetworkInputs(b, nextPipe, b.network.topologyId)
      const out = b.network.compute(inputs)[0]
      b.lastOutput = out
      if (out > 0.5) {
        b.vy = WORLD.flapImpulse
        b.flapped = true
      }
    }

    b.vy = Math.min(WORLD.maxVy, b.vy + WORLD.gravity)
    b.y += b.vy
    b.steps += 1
    b.alignBonus += Math.max(0, 1 - Math.abs(b.y - gapCenter) / (WORLD.playH * 0.5)) * 0.6

    for (let j = 0; j < pipes.length; j++) {
      const p = pipes[j]
      if (!p.passedBy.has(i) && p.x + WORLD.pipeWidth < b.x - WORLD.birdR) {
        p.passedBy.add(i)
        b.pipes += 1
        if (b.kind === 'human') {
          humanPassedPipe = true
        }
      }
    }

    b.fitness = b.steps + b.alignBonus + b.pipes * 150

    if (hitsPipeOrBounds(b, pipes)) {
      b.alive = false
      if (b.kind === 'human') {
        humanDied = true
      }
    } else {
      aliveCount += 1
      if (!leadBird || b.fitness > leadBird.fitness) {
        leadBird = b
      }
    }
  }

  return { aliveCount, leadBird, humanPassedPipe, humanDied }
}
