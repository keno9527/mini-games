import { useCallback, useEffect, useEffectEvent, useReducer, useRef, useState } from 'react'
import { isGameShortcut } from '@/features/games/keyboard'
import { useGamePlay } from '@/hooks/useGamePlay'
import { ScrollAudio } from './audio.ts'
import {
  DASH_COOLDOWN,
  advanceJourney,
  currentMode,
  discoverWonderNear,
  requestDash,
  requestLeap,
  spawnWaterRipple,
  startJourney,
  startleEgrets,
  totalProgress,
  type JourneyEvent,
} from './engine.ts'
import {
  loadScrollSprites,
  renderScrollScene,
  type CanvasMetrics,
  type ScrollSprites,
} from './renderer.ts'
import {
  ATMOSPHERES,
  CONTEXTUAL_VERSES,
  type AtmosphereId,
  type ContextualVerse,
  type MasterScroll,
  type PlayStyle,
} from './scrolls.ts'

export interface ActiveVerse extends ContextualVerse {
  id: number
}

export interface AudioHandle {
  muted: boolean
  toggleMute: () => void
  engine: ScrollAudio
}

/**
 * Stable audio controller hook — `engine` identity NEVER changes across renders,
 * so muting or switching atmosphere never tears down the Canvas rAF loop.
 */
export function useScrollAudio(): AudioHandle {
  const engineRef = useRef<ScrollAudio | null>(null)
  if (!engineRef.current) {
    engineRef.current = new ScrollAudio()
  }
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    const audio = engineRef.current
    return () => {
      audio?.dispose()
    }
  }, [])

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev
      engineRef.current?.setMuted(next)
      if (!next) engineRef.current?.playSwitch(2)
      return next
    })
  }, [])

  return { muted, toggleMute, engine: engineRef.current }
}

const LEFT_KEYS = ['KeyA', 'ArrowLeft']
const RIGHT_KEYS = ['KeyD', 'ArrowRight']
const WIND_KEYS = ['KeyW', 'ArrowUp', 'Space']
const DUCK_KEYS = ['KeyS', 'ArrowDown']
const DASH_KEYS = ['ShiftLeft', 'ShiftRight', 'KeyJ']

