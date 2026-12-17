import { BOAT_TRICKS, WALK_TRICKS, type TrickMove } from './poems.ts'
import {
  BUILDINGS,
  LAND_ELEVATION,
  LANDMARKS,
  NPCS,
  PIERS,
  SEALS,
  SPAWN_STATE,
  WORLD_RADIUS,
  buildGuideOrbPath,
  getBridgeDeckHeightAt,
  getBuildingRoofHeightAt,
  getLandIslandAt,
  getPaintedBoatDeckAt,
  type LandmarkDef,
} from './worldData.ts'

export type ControlMode = 'boat' | 'walk'

export interface InputState {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
  sprint: boolean
}

export interface GuideOrb {
  id: string
  x: number
  y: number
  z: number
  collected: boolean
}

export interface ActiveTrick {
  move: TrickMove
  elapsed: number
  duration: number
  countInAir: number
}

export interface NpcBubble {
  npcId: string
  name: string
  text: string
  x: number
  y: number
  z: number
  ttl: number
}

export type SimEvent =
  | { type: 'orb'; points: number; comboStep: number }
  | { type: 'trick'; moveName: string; points: number; multiplier: number; countInAir: number }
  | { type: 'seal'; sealId: string; landmarkId: string; hint: string; points: number; collectedForLandmark: number }
  | { type: 'poem_complete'; landmark: LandmarkDef; bonus: number }
  | { type: 'arrive'; landmark: LandmarkDef }
  | { type: 'context_verse'; kind: 'bridge' | 'speed' | 'trick' | 'glide' | 'disembark' | 'rooftop' | 'lotus' | 'teahouse' | 'tavern' }
  | { type: 'splash'; intensity: number }
  | { type: 'mode_change'; mode: ControlMode }

export interface JiangnanSimState {
  mode: ControlMode
  // Active controlled position & velocity
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  yaw: number
  speed: number
  grounded: boolean
  climbing: boolean
  roll: number
  pitch: number

  // Parked boat location (follows player in 'boat' mode; stays moored in 'walk' mode)
  boatX: number
  boatY: number
  boatZ: number
  boatYaw: number

  // Jump / Triple-tap Glide (御风凌空)
  airJumpsUsed: number
  gliding: boolean
  glideTimer: number
  lastSpaceTime: number
  spaceTapStreak: number

  // Aerial trick state
  activeTrick: ActiveTrick | null
  airTrickCount: number
  celebrationTimer: number

  // Scoring & Poetic Flow meter (雅兴值 0..100, decays over time)
  score: number
  flowMeter: number
  comboStep: number
  distanceTraveled: number

  // Exploration progress
  activeLandmarkId: string
  visitedLandmarks: Set<string>
  collectedSeals: Set<string>
  completedPoems: Set<string>
  guideOrbs: GuideOrb[]

  // Contextual verse cooldown tracking
  time: number
  lastBridgeId: string | null
  lastContextTriggerAt: Record<string, number>
  activeNpcBubble: NpcBubble | null
}

const GRAVITY = 24.5
const GLIDE_GRAVITY = 5.4
const BOAT_MAX_SPEED = 24
const BOAT_ACCEL = 23
const BOAT_DRAG = 1.65
const WALK_SPEED = 8.8
const WALK_RUN_SPEED = 13.5

