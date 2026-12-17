import type {
  AlchemyEffect,
  AtmosphereId,
  HazardKind,
  MasterScroll,
  PlayStyle,
  ScrollHazard,
  TravelMode,
} from './scrolls.ts'

/** Span of each of the 4 scenic verses along one continuous scroll scene. */
export const SEG_SPAN = 1860
export const LEG_SPAN = SEG_SPAN
export const SHORE_PACE = 258
export const BOAT_PACE = 242
export const NUMERALS = '一二三四'

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

export interface WaterRipple {
  x: number
  depth: number
  age: number
  maxAge: number
  radius: number
  kind: 'wake' | 'touch' | 'rain' | 'splash'
}

export interface Egret {
  x: number
  y: number
  vx: number
  vy: number
  phase: number
  age: number
  maxAge: number
}

/** Calligraphic ink spark streaking from collected motif into its exact slot in the full 4-line poem HUD. */
export interface InkTrail {
  worldX: number
  altitude: number
  char: string
  leg: number
  slotIndex: number
  slotCount: number
  age: number
  maxAge: number
}

/** Brief, understated ink callout ("轻跃", "跃浪", "伏避", "清韵 ×2", "全句拾齐 +50"). */
export interface InkCallout {
  worldX: number
  altitude: number
  text: string
  accent: 'jade' | 'vermilion' | 'ink'
  age: number
  maxAge: number
}

export interface MissingGlyph {
  leg: number
  index: number
  char: string
}

export type JourneyPhase = 'walk' | 'repair' | 'refine' | 'complete'

export interface JourneyEvent {
  type:
    | 'glyph'
    | 'line_complete'
    | 'zone_enter'
    | 'scroll_end'
    | 'oar'
    | 'wind_start'
    | 'updraft'
    | 'dodge'
    | 'stumble'
    | 'streak_milestone'
    | 'contemplate'
    | 'mode_change'
  leg?: number
  index?: number
  mode?: TravelMode
  hazardKind?: HazardKind
  label?: string
  multiplier?: number
}

export interface JourneyState {
  scroll: MasterScroll
  atmosphere: AtmosphereId
  playStyle: PlayStyle
  phase: JourneyPhase
  /** Active scenic segment index (0..scroll.stops.length-1), derived seamlessly from continuous `x` */
  leg: number
  /** Continuous global world X across the entire 4-line scroll (0..totalSpan) */
  x: number
  speed: number
  facing: number
  stride: number
  oarPhase: number
  altitude: number
  verticalSpeed: number
  floating: boolean
  wasFloating: boolean
  ducking: boolean
  inUpdraft: boolean
  auto: boolean
  time: number
  idleTime: number
  contemplatedLeg: number
  cameraZoom: number
  jumpBuffer: number
  coyoteTimer: number
  stumbleTimer: number
  invulnTimer: number
  shakeTimer: number
  /** Pickup timestamp per [leg][charIndex] (-1 = not collected in field) */
  pickups: number[][]
  /** Whether each line earned the live full-pickup flourish & bonus */
  lineCleared: boolean[]
  /** Furthest scenic zone index entered so far (for subtle milepost lighting) */
  reachedLeg: number
  /** True after player clicked "折返画中寻诗" from end-of-scroll repair */
  retracing: boolean
  /** Hazard resolution state per [leg][hazardIndex] */
  hazardState: ('pending' | 'cleared' | 'hit')[][]
  /** Number of missed characters already repaired during end-of-scroll full-poem repair */
  repaired: number
  wrong: string
  /** Live poetic-eye alchemy preview state (`炼字推敲 · 词变景移`) */
  alchemyChar: string | null
  alchemyEffect: AlchemyEffect | null
  alchemyStartedAt: number
  refined: boolean
  streak: number
  maxStreak: number
  dodges: number
  stumbles: number
  bonusPoints: number
  lastOarSplash: number
  lastUpdraftChime: number
  ripples: WaterRipple[]
  egrets: Egret[]
  inkTrails: InkTrail[]
  callouts: InkCallout[]
}

