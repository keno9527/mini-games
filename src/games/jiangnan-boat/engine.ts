import * as THREE from 'three'
import { JiangnanAudio } from './audio.ts'
import { CONTEXTUAL_VERSES, getInkStyle, type ContextualVerse, type InkStyleId } from './poems.ts'
import { buildJiangnanScene, type JiangnanSceneRig } from './sceneBuilder.ts'
import {
  createInitialSimState,
  cycleNextLandmark,
  getFlowMultiplier,
  setTargetLandmark,
  stepSimulation,
  toggleBoatWalkMode,
  triggerJump,
  triggerTrick,
  type ControlMode,
  type InputState,
  type JiangnanSimState,
  type SimEvent,
} from './simulation.ts'
import { LANDMARKS, SEALS, type LandmarkDef } from './worldData.ts'

export type GamePhase = 'gallery' | 'entering' | 'playing' | 'exiting'

export interface FloatingCallout {
  id: number
  text: string
  subtext?: string
  accent: 'gold' | 'vermilion' | 'jade'
}

export interface ScreenNpcBubble {
  name: string
  text: string
  x: number
  y: number
}

export interface HudSnapshot {
  phase: GamePhase
  mode: ControlMode
  inkStyle: InkStyleId
  score: number
  flowMeter: number
  flowMultiplier: number
  speedKnots: number
  grounded: boolean
  gliding: boolean
  climbing: boolean
  playerX: number
  playerY: number
  playerZ: number
  playerYaw: number
  boatX: number
  boatZ: number
  activeLandmark: LandmarkDef
  landmarkDistance: number
  landmarkBearingRad: number
  visitedLandmarkIds: string[]
  collectedSealIds: string[]
  completedPoemIds: string[]
  guideOrbs: Array<{ x: number; z: number; collected: boolean }>
  activeVerse: (ContextualVerse & { id: number }) | null
  callout: FloatingCallout | null
  npcBubble: ScreenNpcBubble | null
  pressedKeys: {
    w: boolean
    a: boolean
    s: boolean
    d: boolean
    space: boolean
    e: boolean
    f: boolean
    tab: boolean
  }
  muted: boolean
}

export interface JiangnanEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void
  onSessionFinish?: (summary: { score: number; seals: number; poems: number }) => void
}

export class JiangnanEngine {
  private container: HTMLElement
  private callbacks: JiangnanEngineCallbacks
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private rig: JiangnanSceneRig
  private audio: JiangnanAudio

  private sim: JiangnanSimState
  private phase: GamePhase = 'gallery'
  private transitionT = 0
  private inkStyleId: InkStyleId = 'misty-rain'

  private rafId = 0
  private lastFrameMs = 0
  private hudEmitAccum = 0
  private wakeCursor = 0
  private calloutId = 0
  private verseId = 0
  private activeVerse: (ContextualVerse & { id: number; ttl: number }) | null = null
  private activeCallout: (FloatingCallout & { ttl: number }) | null = null

