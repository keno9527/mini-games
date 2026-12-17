import { useCallback, useEffect, useRef, useState } from 'react'
import { GameToolbar } from '@/components/GameToolbar'
import { isGameShortcut } from '@/features/games/keyboard'
import type { GameComponentProps } from '@/games/manifest'
import { useGamePlay } from '@/hooks/useGamePlay'
import { useGameRecord } from '@/hooks/useGameRecord'
import {
  Network,
  Neuroevolution,
  createSeededRandom,
  isTopologyId,
  type NetworkJSON,
  type TopologyId,
} from './neuroevolution'
import { drawBrain, drawChart, drawGame, type FlappyMode } from './renderers'
import { WORLD, createBird, createPipe, stepWorld, type Bird, type Pipe } from './simulation'
import './flappy-learning.css'

type SimSpeed = 1 | 2 | 5 | 20 | 'max'

interface SavedChampionPayload {
  savedAt: string
  generation: number
  bestPipes: number
  network: NetworkJSON
}

interface SimRuntimeState {
  mode: FlappyMode
  paused: boolean
  speed: SimSpeed
  stepCap: number
  topologyId: TopologyId
  population: number
  mutationRate: number
  benchmarkSeed: number

  ne: Neuroevolution
  birds: Bird[]
  pipes: Pipe[]
  tick: number
  bgOffset: number
  bestPipesEver: number
  bestVisualNetwork: Network | null
  trackRng: () => number

  versusStarted: boolean
  versusOver: boolean
  versusStartTime: number

  benchmarkOver: boolean
  benchmarkStepLimit: number
}

const SPEED_OPTIONS: readonly SimSpeed[] = [1, 2, 5, 20, 'max']

function getStorageKey(gameId: string, userId?: string): string {
  return `mini-games:${gameId}:champion:v1:${userId ?? 'guest'}`
}