export function createInitialSimState(): JiangnanSimState {
  const firstLandmark = LANDMARKS[0]
  const orbs = buildGuideOrbPath(SPAWN_STATE.x, SPAWN_STATE.z, firstLandmark).map((p, idx) => ({
    id: `orb-${firstLandmark.id}-${idx}`,
    ...p,
    collected: false,
  }))
  return {
    mode: 'boat',
    x: SPAWN_STATE.x,
    y: SPAWN_STATE.y,
    z: SPAWN_STATE.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: SPAWN_STATE.yaw,
    speed: 0,
    grounded: true,
    climbing: false,
    roll: 0,
    pitch: 0,
    boatX: SPAWN_STATE.x,
    boatY: SPAWN_STATE.y,
    boatZ: SPAWN_STATE.z,
    boatYaw: SPAWN_STATE.yaw,
    airJumpsUsed: 0,
    gliding: false,
    glideTimer: 0,
    lastSpaceTime: -10,
    spaceTapStreak: 0,
    activeTrick: null,
    airTrickCount: 0,
    celebrationTimer: 0,
    score: 0,
    flowMeter: 0,
    comboStep: 0,
    distanceTraveled: 0,
    activeLandmarkId: firstLandmark.id,
    visitedLandmarks: new Set<string>(),
    collectedSeals: new Set<string>(),
    completedPoems: new Set<string>(),
    guideOrbs: orbs,
    time: 0,
    lastBridgeId: null,
    lastContextTriggerAt: {},
    activeNpcBubble: null,
  }
}

export function getFlowMultiplier(flowMeter: number): number {
  if (flowMeter >= 75) return 3
  if (flowMeter >= 38) return 2
  return 1
}

export function setTargetLandmark(state: JiangnanSimState, landmarkId: string): LandmarkDef | null {
  const lm = LANDMARKS.find((item) => item.id === landmarkId)
  if (!lm) return null
  state.activeLandmarkId = lm.id
  state.guideOrbs = buildGuideOrbPath(state.x, state.z, lm).map((p, idx) => ({
    id: `orb-${lm.id}-${idx}-${Math.round(state.time * 10)}`,
    ...p,
    collected: false,
  }))
  return lm
}

export function cycleNextLandmark(state: JiangnanSimState): LandmarkDef {
  const idx = LANDMARKS.findIndex((item) => item.id === state.activeLandmarkId)
  const next = LANDMARKS[(idx + 1) % LANDMARKS.length]
  setTargetLandmark(state, next.id)
  return next
}

/** Find the best pier or waterfront spot to disembark onto land, or embark back onto boat */
export function toggleBoatWalkMode(state: JiangnanSimState): { changed: boolean; events: SimEvent[] } {
  const events: SimEvent[] = []
  if (state.mode === 'boat') {
    // Find nearest land edge or pier within generous reach (26m)
    let targetX: number | null = null
    let targetZ: number | null = null
    let bestDist = 28

    for (const pier of PIERS) {
      const d = Math.hypot(pier.x - state.x, pier.z - state.z)
      if (d < bestDist) {
        bestDist = d
        // Step 2.4m inland from pier edge
        targetX = pier.x - pier.waterDirX * 2.4
        targetZ = pier.z - pier.waterDirZ * 2.4
      }
    }

    // Fallback: check if player is right beside any island edge or inside an island/painted boat
    if (targetX === null) {
      const boatDeck = getPaintedBoatDeckAt(state.x, state.z)
      if (boatDeck !== null) {
        targetX = state.x
        targetZ = state.z
      } else {
        const nearbyIsland = getLandIslandAt(state.x, state.z, 9)
        if (nearbyIsland) {
          targetX = Math.max(nearbyIsland.xMin + 1.8, Math.min(nearbyIsland.xMax - 1.8, state.x))
          targetZ = Math.max(nearbyIsland.zMin + 1.8, Math.min(nearbyIsland.zMax - 1.8, state.z))
        }
      }
    }

    // Even out on open water, allow graceful mooring to the closest pier so F always feels responsive!
    if (targetX === null || targetZ === null) {
      let closestPier = PIERS[0]
      let minD = Infinity
      for (const pier of PIERS) {
        const d = Math.hypot(pier.x - state.x, pier.z - state.z)
        if (d < minD) {
          minD = d
          closestPier = pier
        }
      }
      state.boatX = closestPier.x + closestPier.waterDirX * 2.6
      state.boatZ = closestPier.z + closestPier.waterDirZ * 2.6
      state.boatY = 0
      targetX = closestPier.x - closestPier.waterDirX * 2.2
      targetZ = closestPier.z - closestPier.waterDirZ * 2.2
    } else {
      state.boatX = state.x
      state.boatY = 0
      state.boatZ = state.z
    }
    state.boatYaw = state.yaw

    state.mode = 'walk'
    state.x = targetX
    state.z = targetZ
    state.y = getWalkGroundHeight(targetX, targetZ, LAND_ELEVATION + 1)
    state.vx = 0
    state.vy = 0
    state.vz = 0
    state.speed = 0
    state.grounded = true
    state.gliding = false
    state.climbing = false
    state.activeTrick = null
    state.roll = 0
    state.pitch = 0
    events.push({ type: 'mode_change', mode: 'walk' })
    maybePushContextVerse(state, 'disembark', events, 14)
    return { changed: true, events }
  }

  // Switching from Walk back to Boat
  state.mode = 'boat'
  const distToBoat = Math.hypot(state.boatX - state.x, state.boatZ - state.z)
  if (distToBoat > 24) {
    // Summon the Wupeng boat to the nearest canal edge beside the player
    let closestPier = PIERS[0]
    let minD = Infinity
    for (const pier of PIERS) {
      const d = Math.hypot(pier.x - state.x, pier.z - state.z)
      if (d < minD) {
        minD = d
        closestPier = pier
      }
    }
    state.boatX = closestPier.x + closestPier.waterDirX * 3.2
    state.boatZ = closestPier.z + closestPier.waterDirZ * 3.2
  }
  state.x = state.boatX
  state.y = 0
  state.z = state.boatZ
  state.vx = 0
  state.vy = 0
  state.vz = 0
  state.speed = 0
  state.grounded = true
  state.climbing = false
  state.gliding = false
  state.activeTrick = null
  events.push({ type: 'mode_change', mode: 'boat' })
  events.push({ type: 'splash', intensity: 0.55 })
  return { changed: true, events }
}

