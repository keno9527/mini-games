import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { getGameComponent, getGameManifest, registeredGameCatalog } from '../src/games/registry.ts'
import { MASTER_SCROLLS } from '../src/games/ink-scroll/scrolls.ts'
import {
  SEG_SPAN,
  advanceJourney,
  collectedCount,
  computeScore,
  confirmPoeticEye,
  contourY,
  glyphWorldX,
  hazardWorldX,
  isGlyphRevealed,
  missingGlyphs,
  previewPoeticEye,
  repairChoices,
  requestLeap,
  retraceToMissed,
  spawnWaterRipple,
  startJourney,
  startleEgrets,
  streakMultiplier,
  submitRepairChar,
  totalGlyphCount,
  totalSpan,
  type JourneyState,
} from '../src/games/ink-scroll/engine.ts'

function step(
  run: JourneyState,
  direction: number,
  seconds: number,
  holdWind = false,
  duck = false,
) {
  const events = []
  const frames = Math.round(seconds * 90)
  for (let i = 0; i < frames; i++) {
    events.push(...advanceJourney(run, { direction, holdWind, duck }, 1 / 90))
  }
  return events
}

test('ink-scroll is registered as an embedded plaza game with challenge and serene modes', () => {
  const matches = registeredGameCatalog.filter((g) => g.id === 'ink-scroll')
  assert.equal(matches.length, 1)
  assert.equal(matches[0].name, '丹青诗卷')
  assert.deepEqual(matches[0].difficulties, ['雅趣行旅', '悠然卧游'])
  assert.equal(getGameManifest('ink-scroll')?.runtime.kind, 'embedded')
  assert.ok(getGameComponent('ink-scroll'))
})

test('all six public-domain masterwork scrolls have valid routes, assets, poetic eyes, and non-overlapping hazards', () => {
  assert.equal(MASTER_SCROLLS.length, 6)
  assert.deepEqual(
    MASTER_SCROLLS.map((s) => s.id),
    ['qianli', 'xiaoxiang', 'xishan', 'xihu', 'fuchun', 'jinjiao'],
  )

  for (const scroll of MASTER_SCROLLS) {
    assert.equal(scroll.stops.length, 4)
    assert.equal(totalSpan(scroll), 4 * SEG_SPAN)
    assert.ok(existsSync(resolve('public/ink-scroll', scroll.cover)), `missing cover ${scroll.cover}`)
    for (const tile of scroll.tiles) {
      assert.ok(existsSync(resolve('public/ink-scroll', tile)), `missing tile ${tile}`)
    }

    // Validate Poetic-Eye Alchemy config (exactly 3 distinct choices, 1 original matching eyeIndex)
    const { poeticEye } = scroll
    assert.equal(poeticEye.choices.length, 3)
    const origChoices = poeticEye.choices.filter((c) => c.isOriginal)
    assert.equal(origChoices.length, 1)
    assert.equal(poeticEye.line[poeticEye.eyeIndex], origChoices[0].char)

    scroll.stops.forEach((stop, seg) => {
      assert.equal(stop.line.length, stop.lifts.length)
      assert.ok(stop.hazards.length >= 2, `${stop.name} should have playable obstacles`)
      assert.ok(Math.abs(contourY('shore', 0)) < 0.001)
      assert.ok(Math.abs(contourY('shore', SEG_SPAN)) < 0.001)
      for (const hz of stop.hazards) {
        const hx = hazardWorldX(seg, hz)
        for (let g = 0; g < stop.line.length; g++) {
          const gx = glyphWorldX(seg, g, stop.line.length)
          assert.ok(
            Math.abs(hx - gx) >= 75,
            `${scroll.id}/${stop.name}: hazard at ${hx} too close to glyph ${g} at ${gx}`,
          )
        }
      }
    })
  }
})

