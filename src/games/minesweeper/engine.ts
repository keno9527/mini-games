export type CellState = {
  mine: boolean
  revealed: boolean
  flagged: boolean
  adjacent: number
}

export type Difficulty = '简单' | '中等' | '复杂'

export interface BoardConfig {
  rows: number
  cols: number
  mines: number
}

export const CONFIGS: Record<Difficulty, BoardConfig> = {
  简单: { rows: 9, cols: 9, mines: 10 },
  中等: { rows: 16, cols: 16, mines: 40 },
  复杂: { rows: 16, cols: 30, mines: 99 },
}

export const CUSTOM_LIMITS = {
  minCols: 2,
  maxCols: 50,
  minRows: 2,
  maxRows: 40,
} as const

export function validateCustomConfig(
  cols: number,
  rows: number,
  mines: number,
): BoardConfig | null {
  if (
    !Number.isInteger(cols) ||
    !Number.isInteger(rows) ||
    !Number.isInteger(mines) ||
    cols < CUSTOM_LIMITS.minCols ||
    cols > CUSTOM_LIMITS.maxCols ||
    rows < CUSTOM_LIMITS.minRows ||
    rows > CUSTOM_LIMITS.maxRows
  ) {
    return null
  }
  const maxMines = cols * rows - 1
  if (mines < 1 || mines > maxMines) return null
  return { rows, cols, mines }
}

export function createEmptyBoard(rows: number, cols: number): CellState[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      mine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    })),
  )
}

export function createBoard(
  rows: number,
  cols: number,
  mines: number,
  skipR: number,
  skipC: number,
  rng: () => number = Math.random,
): CellState[][] {
  const board = createEmptyBoard(rows, cols)
  const total = rows * cols
  const clampedMines = Math.max(0, Math.min(mines, total - 1))

  const safe = new Set<number>([skipR * cols + skipC])
  const near: number[] = []
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const nr = skipR + dr
      const nc = skipC + dc
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        near.push(nr * cols + nc)
      }
    }
  }
  if (clampedMines <= total - near.length - 1) {
    for (const idx of near) safe.add(idx)
  }

  const pool: number[] = []
  for (let i = 0; i < total; i++) {
    if (!safe.has(i)) pool.push(i)
  }

  for (let i = 0; i < clampedMines; i++) {
    const j = i + Math.floor(rng() * (pool.length - i))
    const picked = pool[j]
    pool[j] = pool[i]
    pool[i] = picked
    const r = Math.floor(picked / cols)
    const c = picked % cols
    board[r][c].mine = true
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c].mine) continue
      let count = 0
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr
          const nc = c + dc
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc].mine) count++
        }
      }
      board[r][c].adjacent = count
    }
  }
  return board
}

export function reveal(board: CellState[][], r: number, c: number): CellState[][] {
  const b = board.map((row) => row.map((cell) => ({ ...cell })))
  const stack: [number, number][] = [[r, c]]
  while (stack.length > 0) {
    const [cr, cc] = stack.pop()!
    const cell = b[cr][cc]
    if (cell.revealed || cell.flagged || cell.mine) continue
    cell.revealed = true
    if (cell.adjacent === 0) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = cr + dr
          const nc = cc + dc
          if (nr >= 0 && nr < b.length && nc >= 0 && nc < b[0].length && !b[nr][nc].revealed) {
            stack.push([nr, nc])
          }
        }
      }
    }
  }
  return b
}

export interface ChordResult {
  board: CellState[][]
  hitMine: [number, number] | null
  changed: boolean
}

export function chordReveal(board: CellState[][], r: number, c: number): ChordResult {
  const origin = board[r]?.[c]
  if (!origin || !origin.revealed || origin.adjacent <= 0) {
    return { board, hitMine: null, changed: false }
  }

  const rows = board.length
  const cols = board[0]?.length ?? 0
  let flagCount = 0
  const unflaggedNeighbors: [number, number][] = []

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const nr = r + dr
      const nc = c + dc
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue
      const neighbor = board[nr][nc]
      if (neighbor.flagged) flagCount++
      else if (!neighbor.revealed) unflaggedNeighbors.push([nr, nc])
    }
  }

  if (flagCount !== origin.adjacent || unflaggedNeighbors.length === 0) {
    return { board, hitMine: null, changed: false }
  }

  const next = board.map((row) => row.map((cell) => ({ ...cell })))
  const stack: [number, number][] = [...unflaggedNeighbors]
  while (stack.length > 0) {
    const [cr, cc] = stack.pop()!
    const cell = next[cr][cc]
    if (cell.revealed || cell.flagged) continue
    if (cell.mine) {
      return { board: next, hitMine: [cr, cc], changed: true }
    }
    cell.revealed = true
    if (cell.adjacent === 0) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = cr + dr
          const nc = cc + dc
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !next[nr][nc].revealed) {
            stack.push([nr, nc])
          }
        }
      }
    }
  }

  return { board: next, hitMine: null, changed: true }
}

export function toggleFlag(board: CellState[][], r: number, c: number): CellState[][] {
  if (board[r][c].revealed) return board
  return board.map((row, rowIndex) =>
    row.map((cell, colIndex) =>
      rowIndex === r && colIndex === c ? { ...cell, flagged: !cell.flagged } : cell,
    ),
  )
}

export function isCleared(board: CellState[][]): boolean {
  return board.every((row) => row.every((cell) => cell.mine || cell.revealed))
}
