import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Boat,
  BookOpenText,
  Compass,
  Eye,
  FrameCorners,
  PersonSimpleWalk,
  SpeakerHigh,
  SpeakerSlash,
} from '@phosphor-icons/react'
import { GameToolbar } from '@/components/GameToolbar'
import type { GameComponentProps } from '@/games/manifest.ts'
import { useGameRecord } from '@/hooks/useGameRecord'
import { JiangnanEngine, type HudSnapshot } from './engine.ts'
import { INK_STYLES, type InkStyleId } from './poems.ts'
import { BRIDGES, LAND_ISLANDS, LANDMARKS, SEALS, WORLD_RADIUS } from './worldData.ts'
import './jiangnan-boat.css'

const MAP_VIEW = 132 // radius shown on circular minimap

function toMapCoord(worldVal: number): number {
  return 50 + (worldVal / MAP_VIEW) * 46
}

export default function JiangnanBoatGame({ userId, gameId }: GameComponentProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null)
  const engineRef = useRef<JiangnanEngine | null>(null)
  const [hud, setHud] = useState<HudSnapshot | null>(null)
  const [webglError, setWebglError] = useState<string | null>(null)
  const [theaterMode, setTheaterMode] = useState(false)
  const [showKeycaps, setShowKeycaps] = useState(true)
  const [showHighlights, setShowHighlights] = useState(false)

  const record = useGameRecord({ userId, gameId })
  const recordRef = useRef(record)
  useEffect(() => {
    recordRef.current = record
  }, [record])

  useEffect(() => {
    const host = canvasHostRef.current
    if (!host) return

    let engine: JiangnanEngine
    try {
      engine = new JiangnanEngine(host, {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onSessionFinish: ({ score, poems }) => {
          void recordRef.current.submit({
            score,
            result: poems >= LANDMARKS.length ? 'win' : 'complete',
          })
        },
      })
      engineRef.current = engine
    } catch {
      setWebglError('当前浏览器环境暂不支持 WebGL 3D 渲染，请尝试开启硬件加速或更换现代浏览器。')
      return
    }

    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  // Global UI hotkeys: T (Theater mode), C (Keycap hints), Tab (Highlights drawer), Escape (Close drawer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hud?.phase !== 'playing') {
        if (e.code === 'Escape' && showHighlights) {
          setShowHighlights(false)
        }
        return
      }
      if (e.code === 'KeyT' && !e.repeat) {
        setTheaterMode((prev) => !prev)
      } else if (e.code === 'KeyC' && !e.repeat) {
        setShowKeycaps((prev) => !prev)
      } else if (e.code === 'Tab' && !e.repeat) {
        e.preventDefault()
        setShowHighlights((prev) => !prev)
      } else if (e.code === 'Escape' && showHighlights) {
        setShowHighlights(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hud?.phase, showHighlights])

  const collectedSet = useMemo(() => new Set(hud?.collectedSealIds ?? []), [hud?.collectedSealIds])
  const completedSet = useMemo(() => new Set(hud?.completedPoemIds ?? []), [hud?.completedPoemIds])

  const handleEnterPainting = () => {
    setShowHighlights(false)
    setTheaterMode(false)
    record.reset()
    record.start()
    engineRef.current?.enterPainting()
  }

  const handleReturnToGallery = () => {
    setShowHighlights(false)
    setTheaterMode(false)
    engineRef.current?.returnToGallery()
  }

  const handleStyleChange = (id: InkStyleId) => {
    engineRef.current?.setInkStyle(id)
  }

  const phase = hud?.phase ?? 'gallery'
  const isGallery = phase === 'gallery'
  const isPlaying = phase === 'playing'
  const isDarkTheme = hud?.inkStyle === 'night-lantern'

  return (
    <>
      <GameToolbar>
        {isPlaying && (
          <>
            <button
              type="button"
              onClick={() => setShowHighlights((prev) => !prev)}
              aria-label="打开江南胜景录与诗笺"
            >
              胜景诗笺 ({collectedSet.size}/{SEALS.length})
            </button>
            <button type="button" onClick={handleReturnToGallery} aria-label="收卷返回画廊">
              收卷赏画
            </button>
          </>
        )}
      </GameToolbar>

      <section
        className={`jn-root ${isGallery ? 'jn-root--gallery' : ''} ${isDarkTheme ? 'jn-theme--dark' : 'jn-theme--paper'}`}
        aria-label="烟雨行舟 3D 水墨江南"
      >
        <div ref={canvasHostRef} className="jn-canvas-host" />
        <div className="jn-vignette" aria-hidden="true" />

        {webglError && (
          <div className="jn-error" role="alert">
            <div>
              <h2>画卷未能展开</h2>
              <p>{webglError}</p>
            </div>
          </div>
        )}

        {/* 1. Gallery Scroll Entry Screen */}
        {isGallery && !webglError && (
          <div className="jn-gallery-overlay">
            <header className="jn-gallery-header">
              <div className="jn-gallery-title-row">
                <h1 className="jn-gallery-title">烟雨行舟</h1>
                <span className="jn-seal-stamp" aria-hidden="true">
                  江南
                </span>
              </div>
              <p className="jn-gallery-subtitle">
                仿宋元名画意境 · 泛乌篷轻舟 · 登岸踏檐 · 拾诗印成卷
              </p>
            </header>

            <footer className="jn-gallery-footer">
              <div className="jn-gallery-actions">
                <button type="button" className="jn-btn-enter" onClick={handleEnterPainting}>
                  展卷入画
                </button>
                <button
                  type="button"
                  className="jn-btn-secondary"
                  onClick={() => setShowHighlights(true)}
                >
                  胜景诗笺 ({completedSet.size}/{LANDMARKS.length} 卷)
                </button>
              </div>

              <div className="jn-style-pills" role="group" aria-label="切换水墨画风">
                {INK_STYLES.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    className={`jn-style-pill ${hud?.inkStyle === style.id ? 'is-active' : ''}`}
                    onClick={() => handleStyleChange(style.id)}
                  >
                    {style.name} · {style.subtitle.split(' · ')[1]}
                  </button>
                ))}
              </div>
            </footer>
          </div>
        )}

        {/* 2. Theater Mode Minimal Prompt */}
        {isPlaying && theaterMode && (
          <button
            type="button"
            className="jn-theater-pill"
            onClick={() => setTheaterMode(false)}
          >
            赏画模式 — 按 T 或点击恢复界面
          </button>
        )}

        {/* 3. Full In-Game HUD */}
        {isPlaying && hud && !theaterMode && (
          <div className="jn-hud">
            {/* Top-Left: Score + Decaying Poetic Flow Bar */}
            <div className="jn-hud-score">
              <div className="jn-score-row">
                <span className="jn-score-value">
                  <Compass
                    size={20}
                    weight="duotone"
                    color={isDarkTheme ? '#e7c278' : '#a9352a'}
                    aria-hidden="true"
                  />
                  {hud.score}
                </span>
                {hud.flowMultiplier > 1 && (
                  <span className="jn-score-badge">雅兴 ×{hud.flowMultiplier}</span>
                )}
              </div>
              <div className="jn-flow-track" aria-label="雅兴值进度">
                <div className="jn-flow-fill" style={{ width: `${hud.flowMeter}%` }} />
              </div>
              <div className="jn-flow-meta">
                <span>{hud.mode === 'boat' ? '乌篷行舟' : hud.climbing ? '轻功踏墙' : '青石漫步'}</span>
                <span>
                  诗印 {collectedSet.size}/{SEALS.length}
                </span>
              </div>
            </div>

            {/* Top-Center: Bronze Compass + Landmark Distance + Callout */}
            <div className="jn-hud-compass">
              <button
                type="button"
                className="jn-compass-pill"
                onClick={() => engineRef.current?.cycleLandmark()}
                title="点击切换下一处胜景"
              >
                <span className="jn-compass-dial" aria-hidden="true">
                  <span
                    className="jn-compass-needle"
                    style={{ transform: `rotate(${(-hud.landmarkBearingRad * 180) / Math.PI}deg)` }}
                  />
                </span>
                <span className="jn-compass-info">
                  <span className="jn-compass-name">{hud.activeLandmark.name}</span>
                  <span className="jn-compass-dist">
                    {hud.landmarkDistance} 米 · 循河灯前行
                  </span>
                </span>
              </button>

              {hud.callout && (
                <div
                  key={hud.callout.id}
                  className={`jn-callout jn-callout--${hud.callout.accent}`}
                  role="status"
                >
                  <strong>{hud.callout.text}</strong>
                  {hud.callout.subtext && <span>{hud.callout.subtext}</span>}
                </div>
              )}
            </div>

            {/* Top-Right: Theater, Walk/Boat, Sound, Return to Gallery, Ink Style Switcher */}
            <div className="jn-hud-actions">
              <div className="jn-icon-row">
                <button
                  type="button"
                  className={`jn-icon-btn ${theaterMode ? 'is-active' : ''}`}
                  onClick={() => setTheaterMode(true)}
                  title="赏画影院模式 (T)"
                  aria-label="赏画影院模式"
                >
                  <Eye size={19} />
                </button>
                <button
                  type="button"
                  className={`jn-icon-btn ${hud.mode === 'walk' ? 'is-active' : ''}`}
                  onClick={() => engineRef.current?.toggleMode()}
                  title={hud.mode === 'boat' ? '靠岸登步 (F)' : '归舟行水 (F)'}
                  aria-label={hud.mode === 'boat' ? '靠岸登步' : '归舟行水'}
                >
                  {hud.mode === 'boat' ? <PersonSimpleWalk size={19} /> : <Boat size={19} />}
                </button>
                <button
                  type="button"
                  className={`jn-icon-btn ${hud.muted ? 'is-active' : ''}`}
                  onClick={() => engineRef.current?.toggleMute()}
                  title={hud.muted ? '开启琴声与雨声' : '静音'}
                  aria-label={hud.muted ? '开启声音' : '静音'}
                  aria-pressed={hud.muted}
                >
                  {hud.muted ? <SpeakerSlash size={19} /> : <SpeakerHigh size={19} />}
                </button>
                <button
                  type="button"
                  className="jn-icon-btn"
                  onClick={handleReturnToGallery}
                  title="收卷回画廊"
                  aria-label="收卷回画廊"
                >
                  <FrameCorners size={19} />
                </button>
              </div>

              <select
                className="jn-style-select"
                aria-label="切换水墨画风"
                value={hud.inkStyle}
                onChange={(e) => handleStyleChange(e.target.value as InkStyleId)}
              >
                {INK_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Right Margin: Vertical Chinese Calligraphy Contextual Verse */}
            {hud.activeVerse && (
              <aside key={hud.activeVerse.id} className="jn-verse-ribbon" aria-live="polite">
                <div className="jn-verse-columns">
                  {hud.activeVerse.line
                    .split(/[，。]/)
                    .filter(Boolean)
                    .map((clause, idx) => (
                      <div key={idx} className="jn-verse-line">
                        {clause}
                      </div>
                    ))}
                </div>
                <div className="jn-verse-meta">
                  <span className="jn-verse-tag">{hud.activeVerse.tag}</span>
                  <span className="jn-verse-poet">{hud.activeVerse.poet}</span>
                </div>
              </aside>
            )}

            {/* Floating 3D-Projected NPC Speech Bubble */}
            {hud.npcBubble && (
              <div
                className="jn-npc-bubble"
                style={{ left: `${hud.npcBubble.x}%`, top: `${hud.npcBubble.y}%` }}
              >
                <strong>{hud.npcBubble.name}</strong>
                <p>{hud.npcBubble.text}</p>
              </div>
            )}

            {/* Bottom-Left: Circular Ink-Wash Minimap + Tab Highlights */}
            <div className="jn-hud-map">
              <div className="jn-minimap-frame" aria-label="江南水乡堪舆图">
                <span className="jn-minimap-north">北</span>
                <svg viewBox="0 0 100 100" width="100%" height="100%">
                  <circle
                    cx="50"
                    cy="50"
                    r={(WORLD_RADIUS / MAP_VIEW) * 46}
                    fill="none"
                    stroke={isDarkTheme ? 'rgba(231,194,120,0.2)' : 'rgba(66,58,44,0.22)'}
                    strokeDasharray="2 2"
                  />
                  {LAND_ISLANDS.map((isl) => (
                    <rect
                      key={isl.id}
                      x={toMapCoord(isl.xMin)}
                      y={toMapCoord(isl.zMin)}
                      width={((isl.xMax - isl.xMin) / MAP_VIEW) * 46}
                      height={((isl.zMax - isl.zMin) / MAP_VIEW) * 46}
                      rx="1.5"
                      fill={isDarkTheme ? 'rgba(220, 212, 192, 0.25)' : 'rgba(126, 114, 92, 0.28)'}
                      stroke={isDarkTheme ? 'rgba(220, 212, 192, 0.44)' : 'rgba(72, 62, 46, 0.45)'}
                      strokeWidth="0.6"
                    />
                  ))}
                  {BRIDGES.map((b) => (
                    <line
                      key={b.id}
                      x1={toMapCoord(b.axis === 'x' ? b.x - b.length * 0.5 : b.x)}
                      y1={toMapCoord(b.axis === 'z' ? b.z - b.length * 0.5 : b.z)}
                      x2={toMapCoord(b.axis === 'x' ? b.x + b.length * 0.5 : b.x)}
                      y2={toMapCoord(b.axis === 'z' ? b.z + b.length * 0.5 : b.z)}
                      stroke={isDarkTheme ? '#d7c59c' : '#6c5a42'}
                      strokeWidth="1.6"
                    />
                  ))}
                  {hud.guideOrbs
                    .filter((o) => !o.collected)
                    .map((o, idx) => (
                      <circle
                        key={idx}
                        cx={toMapCoord(o.x)}
                        cy={toMapCoord(o.z)}
                        r="1.05"
                        fill={isDarkTheme ? '#f5ca6d' : '#c48636'}
                        opacity="0.88"
                      />
                    ))}
                  {SEALS.filter((s) => !collectedSet.has(s.id)).map((s) => (
                    <circle
                      key={s.id}
                      cx={toMapCoord(s.x)}
                      cy={toMapCoord(s.z)}
                      r="1.25"
                      fill="#b8382c"
                    />
                  ))}
                  <circle
                    cx={toMapCoord(hud.activeLandmark.x)}
                    cy={toMapCoord(hud.activeLandmark.z)}
                    r="3.4"
                    fill="none"
                    stroke={isDarkTheme ? '#f7d27e' : '#a9352a'}
                    strokeWidth="1.15"
                  />
                  {hud.mode === 'walk' && (
                    <circle
                      cx={toMapCoord(hud.boatX)}
                      cy={toMapCoord(hud.boatZ)}
                      r="2.1"
                      fill="#4c7c6f"
                    />
                  )}
                  <g
                    transform={`translate(${toMapCoord(hud.playerX)}, ${toMapCoord(hud.playerZ)}) rotate(${
                      (Math.atan2(Math.sin(hud.playerYaw), -Math.cos(hud.playerYaw)) * 180) / Math.PI
                    })`}
                  >
                    <polygon
                      points="0,-3.8 2.6,3.1 0,1.6 -2.6,3.1"
                      fill={isDarkTheme ? '#fff5df' : '#263234'}
                    />
                  </g>
                </svg>
              </div>

              <button
                type="button"
                className="jn-highlights-btn"
                onClick={() => setShowHighlights(true)}
              >
                <span className="jn-kbd">Tab</span>
                <BookOpenText size={15} />
                <span>
                  胜景诗笺 ({completedSet.size}/{LANDMARKS.length})
                </span>
              </button>
            </div>

            {/* Bottom-Center Contextual Prompt (compact, never overlaps left/right HUD) */}
            {(!showKeycaps || hud.gliding || hud.climbing) && (
              <div className="jn-hud-status">
                {hud.gliding
                  ? '轻舟御风滑翔中 · 空中按 E 翻波'
                  : hud.climbing
                    ? '轻功踏墙中 · 持续按 W 跃上飞檐'
                    : hud.mode === 'boat'
                      ? 'WASD 摇橹 · Space 跃浪 · E 翻波 · F 登岸 · C 显键位'
                      : 'WASD 行步 · Space+W 踏墙 · F 归舟 · C 显键位'}
              </div>
            )}

            {/* Bottom-Right Live-Highlighting Keycap Hints (C to toggle) */}
            {showKeycaps && (
              <div className="jn-keycaps" aria-label="按键提示">
                <div className="jn-keycaps-grid">
                  <span />
                  <button
                    type="button"
                    className={`jn-keycap ${hud.pressedKeys.w ? 'is-pressed' : ''}`}
                    onPointerDown={() => engineRef.current?.setVirtualControl('forward', true)}
                    onPointerUp={() => engineRef.current?.setVirtualControl('forward', false)}
                    onPointerLeave={() => engineRef.current?.setVirtualControl('forward', false)}
                  >
                    W
                  </button>
                  <span />
                  <button
                    type="button"
                    className={`jn-keycap ${hud.pressedKeys.a ? 'is-pressed' : ''}`}
                    onPointerDown={() => engineRef.current?.setVirtualControl('left', true)}
                    onPointerUp={() => engineRef.current?.setVirtualControl('left', false)}
                    onPointerLeave={() => engineRef.current?.setVirtualControl('left', false)}
                  >
                    A
                  </button>
                  <button
                    type="button"
                    className={`jn-keycap ${hud.pressedKeys.s ? 'is-pressed' : ''}`}
                    onPointerDown={() => engineRef.current?.setVirtualControl('backward', true)}
                    onPointerUp={() => engineRef.current?.setVirtualControl('backward', false)}
                    onPointerLeave={() => engineRef.current?.setVirtualControl('backward', false)}
                  >
                    S
                  </button>
                  <button
                    type="button"
                    className={`jn-keycap ${hud.pressedKeys.d ? 'is-pressed' : ''}`}
                    onPointerDown={() => engineRef.current?.setVirtualControl('right', true)}
                    onPointerUp={() => engineRef.current?.setVirtualControl('right', false)}
                    onPointerLeave={() => engineRef.current?.setVirtualControl('right', false)}
                  >
                    D
                  </button>
                </div>
                <div className="jn-keycaps-actions">
                  <button
                    type="button"
                    className={`jn-keycap ${hud.pressedKeys.space ? 'is-pressed' : ''}`}
                    onClick={() => engineRef.current?.triggerVirtualJump()}
                  >
                    Space 跃浪×3
                  </button>
                  <button
                    type="button"
                    className={`jn-keycap ${hud.pressedKeys.e ? 'is-pressed' : ''}`}
                    onClick={() => engineRef.current?.triggerVirtualTrick()}
                  >
                    E {hud.mode === 'boat' ? '翻波' : '疾步'}
                  </button>
                  <button
                    type="button"
                    className={`jn-keycap ${hud.pressedKeys.f ? 'is-pressed' : ''}`}
                    onClick={() => engineRef.current?.toggleMode()}
                  >
                    F {hud.mode === 'boat' ? '登岸' : '归舟'}
                  </button>
                  <button
                    type="button"
                    className="jn-keycap"
                    onClick={() => setShowKeycaps(false)}
                    title="按 C 隐藏或显示键位提示"
                  >
                    C 隐藏
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. Highlights & Poetry Collection Drawer (Tab) */}
        {showHighlights && (
          <div
            className="jn-drawer-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="江南胜景录与诗笺"
            onClick={() => setShowHighlights(false)}
          >
            <div className="jn-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="jn-drawer-header">
                <div>
                  <h2>江南胜景录 · 诗笺集印</h2>
                  <small>
                    已拾诗印 {collectedSet.size} / {SEALS.length} · 圆满诗卷 {completedSet.size} /{' '}
                    {LANDMARKS.length}
                  </small>
                </div>
                <button
                  type="button"
                  className="jn-drawer-close"
                  onClick={() => setShowHighlights(false)}
                >
                  合卷 (Esc)
                </button>
              </div>

              <div className="jn-landmark-grid">
                {LANDMARKS.map((lm) => {
                  const lmSeals = SEALS.filter((s) => s.landmarkId === lm.id)
                  const count = lmSeals.filter((s) => collectedSet.has(s.id)).length
                  const complete = count >= 3
                  const dist = hud
                    ? Math.round(Math.hypot(lm.x - hud.playerX, lm.z - hud.playerZ))
                    : 0
                  const isTarget = hud?.activeLandmark.id === lm.id
                  return (
                    <article
                      key={lm.id}
                      className={`jn-landmark-card ${isTarget ? 'is-target' : ''}`}
                    >
                      <div className="jn-landmark-top">
                        <div className="jn-landmark-title">
                          <span className="jn-seal-stamp" style={{ width: 26, height: 26, fontSize: 13 }}>
                            {lm.sealChar}
                          </span>
                          <div>
                            <strong>{lm.name}</strong>
                            <div style={{ fontSize: 11, color: '#6b726c' }}>{lm.subtitle}</div>
                          </div>
                        </div>
                        <span className="jn-landmark-seals" title={`已收集 ${count}/3 枚诗印`}>
                          {'♦'.repeat(count)}
                          {'♢'.repeat(3 - count)}
                        </span>
                      </div>

                      <div className="jn-landmark-poem">
                        <div className="jn-landmark-poem-head">
                          <span>
                            《{lm.poemTitle}》 · {lm.dynasty} · {lm.poet}
                          </span>
                          <span>{complete ? '【已钤印成卷】' : `拾印 ${count}/3 展全诗`}</span>
                        </div>
                        {lm.poemLines.map((line, i) => (
                          <div
                            key={i}
                            style={{
                              opacity: complete || i < Math.max(1, count + 1) ? 1 : 0.32,
                            }}
                          >
                            {complete || i < Math.max(1, count + 1) ? line : '□□□□□□□'}
                          </div>
                        ))}
                      </div>

                      <div className="jn-landmark-foot">
                        <span>
                          线索：{lmSeals.map((s) => (collectedSet.has(s.id) ? `✓${s.hint}` : s.hint)).join(' · ')}
                        </span>
                        {isPlaying && (
                          <button
                            type="button"
                            className="jn-nav-btn"
                            onClick={() => {
                              engineRef.current?.selectLandmark(lm.id)
                              setShowHighlights(false)
                            }}
                          >
                            {isTarget ? `航行中 (${dist}m)` : `引航 (${dist}m)`}
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
