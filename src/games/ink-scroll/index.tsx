import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Boat,
  BookOpenText,
  CaretLeft,
  CaretRight,
  Check,
  CloudRain,
  DownloadSimple,
  Eye,
  Feather,
  Footprints,
  MoonStars,
  Pause,
  Question,
  Sparkle,
  SpeakerHigh,
  SpeakerSlash,
  SunHorizon,
  Wind,
  X,
} from '@phosphor-icons/react'
import { createRecord } from '@/api'
import { readPlayerProgress, stageProgress } from '@/api/playerFiles'
import type { GameComponentProps } from '@/games/manifest.ts'
import {
  collectedCount,
  computeScore,
  confirmPoeticEye,
  currentMode,
  isGlyphRevealed,
  missingGlyphs,
  previewPoeticEye,
  repairChoices,
  retraceToMissed,
  streakMultiplier,
  submitRepairChar,
  totalGlyphCount,
  type JourneyState,
} from './engine.ts'
import { exportKeepsakePng } from './keepsake.ts'
import {
  ATMOSPHERES,
  LEISURE_SEALS,
  MASTER_SCROLLS,
  PLAY_STYLES,
  scrollAsset,
  type AtmosphereId,
  type LeisureSeal,
  type MasterScroll,
  type PlayStyle,
} from './scrolls.ts'
import { useScrollAudio, useScrollJourney, type AudioHandle } from './useScrollJourney.ts'
import './ink-scroll.css'

const VOLUME_GLYPHS = '壹贰叁肆伍陆'

function AtmosphereIcon({ id, size = 16 }: { id: AtmosphereId; size?: number }) {
  if (id === 'rain') return <CloudRain size={size} aria-hidden="true" />
  if (id === 'night') return <MoonStars size={size} aria-hidden="true" />
  return <SunHorizon size={size} aria-hidden="true" />
}

function SoundButton({ audio }: { audio: AudioHandle }) {
  const label = audio.muted ? '开启琴音与环境声' : '静音'
  return (
    <button
      type="button"
      className="is-tool"
      title={label}
      aria-label={label}
      aria-pressed={audio.muted}
      onClick={(e) => {
        audio.toggleMute()
        e.currentTarget.blur()
      }}
    >
      {audio.muted ? <SpeakerSlash size={18} /> : <SpeakerHigh size={18} />}
    </button>
  )
}

