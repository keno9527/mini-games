import { useEffectEvent, useEffect, useReducer, useRef, useState } from 'react'
import { isGameShortcut } from '@/features/games/keyboard'
import { useGamePlay } from '@/hooks/useGamePlay'
import { advance, leap, span, startJourney } from './engine'
import { loadArt, makeRockTexture, paint } from './paint'
import type { Scroll } from './scrolls'

export function useChimes() {
  const audio = useRef<AudioContext | null>(null)
  const [enabled, setEnabled] = useState(true)
  useEffect(
    () => () => {
      void audio.current?.close()
    },
    [],
  )
  function chime(note: number, play = enabled) {
    if (!play || !window.AudioContext) return
    const ctx = (audio.current ??= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume()
    const pitch = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25]
    const now = ctx.currentTime
    for (const harmonic of [1, 2, 3]) {
      const wave = ctx.createOscillator(),
        envelope = ctx.createGain()
      wave.frequency.value = pitch[note % pitch.length] * harmonic
      envelope.gain.setValueAtTime(0, now)
      envelope.gain.linearRampToValueAtTime(0.1 / harmonic, now + 0.015)
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 1.6 / harmonic)
      wave.connect(envelope).connect(ctx.destination)
      wave.start()
      wave.stop(now + 1.7)
    }
  }
  return {
    enabled,
    chime,
    toggle: () => {
      setEnabled(!enabled)
      chime(4, !enabled)
    },
  }
}

export type Chimes = ReturnType<typeof useChimes>

const leftKeys = ['KeyA', 'ArrowLeft']
const rightKeys = ['KeyD', 'ArrowRight']
const jumpKeys = ['KeyW', 'ArrowUp', 'Space']

export function useTravel(gameId: string, scroll: Scroll, sound: Chimes) {
  const [run] = useState(() => startJourney(scroll))
  const [, refresh] = useReducer((n) => n + 1, 0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const pressed = useRef(new Set<string>())
  const [loading, setLoading] = useState<'pending' | 'ready' | 'failed'>('pending')
  const [paused, setPaused] = useState(false)
  const playing = !paused && run.phase === 'walk' && loading === 'ready'
  const { phase } = run
  useGamePlay(gameId, phase === 'complete' ? 'idle' : playing ? 'playing' : 'paused')
  const art = useRef<Awaited<ReturnType<typeof loadArt>> | null>(null)
  const texture = useRef<CanvasPattern | null>(null)

  function press(code: string) {
    if (!playing) return
    if (jumpKeys.includes(code)) leap(run)
    if ((leftKeys.includes(code) || rightKeys.includes(code)) && run.auto) {
      run.auto = false
      refresh()
    }
    pressed.current.add(code)
  }
  function release(code: string) {
    pressed.current.delete(code)
  }
  function toggleAuto() {
    if (!playing) return
    run.auto = !run.auto
    refresh()
    canvas.current?.focus({ preventScroll: true })
  }
  function hold(code: string) {
    return {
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
    }
  }

  useEffect(() => {
    let active = true
    loadArt(scroll)
      .then((images) => {
        if (!active) return
        art.current = images
        const pattern = canvas
          .current!.getContext('2d')!
          .createPattern(makeRockTexture(scroll, images), 'repeat')!
        pattern.setTransform(new DOMMatrix().translate(0, -151))
        texture.current = pattern
        setLoading('ready')
      })
      .catch(() => {
        if (active) setLoading('failed')
      })
    return () => {
      active = false
    }
  }, [scroll])

  const keyPress = useEffectEvent(press)
  const keyAuto = useEffectEvent(toggleAuto)
  useEffect(() => {
    const keys = pressed.current
    keys.clear()
    if (!playing) return
    canvas.current?.focus({ preventScroll: true })
    const keydown = (e: KeyboardEvent) => {
      if (!isGameShortcut(e)) return
      if ([...leftKeys, ...rightKeys, ...jumpKeys].includes(e.code)) {
        e.preventDefault()
        if (!e.repeat) keyPress(e.code)
      } else if (!e.repeat) {
        if (e.code === 'KeyR') keyAuto()
        if (e.code === 'Escape' || e.code === 'KeyJ') {
          e.preventDefault()
          setPaused(true)
        }
      }
    }
    const keyup = (e: KeyboardEvent) => release(e.code)
    const blur = () => {
      keys.clear()
      setPaused(true)
    }
    const visibility = () => {
      if (document.hidden) blur()
    }
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      keys.clear()
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [playing, run])

  useEffect(() => {
    const node = canvas.current,
      images = art.current,
      rock = texture.current
    if (!node || !images || !rock || loading !== 'ready') return
    const ctx = node.getContext('2d')!
    let w = 0,
      h = 0
    const draw = () => {
      paint(ctx, run, images, rock, w, h)
      if (bar.current)
        bar.current.style.width = ((run.leg + run.x / span) / scroll.stops.length) * 100 + '%'
    }
    const resize = () => {
      const width = node.clientWidth,
        height = node.clientHeight
      if (!width || !height) return
      const dpr = Math.min(window.devicePixelRatio, 2, 2400 / width)
      const scale = Math.min(height / 720, width / 640)
      w = width / scale
      h = height / scale
      node.width = Math.round(width * dpr)
      node.height = Math.round(height * dpr)
      ctx.setTransform(node.width / w, 0, 0, node.height / h, 0, 0)
      draw()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    resize()
    let last = performance.now(),
      frame = 0
    function tick(now: number) {
      let delta = Math.min(0.1, (now - last) / 1000)
      last = now
      const down = (key: string) => pressed.current.has(key)
      const input = {
        direction: Number(rightKeys.some(down)) - Number(leftKeys.some(down)),
        hold: jumpKeys.some(down),
      }
      while (delta > 0) {
        const dt = Math.min(delta, 1 / 90)
        const pickup = advance(run, input, dt)
        if (pickup !== undefined) {
          sound.chime(pickup)
          refresh()
        }
        delta -= dt
      }
      draw()
      if (run.phase === 'walk') frame = requestAnimationFrame(tick)
      else {
        sound.chime(5)
        refresh()
      }
    }
    if (playing) frame = requestAnimationFrame(tick)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [run, scroll, playing, loading, sound])

  return { run, canvas, bar, loading, paused, setPaused, hold, toggleAuto, refresh }
}
