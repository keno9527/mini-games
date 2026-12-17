export type TopologyId = 'classic' | 'enhanced'

export interface TopologySpec {
  id: TopologyId
  name: string
  layers: readonly number[]
  useBias: boolean
  inputLabels: readonly string[]
  outputLabels: readonly string[]
}

export interface NetworkJSON {
  topologyId: TopologyId
  layerSizes: number[]
  useBias: boolean
  flatWeights: number[]
}

export interface GenerationRecord {
  generation: number
  bestFitness: number
  medianFitness: number
  bestSteps: number
  bestPipes: number
  medianPipes: number
}

export interface ChampionSnapshot {
  fitness: number
  steps: number
  pipes: number
  generation: number
  networkJSON: NetworkJSON
}

export interface GenomeEntry {
  network: Network
  fitness: number
  steps: number
  pipes: number
}

export interface NeuroevolutionOptions {
  topologyId?: TopologyId
  population?: number
  elitism?: number
  randomBehaviour?: number
  mutationRate?: number
  mutationRange?: number
  rng?: () => number
}

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1
  return function nextRandom(): number {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x))
}

function randomClamped(rng: () => number): number {
  return rng() * 2 - 1
}

export const TOPOLOGIES: Record<TopologyId, TopologySpec> = {
  classic: {
    id: 'classic',
    name: '经典极简 2→2→1',
    layers: [2, 2, 1],
    useBias: true,
    inputLabels: ['鸟高度 Y', '缺口中心 Y'],
    outputLabels: ['扇翅概率'],
  },
  enhanced: {
    id: 'enhanced',
    name: '增强感知 4→3→1',
    layers: [4, 3, 1],
    useBias: true,
    inputLabels: ['鸟高度 Y', '缺口高度差 ΔY', '管道距 ΔX', '垂直速度 Vy'],
    outputLabels: ['扇翅概率'],
  },
}

export function isTopologyId(value: unknown): value is TopologyId {
  return value === 'classic' || value === 'enhanced'
}

export class Network {
  topologyId: TopologyId
  layerSizes: number[]
  useBias: boolean
  weights: number[][][]
  biases: number[][]
  lastActivations: number[][]

  constructor(topologyId: TopologyId = 'classic', rng?: () => number) {
    const spec = TOPOLOGIES[topologyId] ?? TOPOLOGIES.classic
    this.topologyId = spec.id
    this.layerSizes = spec.layers.slice()
    this.useBias = spec.useBias
    this.weights = []
    this.biases = []
    this.lastActivations = this.layerSizes.map((n) => new Array<number>(n).fill(0))
    this.initWeights(rng ?? Math.random)
  }

  private initWeights(rng: () => number): void {
    this.weights = []
    this.biases = []
    for (let l = 1; l < this.layerSizes.length; l++) {
      const prevSize = this.layerSizes[l - 1]
      const currSize = this.layerSizes[l]
      const scale = 1 / Math.sqrt(prevSize)
      const layerW: number[][] = []
      const layerB: number[] = []
      for (let j = 0; j < currSize; j++) {
        const neuronW: number[] = []
        for (let i = 0; i < prevSize; i++) {
          neuronW.push(randomClamped(rng) * scale)
        }
        layerW.push(neuronW)
        layerB.push(this.useBias ? randomClamped(rng) * 0.25 : 0)
      }
      this.weights.push(layerW)
      this.biases.push(layerB)
    }
  }

  compute(inputs: readonly number[]): number[] {
    let current = inputs.slice(0, this.layerSizes[0])
    this.lastActivations[0] = current.slice()

    for (let l = 0; l < this.weights.length; l++) {
      const isOutputLayer = l === this.weights.length - 1
      const layerW = this.weights[l]
      const layerB = this.biases[l]
      const next = new Array<number>(layerW.length)
      for (let j = 0; j < layerW.length; j++) {
        let sum = this.useBias ? layerB[j] : 0
        const wRow = layerW[j]
        for (let i = 0; i < wRow.length; i++) {
          sum += current[i] * wRow[i]
        }
        next[j] = isOutputLayer ? sigmoid(sum) : Math.tanh(sum)
      }
      current = next
      this.lastActivations[l + 1] = current.slice()
    }
    return current
  }

  getFlatWeights(): number[] {
    const flat: number[] = []
    for (let l = 0; l < this.weights.length; l++) {
      for (let j = 0; j < this.weights[l].length; j++) {
        for (let i = 0; i < this.weights[l][j].length; i++) {
          flat.push(this.weights[l][j][i])
        }
        if (this.useBias) {
          flat.push(this.biases[l][j])
        }
      }
    }
    return flat
  }

  setFlatWeights(flat: readonly number[]): void {
    let idx = 0
    for (let l = 0; l < this.weights.length; l++) {
      for (let j = 0; j < this.weights[l].length; j++) {
        for (let i = 0; i < this.weights[l][j].length; i++) {
          if (idx < flat.length && Number.isFinite(flat[idx])) {
            this.weights[l][j][i] = flat[idx]
          }
          idx++
        }
        if (this.useBias) {
          if (idx < flat.length && Number.isFinite(flat[idx])) {
            this.biases[l][j] = flat[idx]
          }
          idx++
        }
      }
    }
  }

  toJSON(): NetworkJSON {
    return {
      topologyId: this.topologyId,
      layerSizes: this.layerSizes.slice(),
      useBias: this.useBias,
      flatWeights: this.getFlatWeights(),
    }
  }