export function useScrollJourney(
  gameId: string,
  scroll: MasterScroll,
  initialAtmosphere: AtmosphereId,
  playStyle: PlayStyle,
  audio: ScrollAudio,
) {
  const [run] = useState(() => startJourney(scroll, initialAtmosphere, playStyle))
  const [, refresh] = useReducer((n) => n + 1, 0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const dashBarRef = useRef<HTMLSpanElement>(null)
  const metricsRef = useRef<CanvasMetrics>({ waterlineY: 500, worldLeftX: 0, scrollPixelSpan: 2400 })
  const pressedRef = useRef(new Set<string>())
  const spritesRef = useRef<ScrollSprites | null>(null)
  const verseSeqRef = useRef(1)
  const verseTimerRef = useRef<number | null>(null)
  const lastTouchRippleRef = useRef(0)

  const [loading, setLoading] = useState<'pending' | 'ready' | 'failed'>('pending')
  const [unfurling, setUnfurling] = useState(true)
  const [paused, setPaused] = useState(false)
  const [theater, setTheater] = useState(false)
  const [atmosphere, setAtmosphereState] = useState<AtmosphereId>(initialAtmosphere)
  const [activeVerse, setActiveVerse] = useState<ActiveVerse | null>(null)

  const playing = !paused && run.phase === 'walk' && loading === 'ready'
  const animating = !paused && (run.phase === 'walk' || run.phase === 'refine') && loading === 'ready'
  useGamePlay(gameId, run.phase === 'complete' ? 'idle' : playing ? 'playing' : 'paused')

  const showVerse = useCallback((kind: keyof typeof CONTEXTUAL_VERSES) => {
    const pool = CONTEXTUAL_VERSES[kind]
    if (!pool.length) return
    const pick = pool[verseSeqRef.current % pool.length]
    verseSeqRef.current += 1
    setActiveVerse({ ...pick, id: verseSeqRef.current })
    if (verseTimerRef.current !== null) window.clearTimeout(verseTimerRef.current)
    verseTimerRef.current = window.setTimeout(() => {
      setActiveVerse(null)
    }, 5200)
  }, [])

  useEffect(() => {
    return () => {
      if (verseTimerRef.current !== null) window.clearTimeout(verseTimerRef.current)
    }
  }, [])

  useEffect(() => {
    audio.setAtmosphere(initialAtmosphere)
  }, [audio, initialAtmosphere])

  useEffect(() => {
    let active = true
    const fontWait =
      typeof document !== 'undefined' && document.fonts?.ready
        ? Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 450)),
          ])
        : Promise.resolve()

    Promise.all([loadScrollSprites(scroll), fontWait])
      .then(([sprites]) => {
        if (!active) return
        spritesRef.current = sprites
        setLoading('ready')
        showVerse('enter')
        window.setTimeout(() => {
          if (active) setUnfurling(false)
        }, 860)
      })
      .catch(() => {
        if (active) setLoading('failed')
      })

    return () => {
      active = false
    }
  }, [scroll, showVerse])

  const setAtmosphere = useCallback(
    (next: AtmosphereId) => {
      run.atmosphere = next
      setAtmosphereState(next)
      audio.setAtmosphere(next)
      audio.playSwitch(ATMOSPHERES.findIndex((a) => a.id === next))
      showVerse(next)
      refresh()
    },
    [audio, run, showVerse],
  )

  const cycleAtmosphere = useCallback(() => {
    const idx = ATMOSPHERES.findIndex((a) => a.id === run.atmosphere)
    const next = ATMOSPHERES[(idx + 1) % ATMOSPHERES.length].id
    setAtmosphere(next)
  }, [run, setAtmosphere])

  const press = useCallback(
    (code: string) => {
      if (!playing) return
      if (WIND_KEYS.includes(code)) requestLeap(run)
      if ((LEFT_KEYS.includes(code) || RIGHT_KEYS.includes(code)) && run.auto) {
        run.auto = false
        refresh()
      }
      pressedRef.current.add(code)
    },
    [playing, run],
  )

  const release = useCallback((code: string) => {
    pressedRef.current.delete(code)
  }, [])

  const toggleAuto = useCallback(() => {
    if (!playing) return
    run.auto = !run.auto
    refresh()
    canvasRef.current?.focus({ preventScroll: true })
  }, [playing, run])

  const bindHold = useCallback(
    (code: string) => ({
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        press(code)
      },
      onLostPointerCapture: () => release(code),
      onPointerUp: () => release(code),
      onPointerCancel: () => release(code),
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) press(code)
      },
      onKeyUp: () => release(code),
      onBlur: () => release(code),
    }),
    [press, release],
  )

  const dispatchEvent = useCallback(
    (ev: JourneyEvent) => {
      if (ev.type === 'glyph' && ev.index !== undefined) {
        audio.playGlyph(ev.index, ev.multiplier ?? 1)
        refresh()
      } else if (ev.type === 'line_complete') {
        audio.playStamp()
        refresh()
      } else if (ev.type === 'zone_enter') {
        audio.playSwitch(ev.leg ?? 0)
        refresh()
      } else if (ev.type === 'mode_change') {
        if (ev.mode === 'boat') {
          audio.playOar(0.85)
          showVerse('boat')
        }
        refresh()
      } else if (ev.type === 'dodge') {
        audio.playDodge(ev.multiplier ?? 1)
        refresh()
      } else if (ev.type === 'dash') {
        audio.playDash()
        refresh()
      } else if (ev.type === 'bounce') {
        audio.playBounce()
        refresh()
      } else if (ev.type === 'fork_right') {
        audio.playAlchemy(true)
        refresh()
      } else if (ev.type === 'fork_wrong') {
        audio.playForkWrong()
        refresh()
      } else if (ev.type === 'surface') {
        audio.playRipple()
        audio.playSwitch(5)
        refresh()
      } else if (ev.type === 'bloom') {
        audio.playWind()
        refresh()
      } else if (ev.type === 'wonder') {
        audio.playWonder()
        refresh()
      } else if (ev.type === 'stumble') {
        audio.playStumble(currentMode(run) === 'boat')
        refresh()
      } else if (ev.type === 'updraft') {
        audio.playUpdraft()
      } else if (ev.type === 'streak_milestone') {
        showVerse('streak')
        refresh()
      } else if (ev.type === 'oar') {
        audio.playOar(0.6)
      } else if (ev.type === 'wind_start') {
        audio.playWind()
        showVerse('wind')
      } else if (ev.type === 'contemplate') {
        showVerse('contemplate')
      } else if (ev.type === 'scroll_end') {
        audio.playStamp()
        refresh()
      }
    },
    [audio, run, showVerse],
  )

  const handleEvent = useEffectEvent(dispatchEvent)

  const triggerDash = useCallback(() => {
    if (!playing) return
    const dir =
      Number(RIGHT_KEYS.some((k) => pressedRef.current.has(k))) -
      Number(LEFT_KEYS.some((k) => pressedRef.current.has(k)))
    const events = requestDash(run, dir || undefined)
    for (const ev of events) dispatchEvent(ev)
  }, [dispatchEvent, playing, run])

  const triggerInspect = useCallback(() => {
    if (!playing) return
    const ev = discoverWonderNear(run, run.x, 175)
    if (ev) dispatchEvent(ev)
  }, [dispatchEvent, playing, run])

  const handleCanvasPointer = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>, isClick: boolean) => {
      if (!playing || !canvasRef.current) return
      const now = performance.now()
      if (!isClick && now - lastTouchRippleRef.current < 150) return
      lastTouchRippleRef.current = now

      const rect = canvasRef.current.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const scale = Math.min(rect.height / 720, rect.width / 640)
      const logicX = (e.clientX - rect.left) / scale
      const logicY = (e.clientY - rect.top) / scale
      const logicH = rect.height / scale
      const { waterlineY, worldLeftX } = metricsRef.current
      const wx = worldLeftX + logicX

      if (logicY >= waterlineY - 12) {
        const depth = (logicY - waterlineY) / Math.max(1, logicH - waterlineY)
        const events = spawnWaterRipple(run, wx, depth, 'touch')
        for (const ev of events) dispatchEvent(ev)
        if (isClick) {
          audio.playRipple()
          if (Math.random() < 0.45) startleEgrets(run, wx + 40, 2)
        }
      } else if (isClick) {
        const wonderEv = discoverWonderNear(run, wx, 130)
        if (wonderEv) {
          dispatchEvent(wonderEv)
        } else {
          startleEgrets(run, wx, 2)
          audio.playSwitch(4)
        }
      }
    },
    [audio, dispatchEvent, playing, run],
  )

  const onKeyPress = useEffectEvent(press)
  const onToggleAuto = useEffectEvent(toggleAuto)
  const onCycleAtmosphere = useEffectEvent(cycleAtmosphere)
  const onDash = useEffectEvent(triggerDash)
  const onInspect = useEffectEvent(triggerInspect)

  useEffect(() => {
    const keys = pressedRef.current
    keys.clear()
    if (!playing) return
    canvasRef.current?.focus({ preventScroll: true })

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isGameShortcut(e)) return
      if ([...LEFT_KEYS, ...RIGHT_KEYS, ...WIND_KEYS, ...DUCK_KEYS].includes(e.code)) {
        e.preventDefault()
        if (!e.repeat) onKeyPress(e.code)
      } else if (!e.repeat) {
        if (DASH_KEYS.includes(e.code)) {
          e.preventDefault()
          onDash()
        } else if (e.code === 'KeyE') {
          onInspect()
        } else if (e.code === 'KeyR') onToggleAuto()
        else if (e.code === 'KeyT') setTheater((prev) => !prev)
        else if (e.code === 'KeyV') onCycleAtmosphere()
        else if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault()
          setPaused(true)
        }
      }
    }
    const onKeyUp = (e: KeyboardEvent) => release(e.code)
    const onBlur = () => {
      keys.clear()
      setPaused(true)
    }
    const onVisibility = () => {
      if (document.hidden) onBlur()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      keys.clear()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [playing, release])

  useEffect(() => {
    const node = canvasRef.current
    const sprites = spritesRef.current
    if (!node || !sprites || loading !== 'ready') return

    const ctx = node.getContext('2d')!
    let w = 0
    let h = 0

    const drawFrame = () => {
      if (!w || !h) return
      metricsRef.current = renderScrollScene(ctx, run, sprites, w, h)
      if (barRef.current) {
        barRef.current.style.width = `${totalProgress(run) * 100}%`
      }
      if (dashBarRef.current) {
        const ready = 1 - Math.min(1, run.dashCooldown / DASH_COOLDOWN)
        dashBarRef.current.style.transform = `scaleX(${ready.toFixed(3)})`
      }
    }

    const resize = () => {
      const cw = node.clientWidth
      const ch = node.clientHeight
      if (!cw || !ch) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2, 2400 / cw)
      const scale = Math.min(ch / 720, cw / 640)
      w = cw / scale
      h = ch / scale
      node.width = Math.round(cw * dpr)
      node.height = Math.round(ch * dpr)
      ctx.setTransform(node.width / w, 0, 0, node.height / h, 0, 0)
      drawFrame()
    }

    const observer = new ResizeObserver(resize)
    observer.observe(node)
    resize()

    let last = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      let delta = Math.min(0.1, (now - last) / 1000)
      last = now
      const down = (k: string) => pressedRef.current.has(k)
      const input = {
        direction: Number(RIGHT_KEYS.some(down)) - Number(LEFT_KEYS.some(down)),
        holdWind: WIND_KEYS.some(down),
        duck: DUCK_KEYS.some(down),
      }

      while (delta > 0) {
        const dt = Math.min(delta, 1 / 90)
        const events = advanceJourney(run, input, dt)
        for (const ev of events) handleEvent(ev)
        delta -= dt
      }

      drawFrame()
      if (run.phase === 'walk' || run.phase === 'refine') {
        rafId = requestAnimationFrame(tick)
      }
    }

    if (animating) {
      rafId = requestAnimationFrame(tick)
    }

    return () => {
      observer.disconnect()
      cancelAnimationFrame(rafId)
    }
  }, [run, animating, loading])

  return {
    run,
    canvasRef,
    barRef,
    dashBarRef,
    loading,
    unfurling,
    paused,
    setPaused,
    theater,
    setTheater,
    atmosphere,
    setAtmosphere,
    activeVerse,
    showVerse,
    bindHold,
    toggleAuto,
    triggerDash,
    handleCanvasPointer,
    refresh,
  }
}
