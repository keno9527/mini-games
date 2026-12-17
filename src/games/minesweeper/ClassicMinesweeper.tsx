import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react'
import { GameToolbar } from '@/components/GameToolbar'
import { isGameShortcut } from '@/features/games/keyboard'
import type { GameComponentProps } from '@/games/manifest'
import { useGamePlay } from '@/hooks/useGamePlay'
import { useGameRecord } from '@/hooks/useGameRecord'
import {
  CUSTOM_LIMITS,
  chordReveal,
  createBoard,
  createEmptyBoard,
  isCleared,
  reveal,
  toggleFlag,
  validateCustomConfig,
  type BoardConfig,
  type CellState,
} from './engine'
import './classic-minesweeper.css'

type PresetKey = 'easy' | 'medium' | 'hard'
type LevelKey = PresetKey | 'custom'
type GameStatus = 'ready' | 'playing' | 'won' | 'lost'
type ActionMode = 'open' | 'flag'

interface LevelSpec extends BoardConfig {
  name: string
}

const PRESETS: Record<PresetKey, LevelSpec> = {
  easy: { name: '初级', cols: 9, rows: 9, mines: 10 },
  medium: { name: '中级', cols: 16, rows: 16, mines: 40 },
  hard: { name: '高级', cols: 30, rows: 16, mines: 99 },
}

const SOUND_KEY = 'mini-games:minesweeper:classic-audio:v1'

function recordsStorageKey(userId?: string): string {
  return `mini-games:minesweeper:classic-times:v1:${userId ?? 'guest'}`
}

function loadRecords(userId?: string): { records: Record<string, number>; persistent: boolean } {
  const out: Record<string, number> = {}
  try {
    const raw = localStorage.getItem(recordsStorageKey(userId))
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>
      for (const [key, time] of Object.entries(parsed)) {
        if (
          (key in PRESETS || /^\d+x\d+x\d+$/.test(key)) &&
          typeof time === 'number' &&
          Number.isSafeInteger(time) &&
          time >= 0
        ) {
          out[key] = time
        }
      }
    }
    return { records: out, persistent: true }
  } catch {
    return { records: out, persistent: false }
  }
}

function loadSoundPref(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off'
  } catch {
    return true
  }
}