function PaperDialog({
  children,
  title,
  close,
  onKey,
  wide = false,
}: {
  children: ReactNode
  title: string
  close?: () => void
  onKey?: (key: string) => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.showModal()
    const primary = el.querySelector<HTMLElement>('[data-primary="true"]')
    if (primary) primary.focus()
    else el.focus()
    return () => {
      if (el.open) el.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={title}
      className={`is-paper ${wide ? 'is-paper--wide' : ''}`}
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onKeyDown={(e) => {
        if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
        if (e.key === 'Enter' && e.target === ref.current) {
          e.preventDefault()
          onKey?.('Enter')
        }
        if (['1', '2', '3'].includes(e.key)) onKey?.(e.key)
      }}
    >
      {close && (
        <button type="button" className="is-close" aria-label="关闭" onClick={close}>
          <X size={18} />
        </button>
      )}
      {children}
    </dialog>
  )
}

function HowTo() {
  return (
    <div className="is-instructions">
      <p>一气漫游整幅传世山水真迹，水陆无缝衔接，在一场连贯画境中拾齐全首四句唐诗宋词，并于卷末亲历「炼字推敲 · 词变景移」。</p>
      <p>
        <b>漫游与跃避</b> A / D 或 ← / → 前行；<b>轻按空格 / W / ↑</b> 轻跃苔石与暗礁，<b>长按</b>借山岚气流御风凌空；<b>按住 S / ↓</b> 伏身穿过低垂松枝与横江飞岚，空中按下可疾落归岸。
      </p>
      <p>
        <b>全诗同屏与炼字</b> 顶部诗笺实时点亮全诗四句；若卷末仍有漏字，可于全诗笺补齐或直接折返画中亲拾，定稿后可自选闲章导出高清题画诗笺（PNG）。
      </p>
      <p>
        <b>天时与赏画</b> 右上角随时切换「晴岚 / 烟雨 / 夜泊」（V），按 T 隐去界面静观，轻触水面可起墨涟漪、惊沙鸥。
      </p>
    </div>
  )
}

function JournalSheet({
  scroll,
  stampedCount,
  seal,
}: {
  scroll: MasterScroll
  stampedCount: number
  seal: LeisureSeal
}) {
  return (
    <>
      <p className="is-kicker">
        {scroll.dynasty} · {scroll.artist}《{scroll.painting}》· {scroll.museum}
      </p>
      <div className="is-journal-head">
        <div>
          <h2>《{scroll.poem}》</h2>
          <p className="is-by">
            {scroll.poemDynasty} · {scroll.poet}（{scroll.poemKind}）
          </p>
        </div>
        {stampedCount >= scroll.stops.length && (
          <span className="is-leisure-seal" aria-label={`闲章：${seal}`}>
            {seal}
          </span>
        )}
      </div>
      <ol className="is-journal" aria-label="沿途画境小跋">
        {scroll.stops.map((stop, i) => (
          <li key={stop.name}>
            <b className={i < stampedCount ? 'is-seal-chip' : ''}>{stop.name}</b>
            {i < stampedCount ? (
              <div>
                <strong>{stop.line}</strong>
                <p>{stop.note}</p>
              </div>
            ) : (
              <span className="is-unvisited">尚未踏至</span>
            )}
          </li>
        ))}
      </ol>
      <details className="is-art-note">
        <summary>观画小注 · {scroll.artStyle}</summary>
        <p>{scroll.artIntro}</p>
      </details>
    </>
  )
}

/** Unified end-of-scroll full-poem repair sheet (only appears if any glyph across the 4 lines was missed). */
function FullPoemRepairDialog({
  run,
  refresh,
  audio,
}: {
  run: JourneyState
  refresh: () => void
  audio: AudioHandle
}) {
  const gaps = missingGlyphs(run)
  const next = gaps[0]
  const options = repairChoices(run)

  const choose = (char: string) => {
    const ok = submitRepairChar(run, char)
    if (ok) {
      if (run.phase === 'refine') audio.engine.playStamp()
      else audio.engine.playGlyph(run.repaired)
    }
    refresh()
  }

  return (
    <PaperDialog
      title="补全全诗遗字"
      onKey={(key) => {
        if (options[Number(key) - 1]) choose(options[Number(key) - 1])
      }}
    >
      <p className="is-kicker">
        全卷行毕 · 尚余 {gaps.length} 字待补（补齐即入炼字定稿）
      </p>
      <h2>《{run.scroll.poem}》</h2>
      <p className="is-by">
        {run.scroll.poemDynasty} · {run.scroll.poet}
      </p>

      <div className="is-repair-poem" aria-label="全诗待补">
        {run.scroll.stops.map((stop, legIdx) => (
          <div
            key={stop.name}
            className={`is-repair-line ${next?.leg === legIdx ? 'is-active' : ''}`}
          >
            {Array.from(stop.line, (ch, ci) => {
              const revealed = isGlyphRevealed(run, legIdx, ci)
              const isNext = next?.leg === legIdx && next?.index === ci
              return (
                <span
                  key={ci}
                  className={revealed ? '' : isNext ? 'is-blank is-next' : 'is-blank'}
                >
                  {revealed ? ch : '　'}
                </span>
              )
            })}
          </div>
        ))}
      </div>

      <p className="is-by" aria-live="polite">
        {run.wrong ? '再斟酌一二，试试标出的字眼。' : '择一字补全红框缺字，或折返画中亲拾'}
      </p>
      <div className="is-choices">
        {options.map((char, i) => (
          <button
            type="button"
            key={`${next?.leg}-${next?.index}-${char}`}
            onClick={() => choose(char)}
            className={
              run.wrong === char
                ? 'is-wrong'
                : run.wrong && next && char === next.char
                  ? 'is-hint'
                  : ''
            }
          >
            {char}
            <small>{i + 1}</small>
          </button>
        ))}
      </div>
      <div className="is-retry">
        <span className="is-by">
          亲拾 {collectedCount(run)} / {totalGlyphCount(run)} 字
        </span>
        <button
          type="button"
          className="is-link"
          onClick={() => {
            retraceToMissed(run)
            refresh()
          }}
        >
          <ArrowLeft size={15} />
          折返画中寻诗
        </button>
      </div>
    </PaperDialog>
  )
}

/**
 * 「炼字推敲 · 词变景移」:
 * Docked cleanly in the lower viewport with NO opaque backdrop so the player watches
 * the live 2.5D handscroll transform in real time as they test each candidate character!
 */
function RefineOverlay({
  run,
  refresh,
  audio,
  onComplete,
}: {
  run: JourneyState
  refresh: () => void
  audio: AudioHandle
  onComplete: () => void
}) {
  const { poeticEye } = run.scroll
  const activeChoice = poeticEye.choices.find((c) => c.char === run.alchemyChar) ?? null
  const canConfirm = Boolean(activeChoice?.isOriginal)

  const handleTest = (char: string) => {
    const isOriginal = previewPoeticEye(run, char)
    audio.engine.playAlchemy(isOriginal)
    refresh()
  }

  const handleConfirm = () => {
    if (confirmPoeticEye(run)) {
      audio.engine.playComplete()
      onComplete()
      refresh()
    }
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
      if (['1', '2', '3'].includes(e.key)) {
        const pick = poeticEye.choices[Number(e.key) - 1]
        if (pick) {
          const isOrig = previewPoeticEye(run, pick.char)
          audio.engine.playAlchemy(isOrig)
          refresh()
        }
      } else if (e.key === 'Enter' && run.alchemyChar) {
        const cur = poeticEye.choices.find((c) => c.char === run.alchemyChar)
        if (cur?.isOriginal && confirmPoeticEye(run)) {
          audio.engine.playComplete()
          onComplete()
          refresh()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [audio, onComplete, poeticEye.choices, refresh, run])

  return (
    <section
      className="is-refine-dock"
      role="dialog"
      aria-label="炼字推敲 · 词变景移"
    >
      <div className="is-refine-head">
        <span className="is-refine-tag">
          <Feather size={14} aria-hidden="true" />
          炼字推敲 · 词变景移
        </span>
        <span className="is-refine-sub">{poeticEye.prompt}</span>
      </div>

      <div className="is-refine-verse" aria-live="polite">
        {Array.from(poeticEye.line, (ch, i) => {
          const isEye = i === poeticEye.eyeIndex
          return (
            <span
              key={i}
              className={
                isEye
                  ? `is-refine-eye ${activeChoice?.isOriginal ? 'is-original' : activeChoice ? 'is-draft' : ''}`
                  : ''
              }
            >
              {isEye ? (run.alchemyChar ?? '？') : ch}
            </span>
          )
        })}
      </div>

      <div className="is-refine-row">
        <div className="is-refine-choices" role="group" aria-label="试选诗眼">
          {poeticEye.choices.map((c, idx) => (
            <button
              key={c.char}
              type="button"
              className={`is-refine-btn ${run.alchemyChar === c.char ? 'is-selected' : ''} ${run.alchemyChar === c.char && c.isOriginal ? 'is-original' : ''}`}
              aria-pressed={run.alchemyChar === c.char}
              onClick={() => handleTest(c.char)}
            >
              <strong>{c.char}</strong>
              <small>{idx + 1}</small>
            </button>
          ))}
        </div>

        <div className="is-refine-feedback">
          {activeChoice ? (
            <>
              <span className={`is-refine-mood ${activeChoice.isOriginal ? 'is-original' : ''}`}>
                <Sparkle size={13} aria-hidden="true" />
                {activeChoice.moodTag}
              </span>
              <p>{activeChoice.critique}</p>
            </>
          ) : (
            <p className="is-refine-idle">
              点击左侧任一候选字（或按 1 / 2 / 3），细观上方真迹画境随之流转变化。
            </p>
          )}
        </div>

        {canConfirm && (
          <button
            type="button"
            className="is-main is-refine-confirm"
            onClick={handleConfirm}
          >
            定稿落印 (+80)
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </section>
  )
}

interface TravelStageProps {
  index: number
  gameId: string
  initialAtmosphere: AtmosphereId
  playStyle: PlayStyle
  seal: LeisureSeal
  onSealChange: (seal: LeisureSeal) => void
  audio: AudioHandle
  onHome: () => void
  onStart: (index: number, atm?: AtmosphereId) => void
  onSettle: (run: JourneyState) => void
}

function TravelStage({
  index,
  gameId,
  initialAtmosphere,
  playStyle,
  seal,
  onSealChange,
  audio,
  onHome,
  onStart,
  onSettle,
}: TravelStageProps) {
  const scroll = MASTER_SCROLLS[index]
  const {
    run,
    canvasRef,
    barRef,
    loading,
    unfurling,
    paused,
    setPaused,
    theater,
    setTheater,
    atmosphere,
    setAtmosphere,
    activeVerse,
    bindHold,
    toggleAuto,
    handleCanvasPointer,
    refresh,
  } = useScrollJourney(gameId, scroll, initialAtmosphere, playStyle, audio.engine)

  const [exportStatus, setExportStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const stop = scroll.stops[run.leg]
  const mode = currentMode(run)
  const isNight = atmosphere === 'night'
  const mult = streakMultiplier(run.streak)
  const resume = () => setPaused(false)

  const handleExport = async () => {
    setExportStatus('saving')
    try {
      await exportKeepsakePng({
        scroll,
        atmosphere,
        seal,
        score: computeScore(run),
        pickedCount: collectedCount(run),
        dodges: playStyle === 'challenge' ? run.dodges : undefined,
        flawless: playStyle === 'challenge' && run.stumbles === 0,
      })
      setExportStatus('saved')
      window.setTimeout(() => setExportStatus('idle'), 2400)
    } catch {
      setExportStatus('error')
    }
  }

  return (
    <div className={`is-stage ${isNight ? 'is-stage--night' : ''}`}>
      <canvas
        className="is-canvas"
        ref={canvasRef}
        tabIndex={-1}
        aria-label="2.5D 传世山水活水墨长卷，左右键漫游摇橹，空格跳跃长按御风，S 或下键伏身避岚，V 切天时，T 赏画模式，Esc 暂停"
        onPointerDown={(e) => handleCanvasPointer(e, true)}
        onPointerMove={(e) => {
          if (e.buttons > 0) handleCanvasPointer(e, false)
        }}
      />

      {loading === 'ready' && unfurling && (
        <div className="is-unfurl" aria-hidden="true">
          <div className="is-unfurl-wing is-unfurl-wing--left">
            <span className="is-roller" />
          </div>
          <div className="is-unfurl-wing is-unfurl-wing--right">
            <span className="is-roller" />
          </div>
        </div>
      )}

      {loading !== 'ready' && (
        <div className="is-loading" role="status">
          {loading === 'failed' ? (
            <div className="is-loading-box">
              <p>真迹长卷未能展开，请检查网络或刷新重试</p>
              <button type="button" className="is-main" onClick={onHome}>
                返回卷首
              </button>
            </div>
          ) : (
            <div className="is-loading-box">
              <span className="is-loading-seal">{scroll.dynasty}</span>
              <p>正在展卷 ·《{scroll.painting}》…</p>
            </div>
          )}
        </div>
      )}

      {theater && run.phase === 'walk' && (
        <button type="button" className="is-theater-pill" onClick={() => setTheater(false)}>
          赏画静观中 · 按 T 或点击恢复界面
        </button>
      )}

      {!theater && run.phase !== 'refine' && (
        <>
          <div className="is-hud">
            <div className="is-title">
              <small>
                卷{VOLUME_GLYPHS[index]} · {scroll.painting}
              </small>
              <div className="is-title-row">
                <strong>{stop.name}</strong>
                {mult > 1 && <span className="is-streak-badge">清韵 ×{mult}</span>}
              </div>
              <span className="is-mode-tag">
                {mode === 'boat' ? <Boat size={13} /> : <Footprints size={13} />}
                {mode === 'boat' ? '乌篷行舟' : '临水石径'} · {collectedCount(run)}/
                {totalGlyphCount(run)} 字 · {computeScore(run)} 分
              </span>
            </div>

            <div className="is-poem-hud" aria-label="全诗四句点亮进度">
              {scroll.stops.map((st, li) => (
                <div
                  key={st.name}
                  className={`is-poem-row ${li === run.leg ? 'is-active' : ''} ${run.lineCleared[li] ? 'is-complete' : ''}`}
                >
                  {Array.from(st.line, (char, ci) => {
                    const lit = run.pickups[li][ci] >= 0
                    return (
                      <span key={ci} className={lit ? 'is-inked' : ''}>
                        {lit ? char : '·'}
                      </span>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="is-tools">
              <div className="is-atm-switch" role="group" aria-label="切换天时画境">
                {ATMOSPHERES.map((atm) => (
                  <button
                    key={atm.id}
                    type="button"
                    className={atmosphere === atm.id ? 'is-active' : ''}
                    title={`${atm.poeticName} · ${atm.hint} (V)`}
                    aria-pressed={atmosphere === atm.id}
                    onClick={(e) => {
                      setAtmosphere(atm.id)
                      e.currentTarget.blur()
                    }}
                  >
                    <AtmosphereIcon id={atm.id} size={15} />
                    <span>{atm.label}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="is-tool"
                title="赏画模式 (T)"
                aria-label="赏画模式"
                onClick={() => setTheater(true)}
              >
                <Eye size={18} />
              </button>
              <SoundButton audio={audio} />
              <button
                type="button"
                className="is-tool"
                title="暂停与游记 (Esc)"
                aria-label="暂停与游记"
                onClick={() => setPaused(true)}
              >
                <Pause weight="fill" size={16} />
              </button>
            </div>
          </div>

          {activeVerse && run.phase === 'walk' && (
            <aside key={activeVerse.id} className="is-float-verse" aria-live="polite">
              <div className="is-float-cols">
                {activeVerse.line
                  .split(/[，。]/)
                  .filter(Boolean)
                  .map((clause, idx) => (
                    <div key={idx} className="is-float-line">
                      {clause}
                    </div>
                  ))}
              </div>
              <div className="is-float-meta">
                <span className="is-float-tag">{activeVerse.tag}</span>
                <span className="is-float-poet">{activeVerse.poet}</span>
              </div>
            </aside>
          )}

          {run.phase === 'walk' && run.leg === 0 && collectedCount(run) < 2 && (
            <div className="is-tip">
              <span>
                {playStyle === 'challenge'
                  ? 'A D 漫游 · 空格跃石御风 · S 伏身避枝疾落 · V 切天时 · T 赏画'
                  : 'A D 漫游摇橹 · 空格御风 · 轻触水面泛涟漪 · V 切天时 · T 赏画'}
              </span>
              <span>
                {playStyle === 'challenge'
                  ? '左右前行 · 御风跃石 · 伏身避岚 · 轻触水面起涟漪'
                  : '按住左右键前行 · 轻点跳跃长按御风 · 轻触水面可起涟漪'}
              </span>
            </div>
          )}

          <div className="is-controls">
            <div className="is-move">
              <button type="button" className="is-round" {...bindHold('ArrowLeft')} aria-label="向左">
                <CaretLeft weight="bold" size={20} />
              </button>
              <button type="button" className="is-round" {...bindHold('ArrowRight')} aria-label="向右">
                <CaretRight weight="bold" size={20} />
              </button>
            </div>

            <div className="is-route" aria-label="画卷游历进度">
              <div className="is-track">
                <div ref={barRef} />
              </div>
              {scroll.stops.map((item, i) => (
                <span
                  key={item.name}
                  className={run.leg === i ? 'current' : run.leg > i ? 'passed' : ''}
                >
                  <i />
                  {item.name}
                </span>
              ))}
            </div>

            <div className="is-move">
              <button
                type="button"
                className="is-auto"
                aria-pressed={run.auto}
                onClick={toggleAuto}
              >
                {run.auto ? <Pause weight="fill" size={14} /> : <Footprints size={16} />}
                {run.auto ? '停步' : '自动'}
              </button>
              {playStyle === 'challenge' && (
                <button
                  type="button"
                  className="is-round is-duck"
                  {...bindHold('ArrowDown')}
                  title="按住伏身避枝，空中按下疾落 (S / ↓)"
                  aria-label="伏身避岚或空中疾落"
                >
                  <ArrowDown size={17} />
                  伏身
                </button>
              )}
              <button
                type="button"
                className="is-round is-wind"
                {...bindHold('Space')}
                title="轻点跃石，长按御风 (Space / W / ↑)"
                aria-label="跳跃，长按御风"
              >
                <Wind size={18} />
                御风
              </button>
            </div>
          </div>
        </>
      )}

      {paused && (
        <PaperDialog title="游记与暂停" close={resume}>
          <JournalSheet scroll={scroll} stampedCount={run.reachedLeg + 1} seal={seal} />
          <details className="is-help">
            <summary>查看玩法与快捷键</summary>
            <HowTo />
          </details>
          <div className="is-row">
            <button type="button" className="is-link" onClick={onHome}>
              返回画廊
            </button>
            <button type="button" className="is-link" onClick={() => onStart(index, atmosphere)}>
              重游本卷
            </button>
            <button type="button" data-primary="true" className="is-main" onClick={resume}>
              继续游历
              <ArrowRight size={17} />
            </button>
          </div>
        </PaperDialog>
      )}

      {run.phase === 'repair' && (
        <FullPoemRepairDialog run={run} refresh={refresh} audio={audio} />
      )}

      {run.phase === 'refine' && (
        <RefineOverlay
          run={run}
          refresh={refresh}
          audio={audio}
          onComplete={() => onSettle(run)}
        />
      )}

      {run.phase === 'complete' && (
        <PaperDialog title="全卷诗笺已收录" wide>
          <div
            className="is-keepsake-banner"
            style={{ backgroundImage: `url(${scrollAsset(scroll.cover)})` }}
          >
            <span>
              {scroll.dynasty} · {scroll.artist}《{scroll.painting}》
            </span>
          </div>
          <JournalSheet scroll={scroll} stampedCount={scroll.stops.length} seal={seal} />
          <div className="is-seal-picker" role="group" aria-label="选择落款闲章">
            <span>落款闲章</span>
            <div>
              {LEISURE_SEALS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={seal === s ? 'is-active' : ''}
                  aria-pressed={seal === s}
                  onClick={() => {
                    onSealChange(s)
                    audio.engine.playSwitch(1)
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <p className="is-stamped">
            全卷收录 · 亲拾 {collectedCount(run)} 字 · 炼字定稿 +80
            {playStyle === 'challenge'
              ? ` · 轻避 ${run.dodges} 处${run.stumbles === 0 ? ' · 无伤雅行 +100' : ''}`
              : ''}
            {' · '}
            {computeScore(run)} 分
          </p>
          <div className="is-row is-row--wrap">
            <button type="button" className="is-link" onClick={onHome}>
              返回画廊
            </button>
            <button
              type="button"
              className="is-link is-export-btn"
              disabled={exportStatus === 'saving'}
              onClick={() => void handleExport()}
            >
              <DownloadSimple size={16} />
              {exportStatus === 'saving'
                ? '拓印中…'
                : exportStatus === 'saved'
                  ? '已存题画诗笺'
                  : exportStatus === 'error'
                    ? '导出失败，重试'
                    : '导出诗笺 (PNG)'}
            </button>
            <button
              type="button"
              data-primary="true"
              className="is-main"
              onClick={() => onStart(index === MASTER_SCROLLS.length - 1 ? 0 : index + 1)}
            >
              {index === MASTER_SCROLLS.length - 1 ? '再启首卷' : '展下一卷'}
              <ArrowRight size={17} />
            </button>
          </div>
        </PaperDialog>
      )}
    </div>
  )
}

export default function InkScrollGame({ gameId, userId }: GameComponentProps) {
  const [index, setIndex] = useState(0)
  const [trip, setTrip] = useState(0)
  const [panel, setPanel] = useState<'help' | 'book' | null>(null)
  const [playStyle, setPlayStyle] = useState<PlayStyle>('challenge')
  const [bookExport, setBookExport] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [previewAtmosphere, setPreviewAtmosphere] = useState<AtmosphereId>(
    MASTER_SCROLLS[0].defaultAtmosphere,
  )
  const audio = useScrollAudio()
  const scroll = MASTER_SCROLLS[index]

  const progress = readPlayerProgress(gameId, userId)
  const completedIds = Array.isArray(progress.completed) ? (progress.completed as string[]) : []
  const savedSeal =
    typeof progress.seal === 'string' &&
    (LEISURE_SEALS as readonly string[]).includes(progress.seal)
      ? (progress.seal as LeisureSeal)
      : '卧游'
  const [seal, setSeal] = useState<LeisureSeal>(savedSeal)

  const isFinished = (s: MasterScroll) => completedIds.includes(s.id)

  const selectScroll = (i: number) => {
    setIndex(i)
    setPreviewAtmosphere(MASTER_SCROLLS[i].defaultAtmosphere)
    audio.engine.playSwitch(i)
  }

  const handleSealChange = (nextSeal: LeisureSeal) => {
    setSeal(nextSeal)
    try {
      stageProgress(gameId, userId, { seal: nextSeal })
    } catch {
      // Guest fallback
    }
  }

  const startScroll = (i: number, atm?: AtmosphereId) => {
    const nextAtm = atm ?? MASTER_SCROLLS[i].defaultAtmosphere
    audio.engine.playEnter()
    setPanel(null)
    setIndex(i)
    setPreviewAtmosphere(nextAtm)
    setTrip((t) => t + 1)
  }

  const settleScroll = (run: JourneyState) => {
    try {
      stageProgress(gameId, userId, { completed: [run.scroll.id], seal })
    } catch {
      // Non-fatal
    }
    if (userId) {
      void createRecord(userId, {
        gameId,
        score: computeScore(run),
        duration: run.time,
        result: 'complete',
        mode: run.playStyle === 'challenge' ? 'single' : 'practice',
        level: index + 1,
        campaignId: run.scroll.id,
      }).catch(() => {
        /* Plaza SaveStatus banner owns retry */
      })
    }
  }

  const exportFromBook = async () => {
    setBookExport('saving')
    try {
      await exportKeepsakePng({
        scroll,
        atmosphere: previewAtmosphere,
        seal,
      })
      setBookExport('saved')
      window.setTimeout(() => setBookExport('idle'), 2200)
    } catch {
      setBookExport('idle')
    }
  }

  return (
    <section className="is-game" aria-label="丹青诗卷">
      {trip > 0 ? (
        <TravelStage
          key={trip}
          index={index}
          gameId={gameId}
          initialAtmosphere={previewAtmosphere}
          playStyle={playStyle}
          seal={seal}
          onSealChange={handleSealChange}
          audio={audio}
          onHome={() => setTrip(0)}
          onStart={startScroll}
          onSettle={settleScroll}
        />
      ) : (
        <div className={`is-gallery is-gallery--${previewAtmosphere}`}>
          <div
            className="is-scene"
            key={scroll.id}
            style={{ backgroundImage: `url(${scrollAsset(scroll.cover)})` }}
          />
          <div className="is-scene-veil" aria-hidden="true" />

          <header className="is-nav">
            <Link to="/" className="is-back-link">
              <ArrowLeft size={18} />
              游戏广场
            </Link>
            <div className="is-tools">
              <div className="is-atm-switch" role="group" aria-label="预览天时画境">
                {ATMOSPHERES.map((atm) => (
                  <button
                    key={atm.id}
                    type="button"
                    className={previewAtmosphere === atm.id ? 'is-active' : ''}
                    aria-pressed={previewAtmosphere === atm.id}
                    onClick={() => {
                      setPreviewAtmosphere(atm.id)
                      audio.engine.playSwitch(ATMOSPHERES.findIndex((a) => a.id === atm.id))
                    }}
                  >
                    <AtmosphereIcon id={atm.id} size={15} />
                    <span>{atm.label}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="is-nav-btn" onClick={() => setPanel('book')}>
                <BookOpenText size={17} />
                诗笺录
              </button>
              <button
                type="button"
                className="is-tool"
                title="游历须知"
                aria-label="游历须知"
                onClick={() => setPanel('help')}
              >
                <Question size={18} />
              </button>
              <SoundButton audio={audio} />
            </div>
          </header>

          <div className="is-intro">
            <div className="is-brand">
              <h1>丹青诗卷</h1>
              <span aria-hidden="true">真迹</span>
            </div>

            <p className="is-provenance">
              {scroll.dynasty} · {scroll.artist}《{scroll.painting}》（{scroll.year}）·{' '}
              {scroll.museum}
            </p>

            <div key={scroll.id} className="is-couplet">
              <p>
                {scroll.fullPoemLines[0]}
                {scroll.fullPoemLines[1]}
              </p>
              <small>
                {scroll.poemDynasty} · {scroll.poet}《{scroll.poem}》 · {scroll.artStyle}
              </small>
            </div>

            <div className="is-intro-actions">
              <button
                type="button"
                className="is-main"
                onClick={() => startScroll(index, previewAtmosphere)}
              >
                展卷入画 <ArrowRight size={18} />
              </button>

              <div className="is-style-toggle" role="group" aria-label="选择游历节奏">
                {PLAY_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={playStyle === st.id ? 'is-active' : ''}
                    aria-pressed={playStyle === st.id}
                    title={st.desc}
                    onClick={() => {
                      setPlayStyle(st.id)
                      audio.engine.playSwitch(st.id === 'challenge' ? 1 : 0)
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="is-style-hint">
              {PLAY_STYLES.find((st) => st.id === playStyle)?.desc}
            </p>
          </div>

          <nav className="is-scrolls" aria-label="选择传世名画长卷">
            {MASTER_SCROLLS.map((s, i) => (
              <button
                type="button"
                key={s.id}
                aria-pressed={index === i}
                onClick={() => selectScroll(i)}
                style={{ backgroundImage: `url(${scrollAsset(s.cover)})` }}
              >
                <span className="is-volume">{VOLUME_GLYPHS[i]}</span>
                <span className="is-caption">
                  <small>
                    {s.dynasty} · {s.artist} · {s.poemKind}
                  </small>
                  <strong>{s.painting}</strong>
                </span>
                {isFinished(s) && <Check size={16} aria-label="全卷已收录" />}
              </button>
            ))}
          </nav>

          {panel === 'help' && (
            <PaperDialog title="游历须知" close={() => setPanel(null)}>
              <h2>游历须知</h2>
              <p className="is-by">入六幅历代山水原画，跃石避岚，炼字变景，拓印藏笺。</p>
              <HowTo />
              <p className="is-by">
                画卷底图均取材于公有领域传世山水真迹（故宫博物院、台北故宫博物院、上海博物馆馆藏）；沿途小跋与观画注为原创。
              </p>
              <button
                type="button"
                data-primary="true"
                className="is-main"
                onClick={() => startScroll(index, previewAtmosphere)}
              >
                展卷入画 <ArrowRight size={17} />
              </button>
            </PaperDialog>
          )}

          {panel === 'book' && (
            <PaperDialog title="丹青诗笺录" close={() => setPanel(null)}>
              <JournalSheet
                scroll={scroll}
                stampedCount={isFinished(scroll) ? scroll.stops.length : 0}
                seal={seal}
              />
              <p className="is-by">
                已收录 {MASTER_SCROLLS.filter(isFinished).length} / {MASTER_SCROLLS.length} 卷 ·{' '}
                {userId ? '完卷自动归档' : '游客记录仅本次浏览有效'}
              </p>
              <div className="is-row is-row--wrap">
                <button
                  type="button"
                  aria-label="上一卷"
                  className="is-tool"
                  onClick={() =>
                    selectScroll((index + MASTER_SCROLLS.length - 1) % MASTER_SCROLLS.length)
                  }
                >
                  <CaretLeft size={18} />
                </button>
                {isFinished(scroll) && (
                  <button
                    type="button"
                    className="is-link is-export-btn"
                    disabled={bookExport === 'saving'}
                    onClick={() => void exportFromBook()}
                  >
                    <DownloadSimple size={15} />
                    {bookExport === 'saved' ? '已存诗笺' : '导出诗笺'}
                  </button>
                )}
                <button
                  type="button"
                  data-primary="true"
                  className="is-main"
                  onClick={() => startScroll(index, previewAtmosphere)}
                >
                  展卷入画 <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  aria-label="下一卷"
                  className="is-tool"
                  onClick={() => selectScroll((index + 1) % MASTER_SCROLLS.length)}
                >
                  <CaretRight size={18} />
                </button>
              </div>
            </PaperDialog>
          )}
        </div>
      )}
    </section>
  )
}