export function totalSpan(scroll: MasterScroll): number {
  return scroll.stops.length * SEG_SPAN
}

export function segmentIndexAt(scroll: MasterScroll, wx: number): number {
  return clamp(Math.floor(wx / SEG_SPAN), 0, scroll.stops.length - 1)
}

/** Local shoreline/wave contour within one segment (C1-smooth 0 at both endpoints). */
export function contourY(mode: TravelMode, localX: number, time = 0): number {
  const t = clamp(localX / SEG_SPAN, 0, 1)
  const arch = Math.sin(Math.PI * t) ** 2
  if (mode === 'boat') {
    return -10 * arch + Math.sin(time * 2.1 + localX * 0.015) * 3.2
  }
  return arch * (26 + 20 * Math.sin(t * Math.PI * 3))
}

/** Continuous global contour height at any world X across the full scroll. */
export function contourAtWorld(scroll: MasterScroll, wx: number, time = 0): number {
  const seg = segmentIndexAt(scroll, wx)
  const lx = clamp(wx - seg * SEG_SPAN, 0, SEG_SPAN)
  return contourY(scroll.stops[seg].mode, lx, time)
}

/** Local glyph X within a segment (kept for compatibility & clarity). */
export function glyphX(index: number, length: number): number {
  if (length <= 1) return SEG_SPAN * 0.5
  return 240 + ((SEG_SPAN - 480) * index) / (length - 1)
}

/** Continuous global world X of a glyph in segment `leg`. */
export function glyphWorldX(leg: number, index: number, length: number): number {
  return leg * SEG_SPAN + glyphX(index, length)
}

/** Local hazard X within a segment. */
export function hazardX(hazard: ScrollHazard): number {
  return hazard.t * SEG_SPAN
}

/** Continuous global world X of a hazard in segment `leg`. */
export function hazardWorldX(leg: number, hazard: ScrollHazard): number {
  return leg * SEG_SPAN + hazardX(hazard)
}

export function streakMultiplier(streak: number): number {
  if (streak >= 8) return 3
  if (streak >= 4) return 2
  return 1
}

export function startJourney(
  scroll: MasterScroll,
  atmosphere?: AtmosphereId,
  playStyle: PlayStyle = 'challenge',
): JourneyState {
  return {
    scroll,
    atmosphere: atmosphere ?? scroll.defaultAtmosphere,
    playStyle,
    phase: 'walk',
    leg: 0,
    x: 0,
    speed: 0,
    facing: 1,
    stride: 0,
    oarPhase: 0,
    altitude: 0,
    verticalSpeed: 0,
    floating: false,
    wasFloating: false,
    ducking: false,
    inUpdraft: false,
    auto: false,
    time: 0,
    idleTime: 0,
    contemplatedLeg: -1,
    cameraZoom: 1,
    jumpBuffer: 0,
    coyoteTimer: 0,
    stumbleTimer: 0,
    invulnTimer: 0,
    shakeTimer: 0,
    pickups: scroll.stops.map((stop) => Array.from(stop.line, () => -1)),
    lineCleared: scroll.stops.map(() => false),
    reachedLeg: 0,
    retracing: false,
    hazardState: scroll.stops.map((stop) => stop.hazards.map(() => 'pending')),
    repaired: 0,
    wrong: '',
    alchemyChar: null,
    alchemyEffect: null,
    alchemyStartedAt: 0,
    refined: false,
    streak: 0,
    maxStreak: 0,
    dodges: 0,
    stumbles: 0,
    bonusPoints: 0,
    lastOarSplash: -10,
    lastUpdraftChime: -10,
    ripples: [],
    egrets: [],
    inkTrails: [],
    callouts: [],
  }
}

export function currentMode(run: JourneyState): TravelMode {
  return run.scroll.stops[run.leg].mode
}

export function totalProgress(run: JourneyState): number {
  return clamp(run.x / totalSpan(run.scroll), 0, 1)
}

export function worldX(run: JourneyState): number {
  return run.x
}

export function collectedCount(run: JourneyState): number {
  return run.pickups.reduce((sum, line) => sum + line.filter((t) => t >= 0).length, 0)
}