/** Trigger Space leap / triple-tap glide */
export function triggerJump(state: JiangnanSimState): SimEvent[] {
  const events: SimEvent[] = []
  const now = state.time
  if (now - state.lastSpaceTime < 0.42) {
    state.spaceTapStreak += 1
  } else {
    state.spaceTapStreak = 1
  }
  state.lastSpaceTime = now

  if (state.grounded || state.climbing) {
    state.vy = state.mode === 'boat' ? 12.6 : 10.8
    state.grounded = false
    state.climbing = false
    state.airJumpsUsed = 1
    state.airTrickCount = 0
    if (state.mode === 'boat') {
      events.push({ type: 'splash', intensity: 0.9 })
    }
    return events
  }

  // Second tap in mid-air: extra boost
  if (state.airJumpsUsed === 1) {
    state.vy = Math.max(state.vy + 7.5, 11.2)
    state.airJumpsUsed = 2
    if (state.mode === 'boat') {
      events.push({ type: 'splash', intensity: 0.65 })
    }
    return events
  }

  // Third tap in mid-air: 轻舟御风 / 踏云滑翔 (glide!)
  if (state.airJumpsUsed >= 2 && !state.gliding) {
    state.vy = Math.max(state.vy, 7.6)
    state.gliding = true
    state.glideTimer = 3.2
    state.airJumpsUsed = 3
    maybePushContextVerse(state, 'glide', events, 14)
  }
  return events
}

/** Trigger E mid-air poetic trick */
export function triggerTrick(state: JiangnanSimState): SimEvent[] {
  const events: SimEvent[] = []
  if (state.grounded && !state.climbing) return events
  if (state.activeTrick && state.activeTrick.elapsed < state.activeTrick.duration * 0.65) {
    return events
  }

  const list = state.mode === 'boat' ? BOAT_TRICKS : WALK_TRICKS
  const move = list[state.airTrickCount % list.length]
  state.airTrickCount += 1
  state.activeTrick = {
    move,
    elapsed: 0,
    duration: 0.68,
    countInAir: state.airTrickCount,
  }
  // Small upward hang-time boost so flips feel joyful and forgiving
  state.vy = Math.max(state.vy, 3.8)
  return events
}

