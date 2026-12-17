import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CONFIGS,
  chordReveal,
  createBoard,
  isCleared,
  reveal,
  toggleFlag,
  validateCustomConfig,
  type CellState,
} from '../src/games/minesweeper/engine.ts'

for (const [difficulty, config] of Object.entries(CONFIGS)) {
  test(`${difficulty}: preserves dimensions, mine count, and a safe first opening`, () => {
    const { rows, cols, mines } = config
    for (const [r, c] of [
      [0, 0],
      [Math.floor(rows / 2), Math.floor(cols / 2)],
      [rows - 1, cols - 1],
    ]) {
      const board = createBoard(rows, cols, mines, r, c)
      assert.equal(board.length, rows)
      assert.ok(board.every((row) => row.length === cols))
      assert.equal(board.flat().filter((cell) => cell.mine).length, mines)
      assert.equal(board[r][c].adjacent, 0)
      for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) {
        for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++)
          assert.equal(board[y][x].mine, false)
      }
      const opened = reveal(board, r, c)
      assert.equal(opened[r][c].revealed, true)
      assert.ok(opened.flat().every((cell) => !(cell.mine && cell.revealed)))
      assert.ok(board.flat().every((cell) => !cell.revealed))
    }
  })
}

function smallBoard(): CellState[][] {
  return [
    [0, 0, 0],
    [0, 1, 1],
    [0, 1, -1],
  ].map((row) =>
    row.map((value) => ({
      mine: value < 0,
      adjacent: Math.max(0, value),
      revealed: false,
      flagged: false,
    })),
  )
}

test('opening a zero expands to the numbered boundary and never reveals a mine', () => {
  const board = smallBoard()
  const next = reveal(board, 0, 0)
  assert.equal(next.flat().filter((cell) => cell.revealed).length, 8)
  assert.equal(next[2][2].revealed, false)
  assert.equal(isCleared(next), true)
  assert.equal(isCleared(board), false)
})

test('flags protect covered cells until cancelled, including during flood reveal', () => {
  const board = smallBoard()
  const flagged = toggleFlag(board, 0, 1)
  assert.equal(board[0][1].flagged, false)
  assert.equal(flagged[0][1].flagged, true)
  const next = reveal(flagged, 0, 0)
  assert.equal(next[0][1].revealed, false)
  assert.equal(isCleared(next), false)
  assert.equal(toggleFlag(next, 0, 0), next)
  const unflagged = toggleFlag(next, 0, 1)
  assert.equal(unflagged[0][1].flagged, false)
  assert.equal(isCleared(reveal(unflagged, 0, 1)), true)
})

test('adjacent counts include diagonals and stay within board edges', () => {
  const board = createBoard(9, 9, 10, 4, 4)
  const minePositions = board.flatMap((row, r) =>
    row.flatMap((cell, c) => (cell.mine ? [[r, c]] : [])),
  )
  board.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (!cell.mine)
        assert.equal(
          cell.adjacent,
          minePositions.filter(([y, x]) => Math.abs(y - r) <= 1 && Math.abs(x - c) <= 1).length,
        )
    }),
  )
})

test('high-density custom boards still guarantee a safe first cell and exact mine count', () => {
  const board = createBoard(4, 4, 15, 2, 2)
  assert.equal(board[2][2].mine, false)
  assert.equal(board.flat().filter((c) => c.mine).length, 15)
})

test('chordReveal opens unflagged neighbors when flags match and detects wrong flags', () => {
  const board = reveal(smallBoard(), 1, 1)
  // Flag count is 0, adjacent is 1 -> no-op
  const noop = chordReveal(board, 1, 1)
  assert.equal(noop.changed, false)
  assert.equal(noop.hitMine, null)

  // Correctly flag the mine at (2, 2), then chord at (1, 1) clears the board
  const flaggedCorrect = toggleFlag(board, 2, 2)
  const cleared = chordReveal(flaggedCorrect, 1, 1)
  assert.equal(cleared.changed, true)
  assert.equal(cleared.hitMine, null)
  assert.equal(isCleared(cleared.board), true)

  // Wrong flag at (0, 0), then chord at (1, 1) triggers mine at (2, 2)
  const flaggedWrong = toggleFlag(board, 0, 0)
  const boom = chordReveal(flaggedWrong, 1, 1)
  assert.equal(boom.changed, true)
  assert.deepEqual(boom.hitMine, [2, 2])
})

test('validateCustomConfig enforces board dimensions and mine bounds', () => {
  assert.deepEqual(validateCustomConfig(12, 12, 24), { cols: 12, rows: 12, mines: 24 })
  assert.equal(validateCustomConfig(1, 10, 5), null)
  assert.equal(validateCustomConfig(51, 10, 5), null)
  assert.equal(validateCustomConfig(10, 41, 5), null)
  assert.equal(validateCustomConfig(4, 4, 16), null)
  assert.equal(validateCustomConfig(4, 4, 0), null)
})