test('boat segments have gentler water-glide deceleration than crisp shore walking', () => {
  const shoreRun = startJourney(MASTER_SCROLLS[0], undefined, 'serene')
  step(shoreRun, 1, 0.5)
  const shoreBeforeStop = shoreRun.speed
  step(shoreRun, 0, 0.25)

  const boatRun = startJourney(MASTER_SCROLLS[4], undefined, 'serene') // fuchun starts in boat
  step(boatRun, 1, 0.8)
  const boatBeforeStop = boatRun.speed
  step(boatRun, 0, 0.25)

  assert.ok(shoreBeforeStop > 200)
  assert.ok(boatBeforeStop > 180)
  assert.equal(shoreRun.speed, 0)
  assert.ok(boatRun.speed > 60)
})

test('continuous single-scene traversal crosses all 4 zones and shore↔boat transitions uninterrupted', () => {
  const scroll = MASTER_SCROLLS[0] // qianli: shore -> shore -> boat -> boat
  const run = startJourney(scroll, 'clear', 'serene')
  run.auto = true

  const events = step(run, 0, 34)
  assert.equal(run.x, totalSpan(scroll))
  assert.equal(run.leg, 3)
  assert.equal(run.reachedLeg, 3)
  assert.equal(run.phase, 'repair')

  const zoneEnters = events.filter((e) => e.type === 'zone_enter').map((e) => e.leg)
  assert.deepEqual(zoneEnters, [1, 2, 3])
  assert.ok(events.some((e) => e.type === 'mode_change' && e.leg === 2 && e.mode === 'boat'))
  assert.ok(events.some((e) => e.type === 'scroll_end'))
})

test('jumping vaults mossy rocks, ducking clears overhead branches, and stumbling recovers safely', () => {
  const scroll = MASTER_SCROLLS[0]
  const vaultRun = startJourney(scroll, 'clear', 'challenge')
  const rockX = hazardWorldX(0, scroll.stops[0].hazards[0])
  vaultRun.x = rockX - 95
  requestLeap(vaultRun)
  const vaultEvents = step(vaultRun, 1, 0.9, true, false)
  assert.equal(vaultRun.stumbles, 0)
  assert.equal(vaultRun.dodges, 1)
  assert.ok(vaultEvents.some((e) => e.type === 'dodge' && e.label === '轻跃'))

  const hitRun = startJourney(scroll, 'clear', 'challenge')
  hitRun.streak = 4
  hitRun.x = rockX - 70
  const hitEvents = step(hitRun, 1, 0.6, false, false)
  assert.equal(hitRun.stumbles, 1)
  assert.equal(hitRun.streak, 0)
  assert.ok(hitRun.invulnTimer > 0)
  assert.ok(hitEvents.some((e) => e.type === 'stumble'))

  const duckRun = startJourney(scroll, 'clear', 'challenge')
  const branch = scroll.stops[1].hazards.find((h) => h.kind === 'branch')!
  duckRun.leg = 1
  duckRun.x = hazardWorldX(1, branch) - 90
  const duckEvents = step(duckRun, 1, 1.0, false, true)
  assert.equal(duckRun.stumbles, 0)
  assert.equal(duckRun.dodges, 1)
  assert.ok(duckEvents.some((e) => e.type === 'dodge' && e.label === '伏避'))

  const dropRun = startJourney(scroll, 'clear', 'challenge')
  requestLeap(dropRun)
  step(dropRun, 0, 0.45, true, false)
  assert.ok(dropRun.altitude > 100)
  step(dropRun, 0, 0.35, false, true)
  assert.equal(dropRun.altitude, 0)
})

test('poetic-eye alchemy previews live effects for drafts, unlocks confirm only on original, and awards +80', () => {
  const jinjiao = MASTER_SCROLLS.find((s) => s.id === 'jinjiao')!
  const run = startJourney(jinjiao, 'clear', 'serene')
  // Mark every glyph across all 4 lines collected, then cross the scroll end directly into refine
  run.pickups = jinjiao.stops.map((s) => Array.from(s.line, () => 1))
  run.x = totalSpan(jinjiao) - 10
  run.leg = 3
  step(run, 1, 0.3)
  assert.equal(run.phase, 'refine')

  // Testing draft word ('到') applies live effect without allowing confirm
  assert.equal(previewPoeticEye(run, '到'), false)
  assert.equal(run.alchemyEffect, 'plain_wind')
  assert.equal(confirmPoeticEye(run), false)
  assert.equal(run.phase, 'refine')

  // Refine phase continues advancing ambient animation & gently widens camera zoom
  const t0 = run.time
  step(run, 0, 0.6)
  assert.ok(run.time > t0 + 0.5)
  assert.ok(run.cameraZoom < 0.95)

  // Selecting authentic poetic eye ('绿') triggers spring_green + startled egrets + unlocks completion (+80)
  const scoreBefore = computeScore(run)
  assert.equal(previewPoeticEye(run, '绿'), true)
  assert.equal(run.alchemyEffect, 'spring_green')
  assert.ok(run.egrets.length >= 2)
  assert.equal(confirmPoeticEye(run), true)
  assert.equal(run.phase, 'complete')
  assert.equal(computeScore(run), scoreBefore + 80)
})