function maybePushContextVerse(
  state: JiangnanSimState,
  kind: 'bridge' | 'speed' | 'trick' | 'glide' | 'disembark' | 'rooftop' | 'lotus' | 'teahouse' | 'tavern',
  events: SimEvent[],
  cooldownSec: number,
): void {
  const last = state.lastContextTriggerAt[kind] ?? -999
  if (state.time - last >= cooldownSec) {
    state.lastContextTriggerAt[kind] = state.time
    events.push({ type: 'context_verse', kind })
  }
}

/** Determine walkable support surface height at (x, z) given current feet height currentY */
export function getWalkGroundHeight(x: number, z: number, currentY: number): number {
  let groundY = 0
  const island = getLandIslandAt(x, z, 0.25)
  if (island) {
    groundY = Math.max(groundY, island.yTop)
  }
  const bridge = getBridgeDeckHeightAt(x, z, 0.35)
  if (bridge && currentY >= bridge.y - 1.8) {
    groundY = Math.max(groundY, bridge.y)
  }
  const paintedBoat = getPaintedBoatDeckAt(x, z)
  if (paintedBoat !== null && currentY >= paintedBoat - 1.6) {
    groundY = Math.max(groundY, paintedBoat)
  }
  // Check building roofs when player is near or above wall height
  for (const b of BUILDINGS) {
    const halfW = b.width * 0.5 + 0.35
    const halfD = b.depth * 0.5 + 0.35
    if (Math.abs(x - b.x) <= halfW && Math.abs(z - b.z) <= halfD) {
      const roofY = getBuildingRoofHeightAt(b, x, z)
      if (currentY >= LAND_ELEVATION + b.wallHeight - 0.9) {
        groundY = Math.max(groundY, roofY)
      }
    }
  }
  return groundY
}

/** Check if a horizontal point collides with a solid building wall at height y */
function resolveBuildingCollisions(
  x: number,
  z: number,
  y: number,
  radius: number,
): { x: number; z: number; hitWall: boolean; wallTopY: number } {
  let outX = x
  let outZ = z
  let hitWall = false
  let wallTopY = 0

  for (const b of BUILDINGS) {
    const topY = LAND_ELEVATION + b.wallHeight
    // Above the eaves -> standing/flying over roof, no wall block
    if (y >= topY - 0.55) continue

    const halfW = b.width * 0.5 + radius
    const halfD = b.depth * 0.5 + radius
    const dx = outX - b.x
    const dz = outZ - b.z

    if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
      // Open-interior buildings (听雨茶楼 & 杏花酒肆) allow walking cleanly inside the ground floor!
      if (b.openInterior && y < topY - 1.2) {
        continue
      }
      hitWall = true
      wallTopY = Math.max(wallTopY, topY)
      const overlapX = halfW - Math.abs(dx)
      const overlapZ = halfD - Math.abs(dz)
      if (overlapX < overlapZ) {
        outX += dx >= 0 ? overlapX : -overlapX
      } else {
        outZ += dz >= 0 ? overlapZ : -overlapZ
      }
    }
  }
  return { x: outX, z: outZ, hitWall, wallTopY }
}