export function totalGlyphCount(run: JourneyState): number {
  return run.pickups.reduce((sum, line) => sum + line.length, 0)
}

/** All uncollected characters across the ENTIRE 4-line poem, excluding those already repaired. */
export function missingGlyphs(run: JourneyState): MissingGlyph[] {
  const all: MissingGlyph[] = []
  for (let leg = 0; leg < run.scroll.stops.length; leg++) {
    const chars = Array.from(run.scroll.stops[leg].line)
    for (let i = 0; i < chars.length; i++) {
      if (run.pickups[leg][i] < 0) {
        all.push({ leg, index: i, char: chars[i] })
      }
    }
  }
  return all.slice(run.repaired)
}

/** Check whether a character slot is revealed (either collected in field or repaired at scroll end). */
export function isGlyphRevealed(run: JourneyState, leg: number, index: number): boolean {
  if (run.pickups[leg][index] >= 0) return true
  if (run.repaired <= 0) return false
  let missRank = 0
  for (let l = 0; l < run.scroll.stops.length; l++) {
    for (let i = 0; i < run.pickups[l].length; i++) {
      if (run.pickups[l][i] < 0) {
        if (l === leg && i === index) return missRank < run.repaired
        missRank += 1
      }
    }
  }
  return false
}

export function computeScore(run: JourneyState): number {
  const completedSeals =
    run.phase === 'refine' || run.phase === 'complete'
      ? run.scroll.stops.length
      : run.reachedLeg
  const perfectLines = run.pickups.filter((line) => line.every((t) => t >= 0)).length
  const refineBonus = run.refined ? 80 : 0
  const flawless =
    run.playStyle === 'challenge' && run.phase === 'complete' && run.stumbles === 0 ? 100 : 0
  return (
    collectedCount(run) * 10 +
    completedSeals * 100 +
    perfectLines * 50 +
    run.bonusPoints +
    refineBonus +
    flawless
  )
}

export function requestLeap(run: JourneyState): void {
  if (run.phase !== 'walk') return
  run.jumpBuffer = 0.14
}

export function spawnWaterRipple(
  run: JourneyState,
  wx: number,
  depth: number,
  kind: WaterRipple['kind'] = 'touch',
): void {
  if (run.ripples.length >= 30) run.ripples.shift()
  run.ripples.push({
    x: wx,
    depth: clamp(depth, 0.06, 0.92),
    age: 0,
    maxAge: kind === 'touch' ? 1.85 : kind === 'splash' ? 1.2 : kind === 'rain' ? 0.95 : 1.35,
    radius: kind === 'touch' ? 66 : kind === 'splash' ? 58 : kind === 'rain' ? 28 : 44,
    kind,
  })
}

export function startleEgrets(run: JourneyState, wx: number, count = 2): void {
  for (let i = 0; i < count; i++) {
    if (run.egrets.length >= 8) run.egrets.shift()
    run.egrets.push({
      x: wx + (i - 0.5) * 32,
      y: 26 + i * 16,
      vx: 78 + i * 24,
      vy: 42 + i * 14,
      phase: i * 1.9,
      age: 0,
      maxAge: 5.5,
    })
  }
}

function pushCallout(
  run: JourneyState,
  text: string,
  accent: InkCallout['accent'] = 'jade',
  extraAlt = 88,
): void {
  if (run.callouts.length >= 6) run.callouts.shift()
  run.callouts.push({
    worldX: run.x,
    altitude: run.altitude + extraAlt,
    text,
    accent,
    age: 0,
    maxAge: 1.2,
  })
}

export interface StepInput {
  direction: number
  holdWind: boolean
  duck?: boolean
}