  private input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
  }
  private pressedKeys = {
    w: false,
    a: false,
    s: false,
    d: false,
    space: false,
    e: false,
    f: false,
    tab: false,
  }

  private orbGeo: THREE.CylinderGeometry
  private orbBaseGeo: THREE.CylinderGeometry
  private orbMat: THREE.MeshStandardMaterial
  private orbBaseMat: THREE.MeshStandardMaterial
  private orbMeshes: THREE.Group[] = []
  private renderTarget: THREE.WebGLRenderTarget
  private postScene: THREE.Scene
  private postCamera: THREE.OrthographicCamera
  private postQuadGeo: THREE.PlaneGeometry
  private camCurrentPos = new THREE.Vector3(0, 24, 96)
  private camCurrentLook = new THREE.Vector3(0, 5, -24)
  private resizeObserver: ResizeObserver | null = null
  private destroyed = false

  constructor(container: HTMLElement, callbacks: JiangnanEngineCallbacks) {
    this.container = container
    this.callbacks = callbacks
    this.audio = new JiangnanAudio()
    this.sim = createInitialSimState()

    const width = Math.max(container.clientWidth, 320)
    const height = Math.max(container.clientHeight, 240)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(width, height)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.02
    container.innerHTML = ''
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.3, 460)
    this.camera.position.copy(this.camCurrentPos)
    this.camera.lookAt(this.camCurrentLook)

    this.rig = buildJiangnanScene(this.scene, getInkStyle(this.inkStyleId))

    // Xuan-Paper & Ink-Brush Contour full-screen post-processing target
    this.renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(width * dpr)),
      Math.max(1, Math.floor(height * dpr)),
      { samples: 2 },
    )
    this.rig.postMat.uniforms.uResolution.value.set(width * dpr, height * dpr)
    this.postScene = new THREE.Scene()
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.postQuadGeo = new THREE.PlaneGeometry(2, 2)
    this.postScene.add(new THREE.Mesh(this.postQuadGeo, this.rig.postMat))

    // Delicate paper lotus river lanterns (莲花河灯 instead of plain orange balls!)
    this.orbGeo = new THREE.CylinderGeometry(0.26, 0.22, 0.44, 8)
    this.orbBaseGeo = new THREE.CylinderGeometry(0.54, 0.32, 0.1, 8)
    this.orbMat = new THREE.MeshStandardMaterial({
      color: '#fbf0d4',
      emissive: '#e8b664',
      emissiveIntensity: 0.92,
      roughness: 0.55,
    })
    this.orbBaseMat = new THREE.MeshStandardMaterial({
      color: '#d89a94',
      emissive: '#944a48',
      emissiveIntensity: 0.24,
      roughness: 0.78,
    })
    this.rebuildOrbMeshes()

    this.bindEvents()
    this.lastFrameMs = performance.now()
    this.emitHud()
    this.loop(this.lastFrameMs)
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown)
    window.addEventListener('keyup', this.handleKeyUp)
    window.addEventListener('blur', this.handleBlur)

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize())
      this.resizeObserver.observe(this.container)
    } else {
      window.addEventListener('resize', this.handleResize)
    }
  }

  private handleResize = (): void => {
    if (this.destroyed) return
    const width = Math.max(this.container.clientWidth, 320)
    const height = Math.max(this.container.clientHeight, 240)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
    this.renderTarget.setSize(Math.max(1, Math.floor(width * dpr)), Math.max(1, Math.floor(height * dpr)))
    this.rig.postMat.uniforms.uResolution.value.set(width * dpr, height * dpr)
  }

  private handleBlur = (): void => {
    this.input = { forward: false, backward: false, left: false, right: false, sprint: false }
    this.pressedKeys = { w: false, a: false, s: false, d: false, space: false, e: false, f: false, tab: false }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing') return
    const code = e.code
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault()
    }

    if (code === 'KeyW' || code === 'ArrowUp') {
      this.input.forward = true
      this.pressedKeys.w = true
    } else if (code === 'KeyS' || code === 'ArrowDown') {
      this.input.backward = true
      this.pressedKeys.s = true
    } else if (code === 'KeyA' || code === 'ArrowLeft') {
      this.input.left = true
      this.pressedKeys.a = true
    } else if (code === 'KeyD' || code === 'ArrowRight') {
      this.input.right = true
      this.pressedKeys.d = true
    } else if (code === 'Space') {
      this.pressedKeys.space = true
      if (!e.repeat) {
        const events = triggerJump(this.sim)
        this.processSimEvents(events)
        if (this.sim.mode === 'boat') {
          this.burstWake(16, 4.5)
        }
      }
    } else if (code === 'KeyE') {
      this.pressedKeys.e = true
      this.input.sprint = true
      if (!e.repeat) {
        const events = triggerTrick(this.sim)
        this.processSimEvents(events)
        if (this.sim.activeTrick) {
          this.burstWake(18, 6.2)
        }
      }
    } else if (code === 'KeyF' && !e.repeat) {
      this.pressedKeys.f = true
      this.toggleMode()
    } else if (code === 'Tab' && !e.repeat) {
      this.pressedKeys.tab = true
    }
  }

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code
    if (code === 'KeyW' || code === 'ArrowUp') {
      this.input.forward = false
      this.pressedKeys.w = false
    } else if (code === 'KeyS' || code === 'ArrowDown') {
      this.input.backward = false
      this.pressedKeys.s = false
    } else if (code === 'KeyA' || code === 'ArrowLeft') {
      this.input.left = false
      this.pressedKeys.a = false
    } else if (code === 'KeyD' || code === 'ArrowRight') {
      this.input.right = false
      this.pressedKeys.d = false
    } else if (code === 'Space') {
      this.pressedKeys.space = false
    } else if (code === 'KeyE') {
      this.pressedKeys.e = false
      this.input.sprint = false
    } else if (code === 'KeyF') {
      this.pressedKeys.f = false
    } else if (code === 'Tab') {
      this.pressedKeys.tab = false
    }
  }

  // --- Public UI Controls ---

  /** "展卷入画" — Zoom straight from the hanging scroll into the 3D Jiangnan canal! */
  enterPainting(): void {
    if (this.phase === 'playing' || this.phase === 'entering') return
    this.sim = createInitialSimState()
    this.rebuildOrbMeshes()
    this.resetSealVisibility()
    this.phase = 'entering'
    this.transitionT = 0
    this.audio.playEnter()
    this.audio.setRainLevel(getInkStyle(this.inkStyleId).rainStrength)
    this.showVerse(CONTEXTUAL_VERSES.welcome[0], 5.6)
    this.emitHud()
  }

  /** "收卷赏画" — Smoothly pull camera back out to the framed scroll gallery */
  returnToGallery(): void {
    if (this.phase === 'gallery' || this.phase === 'exiting') return
    if (this.sim.score > 0) {
      this.callbacks.onSessionFinish?.({
        score: this.sim.score,
        seals: this.sim.collectedSeals.size,
        poems: this.sim.completedPoems.size,
      })
    }
    this.handleBlur()
    this.phase = 'exiting'
    this.transitionT = 0
    this.activeCallout = null
    this.emitHud()
  }

  setInkStyle(id: InkStyleId): void {
    this.inkStyleId = id
    const preset = getInkStyle(id)
    this.rig.applyStyle(preset, this.scene)
    this.audio.setRainLevel(preset.rainStrength)
    if (this.phase === 'playing') {
      this.showVerse({ line: preset.verse, poet: preset.poet, tag: preset.name }, 5.2)
    }
    this.emitHud()
  }

  toggleMode(): void {
    if (this.phase !== 'playing') return
    const { events } = toggleBoatWalkMode(this.sim)
    this.audio.playEnter()
    this.processSimEvents(events)
    this.emitHud()
  }

  selectLandmark(landmarkId: string): void {
    const lm = setTargetLandmark(this.sim, landmarkId)
    if (lm) {
      this.rebuildOrbMeshes()
      this.showCallout(`前往 · ${lm.name}`, lm.subtitle, 'jade')
      this.emitHud()
    }
  }

  cycleLandmark(): void {
    const next = cycleNextLandmark(this.sim)
    this.rebuildOrbMeshes()
    this.showCallout(`航向 · ${next.name}`, '循河灯墨珠前行', 'jade')
    this.emitHud()
  }

  toggleMute(): boolean {
    const next = !this.audio.isMuted()
    this.audio.setMuted(next)
    this.emitHud()
    return next
  }

  /** Touch / on-screen virtual button support */
  setVirtualControl(key: keyof InputState, active: boolean): void {
    this.input[key] = active
    if (key === 'forward') this.pressedKeys.w = active
    if (key === 'backward') this.pressedKeys.s = active
    if (key === 'left') this.pressedKeys.a = active
    if (key === 'right') this.pressedKeys.d = active
  }

  triggerVirtualJump(): void {
    if (this.phase !== 'playing') return
    this.processSimEvents(triggerJump(this.sim))
  }

  triggerVirtualTrick(): void {
    if (this.phase !== 'playing') return
    this.processSimEvents(triggerTrick(this.sim))
  }

  // --- Internal Simulation & Rendering ---

  private rebuildOrbMeshes(): void {
    while (this.orbMeshes.length > 0) {
      const m = this.orbMeshes.pop()!
      this.rig.orbGroup.remove(m)
    }
    for (const orb of this.sim.guideOrbs) {
      const g = new THREE.Group()
      const lantern = new THREE.Mesh(this.orbGeo, this.orbMat)
      lantern.position.y = 0.22
      const saucer = new THREE.Mesh(this.orbBaseGeo, this.orbBaseMat)
      g.add(saucer, lantern)
      g.position.set(orb.x, Math.max(0.2, orb.y - 1.15), orb.z)
      this.rig.orbGroup.add(g)
      this.orbMeshes.push(g)
    }
  }

  private resetSealVisibility(): void {
    for (const mesh of this.rig.sealMeshes.values()) {
      mesh.visible = true
    }
  }

  private showVerse(verse: ContextualVerse, duration = 5.2): void {
    this.verseId += 1
    this.activeVerse = { ...verse, id: this.verseId, ttl: duration }
  }

  private showCallout(text: string, subtext: string | undefined, accent: FloatingCallout['accent']): void {
    this.calloutId += 1
    this.activeCallout = { id: this.calloutId, text, subtext, accent, ttl: 2.8 }
  }

  private processSimEvents(events: SimEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'orb':
          this.audio.playOrb(ev.comboStep)
          break
        case 'trick':
          this.audio.playTrick(ev.multiplier)
          this.showCallout(
            `${ev.moveName} +${ev.points}`,
            ev.multiplier > 1 ? `雅兴 ×${ev.multiplier}` : undefined,
            'gold',
          )
          this.burstWake(22, 6.8)
          break
        case 'seal':
          this.audio.playSeal()
          this.showCallout(
            `拾得诗印 · ${ev.hint} +${ev.points}`,
            `本处进度 ${ev.collectedForLandmark}/3`,
            'vermilion',
          )
          this.burstWake(26, 7.2)
          break
        case 'poem_complete':
          this.audio.playPoemComplete()
          this.showCallout(
            `全诗集印 · 《${ev.landmark.poemTitle}》 +${ev.bonus}`,
            `${ev.landmark.dynasty} · ${ev.landmark.poet}`,
            'vermilion',
          )
          this.showVerse(
            {
              line: ev.landmark.poemLines.slice(0, 2).join(''),
              poet: `${ev.landmark.poet} · ${ev.landmark.poemTitle}`,
              tag: '诗印圆满',
            },
            7.0,
          )
          break
        case 'arrive':
          this.audio.playOrb(4)
          this.showCallout(`抵达胜景 · ${ev.landmark.name}`, ev.landmark.subtitle, 'jade')
          this.showVerse(
            {
              line: ev.landmark.poemLines.slice(-2).join(''),
              poet: `${ev.landmark.poet} · ${ev.landmark.poemTitle}`,
              tag: ev.landmark.name,
            },
            6.2,
          )
          break
        case 'context_verse': {
          const list = CONTEXTUAL_VERSES[ev.kind]
          const pick = list[Math.floor(this.sim.time * 1.3) % list.length]
          this.showVerse(pick, 5.4)
          break
        }
        case 'splash':
          this.audio.playSplash(ev.intensity)
          this.burstWake(Math.round(10 + ev.intensity * 10), 4.0)
          break
        case 'mode_change':
          this.showCallout(
            ev.mode === 'walk' ? '弃舟登岸' : '归舟行水',
            ev.mode === 'walk' ? 'E 疾步 · 贴墙按 Space+W 踏檐' : 'WASD 摇橹 · 三连 Space 御风',
            'jade',
          )
          break
      }
    }
  }

  private burstWake(count: number, spreadSpeed: number): void {
    const pos = this.rig.wakePositions
    const vel = this.rig.wakeVelocities
    const life = this.rig.wakeLife
    const total = life.length
    for (let i = 0; i < count; i++) {
      const idx = this.wakeCursor % total
      this.wakeCursor += 1
      pos[idx * 3] = this.sim.x + (Math.random() - 0.5) * 1.8
      pos[idx * 3 + 1] = Math.max(0.2, this.sim.y + 0.35)
      pos[idx * 3 + 2] = this.sim.z + (Math.random() - 0.5) * 1.8
      const angle = Math.random() * Math.PI * 2
      vel[idx * 3] = Math.cos(angle) * spreadSpeed * (0.4 + Math.random() * 0.7)
      vel[idx * 3 + 1] = 1.6 + Math.random() * 3.4
      vel[idx * 3 + 2] = Math.sin(angle) * spreadSpeed * (0.4 + Math.random() * 0.7)
      life[idx] = 0.7 + Math.random() * 0.65
    }
  }

  private loop = (nowMs: number): void => {
    if (this.destroyed) return
    this.rafId = requestAnimationFrame(this.loop)

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000))
    this.lastFrameMs = nowMs

    if (this.phase === 'playing') {
      const events = stepSimulation(this.sim, this.input, dt)
      if (events.length > 0) {
        this.processSimEvents(events)
      }
    } else if (this.phase === 'entering') {
      this.transitionT = Math.min(1, this.transitionT + dt / 1.35)
      if (this.transitionT >= 1) {
        this.phase = 'playing'
      }
    } else if (this.phase === 'exiting') {
      this.transitionT = Math.min(1, this.transitionT + dt / 1.15)
      if (this.transitionT >= 1) {
        this.phase = 'gallery'
      }
    } else {
      // Gentle living world clock while viewing the framed scroll
      this.sim.time += dt
    }

    if (this.activeVerse) {
      this.activeVerse.ttl -= dt
      if (this.activeVerse.ttl <= 0) this.activeVerse = null
    }
    if (this.activeCallout) {
      this.activeCallout.ttl -= dt
      if (this.activeCallout.ttl <= 0) this.activeCallout = null
    }

    this.updateSceneVisuals(dt)
    this.updateCamera(dt)

    // Render 3D world to offscreen target, then composite with Xuan-Paper & Ink-Contour shader!
    this.renderer.setRenderTarget(this.renderTarget)
    this.renderer.render(this.scene, this.camera)
    this.rig.postMat.uniforms.tDiffuse.value = this.renderTarget.texture
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.postScene, this.postCamera)

    this.hudEmitAccum += dt
    if (this.hudEmitAccum >= 0.055) {
      this.hudEmitAccum = 0
      this.emitHud()
    }
  }

  private updateSceneVisuals(dt: number): void {
    const t = this.sim.time

    // Shader uniforms
    this.rig.skyMat.uniforms.uTime.value = t
    this.rig.waterMat.uniforms.uTime.value = t
    this.rig.waterMat.uniforms.uBoatPos.value.set(this.sim.boatX, this.sim.boatZ)
    this.rig.waterMat.uniforms.uBoatDir.value.set(Math.sin(this.sim.boatYaw), Math.cos(this.sim.boatYaw))
    this.rig.waterMat.uniforms.uBoatSpeed.value = this.sim.mode === 'boat' ? this.sim.speed : 0

    // Boat transform & poetic trick rotation
    const bob = this.sim.grounded && this.sim.mode === 'boat' ? Math.sin(t * 2.6) * 0.08 : 0
    this.rig.boatGroup.position.set(this.sim.boatX, this.sim.boatY + bob, this.sim.boatZ)

    let trickSpinY = 0
    let trickFlipX = 0
    let trickRollZ = 0
    if (this.sim.activeTrick) {
      const p = Math.min(1, this.sim.activeTrick.elapsed / this.sim.activeTrick.duration)
      const ease = p * p * (3 - 2 * p)
      if (this.sim.activeTrick.move.kind === 'spin') trickSpinY = ease * Math.PI * 2
      if (this.sim.activeTrick.move.kind === 'flip') trickFlipX = ease * Math.PI * 2
      if (this.sim.activeTrick.move.kind === 'barrel') trickRollZ = ease * Math.PI * 2
    }

    if (this.sim.mode === 'boat') {
      this.rig.boatGroup.rotation.set(this.sim.pitch + trickFlipX, this.sim.yaw + trickSpinY, this.sim.roll + trickRollZ)
      // Animated sculling oar (摇橹)
      const oarFreq = this.sim.speed > 1.5 ? 6.5 : 1.8
      const oarAmp = this.sim.speed > 1.5 ? 0.55 : 0.14
      this.rig.boatOar.rotation.y = Math.sin(t * oarFreq) * oarAmp

      // Scholar stands gracefully at the stern of the Wupeng boat
      const sternX = this.sim.boatX - Math.sin(this.sim.yaw) * 1.9
      const sternZ = this.sim.boatZ - Math.cos(this.sim.yaw) * 1.9
      this.rig.characterGroup.position.set(sternX, this.sim.boatY + 0.55 + bob, sternZ)
      this.rig.characterGroup.rotation.set(trickFlipX * 0.35, this.sim.yaw + trickSpinY, trickRollZ * 0.35)
      this.rig.characterLeftLeg.rotation.x = 0
      this.rig.characterRightLeg.rotation.x = 0
    } else {
      // Boat rests gently bobbing at mooring
      this.rig.boatGroup.rotation.set(0, this.sim.boatYaw, Math.sin(t * 1.7) * 0.03)
      // Scholar walks / climbs / leaps independently!
      this.rig.characterGroup.position.set(this.sim.x, this.sim.y, this.sim.z)
      this.rig.characterGroup.rotation.set(trickFlipX, this.sim.yaw + trickSpinY, 0)
      const stride = this.sim.speed > 0.5 ? Math.sin(t * 11.5) * 0.65 : 0
      this.rig.characterLeftLeg.rotation.x = stride
      this.rig.characterRightLeg.rotation.x = -stride
    }

    // Flowing vermilion scarf responds to speed & breeze
    this.rig.characterScarf.rotation.x = 0.35 + Math.min(0.95, this.sim.speed * 0.045) + Math.sin(t * 7.2) * 0.14

    // Update Paper Lotus River Lanterns (gentle bobbing on canal surface)
    for (let i = 0; i < this.orbMeshes.length; i++) {
      const orb = this.sim.guideOrbs[i]
      const mesh = this.orbMeshes[i]
      if (!orb) continue
      mesh.visible = !orb.collected
      if (!orb.collected) {
        const baseY = Math.max(0.18, orb.y - 1.15)
        mesh.position.y = baseY + Math.sin(t * 2.2 + i * 0.7) * 0.1
        mesh.rotation.y = t * 0.4 + i
      }
    }

    // Update Vermilion Poetry Seals (spin & float gracefully)
    for (const seal of SEALS) {
      const mesh = this.rig.sealMeshes.get(seal.id)
      if (!mesh) continue
      const collected = this.sim.collectedSeals.has(seal.id)
      mesh.visible = !collected
      if (!collected) {
        mesh.rotation.y = t * 1.15
        mesh.position.y = seal.y + Math.sin(t * 2.1 + seal.x * 0.2) * 0.26
      }
    }

    // Gentle breeze sway on hand-painted willows, maples & waterside reeds
    for (let i = 0; i < this.rig.swayingFlora.length; i++) {
      this.rig.swayingFlora[i].rotation.z = Math.sin(t * 1.15 + i * 0.9) * 0.035
    }

    // Ambient distant Wupeng boats gliding peacefully along outer canals
    for (const ab of this.rig.ambientBoats) {
      const ang = t * ab.speed + ab.phase
      const nx = ab.centerX + Math.cos(ang) * ab.radiusX
      const nz = ab.centerZ + Math.sin(ang) * ab.radiusZ
      const tx = -Math.sin(ang) * ab.radiusX * ab.speed
      const tz = Math.cos(ang) * ab.radiusZ * ab.speed
      ab.group.position.set(nx, Math.sin(t * 2 + ab.phase) * 0.06, nz)
      ab.group.rotation.y = Math.atan2(tx, tz)
    }

    // Emit gentle water wake spray while rowing fast
    if (this.phase === 'playing' && this.sim.mode === 'boat' && this.sim.grounded && this.sim.speed > 5.5) {
      this.burstWake(1, 1.4)
    }

    // Advance wake particles
    const wPos = this.rig.wakePositions
    const wVel = this.rig.wakeVelocities
    const wLife = this.rig.wakeLife
    for (let i = 0; i < wLife.length; i++) {
      if (wLife[i] > 0) {
        wLife[i] -= dt
        wPos[i * 3] += wVel[i * 3] * dt
        wPos[i * 3 + 1] += wVel[i * 3 + 1] * dt
        wPos[i * 3 + 2] += wVel[i * 3 + 2] * dt
        wVel[i * 3 + 1] -= 7.5 * dt
        if (wPos[i * 3 + 1] < 0.05) wPos[i * 3 + 1] = 0.05
      } else {
        wPos[i * 3 + 1] = -999
      }
    }
    this.rig.wakePoints.geometry.attributes.position.needsUpdate = true

    // Animate Rain / Petals / Fireflies around the player
    this.animateWeatherParticles(dt, t)
  }

  private animateWeatherParticles(dt: number, t: number): void {
    const px = this.sim.x
    const pz = this.sim.z

    if (this.rig.rainPoints.visible) {
      const attr = this.rig.rainPoints.geometry.attributes.position as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += 3.2 * dt
        arr[i + 1] -= 26 * dt
        arr[i + 2] += 1.4 * dt
        if (arr[i + 1] < 0.2) {
          arr[i] = px + (Math.random() - 0.5) * 120
          arr[i + 1] = 28 + Math.random() * 20
          arr[i + 2] = pz + (Math.random() - 0.5) * 120
        }
      }
      attr.needsUpdate = true
    }

    if (this.rig.petalPoints.visible) {
      const attr = this.rig.petalPoints.geometry.attributes.position as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += (1.6 + Math.sin(t + i) * 0.8) * dt
        arr[i + 1] -= 2.4 * dt
        arr[i + 2] += Math.cos(t * 0.8 + i) * 0.7 * dt
        if (arr[i + 1] < 0.2) {
          arr[i] = px + (Math.random() - 0.5) * 110
          arr[i + 1] = 16 + Math.random() * 14
          arr[i + 2] = pz + (Math.random() - 0.5) * 110
        }
      }
      attr.needsUpdate = true
    }

    if (this.rig.fireflyPoints.visible) {
      const attr = this.rig.fireflyPoints.geometry.attributes.position as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += Math.sin(t * 0.9 + i) * 0.65 * dt
        arr[i + 1] += Math.cos(t * 1.3 + i) * 0.45 * dt
        arr[i + 2] += Math.sin(t * 0.7 + i * 0.5) * 0.65 * dt
        if (arr[i + 1] < 0.6 || arr[i + 1] > 14) arr[i + 1] = 2 + Math.random() * 8
      }
      attr.needsUpdate = true
    }
  }

  private updateCamera(dt: number): void {
    const t = this.sim.time

    // Panoramic Scroll Gallery vantage point overlooking Grand Canal, Chuihong Bridge & mountains
    const galleryPos = new THREE.Vector3(Math.sin(t * 0.16) * 14, 21 + Math.sin(t * 0.24) * 1.5, 92)
    const galleryLook = new THREE.Vector3(0, 5.2, -26)

    // Smooth third-person gameplay follow camera
    const backDist = this.sim.mode === 'boat' ? 12.2 + Math.min(4.2, this.sim.speed * 0.15) : 7.8
    const heightBoost = this.sim.mode === 'boat' ? 5.2 + Math.min(4.0, this.sim.y * 0.28) : 3.8
    const fwdX = Math.sin(this.sim.yaw)
    const fwdZ = Math.cos(this.sim.yaw)

    const playPos = new THREE.Vector3(
      this.sim.x - fwdX * backDist,
      this.sim.y + heightBoost,
      this.sim.z - fwdZ * backDist,
    )
    const playLook = new THREE.Vector3(
      this.sim.x + fwdX * 8.5,
      this.sim.y + (this.sim.mode === 'boat' ? 2.1 : 1.9),
      this.sim.z + fwdZ * 8.5,
    )

    if (this.phase === 'gallery') {
      this.camCurrentPos.copy(galleryPos)
      this.camCurrentLook.copy(galleryLook)
    } else if (this.phase === 'entering') {
      const e = this.transitionT * this.transitionT * (3 - 2 * this.transitionT)
      this.camCurrentPos.lerpVectors(galleryPos, playPos, e)
      this.camCurrentLook.lerpVectors(galleryLook, playLook, e)
    } else if (this.phase === 'exiting') {
      const e = this.transitionT * this.transitionT * (3 - 2 * this.transitionT)
      this.camCurrentPos.lerpVectors(playPos, galleryPos, e)
      this.camCurrentLook.lerpVectors(playLook, galleryLook, e)
    } else {
      const smooth = 1 - Math.exp(-6.2 * dt)
      this.camCurrentPos.lerp(playPos, smooth)
      this.camCurrentLook.lerp(playLook, smooth * 1.25)
    }

    this.camera.position.copy(this.camCurrentPos)
    this.camera.lookAt(this.camCurrentLook)
  }

  private projectNpcBubble(): ScreenNpcBubble | null {
    const bubble = this.sim.activeNpcBubble
    if (!bubble || this.phase !== 'playing') return null
    const vec = new THREE.Vector3(bubble.x, bubble.y, bubble.z)
    vec.project(this.camera)
    if (vec.z > 1) return null
    const x = (vec.x * 0.5 + 0.5) * 100
    const y = (-vec.y * 0.5 + 0.5) * 100
    if (x < 4 || x > 96 || y < 8 || y > 88) return null
    return { name: bubble.name, text: bubble.text, x, y }
  }

  private emitHud(): void {
    const activeLandmark =
      LANDMARKS.find((l) => l.id === this.sim.activeLandmarkId) ?? LANDMARKS[0]
    const dx = activeLandmark.x - this.sim.x
    const dz = activeLandmark.z - this.sim.z
    const dist = Math.round(Math.hypot(dx, dz))
    // Angle relative to player's current facing direction (0 = straight ahead)
    const worldAngle = Math.atan2(dx, dz)
    const relativeBearing = worldAngle - this.sim.yaw

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.sim.mode,
      inkStyle: this.inkStyleId,
      score: this.sim.score,
      flowMeter: Math.round(this.sim.flowMeter),
      flowMultiplier: getFlowMultiplier(this.sim.flowMeter),
      speedKnots: Math.round(this.sim.speed * 10) / 10,
      grounded: this.sim.grounded,
      gliding: this.sim.gliding,
      climbing: this.sim.climbing,
      playerX: this.sim.x,
      playerY: this.sim.y,
      playerZ: this.sim.z,
      playerYaw: this.sim.yaw,
      boatX: this.sim.boatX,
      boatZ: this.sim.boatZ,
      activeLandmark,
      landmarkDistance: dist,
      landmarkBearingRad: relativeBearing,
      visitedLandmarkIds: [...this.sim.visitedLandmarks],
      collectedSealIds: [...this.sim.collectedSeals],
      completedPoemIds: [...this.sim.completedPoems],
      guideOrbs: this.sim.guideOrbs.map((o) => ({ x: o.x, z: o.z, collected: o.collected })),
      activeVerse: this.activeVerse
        ? {
            id: this.activeVerse.id,
            line: this.activeVerse.line,
            poet: this.activeVerse.poet,
            tag: this.activeVerse.tag,
          }
        : null,
      callout: this.activeCallout
        ? {
            id: this.activeCallout.id,
            text: this.activeCallout.text,
            subtext: this.activeCallout.subtext,
            accent: this.activeCallout.accent,
          }
        : null,
      npcBubble: this.projectNpcBubble(),
      pressedKeys: { ...this.pressedKeys },
      muted: this.audio.isMuted(),
    })
  }

  dispose(): void {
    this.destroyed = true
    cancelAnimationFrame(this.rafId)
    window.removeEventListener('keydown', this.handleKeyDown)
    window.removeEventListener('keyup', this.handleKeyUp)
    window.removeEventListener('blur', this.handleBlur)
    window.removeEventListener('resize', this.handleResize)
    this.resizeObserver?.disconnect()
    this.orbGeo.dispose()
    this.orbBaseGeo.dispose()
    this.orbMat.dispose()
    this.orbBaseMat.dispose()
    this.postQuadGeo.dispose()
    this.renderTarget.dispose()
    this.rig.dispose()
    this.audio.dispose()
    this.renderer.dispose()
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
  }
}