test('serene mode disables hazards across the whole scroll while keeping contemplation zoom and ink trails', () => {
  const run = startJourney(MASTER_SCROLLS[0], 'clear', 'serene')
  run.auto = true
  step(run, 0, 34)
  assert.equal(run.stumbles, 0)
  assert.equal(run.dodges, 0)
  assert.equal(run.phase, 'repair')
  assert.ok(missingGlyphs(run).length > 0)

  const admireRun = startJourney(MASTER_SCROLLS[0], 'clear', 'serene')
  step(admireRun, 1, 1.6)
  const events = step(admireRun, 0, 2.5)
  assert.ok(admireRun.cameraZoom < 0.95)
  assert.ok(events.some((e) => e.type === 'contemplate'))
  assert.equal(streakMultiplier(8), 3)
  assert.equal(streakMultiplier(4), 2)
})

test('interactive water ripples, flying ink trails, and startled egrets update and expire cleanly', () => {
  const run = startJourney(MASTER_SCROLLS[0], 'clear', 'serene')
  spawnWaterRipple(run, 300, 0.4, 'touch')
  startleEgrets(run, 420, 2)
  run.x = glyphWorldX(0, 0, 7) - 70
  step(run, 1, 0.35)
  assert.equal(run.inkTrails.length, 1)

  step(run, 0, 2.2)
  assert.equal(run.ripples.length, 0)
  assert.equal(run.inkTrails.length, 0)
  step(run, 0, 4.0)
  assert.equal(run.egrets.length, 0)
})

test('retraceToMissed rewinds before the first missed glyph, preserves pickups, and enters refine once complete', () => {
  const scroll = MASTER_SCROLLS[0]
  const run = startJourney(scroll, 'clear', 'serene')
  // Pretend player collected everything except the 1 lifted glyph in leg 0 (index 3)
  run.pickups = scroll.stops.map((s) => Array.from(s.line, () => 1))
  run.pickups[0][3] = -1
  run.x = totalSpan(scroll) - 10
  run.leg = 3
  step(run, 1, 0.25)

  assert.equal(run.phase, 'repair')
  assert.equal(missingGlyphs(run).length, 1)
  assert.equal(collectedCount(run), totalGlyphCount(run) - 1)

  retraceToMissed(run)
  assert.equal(run.phase, 'walk')
  assert.equal(run.leg, 0)
  assert.equal(collectedCount(run), totalGlyphCount(run) - 1)

  // Walk up and leap to catch the sole missing glyph, then land -> automatically enters refine
  step(run, 1, 0.65)
  requestLeap(run)
  step(run, 1, 0.9, false, false)
  assert.equal(collectedCount(run), totalGlyphCount(run))
  assert.equal(run.phase, 'refine')
})

