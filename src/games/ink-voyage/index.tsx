import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CaretLeft,
  CaretRight,
  Check,
  Footprints,
  Pause,
  Question,
  SpeakerHigh,
  SpeakerSlash,
  Wind,
  X,
} from '@phosphor-icons/react'
import { createRecord } from '@/api'
import { readPlayerProgress, stageProgress } from '@/api/playerFiles'
import type { GameComponentProps } from '@/games/manifest'
import {
  answer,
  choices,
  collected,
  continueJourney,
  missing,
  numerals,
  retrace,
  score,
  type Journey,
} from './engine'
import { background, scrolls, type Scroll } from './scrolls'
import { useChimes, useTravel, type Chimes } from './useTravel'
import './ink-voyage.css'

function SoundButton({ sound }: { sound: Chimes }) {
  const label = sound.enabled ? '关闭音效' : '开启音效'
  return (
    <button
      className="iv-tool"
      title={label}
      aria-label={label}
      onClick={(e) => {
        sound.toggle()
        e.currentTarget.blur()
      }}
    >
      {sound.enabled ? <SpeakerHigh /> : <SpeakerSlash />}
    </button>
  )
}

function Paper({
  children,
  title,
  close,
  onKey,
}: {
  children: ReactNode
  title: string
  close?: () => void
  onKey?: (key: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    el.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="iv-paper"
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
        <button className="iv-close" aria-label="关闭" onClick={close}>
          <X />
        </button>
      )}
      {children}
    </dialog>
  )
}

function HowTo() {
  return (
    <div className="iv-instructions">
      <p>沿山径拾字，每到一景，在游记中题一句诗。漏字可在落印前选字补齐。</p>
      <p>
        <b>行走</b> 按住左右箭头或 A / D。点「自动前行」或按 R，便可专心起跳。
      </p>
      <p>
        <b>御风</b> 轻按空格或御风键跳起，长按升高，松开落地。遇水自动乘舟。
      </p>
      <p>
        <b>得分</b> 途中每拾一字得 10 分，题诗每句 100 分，途中拾齐整句再奖 50 分。
      </p>
    </div>
  )
}

function Journal({ scroll, count }: { scroll: Scroll; count: number }) {
  return (
    <>
      <p className="iv-kicker">
        {scroll.dynasty} · {scroll.artist}《{scroll.painting}》
      </p>
      <h2>{scroll.poem}</h2>
      <p className="iv-by">唐 · {scroll.poet}</p>
      <ol className="iv-journal" aria-label="沿途小记">
        {scroll.stops.map((stop, i) => (
          <li key={stop.name}>
            <b className={i < count ? 'iv-seal' : ''}>{stop.name}</b>
            {i < count ? (
              <div>
                <strong>{stop.line}</strong>
                <p>{stop.note}</p>
              </div>
            ) : (
              <span>尚未题诗</span>
            )}
          </li>
        ))}
      </ol>
    </>
  )
}

function Arrival({
  run,
  refresh,
  sound,
  onFinish,
}: {
  run: Journey
  refresh: () => void
  sound: Chimes
  onFinish: () => void
}) {
  const stop = run.scroll.stops[run.leg]
  const gaps = missing(run)
  const options = choices(run)
  const ready = run.phase === 'stamp'
  const last = run.leg === run.scroll.stops.length - 1
  function choose(char: string) {
    answer(run, char)
    if (!run.wrong) sound.chime(run.repaired)
    refresh()
  }
  function next() {
    continueJourney(run)
    if (run.phase === 'complete') onFinish()
    refresh()
  }
  return (
    <Paper
      key={run.phase + run.repaired}
      title={ready ? '题诗落印' : '补全诗句'}
      onKey={(key) => {
        if (ready && key === 'Enter') next()
        else if (options[Number(key) - 1]) choose(options[Number(key) - 1])
      }}
    >
      <p className="iv-kicker">
        第{numerals[run.leg]}景 · <span className={ready ? 'iv-seal' : ''}>{stop.name}</span>
      </p>
      <h2 className="iv-line">
        {Array.from(stop.line, (char, i) => (
          <span
            key={i}
            className={gaps.includes(i) ? (i === gaps[0] ? 'iv-blank is-next' : 'iv-blank') : ''}
          >
            {gaps.includes(i) ? '　' : char}
          </span>
        ))}
      </h2>
      {ready ? (
        <>
          <p className="iv-stamped">{run.repaired ? '已题诗 +100' : '全句拾齐 +150'}</p>
          <p className="iv-note">{stop.note}</p>
          <button className="iv-main" onClick={next}>
            {last ? '收录全诗' : '继续前行'}
            <ArrowRight />
          </button>
        </>
      ) : (
        <>
          <p className="iv-by" aria-live="polite">
            {run.wrong ? '再想想，试试标出的字。' : '选择缺字，补全诗句'}
          </p>
          <div className="iv-choices">
            {options.map((char, i) => (
              <button
                key={char + gaps[0]}
                onClick={() => choose(char)}
                className={
                  run.wrong === char
                    ? 'is-wrong'
                    : run.wrong && char === stop.line[gaps[0]]
                      ? 'is-hint'
                      : ''
                }
              >
                {char}
                <small>{i + 1}</small>
              </button>
            ))}
          </div>
          <div className="iv-retry">
            <span className="iv-by">
              唐 · {run.scroll.poet}《{run.scroll.poem}》
            </span>
            <button
              className="iv-link"
              onClick={() => {
                retrace(run)
                refresh()
              }}
            >
              <ArrowLeft />
              回去拾字
            </button>
          </div>
        </>
      )}
    </Paper>
  )
}