export default function FlappyLearning({ userId, gameId }: GameComponentProps) {
  const [mode, setMode] = useState<FlappyMode>('train')
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState<SimSpeed>(1)
  const [topologyId, setTopologyId] = useState<TopologyId>('classic')
  const [stepCap, setStepCap] = useState<number>(2400)
  const [population, setPopulation] = useState<number>(50)
  const [mutationPct, setMutationPct] = useState<number>(15)
  const [benchmarkSeed, setBenchmarkSeed] = useState<number>(202612)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [versusActive, setVersusActive] = useState(false)
  const [showVersusHint, setShowVersusHint] = useState(false)

  const gameCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const brainCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const statGenRef = useRef<HTMLElement | null>(null)
  const statAliveRef = useRef<HTMLElement | null>(null)
  const statPipesRef = useRef<HTMLElement | null>(null)
  const statBestPipesRef = useRef<HTMLElement | null>(null)
  const statMedianRef = useRef<HTMLElement | null>(null)
  const statStatusRef = useRef<HTMLSpanElement | null>(null)
  const brainSummaryRef = useRef<HTMLSpanElement | null>(null)
  const benchGen1Ref = useRef<HTMLElement | null>(null)
  const benchChampRef = useRef<HTMLElement | null>(null)
  const benchDeltaRef = useRef<HTMLSpanElement | null>(null)
  const vsHumanRef = useRef<HTMLElement | null>(null)
  const vsAiRef = useRef<HTMLElement | null>(null)
  const vsWinnerRef = useRef<HTMLSpanElement | null>(null)

  const soundEnabledRef = useRef(false)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const simRef = useRef<SimRuntimeState | null>(null)

  const record = useGameRecord({ userId, gameId })
  const play = useGamePlay(gameId, mode === 'versus' && versusActive ? 'playing' : 'idle')
  const recordRef = useRef(record)
  const playRef = useRef(play)

  useEffect(() => {
    recordRef.current = record
  }, [record])

  useEffect(() => {
    playRef.current = play
  }, [play])

  useEffect(() => {
    soundEnabledRef.current = soundEnabled
  }, [soundEnabled])

  const playTone = useCallback(
    (freq: number, duration = 0.08, type: OscillatorType = 'sine', volume = 0.05) => {
      if (!soundEnabledRef.current) return
      try {
        const AC =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!AC) return
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AC()
        }
        const ctx = audioCtxRef.current
        if (ctx.state === 'suspended') {
          void ctx.resume()
        }
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = type
        osc.frequency.value = freq
        gain.gain.setValueAtTime(volume, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + duration)
      } catch {
        // Ignore audio errors on restricted browsers
      }
    },
    [],
  )

  const setStatusText = useCallback((text: string) => {
    if (statStatusRef.current) {
      statStatusRef.current.textContent = text
    }
  }, [])

  const updateTelemetryDom = useCallback((sim: SimRuntimeState) => {
    const alive = sim.birds.filter((b) => b.alive).length
    const maxPipesNow = sim.birds.reduce((m, b) => Math.max(m, b.pipes), 0)
    if (sim.mode === 'train' && maxPipesNow > sim.bestPipesEver) {
      sim.bestPipesEver = maxPipesNow
    }
    if (statGenRef.current) statGenRef.current.textContent = `Gen ${sim.ne.generation}`
    if (statAliveRef.current) statAliveRef.current.textContent = `${alive} / ${sim.birds.length}`
    if (statPipesRef.current) statPipesRef.current.textContent = String(maxPipesNow)
    if (statBestPipesRef.current) statBestPipesRef.current.textContent = String(sim.bestPipesEver)
    const last = sim.ne.history[sim.ne.history.length - 1]
    if (statMedianRef.current) {
      statMedianRef.current.textContent = last ? String(Math.round(last.medianFitness)) : '—'
    }
  }, [])

  const redrawChart = useCallback((sim: SimRuntimeState) => {
    const canvas = chartCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    drawChart(ctx, canvas.width, canvas.height, sim.ne.history)
  }, [])

  const redrawFrame = useCallback((sim: SimRuntimeState) => {
    const gameCanvas = gameCanvasRef.current
    const gCtx = gameCanvas?.getContext('2d')
    if (gCtx) {
      drawGame({
        ctx: gCtx,
        mode: sim.mode,
        birds: sim.birds,
        pipes: sim.pipes,
        bgOffset: sim.bgOffset,
        generation: sim.ne.generation,
        tick: sim.tick,
        stepCap: sim.stepCap,
        benchmarkSeed: sim.benchmarkSeed,
      })
    }

    const brainCanvas = brainCanvasRef.current
    const bCtx = brainCanvas?.getContext('2d')
    if (brainCanvas && bCtx) {
      const outVal = drawBrain(bCtx, brainCanvas.width, brainCanvas.height, sim.bestVisualNetwork)
      if (brainSummaryRef.current) {
        brainSummaryRef.current.textContent = `输出 ${outVal.toFixed(2)} ${
          outVal > 0.5 ? '> 0.50 → 扇翅' : '≤ 0.50 → 滑翔'
        }`
        brainSummaryRef.current.classList.toggle('is-firing', outVal > 0.5)
      }
    }
  }, [])

  const startTrainingGeneration = useCallback(
    (sim: SimRuntimeState) => {
      const networks = sim.ne.nextGeneration()
      sim.trackRng = Math.random
      sim.pipes = [createPipe(WORLD.width - 90, sim.trackRng)]
      sim.tick = 0
      sim.birds = networks.map((net, idx) =>
        createBird({
          network: net,
          kind: 'ai',
          color: idx === 0 ? '#f59e0b' : '#0f766e',
        }),
      )
      sim.bestVisualNetwork = sim.birds[0]?.network ?? null
      updateTelemetryDom(sim)
      redrawChart(sim)
    },
    [redrawChart, updateTelemetryDom],
  )

  const finishTrainingGeneration = useCallback(
    (sim: SimRuntimeState, reason: string) => {
      for (let i = 0; i < sim.birds.length; i++) {
        const b = sim.birds[i]
        if (b.network) {
          sim.ne.recordGenome(b.network, b.fitness, b.steps, b.pipes)
        }
      }
      const prevGen = sim.ne.generation
      const prevTopPipes = sim.birds.reduce((m, b) => Math.max(m, b.pipes), 0)
      if (prevTopPipes > sim.bestPipesEver) {
        sim.bestPipesEver = prevTopPipes
        playTone(660, 0.12, 'triangle', 0.06)
      }
      startTrainingGeneration(sim)
      const lastHist = sim.ne.history[sim.ne.history.length - 1]
      const medStr = lastHist ? Math.round(lastHist.medianFitness) : 0
      setStatusText(
        `第 ${prevGen} 代结算（${reason}）：最高通过 ${prevTopPipes} 根管道，群体中位适应度 ${medStr} → 进入第 ${sim.ne.generation} 代。`,
      )
    },
    [playTone, setStatusText, startTrainingGeneration],
  )

  const getActiveChampionNetwork = useCallback((sim: SimRuntimeState): Network => {
    if (sim.ne.champion) {
      return Network.fromJSON(sim.ne.champion.networkJSON)
    }
    if (sim.birds.length > 0) {
      const sorted = sim.birds.slice().sort((a, b) => b.fitness - a.fitness)
      if (sorted[0]?.network) return sorted[0].network.clone()
    }
    return new Network(sim.topologyId)
  }, [])

  const getGen1Network = useCallback((sim: SimRuntimeState): Network => {
    if (sim.ne.gen1Baseline) {
      return Network.fromJSON(sim.ne.gen1Baseline.networkJSON)
    }
    return new Network(sim.topologyId, createSeededRandom(42))
  }, [])

  const startBenchmarkMode = useCallback(
    (sim: SimRuntimeState, seedValue?: number) => {
      const nextSeed = Math.max(
        1,
        Math.min(999999, Math.floor(seedValue ?? sim.benchmarkSeed) || 202612),
      )
      sim.benchmarkSeed = nextSeed
      sim.trackRng = createSeededRandom(nextSeed)
      sim.pipes = [createPipe(WORLD.width - 90, sim.trackRng)]
      sim.tick = 0
      sim.benchmarkOver = false

      const gen1Net = getGen1Network(sim)
      const champNet = getActiveChampionNetwork(sim)

      sim.birds = [
        createBird({
          network: gen1Net,
          kind: 'gen1',
          label: 'Gen 1',
          color: '#64748b',
        }),
        createBird({
          network: champNet,
          kind: 'champ',
          label: `冠军(Gen ${sim.ne.champion ? sim.ne.champion.generation : sim.ne.generation})`,
          color: '#d97706',
        }),
      ]
      sim.bestVisualNetwork = champNet
      if (benchGen1Ref.current) benchGen1Ref.current.textContent = '0'
      if (benchChampRef.current) benchChampRef.current.textContent = '0'
      if (benchDeltaRef.current) benchDeltaRef.current.textContent = '评测进行中…'
      setStatusText(`未知赛道大考（种子 #${nextSeed}）：第 1 代中位个体 vs 当前冠军 AI 同屏实测。`)
      updateTelemetryDom(sim)
      redrawFrame(sim)
    },
    [getActiveChampionNetwork, getGen1Network, redrawFrame, setStatusText, updateTelemetryDom],
  )

  const startVersusMode = useCallback(
    (sim: SimRuntimeState) => {
      const seed = Math.floor(Math.random() * 900000) + 100000
      sim.trackRng = createSeededRandom(seed)
      sim.pipes = [createPipe(WORLD.width + 80, sim.trackRng)]
      sim.tick = 0
      sim.versusStarted = false
      sim.versusOver = false
      sim.versusStartTime = 0
      setVersusActive(false)
      setShowVersusHint(true)
      playRef.current.stop()
      recordRef.current.reset()

      const champNet = getActiveChampionNetwork(sim)
      sim.birds = [
        createBird({
          network: null,
          kind: 'human',
          label: '你',
          color: '#2563eb',
        }),
        createBird({
          network: champNet,
          kind: 'champ',
          label: '冠军 AI',
          color: '#d97706',
        }),
      ]
      sim.bestVisualNetwork = champNet
      if (vsHumanRef.current) vsHumanRef.current.textContent = '0'
      if (vsAiRef.current) vsAiRef.current.textContent = '0'
      if (vsWinnerRef.current) vsWinnerRef.current.textContent = '按空格或点击画布起飞'
      setStatusText('人机对战已就绪：你控制靛蓝小鸟，与当前冠军 AI 在同一赛道同屏竞速！')
      updateTelemetryDom(sim)
      redrawFrame(sim)
    },
    [getActiveChampionNetwork, redrawFrame, setStatusText, updateTelemetryDom],
  )

  const stepSimulation = useCallback(
    (sim: SimRuntimeState) => {
      if (sim.mode === 'versus' && !sim.versusStarted) return

      sim.tick += 1
      sim.bgOffset = (sim.bgOffset + WORLD.pipeSpeed * 0.45) % 48

      const res = stepWorld(sim.birds, sim.pipes, sim.tick, sim.trackRng)
      if (sim.mode === 'versus') {
        if (res.humanPassedPipe) playTone(740, 0.08, 'sine', 0.06)
        if (res.humanDied) playTone(180, 0.18, 'sawtooth', 0.07)
      }

      if (res.leadBird?.network) {
        sim.bestVisualNetwork = res.leadBird.network
      }

      if (sim.mode === 'train') {
        if (res.aliveCount === 0) {
          finishTrainingGeneration(sim, '全体淘汰')
        } else if (sim.stepCap > 0 && sim.tick >= sim.stepCap) {
          finishTrainingGeneration(sim, `达步数上限 ${sim.stepCap}`)
        }
      } else if (sim.mode === 'benchmark') {
        const gen1 = sim.birds[0]
        const champ = sim.birds[1]
        if (gen1 && benchGen1Ref.current) benchGen1Ref.current.textContent = String(gen1.pipes)
        if (champ && benchChampRef.current) benchChampRef.current.textContent = String(champ.pipes)

        if (res.aliveCount === 0 || sim.tick >= sim.benchmarkStepLimit) {
          sim.benchmarkOver = true
          if (gen1 && champ && benchDeltaRef.current) {
            const diff = champ.pipes - gen1.pipes
            if (diff > 0) {
              benchDeltaRef.current.textContent = `冠军领先 +${diff} 根管道`
            } else if (diff < 0) {
              benchDeltaRef.current.textContent = `Gen 1 意外领先 ${-diff} 根（建议继续训练）`
            } else {
              const stepDiff = champ.steps - gen1.steps
              benchDeltaRef.current.textContent =
                stepDiff >= 0
                  ? `管道打平，冠军多活 ${stepDiff} 步`
                  : `管道打平，Gen 1 多活 ${-stepDiff} 步`
            }
          }
        }
      } else if (sim.mode === 'versus') {
        const human = sim.birds[0]
        const ai = sim.birds[1]
        if (human && vsHumanRef.current) vsHumanRef.current.textContent = String(human.pipes)
        if (ai && vsAiRef.current) vsAiRef.current.textContent = String(ai.pipes)

        if (res.aliveCount === 0 && !sim.versusOver) {
          sim.versusOver = true
          setVersusActive(false)
          playRef.current.stop()
          const duration = Math.max(1, Math.floor((Date.now() - sim.versusStartTime) / 1000))
          const humanWon =
            human.pipes > ai.pipes || (human.pipes === ai.pipes && human.steps > ai.steps)
          const aiWon =
            ai.pipes > human.pipes || (ai.pipes === human.pipes && ai.steps > human.steps)
          if (vsWinnerRef.current) {
            vsWinnerRef.current.textContent = humanWon
              ? '人类获胜！按 R 再来一局'
              : aiWon
                ? '冠军 AI 获胜！按 R 再来一局'
                : '平局！按 R 再来一局'
          }
          void recordRef.current.submit({
            score: human.pipes,
            result: humanWon ? 'win' : aiWon ? 'lose' : 'complete',
            duration,
          })
        }
      }
    },
    [finishTrainingGeneration, playTone],
  )

  const initEvolution = useCallback(
    (nextTopology?: TopologyId) => {
      const sim = simRef.current
      if (!sim) return
      if (nextTopology) {
        sim.topologyId = nextTopology
      }
      sim.ne = new Neuroevolution({
        topologyId: sim.topologyId,
        population: sim.population,
        elitism: 0.2,
        randomBehaviour: 0.2,
        mutationRate: sim.mutationRate,
        mutationRange: 0.65,
      })
      sim.bestPipesEver = 0
      startTrainingGeneration(sim)
      redrawFrame(sim)
      setStatusText('已初始化第 1 代种群：所有神经网络权重随机生成，等待自然选择发挥作用。')
    },
    [redrawFrame, setStatusText, startTrainingGeneration],
  )

  const handleHumanFlap = useCallback(() => {
    const sim = simRef.current
    if (!sim || sim.mode !== 'versus') return
    if (sim.versusOver) {
      startVersusMode(sim)
      return
    }
    if (!sim.versusStarted) {
      sim.versusStarted = true
      sim.versusStartTime = Date.now()
      setVersusActive(true)
      setShowVersusHint(false)
      playRef.current.start()
      recordRef.current.start()
      if (vsWinnerRef.current) vsWinnerRef.current.textContent = '对战进行中…'
    }
    const human = sim.birds[0]
    if (human?.alive) {
      human.vy = WORLD.flapImpulse
      human.flapped = true
      playTone(460, 0.06, 'sine', 0.05)
    }
  }, [playTone, startVersusMode])

  const switchMode = useCallback(
    (nextMode: FlappyMode) => {
      const sim = simRef.current
      if (!sim) return
      sim.mode = nextMode
      sim.paused = false
      setMode(nextMode)
      setPaused(false)
      setShowVersusHint(nextMode === 'versus')
      if (nextMode !== 'versus') {
        setVersusActive(false)
        playRef.current.stop()
      }

      if (nextMode === 'train') {
        startTrainingGeneration(sim)
      } else if (nextMode === 'benchmark') {
        startBenchmarkMode(sim)
      } else {
        startVersusMode(sim)
      }
      redrawFrame(sim)
      redrawChart(sim)
    },
    [redrawChart, redrawFrame, startBenchmarkMode, startTrainingGeneration, startVersusMode],
  )

  // Initialize simulation and RAF loop
  useEffect(() => {
    const ne = new Neuroevolution({
      topologyId: 'classic',
      population: 50,
      elitism: 0.2,
      randomBehaviour: 0.2,
      mutationRate: 0.15,
      mutationRange: 0.65,
    })

    const sim: SimRuntimeState = {
      mode: 'train',
      paused: false,
      speed: 1,
      stepCap: 2400,
      topologyId: 'classic',
      population: 50,
      mutationRate: 0.15,
      benchmarkSeed: 202612,
      ne,
      birds: [],
      pipes: [],
      tick: 0,
      bgOffset: 0,
      bestPipesEver: 0,
      bestVisualNetwork: null,
      trackRng: Math.random,
      versusStarted: false,
      versusOver: false,
      versusStartTime: 0,
      benchmarkOver: false,
      benchmarkStepLimit: 3600,
    }

    simRef.current = sim
    startTrainingGeneration(sim)
    redrawFrame(sim)
    setStatusText('已初始化第 1 代种群：所有神经网络权重随机生成，等待自然选择发挥作用。')

    let rafId = 0
    const frameLoop = () => {
      if (!sim.paused) {
        let stepsThisFrame = 1
        if (sim.mode === 'train') {
          stepsThisFrame = sim.speed === 'max' ? 45 : sim.speed
        } else if (sim.mode === 'benchmark') {
          stepsThisFrame = sim.benchmarkOver ? 0 : 2
        } else if (sim.mode === 'versus') {
          stepsThisFrame = sim.versusOver ? 0 : 1
        }

        for (let i = 0; i < stepsThisFrame; i++) {
          stepSimulation(sim)
          if (sim.mode === 'benchmark' && sim.benchmarkOver) break
          if (sim.mode === 'versus' && sim.versusOver) break
        }
        updateTelemetryDom(sim)
      }

      redrawFrame(sim)
      rafId = requestAnimationFrame(frameLoop)
    }

    rafId = requestAnimationFrame(frameLoop)

    const onVisibilityChange = () => {
      if (document.hidden && sim.mode === 'versus' && sim.versusStarted && !sim.versusOver) {
        sim.paused = true
        setPaused(true)
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      cancelAnimationFrame(rafId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {})
        audioCtxRef.current = null
      }
    }
  }, [redrawFrame, setStatusText, startTrainingGeneration, stepSimulation, updateTelemetryDom])

  // Keyboard shortcuts respecting shared controls & inputs
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isGameShortcut(event)) return
      const sim = simRef.current
      if (!sim) return
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        if (sim.mode === 'versus') {
          event.preventDefault()
          handleHumanFlap()
        }
      } else if (event.key === 'r' || event.key === 'R') {
        if (sim.mode === 'versus') {
          event.preventDefault()
          startVersusMode(sim)
        } else if (sim.mode === 'benchmark') {
          event.preventDefault()
          startBenchmarkMode(sim)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleHumanFlap, startBenchmarkMode, startVersusMode])

  const handleTogglePause = () => {
    const sim = simRef.current
    if (!sim) return
    sim.paused = !sim.paused
    setPaused(sim.paused)
  }

  const handleNextGen = () => {
    const sim = simRef.current
    if (!sim || sim.mode !== 'train') return
    finishTrainingGeneration(sim, '手动换代')
    updateTelemetryDom(sim)
    redrawFrame(sim)
  }

  const handleFastForward = () => {
    const sim = simRef.current
    if (!sim || sim.mode !== 'train') return
    const cap = sim.stepCap > 0 ? sim.stepCap : 2400
    const targetGen = sim.ne.generation + 5
    let safety = 0
    const maxSafety = 5 * (cap + 20)
    while (sim.ne.generation < targetGen && safety < maxSafety) {
      stepSimulation(sim)
      safety++
    }
    updateTelemetryDom(sim)
    redrawFrame(sim)
    redrawChart(sim)
    playTone(520, 0.1, 'triangle', 0.06)
  }

  const handleSpeedChange = (nextSpeed: SimSpeed) => {
    const sim = simRef.current
    if (sim) sim.speed = nextSpeed
    setSpeed(nextSpeed)
  }

  const handleTopologyChange = (nextTopology: TopologyId) => {
    setTopologyId(nextTopology)
    initEvolution(nextTopology)
  }

  const handleStepCapChange = (nextCap: number) => {
    const sim = simRef.current
    if (sim) sim.stepCap = nextCap
    setStepCap(nextCap)
    setStatusText(
      nextCap > 0
        ? `已将每代步数上限设为 ${nextCap} 步，防止单只个体拖延换代。`
        : '已取消每代步数上限（与原版 FlappyLearning 一致）。',
    )
  }

  const handlePopulationChange = (nextPop: number) => {
    const sim = simRef.current
    if (sim) {
      sim.population = nextPop
      sim.ne.population = nextPop
    }
    setPopulation(nextPop)
  }

  const handleMutationChange = (nextPct: number) => {
    const sim = simRef.current
    if (sim) {
      sim.mutationRate = nextPct / 100
      sim.ne.mutationRate = sim.mutationRate
    }
    setMutationPct(nextPct)
  }

  const handleSaveModel = () => {
    const sim = simRef.current
    if (!sim) return
    const net = getActiveChampionNetwork(sim)
    const payload: SavedChampionPayload = {
      savedAt: new Date().toISOString(),
      generation: sim.ne.champion ? sim.ne.champion.generation : sim.ne.generation,
      bestPipes: sim.bestPipesEver,
      network: net.toJSON(),
    }
    try {
      localStorage.setItem(getStorageKey(gameId, userId), JSON.stringify(payload))
      setStatusText(
        `已保存冠军模型到本地（拓扑 ${payload.network.topologyId}，最佳 ${payload.bestPipes} 根管道）。`,
      )
    } catch {
      setStatusText('本地存储不可用，无法保存冠军权重。')
    }
  }

  const handleLoadModel = () => {
    const sim = simRef.current
    if (!sim) return
    try {
      const raw = localStorage.getItem(getStorageKey(gameId, userId))
      if (!raw) {
        setStatusText('本地尚未保存过冠军模型，请先训练几代后点击“保存冠军权重”。')
        return
      }
      const payload = JSON.parse(raw) as Partial<SavedChampionPayload>
      if (!payload?.network) return
      const loadedTopology: TopologyId = isTopologyId(payload.network.topologyId)
        ? payload.network.topologyId
        : 'classic'
      setTopologyId(loadedTopology)
      initEvolution(loadedTopology)
      const bestPipes = Number(payload.bestPipes) || 0
      const gen = Number(payload.generation) || 1
      sim.ne.champion = {
        fitness: Math.max(1, bestPipes) * 200,
        steps: 1000,
        pipes: bestPipes,
        generation: gen,
        networkJSON: payload.network,
      }
      sim.bestPipesEver = bestPipes
      if (sim.birds[0]) {
        sim.birds[0].network = Network.fromJSON(payload.network)
        sim.bestVisualNetwork = sim.birds[0].network
      }
      updateTelemetryDom(sim)
      redrawFrame(sim)
      setStatusText(
        `已加载本地冠军模型（来自第 ${gen} 代，历史 ${bestPipes} 根管道），可直接切到“未知赛道大考”或“人机对战”体验！`,
      )
    } catch {
      setStatusText('读取本地冠军权重失败，存档可能已损坏。')
    }
  }

  const handleExportJson = () => {
    const sim = simRef.current
    if (!sim) return
    const net = getActiveChampionNetwork(sim)
    const text = JSON.stringify(net.toJSON(), null, 2)
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => setStatusText('已复制当前冠军神经网络权重 JSON 到剪贴板。'),
        () =>
          setStatusText(
            '权重数组：' +
              JSON.stringify(net.toJSON().flatWeights.map((v) => Number(v.toFixed(3)))),
          ),
      )
    } else {
      setStatusText(
        '权重数组：' + JSON.stringify(net.toJSON().flatWeights.map((v) => Number(v.toFixed(3)))),
      )
    }
  }

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev
      soundEnabledRef.current = next
      if (next) playTone(587, 0.08, 'sine', 0.05)
      return next
    })
  }

  return (
    <section className="fl-game" aria-label="FlappyLearning 神经进化实验室">
      <GameToolbar>
        <div role="tablist" aria-label="实验模式">
          <button
            data-game-control
            type="button"
            role="tab"
            aria-selected={mode === 'train'}
            aria-pressed={mode === 'train'}
            onClick={() => switchMode('train')}
          >
            进化训练
          </button>
          <button
            data-game-control
            type="button"
            role="tab"
            aria-selected={mode === 'benchmark'}
            aria-pressed={mode === 'benchmark'}
            onClick={() => switchMode('benchmark')}
          >
            未知赛道大考
          </button>
          <button
            data-game-control
            type="button"
            role="tab"
            aria-selected={mode === 'versus'}
            aria-pressed={mode === 'versus'}
            onClick={() => switchMode('versus')}
          >
            人机同屏对战
          </button>
        </div>
        <button
          data-game-control
          type="button"
          aria-pressed={soundEnabled}
          onClick={handleToggleSound}
        >
          {soundEnabled ? '音效：开' : '音效：关'}
        </button>
      </GameToolbar>

      <div className="fl-workspace">
        <div className="fl-arena-column">
          <div className="fl-telemetry-strip">
            <div className="fl-metric-card">
              <span className="fl-metric-label">当前世代</span>
              <strong ref={statGenRef} className="fl-metric-value">
                Gen 1
              </strong>
            </div>
            <div className="fl-metric-card">
              <span className="fl-metric-label">存活种群</span>
              <strong ref={statAliveRef} className="fl-metric-value">
                50 / 50
              </strong>
            </div>
            <div className="fl-metric-card">
              <span className="fl-metric-label">本代管道</span>
              <strong ref={statPipesRef} className="fl-metric-value">
                0
              </strong>
            </div>
            <div className="fl-metric-card is-accent">
              <span className="fl-metric-label">历史最佳管道</span>
              <strong ref={statBestPipesRef} className="fl-metric-value">
                0
              </strong>
            </div>
            <div className="fl-metric-card">
              <span className="fl-metric-label">上代中位步数</span>
              <strong ref={statMedianRef} className="fl-metric-value">
                —
              </strong>
            </div>
          </div>

          <div className="fl-stage-frame">
            <canvas
              ref={gameCanvasRef}
              className="fl-game-canvas"
              width={WORLD.width}
              height={WORLD.height}
              tabIndex={0}
              aria-label="FlappyLearning 神经进化游戏画布"
              onPointerDown={(e) => {
                if (mode === 'versus') {
                  e.preventDefault()
                  handleHumanFlap()
                }
              }}
            />
            {showVersusHint && (
              <div className="fl-canvas-hint">人机同屏对战：按 Space 或点击画布起飞</div>
            )}
          </div>

          {mode === 'benchmark' && (
            <div className="fl-mode-bar game-panel game-controls">
              <div className="fl-mode-bar-row">
                <div className="fl-seed-group">
                  <label htmlFor="fl-seed-input">未知赛道种子</label>
                  <input
                    id="fl-seed-input"
                    className="fl-seed-input"
                    type="number"
                    min={1}
                    max={999999}
                    value={benchmarkSeed}
                    onChange={(e) => setBenchmarkSeed(Number(e.target.value) || 202612)}
                  />
                  <button
                    data-game-control
                    type="button"
                    onClick={() => {
                      const nextSeed = Math.floor(Math.random() * 900000) + 100000
                      setBenchmarkSeed(nextSeed)
                      if (simRef.current) startBenchmarkMode(simRef.current, nextSeed)
                    }}
                  >
                    换一条新赛道
                  </button>
                  <button
                    data-game-control
                    type="button"
                    className="game-primary"
                    onClick={() => {
                      if (simRef.current) startBenchmarkMode(simRef.current, benchmarkSeed)
                    }}
                  >
                    同屏重测
                  </button>
                </div>
                <div className="fl-versus-scores">
                  <span className="fl-pill fl-pill-gen1">
                    第 1 代中位：<b ref={benchGen1Ref}>0</b> 管
                  </span>
                  <span className="fl-pill fl-pill-champ">
                    当前冠军 AI：<b ref={benchChampRef}>0</b> 管
                  </span>
                  <span ref={benchDeltaRef} className="fl-pill fl-pill-delta">
                    等待结果
                  </span>
                </div>
              </div>
              <p className="fl-mode-note">
                固定随机种子生成未参与训练的陌生赛道，直接检验神经网络是否真正学会泛化，而非靠运气碰巧存活。
              </p>
            </div>
          )}

          {mode === 'versus' && (
            <div className="fl-mode-bar game-panel game-controls">
              <div className="fl-mode-bar-row">
                <div className="fl-versus-scores">
                  <span className="fl-pill fl-pill-human">
                    人类玩家（蓝）：<b ref={vsHumanRef}>0</b> 管
                  </span>
                  <span className="fl-pill fl-pill-champ">
                    冠军 AI（金）：<b ref={vsAiRef}>0</b> 管
                  </span>
                  <span ref={vsWinnerRef} className="fl-pill fl-pill-delta">
                    按空格或点击画布起飞
                  </span>
                </div>
                <button
                  data-game-control
                  type="button"
                  className="game-primary"
                  onClick={() => {
                    if (simRef.current) startVersusMode(simRef.current)
                  }}
                >
                  再来一局 (R)
                </button>
              </div>
              <p className="fl-mode-note">
                人类（靛蓝翼）与你训练出的最强神经网络（琥珀金翼）在相同管道序列上同场飞行。按{' '}
                <b>Space</b> 或 <b>点击画布</b> 扇翅；本局结束后会自动提交战绩。
              </p>
            </div>
          )}

          {mode === 'train' && (
            <div className="fl-control-deck game-panel game-controls">
              <div className="fl-control-row">
                <div className="fl-btn-group">
                  <button data-game-control type="button" onClick={handleTogglePause}>
                    {paused ? '继续' : '暂停'}
                  </button>
                  <button
                    data-game-control
                    type="button"
                    title="立即结算当前存活个体并进入下一代"
                    onClick={handleNextGen}
                  >
                    强制换代
                  </button>
                  <button
                    data-game-control
                    type="button"
                    className="game-primary"
                    title="无渲染极速后台进化 5 代"
                    onClick={handleFastForward}
                  >
                    极速训练 +5 代
                  </button>
                  <button data-game-control type="button" onClick={() => initEvolution()}>
                    重置种群
                  </button>
                </div>

                <div className="fl-speed-group" role="group" aria-label="仿真倍速">
                  <span className="fl-speed-label">倍速</span>
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={String(opt)}
                      data-game-control
                      type="button"
                      aria-pressed={speed === opt}
                      onClick={() => handleSpeedChange(opt)}
                    >
                      {opt === 'max' ? 'MAX' : `${opt}×`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="fl-status-line game-panel" role="status">
            <span className="fl-status-dot" aria-hidden="true" />
            <span ref={statStatusRef}>
              正在第 1 代随机探索中，观察领跑个体如何通过精英保留与变异逐步学会对齐缺口。
            </span>
          </div>
        </div>

        <aside className="fl-inspector-column">
          <section className="game-panel">
            <div className="fl-panel-head">
              <h2>实时神经决策图</h2>
              <span ref={brainSummaryRef} className="fl-mono-badge">
                输出 0.50 → 滑翔
              </span>
            </div>
            <canvas ref={brainCanvasRef} className="fl-brain-canvas" width={360} height={205} />
            <div className="fl-legend-row">
              <span>
                <i className="fl-swatch fl-swatch-pos" aria-hidden="true" />
                正权重（促跳）
              </span>
              <span>
                <i className="fl-swatch fl-swatch-neg" aria-hidden="true" />
                负权重（抑制）
              </span>
              <span>
                <i className="fl-swatch fl-swatch-fire" aria-hidden="true" />
                激活 &gt; 0.50 扇翅
              </span>
            </div>
          </section>

          <section className="game-panel">
            <div className="fl-panel-head">
              <h2>世代进化曲线</h2>
              <div className="fl-chart-legend">
                <span>
                  <i className="fl-line-swatch is-best" aria-hidden="true" />
                  最高步数
                </span>
                <span>
                  <i className="fl-line-swatch is-median" aria-hidden="true" />
                  中位步数
                </span>
              </div>
            </div>
            <canvas ref={chartCanvasRef} className="fl-chart-canvas" width={360} height={145} />
          </section>

          <section className="game-panel game-controls">
            <div className="fl-panel-head">
              <h2>训练超参数</h2>
            </div>
            <div className="fl-param-grid">
              <label className="fl-param-item">
                <span>网络结构</span>
                <select
                  value={topologyId}
                  onChange={(e) => handleTopologyChange(e.target.value as TopologyId)}
                >
                  <option value="classic">经典极简 2→2→1（推荐·收敛最快）</option>
                  <option value="enhanced">增强感知 4→3→1（含速度与距离）</option>
                </select>
              </label>

              <label className="fl-param-item">
                <span>每代步数上限（防单只拖延换代）</span>
                <select
                  value={stepCap}
                  onChange={(e) => handleStepCapChange(Number(e.target.value))}
                >
                  <option value={1200}>1,200 步（快节奏训练）</option>
                  <option value={2400}>2,400 步（推荐平衡）</option>
                  <option value={4800}>4,800 步（长距离检验）</option>
                  <option value={0}>无上限（原版行为）</option>
                </select>
              </label>

              <label className="fl-param-item">
                <div className="fl-param-label-row">
                  <span>种群规模</span>
                  <strong className="fl-mono">{population}</strong>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={10}
                  value={population}
                  onChange={(e) => handlePopulationChange(Number(e.target.value))}
                />
              </label>

              <label className="fl-param-item">
                <div className="fl-param-label-row">
                  <span>权重变异率</span>
                  <strong className="fl-mono">{mutationPct}%</strong>
                </div>
                <input
                  type="range"
                  min={2}
                  max={50}
                  step={1}
                  value={mutationPct}
                  onChange={(e) => handleMutationChange(Number(e.target.value))}
                />
              </label>
            </div>

            <div className="fl-model-actions">
              <button data-game-control type="button" onClick={handleSaveModel}>
                保存冠军权重
              </button>
              <button data-game-control type="button" onClick={handleLoadModel}>
                加载本地冠军
              </button>
              <button data-game-control type="button" onClick={handleExportJson}>
                复制权重 JSON
              </button>
            </div>
            <p className="fl-source-note">复刻并增强自开源项目 xviniette/FlappyLearning（MIT）</p>
          </section>
        </aside>
      </div>
    </section>
  )
}
