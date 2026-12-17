import test from 'node:test'
import assert from 'node:assert/strict'
import { getCatalogGame } from '../src/features/games/data.ts'
import {
  Network,
  Neuroevolution,
  createSeededRandom,
  type TopologyId,
} from '../src/games/flappy-learning/neuroevolution.ts'
import {
  WORLD,
  createBird,
  createPipe,
  stepWorld,
} from '../src/games/flappy-learning/simulation.ts'

test('flappy-learning is registered as an embedded plaza game', () => {
  const game = getCatalogGame('flappy-learning')
  assert.ok(game)
  assert.equal(game.name, 'FlappyLearning 神经进化')
  assert.ok(game.tags.includes('AI'))
})

test('createSeededRandom is deterministic for the same seed', () => {
  const a = createSeededRandom(202612)
  const b = createSeededRandom(202612)
  for (let i = 0; i < 20; i++) {
    assert.equal(a(), b())
  }
})

test('Network JSON roundtrip and clone preserve exact outputs', () => {
  for (const topologyId of ['classic', 'enhanced'] as const) {
    const rng = createSeededRandom(77)
    const net = new Network(topologyId, rng)
    const inputs = topologyId === 'classic' ? [0.15, -0.3] : [0.15, -0.25, 0.4, -0.1]
    const expected = net.compute(inputs)

    const restored = Network.fromJSON(net.toJSON())
    const cloned = net.clone()

    assert.deepEqual(restored.compute(inputs), expected)
    assert.deepEqual(cloned.compute(inputs), expected)

    // Mutating clone does not alter original
    const mutated = cloned.getFlatWeights().map((w) => w + 1)
    cloned.setFlatWeights(mutated)
    assert.deepEqual(net.compute(inputs), expected)
  }
})

function evaluateTrack(networks: Network[], seed: number, stepCap: number) {
  const rng = createSeededRandom(seed)
  const pipes = [createPipe(WORLD.width - 90, rng)]
  const birds = networks.map((network) => createBird({ network, kind: 'ai' }))

  for (let tick = 1; tick <= stepCap; tick++) {
    const res = stepWorld(birds, pipes, tick, rng)
    if (res.aliveCount === 0) break
  }
  return birds
}

test('Neuroevolution evolves champion that outperforms gen1 baseline on unseen track', () => {
  const runTopology = (topologyId: TopologyId) => {
    const ne = new Neuroevolution({
      topologyId,
      population: 50,
      elitism: 0.2,
      randomBehaviour: 0.2,
      mutationRate: 0.15,
      mutationRange: 0.65,
      rng: createSeededRandom(1234),
    })

    for (let gen = 1; gen <= 10; gen++) {
      const nets = ne.nextGeneration()
      const birds = evaluateTrack(nets, 100 + gen, 1600)
      for (const b of birds) {
        ne.recordGenome(b.network!, b.fitness, b.steps, b.pipes)
      }
    }
    ne.nextGeneration()

    assert.ok(ne.gen1Baseline, `${topologyId} should record gen1Baseline`)
    assert.ok(ne.champion, `${topologyId} should record champion`)
    assert.equal(ne.history.length, 10)

    const unseenBirds = evaluateTrack(
      [Network.fromJSON(ne.gen1Baseline.networkJSON), Network.fromJSON(ne.champion.networkJSON)],
      99999,
      2000,
    )
    const [gen1Bird, champBird] = unseenBirds
    assert.ok(
      champBird.pipes >= 5 && champBird.fitness > gen1Bird.fitness,
      `${topologyId} champion should generalize on unseen track (champ pipes=${champBird.pipes}, gen1 pipes=${gen1Bird.pipes})`,
    )
  }

  runTopology('classic')
  runTopology('enhanced')
})