/** Advance simulation by dt seconds (pure, deterministic) */
export function stepSimulation(state: JiangnanSimState, input: InputState, rawDt: number): SimEvent[] {
  const dt = Math.min(rawDt, 0.05)
  state.time += dt
  const events: SimEvent[] = []

  // Gradual poetic flow meter decay (just like Starry Nightrider's top-left meter)
  if (state.flowMeter > 0) {
    const decay = state.grounded ? 4.8 : 1.5
    state.flowMeter = Math.max(0, state.flowMeter - decay * dt)
    if (state.flowMeter === 0) {
      state.comboStep = 0
    }
  }

  if (state.celebrationTimer > 0) {
    state.celebrationTimer = Math.max(0, state.celebrationTimer - dt)
  }

  if (state.activeNpcBubble) {
    state.activeNpcBubble.ttl -= dt
    if (state.activeNpcBubble.ttl <= 0) {
      state.activeNpcBubble = null
    }
  }

  const prevX = state.x
  const prevZ = state.z

  if (state.mode === 'boat') {
    stepBoatMovement(state, input, dt, events)
  } else {
    stepWalkMovement(state, input, dt, events)
  }

  // World circular ink-mist boundary soft redirect
  const distFromCenter = Math.hypot(state.x, state.z)
  if (distFromCenter > WORLD_RADIUS) {
    const scale = WORLD_RADIUS / distFromCenter
    state.x *= scale
    state.z *= scale
  }

  state.distanceTraveled += Math.hypot(state.x - prevX, state.z - prevZ)

  // Advance active aerial trick
  if (state.activeTrick) {
    state.activeTrick.elapsed += dt
    if (state.activeTrick.elapsed >= state.activeTrick.duration) {
      const trick = state.activeTrick
      const mult = getFlowMultiplier(state.flowMeter)
      const chainBonus = trick.countInAir > 1 ? 1.5 : 1
      const points = Math.round(trick.move.basePoints * mult * chainBonus)
      state.score += points
      state.flowMeter = Math.min(100, state.flowMeter + 24)
      state.comboStep += 1
      state.celebrationTimer = 1.15
      events.push({
        type: 'trick',
        moveName: trick.countInAir > 1 ? `连式 · ${trick.move.name}` : trick.move.name,
        points,
        multiplier: mult,
        countInAir: trick.countInAir,
      })
      maybePushContextVerse(state, 'trick', events, 11)
      state.activeTrick = null
    }
  }

  // Check guide orb collection
  const orbRadius = state.mode === 'boat' ? 3.5 : 2.6
  for (const orb of state.guideOrbs) {
    if (orb.collected) continue
    const d = Math.hypot(orb.x - state.x, orb.z - state.z)
    const dy = Math.abs(orb.y - (state.y + 1.1))
    if (d < orbRadius && dy < 3.6) {
      orb.collected = true
      const mult = getFlowMultiplier(state.flowMeter)
      const pts = 10 * mult
      state.score += pts
      state.flowMeter = Math.min(100, state.flowMeter + 12)
      state.comboStep += 1
      events.push({ type: 'orb', points: pts, comboStep: state.comboStep })
    }
  }

  // Check Vermilion Poetry Seal collection (18 seals across 6 landmarks)
  const sealRadius = state.mode === 'boat' ? 3.6 : 2.8
  for (const seal of SEALS) {
    if (state.collectedSeals.has(seal.id)) continue
    const d = Math.hypot(seal.x - state.x, seal.z - state.z)
    const dy = Math.abs(seal.y - (state.y + 1.2))
    if (d < sealRadius && dy < 3.4) {
      state.collectedSeals.add(seal.id)
      const pts = 150 * getFlowMultiplier(state.flowMeter)
      state.score += pts
      state.flowMeter = Math.min(100, state.flowMeter + 32)
      const collectedForLandmark = SEALS.filter(
        (s) => s.landmarkId === seal.landmarkId && state.collectedSeals.has(s.id),
      ).length
      events.push({
        type: 'seal',
        sealId: seal.id,
        landmarkId: seal.landmarkId,
        hint: seal.hint,
        points: pts,
        collectedForLandmark,
      })

      if (collectedForLandmark === 3 && !state.completedPoems.has(seal.landmarkId)) {
        state.completedPoems.add(seal.landmarkId)
        const lm = LANDMARKS.find((l) => l.id === seal.landmarkId)
        if (lm) {
          const bonus = 500
          state.score += bonus
          state.flowMeter = 100
          events.push({ type: 'poem_complete', landmark: lm, bonus })
        }
      }
    }
  }

  // Check Landmark arrivals & contextual poetry zones
  for (const lm of LANDMARKS) {
    const dist = Math.hypot(lm.x - state.x, lm.z - state.z)
    if (dist < lm.arrivalRadius && !state.visitedLandmarks.has(lm.id)) {
      state.visitedLandmarks.add(lm.id)
      state.score += 100
      events.push({ type: 'arrive', landmark: lm })
    }
  }

  // Passing under or over a stone arch bridge
  const underBridge = getBridgeDeckHeightAt(state.x, state.z, 0.5)
  if (underBridge) {
    if (state.lastBridgeId !== underBridge.bridge.id) {
      state.lastBridgeId = underBridge.bridge.id
      maybePushContextVerse(state, 'bridge', events, 14)
    }
  } else {
    state.lastBridgeId = null
  }

  // Entering West Lotus Pond
  if (Math.hypot(state.x + 82, state.z) < 26) {
    maybePushContextVerse(state, 'lotus', events, 22)
  }
  // Stepping inside Teahouse or Tavern
  if (state.mode === 'walk') {
    if (Math.abs(state.x + 24) < 6.5 && Math.abs(state.z + 26) < 5.5 && state.y < LAND_ELEVATION + 3) {
      maybePushContextVerse(state, 'teahouse', events, 24)
    }
    if (Math.abs(state.x - 26) < 6.5 && Math.abs(state.z - 26) < 5.5 && state.y < LAND_ELEVATION + 3) {
      maybePushContextVerse(state, 'tavern', events, 24)
    }
    if (state.grounded && state.y > LAND_ELEVATION + 4.4) {
      maybePushContextVerse(state, 'rooftop', events, 20)
    }
  }

  // Reactive NPC speech bubbles
  updateNpcReactions(state)

  return events
}