interface TravelProps {
  index: number
  gameId: string
  sound: Chimes
  home: () => void
  start: (index: number) => void
  settle: (run: Journey) => void
}

function Travel({ index, gameId, sound, home, start, settle }: TravelProps) {
  const scroll = scrolls[index]
  const { run, canvas, bar, paused, setPaused, loading, hold, toggleAuto, refresh } = useTravel(
    gameId,
    scroll,
    sound,
  )
  const stop = scroll.stops[run.leg]
  const resume = () => setPaused(false)
  return (
    <>
      <canvas
        className="iv-canvas"
        ref={canvas}
        tabIndex={-1}
        aria-label="横向山水长卷，左右键行走，空格跳跃，长按御风，R 自动前行，Esc 暂停"
      />
      {loading !== 'ready' && (
        <div className="iv-loading" role="status">
          {loading === 'failed' ? (
            <>
              画卷未能载入<button onClick={home}>返回卷首</button>
            </>
          ) : (
            '正在展卷…'
          )}
        </div>
      )}
      <div className="iv-hud">
        <div className="iv-title">
          <small>
            卷{numerals[index]} · {scroll.painting}
          </small>
          <strong>{stop.name}</strong>
          <span>{score(run)} 分</span>
        </div>
        <div className="iv-verse" aria-label="本句已拾取的字">
          {Array.from(stop.line, (char, i) => (
            <span
              key={run.leg + '-' + i}
              className={run.pickups[run.leg][i] >= 0 ? 'is-inked' : ''}
            >
              {run.pickups[run.leg][i] >= 0 ? char : '·'}
            </span>
          ))}
        </div>
        <div className="iv-tools">
          <SoundButton sound={sound} />
          <button
            className="iv-tool"
            aria-label="暂停与游记"
            title="暂停与游记 (Esc)"
            onClick={() => setPaused(true)}
          >
            <Pause weight="fill" />
          </button>
        </div>
      </div>
      <div className="iv-controls">
        <div className="iv-move">
          <button className="iv-round" {...hold('ArrowLeft')} aria-label="向左走">
            <CaretLeft weight="bold" />
          </button>
          <button className="iv-round" {...hold('ArrowRight')} aria-label="向右走">
            <CaretRight weight="bold" />
          </button>
        </div>
        <div className="iv-route">
          <div className="iv-track">
            <div ref={bar} />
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
        <div className="iv-move">
          <button className="iv-auto" aria-pressed={run.auto} onClick={toggleAuto}>
            {run.auto ? <Pause weight="fill" /> : <Footprints />}
            {run.auto ? '停步' : '自动前行'}
          </button>
          <button className="iv-round iv-wind" {...hold('Space')} aria-label="跳跃，长按御风">
            <Wind />
            御风
          </button>
        </div>
      </div>
      {run.phase === 'walk' && run.leg === 0 && collected(run) < 2 && (
        <div className="iv-tip">
          <span>A D 或 ← → 行走 · 空格跳跃，长按御风 · R 自动前行</span>
          <span>按住箭头行走，轻点跳跃，长按御风</span>
        </div>
      )}
      {paused && (
        <Paper title="游记" close={resume}>
          <Journal scroll={scroll} count={run.leg} />
          <details className="iv-help">
            <summary>查看玩法</summary>
            <HowTo />
          </details>
          <div className="iv-row">
            <button className="iv-link" onClick={home}>
              放弃本卷
            </button>
            <button className="iv-main" onClick={resume}>
              继续游历
              <ArrowRight />
            </button>
          </div>
        </Paper>
      )}
      {(run.phase === 'stamp' || run.phase === 'repair') && (
        <Arrival run={run} refresh={refresh} sound={sound} onFinish={() => settle(run)} />
      )}
      {run.phase === 'complete' && (
        <Paper title="全诗已收录">
          <Journal scroll={scroll} count={scroll.stops.length} />
          <p className="iv-stamped">
            全诗已收录 · 拾字 {collected(run)} · {score(run)} 分
          </p>
          <div className="iv-row">
            <button className="iv-link" onClick={home}>
              返回卷首
            </button>
            <button
              className="iv-main"
              onClick={() => start(index === scrolls.length - 1 ? index : index + 1)}
            >
              {index === scrolls.length - 1 ? '重游此卷' : '游下一卷'}
              <ArrowRight />
            </button>
          </div>
        </Paper>
      )}
    </>
  )
}