/** Fixed-substep continuous single-scene simulation across the entire 4-line scroll. */
export function advanceJourney(run: JourneyState, input: StepInput, dt: number): JourneyEvent[] {
  const events: JourneyEvent[] = []
  const wantDuck = Boolean(input.duck)

  for (let i = run.ripples.length - 1; i >= 0; i--) {
    run.ripples[i].age += dt
    if (run.ripples[i].age >= run.ripples[i].maxAge) run.ripples.splice(i, 1)
  }
  for (let i = run.egrets.length - 1; i >= 0; i--) {
    const bird = run.egrets[i]
    bird.age += dt
    bird.x += bird.vx * dt
    bird.y += bird.vy * dt + Math.sin(bird.age * 3.4 + bird.phase) * 14 * dt
    if (bird.age >= bird.maxAge) run.egrets.splice(i, 1)
  }
  for (let i = run.inkTrails.length - 1; i >= 0; i--) {
    run.inkTrails[i].age += dt
    if (run.inkTrails[i].age >= run.inkTrails[i].maxAge) run.inkTrails.splice(i, 1)
  }
  for (let i = run.callouts.length - 1; i >= 0; i--) {
    run.callouts[i].age += dt
    if (run.callouts[i].age >= run.callouts[i].maxAge) run.callouts.splice(i, 1)
  }

  if (run.shakeTimer > 0) run.shakeTimer = Math.max(0, run.shakeTimer - dt)
  if (run.invulnTimer > 0) run.invulnTimer = Math.max(0, run.invulnTimer - dt)
  if (run.stumbleTimer > 0) run.stumbleTimer = Math.max(0, run.stumbleTimer - dt)

  if (run.phase === 'refine') {
    run.time += dt
    run.cameraZoom += (0.89 - run.cameraZoom) * Math.min(1, dt * 2.2)
    return events
  }

  if (run.phase !== 'walk') return events

  run.time += dt
  if (input.direction) run.auto = false

  const maxSpan = totalSpan(run.scroll)
  const prevLeg = run.leg
  const prevMode = currentMode(run)
  const isBoat = prevMode === 'boat'
  const basePace = isBoat ? BOAT_PACE : SHORE_PACE
  const grounded = run.altitude <= 0 && run.verticalSpeed <= 0
  run.ducking = wantDuck && grounded && run.stumbleTimer <= 0

  const paceScale = run.stumbleTimer > 0 ? 0.55 : run.ducking ? 0.84 : 1.0
  const targetSpeed = (run.auto ? 1 : input.direction) * basePace * paceScale

  const accel = isBoat ? 580 : 1720
  const decel = isBoat ? 420 : 2100
  const deltaV = targetSpeed - run.speed
  const limit = Math.sign(deltaV) === Math.sign(targetSpeed) && targetSpeed !== 0 ? accel : decel
  run.speed += clamp(deltaV, -limit * dt, limit * dt)
  if (Math.abs(run.speed) < 1.2 && targetSpeed === 0) run.speed = 0
  if (run.speed) run.facing = Math.sign(run.speed)

  const prevX = run.x
  run.x = clamp(run.x + run.speed * dt, 0, maxSpan)
  const moved = Math.abs(run.x - prevX)

  // Seamless zone & shore↔boat transitions right inside the single scene (zero popup interrupts!)
  const newLeg = segmentIndexAt(run.scroll, run.x)
  if (newLeg !== prevLeg) {
    run.leg = newLeg
    const nextStop = run.scroll.stops[newLeg]
    if (newLeg > run.reachedLeg) {
      run.reachedLeg = newLeg
      pushCallout(run, `第${NUMERALS[newLeg]}景 · ${nextStop.name}`, 'vermilion', 102)
      events.push({
        type: 'zone_enter',
        leg: newLeg,
        mode: nextStop.mode,
        label: nextStop.name,
      })
    }
    if (nextStop.mode !== prevMode) {
      spawnWaterRipple(run, run.x, 0.22, 'splash')
      pushCallout(run, nextStop.mode === 'boat' ? '解缆登舟' : '泊舟登岸', 'jade', 76)
      events.push({ type: 'mode_change', leg: newLeg, mode: nextStop.mode })
    }
  }

  const activeMode = currentMode(run)
  const nowBoat = activeMode === 'boat'

  if (nowBoat) {
    run.oarPhase += moved / 24 + dt * 0.45
    if (moved > 0.25 && run.altitude <= 2 && run.time - run.lastOarSplash > 0.72) {
      run.lastOarSplash = run.time
      spawnWaterRipple(run, run.x - run.facing * 28, 0.24, 'wake')
      events.push({ type: 'oar' })
    }
  } else {
    run.stride += moved / (run.ducking ? 19.5 : 16.5)
  }

  // Coyote time + buffered jump execution
  if (grounded) run.coyoteTimer = 0.09
  else run.coyoteTimer = Math.max(0, run.coyoteTimer - dt)

  if (run.jumpBuffer > 0) {
    run.jumpBuffer = Math.max(0, run.jumpBuffer - dt)
    if (run.coyoteTimer > 0 && run.verticalSpeed <= 0) {
      run.verticalSpeed = 620
      run.jumpBuffer = 0
      run.coyoteTimer = 0
      run.ducking = false
      if (nowBoat) spawnWaterRipple(run, run.x, 0.22, 'wake')
    }
  }

  // Check updrafts across current & neighboring segments seamlessly
  let inUpdraft = false
  for (let seg = Math.max(0, run.leg - 1); seg <= Math.min(run.scroll.stops.length - 1, run.leg + 1); seg++) {
    for (const u of run.scroll.stops[seg].updrafts) {
      if (Math.abs(run.x - (seg * SEG_SPAN + u.t * SEG_SPAN)) <= u.width * 0.56) {
        inUpdraft = true
        break
      }
    }
    if (inUpdraft) break
  }
  run.inUpdraft = inUpdraft

  const floorPrev = contourAtWorld(run.scroll, prevX, run.time)
  const floorNow = contourAtWorld(run.scroll, run.x, run.time)
  const airborne = run.altitude > 0 || run.verticalSpeed > 0

  if (airborne && wantDuck) {
    run.floating = false
    run.verticalSpeed = Math.min(run.verticalSpeed, -540) - 1800 * dt
  } else {
    const canFloat = input.holdWind && airborne && (run.altitude >= 74 || run.floating || inUpdraft)
    run.floating = canFloat
    if (run.floating && !run.wasFloating) {
      events.push({ type: 'wind_start' })
    }
    if (airborne) {
      if (run.floating) {
        const hoverAlt = inUpdraft ? 192 : 172
        run.verticalSpeed +=
          ((hoverAlt - run.altitude) * 4.0 - run.verticalSpeed) * Math.min(1, 11.5 * dt)
        if (inUpdraft && run.time - run.lastUpdraftChime > 1.1) {
          run.lastUpdraftChime = run.time
          events.push({ type: 'updraft' })
        }
      } else {
        const updraftAssist = inUpdraft ? 640 : 0
        run.verticalSpeed += (updraftAssist - 1580) * dt
      }
    }
  }
  run.wasFloating = run.floating

  if (airborne) {
    run.altitude = Math.max(0, run.altitude + run.verticalSpeed * dt + (floorPrev - floorNow))
    if (run.altitude === 0) {
      if (nowBoat && run.verticalSpeed < -200) {
        spawnWaterRipple(run, run.x, 0.22, 'splash')
        events.push({ type: 'oar' })
      }
      run.verticalSpeed = 0
      run.floating = false
    }
  }

  // Contemplation camera widens gently when pausing or soaring
  if (Math.abs(run.speed) < 8 && run.altitude === 0) {
    run.idleTime += dt
    if (
      run.idleTime >= 2.2 &&
      run.contemplatedLeg !== run.leg &&
      run.x > 160 &&
      run.x < maxSpan - 160
    ) {
      run.contemplatedLeg = run.leg
      events.push({ type: 'contemplate' })
    }
  } else {
    run.idleTime = 0
  }

  const targetZoom = run.floating ? 0.91 : run.idleTime > 1.1 ? 0.9 : 1.0
  run.cameraZoom += (targetZoom - run.cameraZoom) * Math.min(1, dt * 2.4)

  // Check painterly hazards across active & neighboring segments
  const segMin = Math.max(0, run.leg - 1)
  const segMax = Math.min(run.scroll.stops.length - 1, run.leg + 1)

  if (run.playStyle === 'challenge') {
    const playerBottom = run.altitude
    const playerHeight = run.ducking ? 42 : 76
    const playerTop = playerBottom + playerHeight

    for (let seg = segMin; seg <= segMax; seg++) {
      const hazards = run.scroll.stops[seg].hazards
      const states = run.hazardState[seg]
      for (let i = 0; i < hazards.length; i++) {
        if (states[i] !== 'pending') continue
        const hz = hazards[i]
        const hx = hazardWorldX(seg, hz)
        const halfHitW = hz.width * 0.36
        const overlapX = Math.abs(run.x - hx) < halfHitW
        const hazardBottom = hz.altitude
        const hazardTop = hz.altitude + hz.height
        const overlapY = playerTop > hazardBottom + 6 && playerBottom < hazardTop - 5

        if (overlapX && overlapY && run.invulnTimer <= 0) {
          states[i] = 'hit'
          run.stumbles += 1
          run.streak = 0
          run.stumbleTimer = 0.46
          run.invulnTimer = 1.25
          run.shakeTimer = 0.24
          run.speed = -run.facing * 72
          if (nowBoat) spawnWaterRipple(run, run.x, 0.24, 'splash')
          const stumbleLabel =
            hz.kind === 'reef'
              ? '惊浪'
              : hz.kind === 'rock'
                ? '绊石'
                : hz.kind === 'branch'
                  ? '拂枝'
                  : '逆岚'
          pushCallout(run, stumbleLabel, 'ink', 86)
          events.push({ type: 'stumble', hazardKind: hz.kind, label: stumbleLabel })
          continue
        }

        if (run.x > hx + hz.width * 0.44 && prevX <= hx + hz.width * 0.44) {
          states[i] = 'cleared'
          run.dodges += 1
          const prevMult = streakMultiplier(run.streak)
          run.streak += 1
          run.maxStreak = Math.max(run.maxStreak, run.streak)
          const mult = streakMultiplier(run.streak)
          const pts = mult >= 2 ? 30 : 20
          run.bonusPoints += pts

          const isOverhead = hz.kind === 'branch' || hz.kind === 'squall'
          const dodgeLabel = isOverhead
            ? run.altitude > hazardTop - 12
              ? '凌越'
              : '伏避'
            : hz.kind === 'reef'
              ? '跃浪'
              : '轻跃'

          pushCallout(run, `${dodgeLabel} +${pts}`, 'jade', 92)
          events.push({ type: 'dodge', hazardKind: hz.kind, label: dodgeLabel, multiplier: mult })
          if (mult > prevMult) {
            pushCallout(run, `清韵 ×${mult}`, 'vermilion', 120)
            events.push({ type: 'streak_milestone', multiplier: mult })
          }
        }
      }
    }
  }

  // Continuous poetic glyph collection across all 4 lines in the single scene!
  for (let seg = segMin; seg <= segMax; seg++) {
    const stop = run.scroll.stops[seg]
    const times = run.pickups[seg]
    const chars = Array.from(stop.line)
    for (let i = 0; i < times.length; i++) {
      if (times[i] >= 0) continue
      const gx = glyphWorldX(seg, i, chars.length)
      if (Math.abs(run.x - gx) > 54) continue
      const gy = contourAtWorld(run.scroll, gx, run.time) + stop.lifts[i]
      const py = floorNow + run.altitude
      if (Math.abs(py - gy) > 58) continue

      times[i] = run.time
      const prevMult = streakMultiplier(run.streak)
      run.streak += 1
      run.maxStreak = Math.max(run.maxStreak, run.streak)
      const mult = streakMultiplier(run.streak)
      if (mult > 1) {
        run.bonusPoints += (mult - 1) * 10
      }

      run.inkTrails.push({
        worldX: gx,
        altitude: stop.lifts[i] + 58,
        char: chars[i],
        leg: seg,
        slotIndex: i,
        slotCount: chars.length,
        age: 0,
        maxAge: 0.72,
      })

      if (i === 0 && stop.mode === 'boat') startleEgrets(run, run.x + 120, 2)
      events.push({ type: 'glyph', leg: seg, index: i, multiplier: mult })

      // Check instant live full-line completion flourish!
      if (!run.lineCleared[seg] && times.every((t) => t >= 0)) {
        run.lineCleared[seg] = true
        pushCallout(run, `「${stop.name}」全句拾齐 +50`, 'vermilion', 118)
        events.push({ type: 'line_complete', leg: seg, label: stop.line })
      } else if (mult > prevMult) {
        pushCallout(run, `清韵 ×${mult}`, 'vermilion', 112)
        events.push({ type: 'streak_milestone', multiplier: mult })
      }
    }
  }

  // Reached the end of the entire 4-line scroll (or landed after collecting the final missed glyph on retrace)!
  if ((run.x >= maxSpan || (run.retracing && missingGlyphs(run).length === 0)) && run.altitude === 0) {
    run.speed = 0
    run.ducking = false
    run.retracing = false
    run.reachedLeg = run.scroll.stops.length - 1
    run.phase = missingGlyphs(run).length > 0 ? 'repair' : 'refine'
    events.push({ type: 'scroll_end' })
  }

  return events
}

