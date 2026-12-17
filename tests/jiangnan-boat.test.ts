import test from 'node:test'
import assert from 'node:assert/strict'

import { getCatalogGame } from '../src/features/games/data.ts'
import { INK_STYLES } from '../src/games/jiangnan-boat/poems.ts'
import {
  createInitialSimState,
  cycleNextLandmark,
  getFlowMultiplier,
  stepSimulation,
  toggleBoatWalkMode,
  triggerJump,
  triggerTrick,
  type InputState,
} from '../src/games/jiangnan-boat/simulation.ts'
import { LAND_ELEVATION, LANDMARKS, SEALS, buildGuideOrbPath } from '../src/games/jiangnan-boat/worldData.ts'

const IDLE_INPUT: InputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
}

test('jiangnan-boat is registered in the game catalog with poetry & 3D metadata', () => {
  const game = getCatalogGame('jiangnan-boat')
  assert.ok(game)
  assert.equal(game.name, '烟雨行舟')
  assert.ok(game.tags.includes('3D'))
  assert.ok(game.tags.includes('诗词'))
  assert.equal(INK_STYLES.length, 3)
  assert.equal(LANDMARKS.length, 6)
  assert.equal(SEALS.length, 18)
})

test('boat accelerates north down the grand canal and collects guide orbs', () => {
  const sim = createInitialSimState()
  const startZ = sim.z
  let orbsCollected = 0

  for (let i = 0; i < 80; i++) {
    const events = stepSimulation(sim, { ...IDLE_INPUT, forward: true }, 0.04)
    for (const ev of events) {
      if (ev.type === 'orb') orbsCollected += 1
    }
  }

  assert.ok(sim.z < startZ - 20, 'boat should row north (-Z) down the canal')
  assert.ok(sim.speed > 10, 'boat should maintain strong rowing momentum')
  assert.ok(orbsCollected > 0, 'boat should collect glowing guide orbs along the canal')
  assert.ok(sim.score > 0, 'collecting orbs should increase score')
  assert.ok(sim.flowMeter > 0, 'collecting orbs should charge the poetic flow meter')
})

test('triple-tap Space activates glide and mid-air E lands a scored poetic trick', () => {
  const sim = createInitialSimState()
  // First jump
  triggerJump(sim)
  assert.equal(sim.grounded, false)
  stepSimulation(sim, IDLE_INPUT, 0.04)

  // Second boost + third tap glide
  triggerJump(sim)
  stepSimulation(sim, IDLE_INPUT, 0.04)
  const glideEvents = triggerJump(sim)
  assert.equal(sim.gliding, true)
  assert.ok(glideEvents.some((e) => e.type === 'context_verse' && e.kind === 'glide'))

  // Perform mid-air trick and advance until it completes
  triggerTrick(sim)
  assert.ok(sim.activeTrick !== null)
  let trickAwarded = false
  for (let i = 0; i < 30; i++) {
    const events = stepSimulation(sim, IDLE_INPUT, 0.04)
    if (events.some((e) => e.type === 'trick')) {
      trickAwarded = true
      break
    }
  }
  assert.equal(trickAwarded, true)
  assert.ok(sim.score >= 120)
  assert.equal(getFlowMultiplier(80), 3)
})

test('pressing F disembarks onto land pier, allows wall-climbing onto roofs, and re-embarks', () => {
  const sim = createInitialSimState()
  // Move near NW pier
  sim.x = -10
  sim.z = -36

  const disembark = toggleBoatWalkMode(sim)
  assert.equal(disembark.changed, true)
  assert.equal(sim.mode, 'walk')
  assert.ok(sim.y >= LAND_ELEVATION - 0.01)

  // Approach a solid house wall and jump+hold W to wall-climb
  sim.x = -39.5
  sim.z = -24
  sim.yaw = -Math.PI * 0.5 // facing -X toward nw-house-1 (x=-46, width=11 -> east wall at x=-40.5)
  triggerJump(sim)
  let climbed = false
  for (let i = 0; i < 20; i++) {
    stepSimulation(sim, { ...IDLE_INPUT, forward: true }, 0.04)
    if (sim.climbing) climbed = true
  }
  assert.equal(climbed, true, 'holding W in mid-air against a whitewashed wall should wall-climb')

  // Return to boat mode
  const embark = toggleBoatWalkMode(sim)
  assert.equal(embark.changed, true)
  assert.equal(sim.mode, 'boat')
  assert.equal(sim.y, 0)
})

test('collecting all 3 vermilion seals of a landmark completes its poem with bonus points', () => {
  const sim = createInitialSimState()
  const bridgeSeals = SEALS.filter((s) => s.landmarkId === 'chuihong-bridge')
  assert.equal(bridgeSeals.length, 3)

  let poemCompleted = false
  for (const seal of bridgeSeals) {
    sim.x = seal.x
    sim.y = seal.y - 0.8
    sim.z = seal.z
    sim.grounded = seal.y <= 2.2
    const events = stepSimulation(sim, IDLE_INPUT, 0.02)
    if (events.some((e) => e.type === 'poem_complete')) {
      poemCompleted = true
    }
  }

  assert.equal(poemCompleted, true)
  assert.ok(sim.completedPoems.has('chuihong-bridge'))
  assert.ok(sim.score >= 950)
})

test('cycling landmarks updates active destination and generates fresh guide orbs', () => {
  const sim = createInitialSimState()
  const initialId = sim.activeLandmarkId
  const next = cycleNextLandmark(sim)
  assert.notEqual(next.id, initialId)
  assert.equal(sim.activeLandmarkId, next.id)
  const path = buildGuideOrbPath(0, 66, next)
  assert.ok(path.length > 0)
})