  static fromJSON(data: Partial<NetworkJSON> | null | undefined): Network {
    const topologyId: TopologyId = isTopologyId(data?.topologyId) ? data.topologyId : 'classic'
    const net = new Network(topologyId)
    if (Array.isArray(data?.flatWeights)) {
      net.setFlatWeights(data.flatWeights)
    }
    return net
  }

  clone(): Network {
    return Network.fromJSON(this.toJSON())
  }
}

export class Neuroevolution {
  topologyId: TopologyId
  population: number
  elitism: number
  randomBehaviour: number
  mutationRate: number
  mutationRange: number
  rng: () => number

  generation: number
  currentGenomes: GenomeEntry[]
  history: GenerationRecord[]
  champion: ChampionSnapshot | null
  gen1Baseline: ChampionSnapshot | null

  constructor(options: NeuroevolutionOptions = {}) {
    this.topologyId = options.topologyId ?? 'classic'
    this.population = options.population ?? 50
    this.elitism = options.elitism ?? 0.2
    this.randomBehaviour = options.randomBehaviour ?? 0.2
    this.mutationRate = options.mutationRate ?? 0.15
    this.mutationRange = options.mutationRange ?? 0.65
    this.rng = options.rng ?? Math.random

    this.generation = 0
    this.currentGenomes = []
    this.history = []
    this.champion = null
    this.gen1Baseline = null
  }

  nextGeneration(): Network[] {
    const nextNetworks: Network[] = []

    if (this.generation === 0 || this.currentGenomes.length === 0) {
      for (let i = 0; i < this.population; i++) {
        nextNetworks.push(new Network(this.topologyId, this.rng))
      }
    } else {
      const sorted = this.currentGenomes.slice().sort((a, b) => b.fitness - a.fitness)
      const fitnesses = sorted.map((g) => g.fitness)
      const pipesArr = sorted.map((g) => g.pipes).sort((a, b) => b - a)
      const mid = Math.floor(sorted.length / 2)
      const medianFitness =
        sorted.length % 2 === 1 ? fitnesses[mid] : (fitnesses[mid - 1] + fitnesses[mid]) / 2
      const medianPipes =
        pipesArr.length % 2 === 1 ? pipesArr[mid] : (pipesArr[mid - 1] + pipesArr[mid]) / 2

      const top = sorted[0]
      this.history.push({
        generation: this.generation,
        bestFitness: top.fitness,
        medianFitness,
        bestSteps: top.steps,
        bestPipes: top.pipes,
        medianPipes,
      })

      if (this.generation === 1 && !this.gen1Baseline) {
        const baselineIdx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.5))
        const baseline = sorted[baselineIdx]
        this.gen1Baseline = {
          fitness: baseline.fitness,
          steps: baseline.steps,
          pipes: baseline.pipes,
          generation: 1,
          networkJSON: baseline.network.toJSON(),
        }
      }

      if (!this.champion || top.fitness > this.champion.fitness) {
        this.champion = {
          fitness: top.fitness,
          steps: top.steps,
          pipes: top.pipes,
          generation: this.generation,
          networkJSON: top.network.toJSON(),
        }
      }

      const eliteCount = Math.max(1, Math.round(this.elitism * this.population))
      for (let i = 0; i < eliteCount && i < sorted.length; i++) {
        nextNetworks.push(sorted[i].network.clone())
      }

      if (this.champion && nextNetworks.length < this.population) {
        if (sorted[0].fitness < this.champion.fitness) {
          nextNetworks.push(Network.fromJSON(this.champion.networkJSON))
        }
      }

      const randomCount = Math.round(this.randomBehaviour * this.population)
      for (let i = 0; i < randomCount && nextNetworks.length < this.population; i++) {
        nextNetworks.push(new Network(this.topologyId, this.rng))
      }

      const parentPoolSize = Math.max(2, Math.min(sorted.length, Math.max(eliteCount, 6)))
      let p1Idx = 0
      let p2Idx = 1
      while (nextNetworks.length < this.population) {
        const parentA = sorted[p1Idx % parentPoolSize].network
        const parentB = sorted[p2Idx % parentPoolSize].network
        nextNetworks.push(this.breed(parentA, parentB))
        p2Idx++
        if (p2Idx >= parentPoolSize) {
          p1Idx = (p1Idx + 1) % parentPoolSize
          p2Idx = p1Idx + 1
          if (p2Idx >= parentPoolSize) {
            p2Idx = 0
          }
        }
      }
    }

    this.generation += 1
    this.currentGenomes = []
    return nextNetworks
  }

  private breed(netA: Network, netB: Network): Network {
    const weightsA = netA.getFlatWeights()
    const weightsB = netB.getFlatWeights()
    const childWeights = new Array<number>(weightsA.length)

    for (let i = 0; i < weightsA.length; i++) {
      let w = this.rng() < 0.5 ? weightsA[i] : weightsB[i]
      if (this.rng() < this.mutationRate) {
        w += (this.rng() * 2 - 1) * this.mutationRange
      }
      childWeights[i] = w
    }

    const child = new Network(this.topologyId, this.rng)
    child.setFlatWeights(childWeights)
    return child
  }

  recordGenome(network: Network, fitness: number, steps: number, pipes: number): void {
    this.currentGenomes.push({ network, fitness, steps, pipes })
  }
}