export function repairChoices(run: JourneyState): string[] {
  const next = missingGlyphs(run)[0]
  if (!next) return []
  const text = run.scroll.stops[next.leg].line
  const expected = next.char
  const pool = [...new Set([...text, ...'烟雨山水风月江春云舟'])].filter((c) => c !== expected)
  const options = [pool[(next.index + 1) % pool.length], pool[(next.index + 4) % pool.length]]
  options.splice((next.index * 2 + next.leg + expected.charCodeAt(0)) % 3, 0, expected)
  return options
}

export function submitRepairChar(run: JourneyState, char: string): boolean {
  if (run.phase !== 'repair') return false
  const next = missingGlyphs(run)[0]
  if (!next) return false
  if (char !== next.char) {
    run.wrong = char
    return false
  }
  run.wrong = ''
  run.repaired += 1
  if (missingGlyphs(run).length === 0) {
    run.phase = 'refine'
  }
  return true
}

/** Rewind smoothly inside the single scene to just before the first missed glyph anywhere in the scroll! */
export function retraceToMissed(run: JourneyState): void {
  if (run.phase !== 'repair') return
  const first = missingGlyphs(run)[0]
  if (!first) return
  const stop = run.scroll.stops[first.leg]
  const gx = glyphWorldX(first.leg, first.index, stop.line.length)
  run.x = clamp(gx - 250, 0, totalSpan(run.scroll) - 140)
  run.leg = segmentIndexAt(run.scroll, run.x)
  run.phase = 'walk'
  run.retracing = true
  run.auto = false
  run.repaired = 0
  run.wrong = ''
}

export function previewPoeticEye(run: JourneyState, char: string): boolean {
  if (run.phase !== 'refine') return false
  const choice = run.scroll.poeticEye.choices.find((c) => c.char === char)
  if (!choice) return false
  run.alchemyChar = choice.char
  run.alchemyEffect = choice.effect
  run.alchemyStartedAt = run.time
  if (
    choice.effect === 'spring_green' ||
    choice.effect === 'golden_flow' ||
    choice.effect === 'sunburst'
  ) {
    startleEgrets(run, run.x + 90, 3)
  }
  if (
    choice.effect === 'storm' ||
    choice.effect === 'tranquil_rain' ||
    choice.effect === 'emerald_rain'
  ) {
    spawnWaterRipple(run, run.x + 120, 0.36, 'touch')
    spawnWaterRipple(run, run.x + 220, 0.56, 'touch')
  }
  return choice.isOriginal
}

export function confirmPoeticEye(run: JourneyState): boolean {
  if (run.phase !== 'refine') return false
  const original = run.scroll.poeticEye.choices.find((c) => c.isOriginal)
  if (!original || run.alchemyChar !== original.char) return false
  run.refined = true
  run.phase = 'complete'
  return true
}