function stepBoatMovement(
  state: JiangnanSimState,
  input: InputState,
  dt: number,
  events: SimEvent[],
): void {
  // Steering: smooth yaw turn with boat lean (roll)
  const turnInput = (input.left ? 1 : 0) - (input.right ? 1 : 0)
  const turnRate = 1.95 + Math.min(0.6, state.speed * 0.025)
  state.yaw += turnInput * turnRate * dt

  const fwdX = Math.sin(state.yaw)
  const fwdZ = Math.cos(state.yaw)

  // Acceleration / braking / coasting momentum
  if (input.forward) {
    state.vx += fwdX * BOAT_ACCEL * dt
    state.vz += fwdZ * BOAT_ACCEL * dt
  } else if (input.backward) {
    state.vx -= fwdX * BOAT_ACCEL * 0.62 * dt
    state.vz -= fwdZ * BOAT_ACCEL * 0.62 * dt
  }

  // Water drag & lateral keel alignment (reduces sideways drift smoothly)
  const drag = Math.exp(-BOAT_DRAG * dt)
  state.vx *= drag
  state.vz *= drag

  const forwardSpeed = state.vx * fwdX + state.vz * fwdZ
  const lateralX = state.vx - fwdX * forwardSpeed
  const lateralZ = state.vz - fwdZ * forwardSpeed
  const keelDamp = Math.exp(-4.2 * dt)
  state.vx = fwdX * forwardSpeed + lateralX * keelDamp
  state.vz = fwdZ * forwardSpeed + lateralZ * keelDamp

  const horizSpeed = Math.hypot(state.vx, state.vz)
  if (horizSpeed > BOAT_MAX_SPEED) {
    const s = BOAT_MAX_SPEED / horizSpeed
    state.vx *= s
    state.vz *= s
  }
  state.speed = Math.hypot(state.vx, state.vz)

  if (state.speed > 19.5 && state.grounded) {
    maybePushContextVerse(state, 'speed', events, 18)
  }

  // Move horizontally
  let nextX = state.x + state.vx * dt
  let nextZ = state.z + state.vz * dt

  // When on water (y < 1.15), gently deflect off land island embankments & painted boat hull
  if (state.y < LAND_ELEVATION - 0.1) {
    const island = getLandIslandAt(nextX, nextZ, 2.0)
    if (island) {
      const cx = (island.xMin + island.xMax) * 0.5
      const cz = (island.zMin + island.zMax) * 0.5
      const halfW = (island.xMax - island.xMin) * 0.5 + 2.0
      const halfD = (island.zMax - island.zMin) * 0.5 + 2.0
      const dx = nextX - cx
      const dz = nextZ - cz
      const penX = halfW - Math.abs(dx)
      const penZ = halfD - Math.abs(dz)
      if (penX < penZ) {
        nextX += dx >= 0 ? penX : -penX
        state.vx *= -0.2
      } else {
        nextZ += dz >= 0 ? penZ : -penZ
        state.vz *= -0.2
      }
    }

    // Soft deflection around the East Painted Boat hull at (86, 0)
    if (Math.abs(nextX - 86) < 13.4 && Math.abs(nextZ) < 6.2) {
      const dx = nextX - 86
      const dz = nextZ
      const penX = 13.4 - Math.abs(dx)
      const penZ = 6.2 - Math.abs(dz)
      if (penX < penZ) {
        nextX += dx >= 0 ? penX : -penX
        state.vx *= -0.15
      } else {
        nextZ += dz >= 0 ? penZ : -penZ
        state.vz *= -0.15
      }
    }
  } else {
    // Airborne over land -> deflect off building walls cleanly
    const col = resolveBuildingCollisions(nextX, nextZ, state.y, 1.8)
    nextX = col.x
    nextZ = col.z
  }

  state.x = nextX
  state.z = nextZ

  // Vertical physics (wave-leap, triple-tap glide, graceful water landing)
  if (!state.grounded || state.vy > 0 || state.y > 0.05) {
    if (state.gliding) {
      state.glideTimer -= dt
      state.vy -= GLIDE_GRAVITY * dt
      state.vy = Math.max(state.vy, -3.2)
      if (state.glideTimer <= 0) {
        state.gliding = false
      }
    } else {
      state.vy -= GRAVITY * dt
    }
    state.y += state.vy * dt

    // Allow bouncing/skimming over bridge decks or roofs if descending onto them, otherwise land on water (y = 0)
    let floorY = 0
    const bridge = getBridgeDeckHeightAt(state.x, state.z, 0.2)
    if (bridge && state.y >= bridge.y - 0.5 && state.vy <= 0) {
      floorY = bridge.y + 0.15
    }
    const island = getLandIslandAt(state.x, state.z, 0.2)
    if (island && state.y >= island.yTop - 0.3) {
      // Gentle skim bounce back toward water if boat lands briefly on quay
      floorY = island.yTop
    }

    if (state.y <= floorY) {
      const impact = Math.abs(state.vy)
      state.y = floorY
      state.vy = 0
      state.grounded = floorY === 0
      state.gliding = false
      state.airJumpsUsed = 0
      state.airTrickCount = 0
      if (floorY > 0) {
        // Gently hop off land/bridge deck so boat never gets stranded on land
        state.vy = 4.2
        state.grounded = false
      } else if (impact > 4) {
        events.push({ type: 'splash', intensity: Math.min(1.1, impact / 14) })
      }
    }
  } else {
    state.y = 0
  }

  // Smooth boat visual lean & pitch
  const targetRoll = -turnInput * Math.min(0.24, state.speed * 0.012 + 0.04)
  const targetPitch = state.grounded ? -Math.min(0.08, forwardSpeed * 0.003) : Math.max(-0.35, Math.min(0.35, state.vy * 0.025))
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 8)
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 8)

  // Keep parked boat synced
  state.boatX = state.x
  state.boatY = state.y
  state.boatZ = state.z
  state.boatYaw = state.yaw
}

