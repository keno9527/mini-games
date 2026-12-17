import test from 'node:test'
import assert from 'node:assert/strict'
import { getGameComponent, getGameManifest, registeredGameCatalog } from '../src/games/registry.ts'
import { scrolls } from '../src/games/ink-voyage/scrolls.ts'
import {
  advance,
  answer,
  choices,
  collected,
  continueJourney,
  elevation,
  glyphX,
  leap,
  missing,
  retrace,
  score,
  span,
  startJourney,
  type Journey,
} from '../src/games/ink-voyage/engine.ts'

test('Ink Voyage has one playable entry in the plaza', () => {
  const entries = registeredGameCatalog.filter((game) => game.id === 'ink-voyage')
  assert.equal(entries.length, 1)
  assert.equal(entries[0].name, '山河行记')
  assert.equal(getGameManifest('ink-voyage')?.runtime.kind, 'embedded')
  assert.ok(getGameComponent('ink-voyage'))
})

test('all four handscrolls have valid routes', () => {
  assert.deepEqual(
    scrolls.map((s) => s.dynasty),
    ['北宋', '元', '明', '清'],
  )
  for (const scroll of scrolls) {
    assert.equal(scroll.stops.length, 4)
    for (const stop of scroll.stops) {
      assert.equal(stop.line.length, stop.lifts.length)
      assert.ok(Math.abs(elevation(stop.terrain, 0)) < 0.001)
      assert.ok(Math.abs(elevation(stop.terrain, span)) < 0.001)
    }
  }
})

function walk(run: Journey, direction: number, seconds: number) {
  for (let i = 0; i < seconds * 90; i++) advance(run, { direction, hold: false }, 1 / 90)
}

test('turning around stops auto travel and collected characters never count twice', () => {
  const run = startJourney(scrolls[0])
  run.auto = true
  walk(run, 0, 1.4)
  assert.equal(collected(run), 1)
  assert.equal(score(run), 10)
  walk(run, -1, 2)
  assert.equal(run.auto, false)
  assert.equal(run.x, 0)
  walk(run, 1, 1.4)
  assert.equal(collected(run), 1)
})

test('holding a jump catches the wind, then releasing returns to the trail', () => {
  const run = startJourney(scrolls[0])
  leap(run)
  for (let i = 0; i < 80; i++) advance(run, { direction: 0, hold: true }, 1 / 90)
  assert.ok(run.altitude > 165)
  assert.equal(run.floating, true)
  walk(run, 0, 1)
  assert.equal(run.altitude, 0)
  assert.equal(run.floating, false)
})

test('retracing a route preserves field pickups, and recovering the missed glyph earns the full bonus once', () => {
  const run = startJourney(scrolls[0])
  run.auto = true
  walk(run, 0, 9)
  assert.equal(collected(run), 6)
  retrace(run)
  assert.equal(run.auto, false)
  assert.equal(run.phase, 'walk')
  walk(run, 1, 0.67)
  leap(run)
  walk(run, 1, 5)
  assert.equal(run.phase, 'stamp')
  assert.equal(collected(run), 7)
  assert.equal(score(run), 220)
  continueJourney(run)
  assert.equal(score(run), 220)
})

for (const scroll of scrolls) {
  test(
    scroll.painting + ' can be completed on foot with poem repair, without extra pickup points',
    () => {
      const run = startJourney(scroll)
      run.auto = true
      for (const stop of scroll.stops) {
        walk(run, 0, 9)
        assert.equal(run.phase, 'repair')
        assert.deepEqual(
          missing(run),
          stop.lifts.flatMap((lift, i) => (lift ? [i] : [])),
        )
        const before = run.time
        walk(run, 1, 1)
        assert.equal(run.time, before)
        for (const index of missing(run)) {
          const options = choices(run)
          assert.equal(new Set(options).size, 3)
          assert.ok(options.includes(stop.line[index]))
          answer(
            run,
            options.find((c) => c !== stop.line[index])!,
          )
          assert.equal(missing(run)[0], index)
          answer(run, stop.line[index])
        }
        assert.equal(run.phase, 'stamp')
        continueJourney(run)
      }
      assert.equal(run.phase, 'complete')
      assert.equal(score(run), 400 + collected(run) * 10)
      assert.ok(collected(run) < scroll.stops.flatMap((s) => s.lifts).length)
    },
  )

  test(
    scroll.painting + ' allows every glyph to be picked up in a single continuous traversal',
    () => {
      const run = startJourney(scroll)
      run.auto = true
      for (const stop of scroll.stops) {
        for (let i = 0; i < 900 && run.phase === 'walk'; i++) {
          const next = stop.lifts.findIndex((y, j) => y > 0 && run.pickups[run.leg][j] < 0)
          const delta = glyphX(next, stop.line.length) - run.x
          const high = stop.lifts[next] >= 150
          const hold = next !== -1 && delta < (high ? 175 : 105)
          if (hold) leap(run)
          advance(run, { direction: 0, hold: hold && high }, 1 / 90)
        }
        assert.deepEqual(missing(run), [], stop.name)
        assert.equal(run.phase, 'stamp')
        continueJourney(run)
      }
      assert.equal(run.phase, 'complete')
      assert.equal(score(run), 600 + scroll.stops.flatMap((s) => s.lifts).length * 10)
    },
  )
}