function formatTime(seconds: number | undefined): string {
  if (seconds == null) return '--:--'
  const m = String(Math.floor(seconds / 60)).padStart(2, '0')
  const s = String(seconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

function recordKeyFor(level: LevelKey, cfg: BoardConfig): string {
  return level === 'custom' ? `${cfg.cols}x${cfg.rows}x${cfg.mines}` : level
}

function spawnConfetti(): void {
  if (typeof window === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const palette = ['#ffdf49', '#ff735a', '#5ef2da', '#ffffff', '#3e96ed']
  for (let i = 0; i < 48; i++) {
    const bit = document.createElement('i')
    bit.className = 'ms-classic-confetti'
    bit.style.background = palette[i % palette.length]
    bit.style.left = `${Math.random() * 98}%`
    bit.style.animationDelay = `${Math.random() * 0.75}s`
    bit.style.setProperty('--drift', `${Math.random() * 160 - 80}px`)
    bit.onanimationend = () => bit.remove()
    document.body.append(bit)
  }
}

export function ClassicMinesweeper({ userId, gameId }: GameComponentProps) {
  const [level, setLevel] = useState<LevelKey>('easy')
  const [customConfig, setCustomConfig] = useState<BoardConfig>({ cols: 12, rows: 12, mines: 24 })
  const activeConfig: BoardConfig = level === 'custom' ? customConfig : PRESETS[level]

  const [board, setBoard] = useState<CellState[][]>(() =>
    createEmptyBoard(PRESETS.easy.rows, PRESETS.easy.cols),
  )
  const [status, setStatus] = useState<GameStatus>('ready')
  const [blastIndex, setBlastIndex] = useState<number>(-1)
  const [actionMode, setActionMode] = useState<ActionMode>('open')
  const [elapsed, setElapsed] = useState<number>(0)
  const [message, setMessage] = useState<string>('')
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>('新游戏，9 列 9 行，10 颗雷')
  const [pressing, setPressing] = useState(false)
  const [mismatchIndex, setMismatchIndex] = useState<number>(-1)
  const [cursor, setCursor] = useState<number>(0)
  const [overview, setOverview] = useState(false)
  const [tilePx, setTilePx] = useState(42)
  const [canZoom, setCanZoom] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundPref())

  const initialStorage = useMemo(() => loadRecords(userId), [userId])
  const [records, setRecords] = useState<Record<string, number>>(initialStorage.records)
  const [persistent, setPersistent] = useState<boolean>(initialStorage.persistent)

  const [customDraft, setCustomDraft] = useState({ cols: 12, rows: 12, mines: 24 })

  const stageRef = useRef<HTMLDivElement | null>(null)
  const wellRef = useRef<HTMLDivElement | null>(null)
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([])
  const customDialogRef = useRef<HTMLDialogElement | null>(null)
  const recordsDialogRef = useRef<HTMLDialogElement | null>(null)
  const guideDialogRef = useRef<HTMLDialogElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const startedAtRef = useRef<number>(0)
  const touchInputRef = useRef<boolean>(false)

  const record = useGameRecord({ userId, gameId })
  const play = useGamePlay(gameId, status === 'playing' ? 'playing' : 'idle')
  const finished = status === 'won' || status === 'lost'

  const playNotes = useCallback(
    (notes: number[]) => {
      if (!soundEnabled || typeof window === 'undefined') return
      const AC =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AC()
        }
        const ctx = audioCtxRef.current
        if (ctx.state === 'suspended') void ctx.resume()
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          const at = ctx.currentTime + i * 0.085
          osc.type = 'triangle'
          osc.frequency.value = freq
          gain.gain.setValueAtTime(0.075, at)
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14)
          osc.connect(gain).connect(ctx.destination)
          osc.start(at)
          osc.stop(at + 0.15)
        })
      } catch {
        // Ignore audio errors
      }
    },
    [soundEnabled],
  )

  // Clean up audio & confetti on unmount
  useEffect(() => {
    return () => {
      document.querySelectorAll('.ms-classic-confetti').forEach((node) => node.remove())
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {})
        audioCtxRef.current = null
      }
    }
  }, [])

  // Timer tick while playing
  useEffect(() => {
    if (status !== 'playing') return
    const id = window.setInterval(() => {
      setElapsed(Math.floor((performance.now() - startedAtRef.current) / 1000))
    }, 200)
    return () => window.clearInterval(id)
  }, [status])

  // Clear pressing expression on pointerup/blur
  useEffect(() => {
    const clear = () => setPressing(false)
    window.addEventListener('pointerup', clear)
    window.addEventListener('pointercancel', clear)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('pointerup', clear)
      window.removeEventListener('pointercancel', clear)
      window.removeEventListener('blur', clear)
    }
  }, [])

  // Responsive board tile sizing
  const computeTileSize = useCallback(() => {
    const stageWidth = stageRef.current?.clientWidth ?? Math.min(window.innerWidth - 32, 960)
    const availW = Math.max(240, stageWidth - 84)
    const availH = Math.max(260, window.innerHeight - 360)
    const fit = Math.min(availW / activeConfig.cols, availH / activeConfig.rows)
    const coarse = window.matchMedia?.('(pointer: coarse), (max-width: 600px)').matches
    const minTile = coarse ? 30 : 22
    const normal = Math.max(minTile, Math.min(48, Math.floor(fit)))
    const zoomable = normal > fit + 0.5
    setCanZoom(zoomable)
    if (!zoomable && overview) {
      setOverview(false)
      setTilePx(normal)
      return
    }
    setTilePx(overview && zoomable ? Math.max(12, Math.floor(fit * 10) / 10) : normal)
  }, [activeConfig.cols, activeConfig.rows, overview])

  useEffect(() => {
    computeTileSize()
    window.addEventListener('resize', computeTileSize)
    return () => window.removeEventListener('resize', computeTileSize)
  }, [computeTileSize])

  const resetGame = useCallback(
    (nextLevel: LevelKey = level, nextCustom?: BoardConfig) => {
      const cfg = nextLevel === 'custom' ? (nextCustom ?? customConfig) : PRESETS[nextLevel]
      setLevel(nextLevel)
      if (nextCustom) setCustomConfig(nextCustom)
      setBoard(createEmptyBoard(cfg.rows, cfg.cols))
      setStatus('ready')
      setBlastIndex(-1)
      setActionMode('open')
      setElapsed(0)
      setMessage('')
      setPressing(false)
      setMismatchIndex(-1)
      setCursor(0)
      setOverview(false)
      setStatusAnnouncement(`新游戏，${cfg.cols} 列 ${cfg.rows} 行，${cfg.mines} 颗雷`)
      play.stop()
      record.reset()
      document.querySelectorAll('.ms-classic-confetti').forEach((node) => node.remove())
      wellRef.current?.scrollTo(0, 0)
    },
    [customConfig, level, play, record],
  )

  // Global R shortcut for restart
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isGameShortcut(event) || event.repeat) return
      if (event.key.toLowerCase() === 'r') {
        event.preventDefault()
        resetGame()
        tileRefs.current[0]?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetGame])

  const finishRound = useCallback(
    (outcome: 'won' | 'lost', cfg: BoardConfig, currentLevel: LevelKey) => {
      const seconds =
        startedAtRef.current > 0 ? Math.floor((performance.now() - startedAtRef.current) / 1000) : 0
      setElapsed(seconds)
      setStatus(outcome)
      play.stop()

      if (outcome === 'won') {
        const key = recordKeyFor(currentLevel, cfg)
        let nextMsg = '扫雷成功！'
        setRecords((prev) => {
          if (prev[key] == null || seconds < prev[key]) {
            const updated = { ...prev, [key]: seconds }
            try {
              localStorage.setItem(recordsStorageKey(userId), JSON.stringify(updated))
            } catch {
              setPersistent(false)
            }
            nextMsg = `新纪录！${formatTime(seconds)}`
            return updated
          }
          return prev
        })
        setMessage(nextMsg)
        setStatusAnnouncement(`${nextMsg} 用时 ${formatTime(seconds)}`)
        spawnConfetti()
        playNotes([523, 659, 784, 1047])
        void record.submit({
          result: 'win',
          score: Math.max(100, 10000 - seconds * 10),
          duration: Math.max(1, seconds),
        })
      } else {
        setMessage('踩到雷了！')
        setStatusAnnouncement(`踩到雷了！用时 ${formatTime(seconds)}`)
        playNotes([220, 165, 110])
      }
    },
    [play, playNotes, record, userId],
  )

  const handleFlag = useCallback(
    (index: number) => {
      if (finished) return
      const r = Math.floor(index / activeConfig.cols)
      const c = index % activeConfig.cols
      if (board[r][c].revealed) return
      const next = toggleFlag(board, r, c)
      setBoard(next)
      playNotes([next[r][c].flagged ? 784 : 440])
    },
    [activeConfig.cols, board, finished, playNotes],
  )

  const handleReveal = useCallback(
    (index: number) => {
      if (finished) return
      const r = Math.floor(index / activeConfig.cols)
      const c = index % activeConfig.cols
      const cell = board[r][c]
      if (cell.revealed || cell.flagged) return

      let workingBoard = board
      if (status === 'ready') {
        workingBoard = createBoard(activeConfig.rows, activeConfig.cols, activeConfig.mines, r, c)
        startedAtRef.current = performance.now()
        setStatus('playing')
        play.start()
        record.start()
      }

      if (workingBoard[r][c].mine) {
        setBoard(workingBoard)
        setBlastIndex(index)
        finishRound('lost', activeConfig, level)
        return
      }

      const opened = reveal(workingBoard, r, c)
      if (isCleared(opened)) {
        const autoFlagged = opened.map((row) =>
          row.map((item) => (item.mine ? { ...item, flagged: true } : item)),
        )
        setBoard(autoFlagged)
        finishRound('won', activeConfig, level)
      } else {
        setBoard(opened)
        playNotes([540])
      }
    },
    [activeConfig, board, finishRound, finished, level, play, playNotes, record, status],
  )

  const handleChord = useCallback(
    (index: number) => {
      if (finished || status !== 'playing') return
      const r = Math.floor(index / activeConfig.cols)
      const c = index % activeConfig.cols
      const cell = board[r][c]
      if (!cell.revealed || cell.adjacent <= 0) return

      const res = chordReveal(board, r, c)
      if (!res.changed) {
        setMismatchIndex(index)
        window.setTimeout(() => setMismatchIndex((cur) => (cur === index ? -1 : cur)), 240)
        return
      }
      if (res.hitMine) {
        const [hr, hc] = res.hitMine
        setBoard(res.board)
        setBlastIndex(hr * activeConfig.cols + hc)
        finishRound('lost', activeConfig, level)
        return
      }
      if (isCleared(res.board)) {
        const autoFlagged = res.board.map((row) =>
          row.map((item) => (item.mine ? { ...item, flagged: true } : item)),
        )
        setBoard(autoFlagged)
        finishRound('won', activeConfig, level)
      } else {
        setBoard(res.board)
        playNotes([540])
      }
    },
    [activeConfig, board, finishRound, finished, level, playNotes, status],
  )

  const flaggedCount = useMemo(
    () => board.reduce((sum, row) => sum + row.filter((cell) => cell.flagged).length, 0),
    [board],
  )
  const remainingMines = activeConfig.mines - flaggedCount
  const currentRecordKey = recordKeyFor(level, activeConfig)
  const currentBest = records[currentRecordKey]

  const allRecordKeys = useMemo(() => {
    const keys = new Set<string>([
      'easy',
      'medium',
      'hard',
      currentRecordKey,
      ...Object.keys(records),
    ])
    return Array.from(keys)
  }, [currentRecordKey, records])

  const customMaxMines = Math.max(1, customDraft.cols * customDraft.rows - 1)
  const customValid =
    validateCustomConfig(customDraft.cols, customDraft.rows, customDraft.mines) !== null

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault()
    const valid = validateCustomConfig(customDraft.cols, customDraft.rows, customDraft.mines)
    if (!valid) return
    customDialogRef.current?.close()
    resetGame('custom', valid)
  }

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev
      try {
        localStorage.setItem(SOUND_KEY, next ? 'on' : 'off')
      } catch {
        setPersistent(false)
      }
      if (next) {
        // Play confirmation tone with immediate audio context
        const AC =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (AC) {
          try {
            if (!audioCtxRef.current) audioCtxRef.current = new AC()
            const ctx = audioCtxRef.current
            if (ctx.state === 'suspended') void ctx.resume()
            ;[659, 880].forEach((freq, i) => {
              const osc = ctx.createOscillator()
              const gain = ctx.createGain()
              const at = ctx.currentTime + i * 0.085
              osc.type = 'triangle'
              osc.frequency.value = freq
              gain.gain.setValueAtTime(0.075, at)
              gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14)
              osc.connect(gain).connect(ctx.destination)
              osc.start(at)
              osc.stop(at + 0.15)
            })
          } catch {
            // Ignore audio errors
          }
        }
      }
      return next
    })
  }

  return (
    <div className="ms-classic">
      <svg className="ms-classic-sprites" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <symbol id="msc-mine" viewBox="0 0 20 20">
          <path
            fill="#1f2c44"
            d="M9 0h2v3h3v1h1V3h1V2h2v2h-1v1h-1v1h1v3h3v2h-3v3h-1v1h1v1h1v2h-2v-1h-1v-1h-1v1h-3v3H9v-3H6v-1H5v1H4v1H2v-2h1v-1h1v-1H3v-3H0V9h3V6h1V5H3V4H2V2h2v1h1v1h1V3h3z"
          />
          <path fill="#536584" d="M7 5h6v1h1v1h1v6h-1v1h-1v1H7v-1H6v-1H5V7h1V6h1z" />
          <path fill="#344462" d="M14 7h1v6h-1v1h-1v1H7v-1H6v-1H5v-2h3v1h4v-1h1V9h1z" />
          <path fill="#fff" d="M7 6h3v2H8v2H6V7h1z" />
        </symbol>
        <symbol id="msc-flag" viewBox="0 0 20 20">
          <path
            fill="#23324b"
            d="M12 1h3v14h2v2h2v2H7v-2h2v-2h3v-3H9v-1H6v-1H3V9H1V6h2V5h3V4h3V3h3z"
          />
          <path fill="#ff4a47" d="M12 4h1v7h-1v-1H9V9H6V8H3V7h3V6h3V5h3z" />
          <path fill="#ff9a6a" d="M12 4h1v1h-1v1H9V5h3z" />
          <path fill="#b92c42" d="M9 8h4v3h-1v-1H9zM6 8h3v1H6z" />
          <path fill="#63748b" d="M10 16h6v1h-6z" />
        </symbol>
        <symbol id="msc-clock" viewBox="0 0 20 20">
          <path
            fill="#23324b"
            d="M7 0h6v2h-2v1h3v1h1V3h1V2h1v1h1v1h1v1h-1v1h-1v2h1v7h-1v2h-2v2h-2v1H7v-1H5v-2H3v-2H2V8h1V6h2V4h2V3h2V2H7z"
          />
          <path fill="#459cff" d="M7 5h6v1h2v2h1v7h-1v1h-2v2H7v-2H5v-1H4V8h1V6h2z" />
          <path fill="#eeffff" d="M8 6h4v1h2v2h1v5h-1v1h-1v1h-1v1H8v-1H7v-1H6v-1H5V9h1V7h2z" />
          <path fill="#23324b" d="M9 7h2v4h2v2H9z" />
        </symbol>
        <symbol id="msc-shovel" viewBox="0 0 20 20">
          <path
            fill="#23324b"
            d="M13 0h2v1h1v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-5v1h-1v1h-1v1h1v1h1v2h-1v1h-1v1h-1v1H8v1H5v1H0v-5h1v-3h1v-2h1V9h1V8h1V7h2v1h1v1h1V8h1V7h1V2h1V1h1z"
          />
          <path fill="#d8793a" d="M13 2h2v1h-1v1h-1v2h1v1h2V6h1V5h1v2h-1v1h-4V7h-1V3h1z" />
          <path
            fill="#a5d1ed"
            d="M6 9h1v1h1v1h1v1h1v1h1v1h-1v1H9v1H7v1H4v1H2v-2h1v-3h1v-2h1v-1h1z"
          />
          <path fill="#5e82aa" d="M9 13h2v1h-1v1H9v1H7v1H4v-1h2v-1h2v-1h1z" />
          <path fill="#ffe5a3" d="M11 8h1v1h-1v1h-1v1H9v-1h1V9h1z" />
          <path fill="white" d="M6 10h1v2H6v1H5v1H4v-2h1v-1h1z" />
        </symbol>
        <symbol id="msc-sliders" viewBox="0 0 20 20">
          <path
            fill="currentColor"
            d="M0 4h4V2h5v2h11v2H9v2H4V6H0zm0 10h11v-2h5v2h4v2h-4v2h-5v-2H0z"
          />
        </symbol>
      </svg>

      <GameToolbar>
        <button
          data-game-control
          type="button"
          onClick={() => recordsDialogRef.current?.showModal()}
        >
          最佳 {formatTime(currentBest)}
        </button>
        <button
          data-game-control
          type="button"
          aria-pressed={soundEnabled}
          onClick={handleToggleSound}
        >
          {soundEnabled ? '音效：开' : '音效：关'}
        </button>
        <button data-game-control type="button" onClick={() => guideDialogRef.current?.showModal()}>
          玩法说明
        </button>
      </GameToolbar>

      <div ref={stageRef} className="ms-classic-stage">
        <section
          className={`ms-classic-console${pressing ? ' is-pressing' : ''}`}
          data-state={status}
          aria-label="晴空扫雷棋盘"
          style={
            {
              '--cols': activeConfig.cols,
              '--tile': `${tilePx}px`,
            } as CSSProperties
          }
        >
          <div className="ms-classic-levels" role="group" aria-label="难度选择">
            {(['easy', 'medium', 'hard'] as const).map((key) => {
              const spec = PRESETS[key]
              return (
                <button
                  key={key}
                  type="button"
                  title={`${spec.cols} × ${spec.rows} · ${spec.mines} 雷`}
                  aria-pressed={level === key}
                  onClick={() => resetGame(key)}
                >
                  {spec.name}
                </button>
              )
            })}
            <button
              type="button"
              aria-pressed={level === 'custom'}
              aria-haspopup="dialog"
              onClick={() => {
                setCustomDraft({ ...customConfig })
                customDialogRef.current?.showModal()
              }}
            >
              <svg aria-hidden="true">
                <use href="#msc-sliders" />
              </svg>
              自定义
            </button>
          </div>

          <div className="ms-classic-dashboard">
            <div
              className={`ms-classic-stat${remainingMines < 0 ? ' is-debt' : ''}`}
              title="剩余雷数"
            >
              <svg aria-hidden="true">
                <use href="#msc-flag" />
              </svg>
              <output aria-label="剩余雷数">
                {remainingMines < 0 ? '−' : ''}
                {String(Math.abs(remainingMines)).padStart(remainingMines < 0 ? 2 : 3, '0')}
              </output>
            </div>

            <button
              type="button"
              className="ms-classic-key is-gold ms-classic-restart"
              aria-label="重新开始"
              title="重新开始 (R)"
              onClick={() => resetGame()}
            >
              <svg viewBox="0 0 22 22" aria-hidden="true">
                <path className="msc-eyes" d="M5 5h3v6H5zm9 0h3v6h-3z" />
                <path
                  className="msc-smile"
                  d="M4 13h2v2h2v1h6v-1h2v-2h2v3h-2v2h-2v1H8v-1H6v-2H4z"
                />
                <path className="msc-surprise" d="M9 13h4v1h1v5H8v-5h1z" />
                <path
                  className="msc-shades"
                  d="M1 5h20v2h-1v4h-2v1h-4v-1h-2V8h-2v3H8v1H4v-1H2V7H1z"
                />
                <path
                  className="msc-defeat"
                  d="M3 5h2v2h2V5h2v2H7v2h2v2H7V9H5v2H3V9h2V7H3zm10 0h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2zM6 19v-3h2v-2h6v2h2v3h-2v-2H8v2z"
                />
              </svg>
            </button>

            <div className="ms-classic-stat" title="已用时间">
              <svg aria-hidden="true">
                <use href="#msc-clock" />
              </svg>
              <span role="timer" aria-label="已用时间">
                {formatTime(elapsed)}
              </span>
            </div>
          </div>

          <div ref={wellRef} className="ms-classic-well">
            <div
              className="ms-classic-board"
              role="group"
              aria-label={`雷区，${activeConfig.cols} 列 ${activeConfig.rows} 行`}
              onMouseDown={(e) => {
                if (e.button === 1) e.preventDefault()
              }}
            >
              {board.flat().map((cell, i) => {
                const row = Math.floor(i / activeConfig.cols) + 1
                const col = (i % activeConfig.cols) + 1
                let tileClasses = 'ms-classic-tile'
                let symbol: 'msc-flag' | 'msc-mine' | '' = ''
                let label = '未翻开'

                if (cell.revealed) {
                  tileClasses += cell.adjacent
                    ? ` is-opened is-number n${cell.adjacent}`
                    : ' is-opened'
                  label = cell.adjacent ? `${cell.adjacent} 雷` : '空白'
                } else if (cell.flagged) {
                  const wrong = status === 'lost' && !cell.mine
                  tileClasses += wrong ? ' is-opened is-wrong' : ' is-covered is-flagged'
                  symbol = 'msc-flag'
                  label = wrong ? '标错旗' : '已插旗'
                } else if (cell.mine && status === 'lost') {
                  tileClasses += i === blastIndex ? ' is-opened is-blast' : ' is-opened'
                  symbol = 'msc-mine'
                  label = '地雷'
                } else {
                  tileClasses += ' is-covered'
                }

                if (mismatchIndex === i) {
                  tileClasses += ' is-mismatch'
                }

                return (
                  <button
                    key={i}
                    ref={(node) => {
                      tileRefs.current[i] = node
                    }}
                    type="button"
                    tabIndex={cursor === i ? 0 : -1}
                    className={tileClasses}
                    aria-label={`${row} 行 ${col} 列，${label}`}
                    onFocus={() => setCursor(i)}
                    onPointerDown={(e) => {
                      touchInputRef.current = e.pointerType === 'touch'
                      if (!finished && e.button === 0 && !cell.revealed) setPressing(true)
                    }}
                    onClick={(e) => {
                      const quick = touchInputRef.current || e.detail === 0
                      if (cell.revealed && quick) {
                        handleChord(i)
                      } else if (actionMode === 'flag') {
                        handleFlag(i)
                      } else {
                        handleReveal(i)
                      }
                    }}
                    onDoubleClick={() => handleChord(i)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      handleFlag(i)
                    }}
                    onAuxClick={(e) => {
                      if (e.button === 1) handleChord(i)
                    }}
                    onKeyDown={(e) => {
                      if (e.key.toLowerCase() === 'f' && !e.repeat && !e.ctrlKey && !e.metaKey) {
                        e.preventDefault()
                        handleFlag(i)
                        return
                      }
                      const moves: Record<string, number> = {
                        ArrowUp: -activeConfig.cols,
                        ArrowDown: activeConfig.cols,
                        ArrowLeft: -1,
                        ArrowRight: 1,
                      }
                      const delta = moves[e.key]
                      if (!delta) return
                      e.preventDefault()
                      if (e.key === 'ArrowLeft' && i % activeConfig.cols === 0) return
                      if (e.key === 'ArrowRight' && i % activeConfig.cols === activeConfig.cols - 1)
                        return
                      tileRefs.current[i + delta]?.focus()
                    }}
                  >
                    {symbol ? (
                      <svg aria-hidden="true">
                        <use href={`#${symbol}`} />
                      </svg>
                    ) : cell.revealed && cell.adjacent > 0 ? (
                      cell.adjacent
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="ms-classic-bottom">
            {!finished ? (
              <div className="ms-classic-modes" role="group" aria-label="操作模式">
                <button
                  type="button"
                  className="ms-classic-key"
                  aria-pressed={actionMode === 'open'}
                  onClick={() => setActionMode('open')}
                >
                  <svg aria-hidden="true">
                    <use href="#msc-shovel" />
                  </svg>
                  翻开
                </button>
                <button
                  type="button"
                  className="ms-classic-key"
                  aria-pressed={actionMode === 'flag'}
                  onClick={() => setActionMode('flag')}
                >
                  <svg aria-hidden="true">
                    <use href="#msc-flag" />
                  </svg>
                  插旗
                </button>
              </div>
            ) : (
              <div className="ms-classic-result">
                <strong className="ms-classic-message">{message}</strong>
                <button
                  type="button"
                  className="ms-classic-key is-gold"
                  onClick={() => resetGame()}
                >
                  再来一局
                </button>
              </div>
            )}

            {canZoom && (
              <button
                type="button"
                className="ms-classic-key"
                aria-pressed={overview}
                onClick={() => setOverview((v) => !v)}
              >
                {overview ? '放大' : '全览'}
              </button>
            )}
          </div>

          <div className="sr-only" role="status">
            {statusAnnouncement}
          </div>
        </section>
      </div>

      {/* Custom Difficulty Dialog */}
      <dialog
        ref={customDialogRef}
        className="ms-classic-dialog game-controls"
        aria-labelledby="msc-custom-title"
      >
        <form onSubmit={handleCustomSubmit}>
          <div className="ms-classic-dialog-head">
            <h2 id="msc-custom-title">自定义难度</h2>
            <button
              data-game-control
              type="button"
              onClick={() => customDialogRef.current?.close()}
            >
              关闭
            </button>
          </div>
          <div className="ms-classic-fields">
            <label>
              列数
              <input
                type="number"
                inputMode="numeric"
                min={CUSTOM_LIMITS.minCols}
                max={CUSTOM_LIMITS.maxCols}
                value={customDraft.cols}
                onChange={(e) =>
                  setCustomDraft((d) => ({ ...d, cols: Number(e.target.value) || 0 }))
                }
                required
              />
            </label>
            <label>
              行数
              <input
                type="number"
                inputMode="numeric"
                min={CUSTOM_LIMITS.minRows}
                max={CUSTOM_LIMITS.maxRows}
                value={customDraft.rows}
                onChange={(e) =>
                  setCustomDraft((d) => ({ ...d, rows: Number(e.target.value) || 0 }))
                }
                required
              />
            </label>
            <label>
              雷数
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={customMaxMines}
                value={customDraft.mines}
                onChange={(e) =>
                  setCustomDraft((d) => ({ ...d, mines: Number(e.target.value) || 0 }))
                }
                required
              />
            </label>
          </div>
          <p className="ms-classic-dialog-note">
            {customValid
              ? `可放置 1–${customMaxMines} 颗雷。空间充足时，首格及周围八格均安全。`
              : `请输入 ${CUSTOM_LIMITS.minCols}–${CUSTOM_LIMITS.maxCols} 列、${CUSTOM_LIMITS.minRows}–${CUSTOM_LIMITS.maxRows} 行，且雷数小于总格数。`}
          </p>
          <div className="ms-classic-dialog-actions">
            <button
              data-game-control
              type="button"
              onClick={() => customDialogRef.current?.close()}
            >
              取消
            </button>
            <button
              data-game-control
              type="submit"
              className="game-primary"
              disabled={!customValid}
            >
              开始游戏
            </button>
          </div>
        </form>
      </dialog>

      {/* Records Dialog */}
      <dialog
        ref={recordsDialogRef}
        className="ms-classic-dialog game-controls"
        aria-labelledby="msc-scores-title"
      >
        <div className="ms-classic-dialog-head">
          <h2 id="msc-scores-title">最佳成绩</h2>
          <button data-game-control type="button" onClick={() => recordsDialogRef.current?.close()}>
            关闭
          </button>
        </div>
        <ul className="ms-classic-score-list">
          {allRecordKeys.map((key) => {
            const preset = key in PRESETS ? PRESETS[key as PresetKey] : null
            const [c, r, m] = key.split('x')
            const name = preset ? preset.name : '自定义'
            const info = preset
              ? `${preset.cols} × ${preset.rows} · ${preset.mines} 雷`
              : `${c} × ${r} · ${m} 雷`
            return (
              <li key={key} className={key === currentRecordKey ? 'is-current' : undefined}>
                <span>{name}</span>
                <small>{info}</small>
                <b>{formatTime(records[key])}</b>
              </li>
            )
          })}
        </ul>
        <p className="ms-classic-dialog-note">
          {persistent
            ? '记录保存在当前浏览器中，并按玩家与自定义棋盘尺寸分别记录。'
            : '浏览器存储不可用，成绩仅在本次会话中保留。'}
        </p>
      </dialog>

      {/* Instructions Dialog */}
      <dialog
        ref={guideDialogRef}
        className="ms-classic-dialog game-controls"
        aria-labelledby="msc-guide-title"
      >
        <div className="ms-classic-dialog-head">
          <h2 id="msc-guide-title">玩法说明</h2>
          <button data-game-control type="button" onClick={() => guideDialogRef.current?.close()}>
            关闭
          </button>
        </div>
        <p className="ms-classic-dialog-note">
          翻开所有没有雷的格子即可过关。数字表示周围八格中的雷数。
        </p>
        <dl className="ms-classic-guide-dl">
          <dt>翻开</dt>
          <dd>左键点击。首次翻开才开始计时，首格一定安全。</dd>
          <dt>插旗</dt>
          <dd>右键标记或取消。触屏可用棋盘下方的按钮切换操作模式。</dd>
          <dt>快开</dt>
          <dd>
            周围旗数与数字相同时，双击或中键点击数字，快速翻开周围未插旗的格子（触屏轻点数字即可）。标错旗也会踩雷。
          </dd>
          <dt>键盘</dt>
          <dd>方向键移动，空格/回车执行当前操作，F 插旗，R 重开。</dd>
        </dl>
      </dialog>
    </div>
  )
}
