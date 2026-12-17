import type { Scroll, Terrain } from './scrolls'

export const span = 2240
export const bank = 254
export const pace = 286
export const numerals = '一二三四'
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))

// World units are independent of the viewport. Every stretch meets the next at height zero.
export function elevation(terrain: Terrain, x: number) {
  const t = clamp(x / span, 0, 1)
  const arch = Math.sin(Math.PI * t) ** 2
  switch (terrain) {
    case 'pass':
      return arch * (105 + 36 * Math.sin(t * Math.PI * 5))
    case 'bridge':
      return 68 * Math.sin(Math.PI * clamp((x - bank) / (span - bank * 2), 0, 1))
    case 'ferry':
      return -26 * Math.sin((Math.PI / 2) * clamp(Math.min(x, span - x) / bank, 0, 1)) ** 2
    case 'ridge':
      return arch * (22 + 48 * Math.sin(t * Math.PI * 4))
  }
}

export function atSea(terrain: Terrain, x: number) {
  return terrain === 'ferry' && x > bank && x < span - bank
}

export function glyphX(index: number, length: number) {
  return 290 + ((span - 580) * index) / (length - 1)
}

export function startJourney(scroll: Scroll) {
  return {
    scroll,
    phase: 'walk' as 'walk' | 'repair' | 'stamp' | 'complete',
    leg: 0,
    x: 0,
    speed: 0,
    facing: 1,
    stride: 0,
    altitude: 0,
    verticalSpeed: 0,
    floating: false,
    auto: false,
    time: 0,
    // Keep the pickup time for drawing the ink burst. A repaired word is never a field pickup.
    pickups: scroll.stops.map((stop) => stop.lifts.map(() => -1)),
    repaired: 0,
    wrong: '',
  }
}
export type Journey = ReturnType<typeof startJourney>

export function collected(run: Journey) {
  return run.pickups.reduce((sum, line) => sum + line.filter((t) => t >= 0).length, 0)
}

export function missing(run: Journey) {
  return run.pickups[run.leg].flatMap((t, i) => (t < 0 ? [i] : [])).slice(run.repaired)
}

export function score(run: Journey) {
  const seals = run.leg + Number(run.phase === 'stamp' || run.phase === 'complete')
  const perfect = run.pickups.slice(0, seals).filter((line) => line.every((t) => t >= 0)).length
  return collected(run) * 10 + seals * 100 + perfect * 50
}

export function leap(run: Journey) {
  if (run.phase !== 'walk' || run.altitude > 0 || run.verticalSpeed > 0) return
  run.verticalSpeed = 626
}

export interface Input {
  direction: number
  hold: boolean
}

// Called with bounded substeps. Return a pickup index for the corresponding musical note.
export function advance(run: Journey, input: Input, dt: number): number | undefined {
  if (run.phase !== 'walk') return
  run.time += dt
  if (input.direction) run.auto = false
  const target = (run.auto ? 1 : input.direction) * pace
  run.speed += clamp(target - run.speed, -dt * 2100, dt * 1730)
  if (run.speed) run.facing = Math.sign(run.speed)
  const previousX = run.x
  run.x = clamp(run.x + run.speed * dt, 0, span)
  run.stride += Math.abs(run.x - previousX) / 17

  const stop = run.scroll.stops[run.leg]
  const floor = elevation(stop.terrain, run.x)
  // Take off tangent to the slope, then move independently of the path until landing.
  const airborne = run.altitude > 0 || run.verticalSpeed > 0
  run.floating = input.hold && airborne && (run.altitude >= 86 || run.floating)
  if (airborne) {
    if (run.floating) {
      run.verticalSpeed += ((190 - run.altitude) * 3.6 - run.verticalSpeed) * Math.min(1, 12 * dt)
    } else {
      run.verticalSpeed -= 1640 * dt
    }
    run.altitude = Math.max(
      0,
      run.altitude + run.verticalSpeed * dt + elevation(stop.terrain, previousX) - floor,
    )
    if (!run.altitude) run.verticalSpeed = 0
  }

  const times = run.pickups[run.leg]
  for (let i = 0; i < times.length; i++) {
    if (times[i] >= 0) continue
    const x = glyphX(i, times.length)
    if (Math.abs(run.x - x) > 51) continue
    if (Math.abs(floor + run.altitude - elevation(stop.terrain, x) - stop.lifts[i]) > 55) continue
    times[i] = run.time
    return i
  }

  if (run.x === span && !run.altitude) {
    run.speed = 0
    run.phase = missing(run).length ? 'repair' : 'stamp'
  }
}

export function choices(run: Journey) {
  const index = missing(run)[0]
  if (index === undefined) return []
  const text = run.scroll.stops[run.leg].line
  const expected = text[index]
  const candidates = [...new Set([...text, ...'山川水日风云'])].filter((c) => c !== expected)
  const options = [
    candidates[(index + 1) % candidates.length],
    candidates[(index + 3) % candidates.length],
  ]
  options.splice((index * 2 + run.leg + expected.charCodeAt(0)) % 3, 0, expected)
  return options
}

export function answer(run: Journey, char: string) {
  if (run.phase !== 'repair') return
  if (char !== run.scroll.stops[run.leg].line[missing(run)[0]]) {
    run.wrong = char
    return
  }
  run.wrong = ''
  run.repaired++
  if (missing(run).length === 0) run.phase = 'stamp'
}

// Rewind to a short run-up before the first missed character. Keep real pickups and elapsed time.
export function retrace(run: Journey) {
  if (run.phase !== 'repair') return
  const times = run.pickups[run.leg]
  run.x =
    glyphX(
      times.findIndex((t) => t < 0),
      times.length,
    ) - 270
  run.phase = 'walk'
  run.auto = false
  run.repaired = 0
  run.wrong = ''
}

export function continueJourney(run: Journey) {
  if (run.phase !== 'stamp') return
  if (run.leg === run.scroll.stops.length - 1) {
    run.phase = 'complete'
    return
  }
  run.phase = 'walk'
  run.leg++
  run.repaired = 0
  run.x = 0
}