export default function InkVoyage({ gameId, userId }: GameComponentProps) {
  const [index, setIndex] = useState(0)
  const [trip, setTrip] = useState(0)
  const [panel, setPanel] = useState<'help' | 'book' | null>(null)
  const sound = useChimes()
  const scroll = scrolls[index]
  const done = readPlayerProgress(gameId, userId).completed
  const finished = (s: Scroll) => Array.isArray(done) && done.includes(s.id)
  function start(i: number) {
    sound.chime(0)
    setPanel(null)
    setIndex(i)
    setTrip((t) => t + 1)
  }
  function settle(run: Journey) {
    stageProgress(gameId, userId, { completed: [run.scroll.id] })
    if (userId)
      void createRecord(userId, {
        gameId,
        score: score(run),
        duration: run.time,
        result: 'complete',
        level: index + 1,
        campaignId: run.scroll.id,
      }).catch(() => {
        /* The plaza save banner owns retry. */
      })
  }
  return (
    <section className="iv-game" aria-label="山河行记">
      {trip ? (
        <Travel
          key={trip}
          index={index}
          gameId={gameId}
          sound={sound}
          home={() => setTrip(0)}
          start={start}
          settle={settle}
        />
      ) : (
        <div className="iv-gallery">
          <div
            className="iv-scene"
            key={scroll.id}
            style={{ backgroundImage: 'url(' + background(scroll) + ')' }}
          />
          <header className="iv-nav">
            <Link to="/">
              <ArrowLeft />
              游戏广场
            </Link>
            <div className="iv-tools">
              <button onClick={() => setPanel('book')}>
                <BookOpenText />
                游记
              </button>
              <button
                className="iv-tool"
                title="玩法"
                aria-label="玩法"
                onClick={() => setPanel('help')}
              >
                <Question />
              </button>
              <SoundButton sound={sound} />
            </div>
          </header>
          <div className="iv-intro">
            <div className="iv-brand">
              <h1>山河行记</h1>
              <span>霞客</span>
            </div>
            <div key={index} className="iv-couplet">
              <p>
                {scroll.stops[0].line}，{scroll.stops[1].line}。
              </p>
              <small>
                唐 · {scroll.poet}《{scroll.poem}》
              </small>
            </div>
            <button className="iv-main" onClick={() => start(index)}>
              入画游历 <ArrowRight />
            </button>
          </div>
          <nav className="iv-scrolls" aria-label="选择画卷">
            {scrolls.map((s, i) => (
              <button
                key={s.id}
                aria-pressed={index === i}
                onClick={() => {
                  setIndex(i)
                  sound.chime(i + 1)
                }}
                style={{ backgroundImage: 'url(' + background(s) + ')' }}
              >
                <span className="iv-volume">{'壹贰叁肆'[i]}</span>
                <span className="iv-caption">
                  <small>
                    {s.dynasty} · {s.artist}
                  </small>
                  <strong>{s.painting}</strong>
                </span>
                {finished(s) && <Check aria-label="全诗已收录" />}
              </button>
            ))}
          </nav>
          {panel === 'help' && (
            <Paper title="游历指南" close={() => setPanel(null)}>
              <h2>行旅须知</h2>
              <p className="iv-by">循徐霞客访山问水的脚步，走入四卷山河。</p>
              <HowTo />
              <p className="iv-by">画面取意于历代山水名作。沿途小记为游戏原创。</p>
              <button className="iv-main" onClick={() => start(index)}>
                入画游历
                <ArrowRight />
              </button>
            </Paper>
          )}
          {panel === 'book' && (
            <Paper title="山河游记" close={() => setPanel(null)}>
              <Journal scroll={scroll} count={finished(scroll) ? scroll.stops.length : 0} />
              <p className="iv-by">
                已收录 {scrolls.filter(finished).length} / {scrolls.length} 首 ·{' '}
                {userId ? '走完全卷后存档' : '游客游记仅本次打开有效'}
              </p>
              <div className="iv-row">
                <button
                  aria-label="上一卷"
                  className="iv-tool"
                  onClick={() => setIndex((index + scrolls.length - 1) % scrolls.length)}
                >
                  <CaretLeft />
                </button>
                <button className="iv-main" onClick={() => start(index)}>
                  入画游历
                  <ArrowRight />
                </button>
                <button
                  aria-label="下一卷"
                  className="iv-tool"
                  onClick={() => setIndex((index + 1) % scrolls.length)}
                >
                  <CaretRight />
                </button>
              </div>
            </Paper>
          )}
        </div>
      )}
    </section>
  )
}