function stepWalkMovement(
  state: JiangnanSimState,
  input: InputState,
  dt: number,
  events: SimEvent[],
): void {
  const turnInput = (input.left ? 1 : 0) - (input.right ? 1 : 0)
  state.yaw += turnInput * 2.55 * dt

  const fwdX = Math.sin(state.yaw)
  const fwdZ = Math.cos(state.yaw)
  const moveInput = (input.forward ? 1 : 0) - (input.backward ? 1 : 0)
  const maxSpd = input.sprint ? WALK_RUN_SPEED : WALK_SPEED

  // Instant stop on key release (just like Starry Nightrider's on-foot mode!)
  state.vx = fwdX * moveInput * maxSpd
  state.vz = fwdZ * moveInput * maxSpd
  state.speed = Math.hypot(state.vx, state.vz)

  const tryX = state.x + state.vx * dt
  const tryZ = state.z + state.vz * dt

  const col = resolveBuildingCollisions(tryX, tryZ, state.y, 0.72)

  // Wall-climbing parkour! Jumping/holding W against a building wall scales right up to the roof
  if (col.hitWall && input.forward && !state.grounded) {
    state.climbing = true
    state.vy = 8.4
    state.gliding = false
    state.airJumpsUsed = 1
  } else if (state.climbing && (!col.hitWall || !input.forward)) {
    state.climbing = false
    if (input.forward) {
      // Mantle hop cleanly onto the roof eaves
      state.vy = Math.max(state.vy, 6.2)
    }
  }

  state.x = col.x
  state.z = col.z

  // Prevent walking off into deep water unless jumping — or if splashing in, automatically summon boat!
  const supportY = getWalkGroundHeight(state.x, state.z, state.y)
  if (state.climbing) {
    state.y += state.vy * dt
    state.grounded = false
  } else {
    state.vy -= (state.gliding ? GLIDE_GRAVITY : GRAVITY) * dt
    if (state.gliding) {
      state.glideTimer -= dt
      state.vy = Math.max(state.vy, -3.0)
      if (state.glideTimer <= 0) state.gliding = false
    }
    state.y += state.vy * dt

    if (supportY > 0 && state.y <= supportY) {
      state.y = supportY
      state.vy = 0
      state.grounded = true
      state.gliding = false
      state.airJumpsUsed = 0
      state.airTrickCount = 0
    } else if (supportY === 0 && state.y <= 0.15) {
      // Splashed into the canal while on foot -> gracefully hop straight back into the Wupeng boat!
      state.mode = 'boat'
      state.y = 0
      state.vy = 0
      state.grounded = true
      state.gliding = false
      state.boatX = state.x
      state.boatZ = state.z
      state.boatY = 0
      state.boatYaw = state.yaw
      events.push({ type: 'mode_change', mode: 'boat' })
      events.push({ type: 'splash', intensity: 0.85 })
    } else {
      state.grounded = false
    }
  }

  state.roll *= 0.85
  state.pitch *= 0.85
}

function updateNpcReactions(state: JiangnanSimState): void {
  // Only refresh speech bubble if none is showing or player did an exciting trick nearby
  const triggerTrick = state.celebrationTimer > 0.9
  if (state.activeNpcBubble && !triggerTrick) return

  let nearestNpc = null
  let bestDist = 17
  for (const npc of NPCS) {
    const d = Math.hypot(npc.x - state.x, npc.z - state.z)
    if (d < bestDist) {
      bestDist = d
      nearestNpc = npc
    }
  }
  if (!nearestNpc) return

  const pool = triggerTrick
    ? nearestNpc.trickLines
    : state.speed > 14
      ? nearestNpc.fastLines
      : nearestNpc.idleLines
  const line = pool[Math.floor(state.time * 0.7) % pool.length]
  state.activeNpcBubble = {
    npcId: nearestNpc.id,
    name: nearestNpc.name,
    text: line,
    x: nearestNpc.x,
    y: nearestNpc.y + 2.6,
    z: nearestNpc.z,
    ttl: 4.5,
  }
}