for (const scroll of MASTER_SCROLLS) {
  test(`${scroll.painting} completes in one continuous scene (serene repair+refine and flawless 100% challenge+refine)`, () => {
    const origEye = scroll.poeticEye.choices.find((c) => c.isOriginal)!.char

    // 1. Serene mode: one continuous auto-run across all 4 lines -> unified full-poem repair -> poetic-eye refine
    const repairRun = startJourney(scroll, undefined, 'serene')
    repairRun.auto = true
    step(repairRun, 0, 36)
    assert.equal(repairRun.phase, 'repair')

    const missedAtEnd = missingGlyphs(repairRun)
    assert.ok(missedAtEnd.length >= 4, `${scroll.painting} should have lifted glyphs requiring leap/repair`)

    for (const item of missedAtEnd) {
      assert.equal(isGlyphRevealed(repairRun, item.leg, item.index), false)
      const opts = repairChoices(repairRun)
      assert.equal(new Set(opts).size, 3)
      assert.ok(opts.includes(item.char))
      assert.equal(submitRepairChar(repairRun, opts.find((c) => c !== item.char)!), false)
      assert.equal(submitRepairChar(repairRun, item.char), true)
      assert.equal(isGlyphRevealed(repairRun, item.leg, item.index), true)
    }

    assert.equal(repairRun.phase, 'refine')
    assert.equal(previewPoeticEye(repairRun, origEye), true)
    assert.equal(confirmPoeticEye(repairRun), true)
    assert.equal(repairRun.phase, 'complete')

    // 2. Challenge mode: ONE continuous uninterrupted 4-line run collecting every glyph & dodging every hazard with 0 stumbles!
    const challengeRun = startJourney(scroll, undefined, 'challenge')
    challengeRun.auto = true
    const allEvents = []

    for (let i = 0; i < 4200 && challengeRun.phase === 'walk'; i++) {
      // Look ahead across active & next segment seamlessly
      let needGroundJump = false
      let needOverheadDuck = false
      let nextGlyphDelta = 999
      let nextGlyphLift = 0

      for (let seg = challengeRun.leg; seg <= Math.min(scroll.stops.length - 1, challengeRun.leg + 1); seg++) {
        const stop = scroll.stops[seg]
        for (let hi = 0; hi < stop.hazards.length; hi++) {
          if (challengeRun.hazardState[seg][hi] !== 'pending') continue
          const hz = stop.hazards[hi]
          const dx = hazardWorldX(seg, hz) - challengeRun.x
          if ((hz.kind === 'rock' || hz.kind === 'reef') && dx > -10 && dx < 105) {
            needGroundJump = true
          }
          if ((hz.kind === 'branch' || hz.kind === 'squall') && dx > -55 && dx < 95) {
            needOverheadDuck = true
          }
        }

        for (let j = 0; j < stop.lifts.length; j++) {
          if (stop.lifts[j] > 0 && challengeRun.pickups[seg][j] < 0) {
            const dx = glyphWorldX(seg, j, stop.line.length) - challengeRun.x
            if (dx > -25 && dx < nextGlyphDelta) {
              nextGlyphDelta = dx
              nextGlyphLift = stop.lifts[j]
            }
          }
        }
      }

      const glyphHigh = nextGlyphLift >= 140
      const needGlyphJump = nextGlyphDelta < (glyphHigh ? 165 : 100) && nextGlyphDelta > -25

      let holdWind = false
      let duck = false

      if (needOverheadDuck && !(needGlyphJump && glyphHigh)) {
        duck = true
      } else if (needGroundJump || needGlyphJump) {
        if (challengeRun.altitude === 0) requestLeap(challengeRun)
        holdWind = Boolean(needGlyphJump && glyphHigh)
      }

      allEvents.push(...advanceJourney(challengeRun, { direction: 0, holdWind, duck }, 1 / 90))
    }

    assert.equal(challengeRun.stumbles, 0, `${scroll.painting} should allow 0 stumbles across all 4 lines`)
    assert.deepEqual(missingGlyphs(challengeRun), [], `${scroll.painting} missed a glyph`)
    assert.equal(challengeRun.lineCleared.every(Boolean), true, `${scroll.painting} should trigger live line clear on all 4 lines`)
    assert.equal(allEvents.filter((e) => e.type === 'line_complete').length, 4)
    assert.equal(challengeRun.phase, 'refine', `${scroll.painting} should jump straight to poetic-eye refine on 100% pickup`)

    assert.equal(previewPoeticEye(challengeRun, origEye), true)
    assert.equal(confirmPoeticEye(challengeRun), true)
    assert.equal(challengeRun.phase, 'complete')
    assert.ok(challengeRun.dodges >= 8)
    assert.ok(computeScore(challengeRun) > 1020)
  })
}
