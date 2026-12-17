import * as THREE from 'three'
import {
  applyStyleToShaders,
  createBannerTexture,
  createInkPostMaterial,
  createInkWaterMaterial,
  createPaintedSkyMaterial,
  createRoofTileTexture,
  createSealTabletTexture,
  createShanShuiMountainMaterial,
  loadArtTexture,
  loadInkBotanicalTextures,
} from './inkMaterials.ts'
import { boatArt, type InkStyleId, type InkStylePreset } from './poems.ts'
import {
  BRIDGES,
  BUILDINGS,
  LAND_ELEVATION,
  LAND_ISLANDS,
  LANDMARKS,
  NPCS,
  PIERS,
  SEALS,
  type BridgeDef,
  type BuildingDef,
} from './worldData.ts'

export interface AmbientBoatRig {
  group: THREE.Group
  centerX: number
  centerZ: number
  radiusX: number
  radiusZ: number
  speed: number
  phase: number
}

export interface JiangnanSceneRig {
  skyMat: THREE.ShaderMaterial
  skyTextures: Record<InkStyleId, THREE.Texture>
  waterMat: THREE.ShaderMaterial
  mountainMat: THREE.ShaderMaterial
  postMat: THREE.ShaderMaterial
  ambientLight: THREE.AmbientLight
  sunLight: THREE.DirectionalLight
  hemiLight: THREE.HemisphereLight
  boatGroup: THREE.Group
  boatOar: THREE.Object3D
  boatLanternLight: THREE.PointLight
  characterGroup: THREE.Group
  characterScarf: THREE.Object3D
  characterLeftLeg: THREE.Object3D
  characterRightLeg: THREE.Object3D
  sealMeshes: Map<string, THREE.Group>
  orbGroup: THREE.Group
  swayingFlora: THREE.Object3D[]
  lanternMats: THREE.MeshStandardMaterial[]
  botanicalMats: THREE.MeshStandardMaterial[]
  wallMat: THREE.MeshStandardMaterial
  facadeMat: THREE.MeshStandardMaterial
  roofMat: THREE.MeshStandardMaterial
  rainPoints: THREE.Points
  fireflyPoints: THREE.Points
  petalPoints: THREE.Points
  wakePoints: THREE.Points
  wakePositions: Float32Array
  wakeVelocities: Float32Array
  wakeLife: Float32Array
  ambientBoats: AmbientBoatRig[]
  applyStyle: (style: InkStylePreset, scene: THREE.Scene) => void
  dispose: () => void
}

/**
 * Builds the refined, museum-grade Song-Yuan Ink-Wash 3D Jiangnan Landscape & Watertown.
 */
export function buildJiangnanScene(scene: THREE.Scene, initialStyle: InkStylePreset): JiangnanSceneRig {
  const disposables: Array<{ dispose: () => void }> = []
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item)
    return item
  }

  scene.fog = new THREE.FogExp2(initialStyle.fogColor, initialStyle.fogDensity)
  scene.background = new THREE.Color(initialStyle.fogColor)

  // Soft diffused painterly illumination (eliminates harsh plastic specular contrast)
  const ambientLight = new THREE.AmbientLight(initialStyle.ambientColor, initialStyle.ambientIntensity)
  scene.add(ambientLight)

  const hemiLight = new THREE.HemisphereLight(initialStyle.skyMid, initialStyle.waterShallow, 0.55)
  scene.add(hemiLight)

  const sunLight = new THREE.DirectionalLight(initialStyle.sunColor, initialStyle.sunIntensity)
  sunLight.position.set(...initialStyle.sunPosition)
  scene.add(sunLight)

  // 1. 360° Museum-Grade Painted Scroll Panorama Dome
  const skyGeo = track(new THREE.SphereGeometry(290, 48, 32))
  const { material: skyMat, textures: skyTextures } = createPaintedSkyMaterial(initialStyle)
  track(skyMat)
  Object.values(skyTextures).forEach((t) => track(t))
  const skyMesh = new THREE.Mesh(skyGeo, skyMat)
  scene.add(skyMesh)

  // 2. Silky Hand-Painted River Water Surface (y = 0)
  const waterGeo = track(new THREE.PlaneGeometry(540, 540, 100, 100))
  waterGeo.rotateX(-Math.PI / 2)
  const waterMat = track(createInkWaterMaterial(initialStyle))
  const waterMesh = new THREE.Mesh(waterGeo, waterMat)
  scene.add(waterMesh)

  // 3. Hand-Painted Textures & Materials
  const facadeTex = track(loadArtTexture(boatArt('facade-jiangnan'), 1, 1))
  const rockTex = track(loadArtTexture(boatArt('rock-cunfa'), 2, 2, true))
  const roofTex = track(createRoofTileTexture())
  const botanicals = track(loadInkBotanicalTextures())
  const postMat = track(createInkPostMaterial(initialStyle))

  const mountainMat = track(createShanShuiMountainMaterial(rockTex, initialStyle))

  const facadeMat = track(
    new THREE.MeshStandardMaterial({
      map: facadeTex,
      color: initialStyle.wallLight,
      roughness: 0.94,
      metalness: 0.0,
    }),
  )
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex,
      color: initialStyle.wallLight,
      roughness: 0.95,
      metalness: 0.0,
    }),
  )
  const roofMat = track(
    new THREE.MeshStandardMaterial({
      map: roofTex,
      color: initialStyle.roofTile,
      roughness: 0.88,
      metalness: 0.04,
    }),
  )
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex,
      color: '#c9c2b2',
      roughness: 0.94,
      metalness: 0.0,
    }),
  )
  const stoneTrimMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex,
      color: '#9c988c',
      roughness: 0.92,
    }),
  )
  const woodMat = track(
    new THREE.MeshStandardMaterial({
      color: initialStyle.woodDark,
      roughness: 0.88,
    }),
  )
  const redPillarMat = track(
    new THREE.MeshStandardMaterial({
      color: '#7a342c',
      roughness: 0.78,
    }),
  )

  const lanternMats: THREE.MeshStandardMaterial[] = []
  const lanternMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f9dfb0',
      emissive: initialStyle.lanternGlow,
      emissiveIntensity: 0.95,
      roughness: 0.45,
    }),
  )
  lanternMats.push(lanternMat)

  // Alpha-masked painterly ink botanical materials (willow, pine, maple, reeds)
  const makeFloraMat = (tex: THREE.Texture) =>
    track(
      new THREE.MeshStandardMaterial({
        map: tex,
        color: '#ffffff',
        transparent: true,
        alphaTest: 0.14,
        side: THREE.DoubleSide,
        roughness: 0.96,
        metalness: 0.0,
      }),
    )
  const willowMat = makeFloraMat(botanicals.willow)
  const pineMat = makeFloraMat(botanicals.pine)
  const mapleMat = makeFloraMat(botanicals.maple)
  const reedsMat = makeFloraMat(botanicals.reeds)
  const botanicalMats = [willowMat, pineMat, mapleMat, reedsMat]

  // 4. Low, organically sculpted 3D Jiangnan rocky hills framing the watertown
  //    (kept low & rolling so our museum-grade 360° painted Shan-Shui scroll mountains shine across the horizon!)
  const mountainConfigs: Array<[number, number, number, number, number, number]> = [
    [-122, -112, 46, 30, 15, 1.2],
    [122, -108, 46, 32, 16, 5.5],
    [-138, -32, 34, 46, 14, 6.8],
    [-136, 54, 40, 42, 13, 8.1],
    [138, -32, 34, 44, 15, 9.4],
    [136, 58, 42, 38, 14, 10.7],
    [-90, 132, 48, 32, 12, 12.0],
    [88, 130, 48, 34, 12, 13.3],
    [-46, -96, 18, 14, 7.5, 14.6],
    [38, -94, 17, 13, 7.0, 15.9],
  ]
  for (const [mx, mz, rx, rz, mh, seed] of mountainConfigs) {
    const crag = buildSculptedMountain(rx, rz, mh, seed, mountainMat, track)
    crag.position.set(mx, -0.4, mz)
    scene.add(crag)

    if (mh > 10) {
      const pine = buildPainterlyTree(pineMat, 7.2, 7.2, track)
      pine.position.set(mx + Math.sin(seed) * rx * 0.16, mh * 0.62, mz + Math.cos(seed) * rz * 0.16)
      scene.add(pine)
    }
  }

  // 5. Land Islands & Bluestone Waterfront Quays (青石驳岸)
  for (const island of LAND_ISLANDS) {
    const w = island.xMax - island.xMin
    const d = island.zMax - island.zMin
    const cx = (island.xMin + island.xMax) * 0.5
    const cz = (island.zMin + island.zMax) * 0.5

    const baseGeo = track(new THREE.BoxGeometry(w, island.yTop + 1.4, d))
    const baseMesh = new THREE.Mesh(baseGeo, stoneMat)
    baseMesh.position.set(cx, (island.yTop - 1.4) * 0.5, cz)
    scene.add(baseMesh)

    const rimH = 0.2
    const rimT = 0.65
    const rimGeoX = track(new THREE.BoxGeometry(w + 0.18, rimH, rimT))
    const rimGeoZ = track(new THREE.BoxGeometry(rimT, rimH, d + 0.18))
    const northRim = new THREE.Mesh(rimGeoX, stoneTrimMat)
    northRim.position.set(cx, island.yTop + rimH * 0.5, island.zMin + rimT * 0.5)
    const southRim = new THREE.Mesh(rimGeoX, stoneTrimMat)
    southRim.position.set(cx, island.yTop + rimH * 0.5, island.zMax - rimT * 0.5)
    const westRim = new THREE.Mesh(rimGeoZ, stoneTrimMat)
    westRim.position.set(island.xMin + rimT * 0.5, island.yTop + rimH * 0.5, cz)
    const eastRim = new THREE.Mesh(rimGeoZ, stoneTrimMat)
    eastRim.position.set(island.xMax - rimT * 0.5, island.yTop + rimH * 0.5, cz)
    scene.add(northRim, southRim, westRim, eastRim)
  }

  // 6. Waterfront Stone Step Piers (石阶码头)
  const stepGeo = track(new THREE.BoxGeometry(3.8, 0.28, 1.25))
  const postGeo = track(new THREE.CylinderGeometry(0.11, 0.14, 1.5, 8))
  for (const pier of PIERS) {
    const g = new THREE.Group()
    g.position.set(pier.x, 0, pier.z)
    g.rotation.y = Math.atan2(pier.waterDirX, pier.waterDirZ)
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(stepGeo, stoneTrimMat)
      step.position.set(0, LAND_ELEVATION - 0.2 - s * 0.34, 0.42 + s * 0.72)
      g.add(step)
    }
    const postL = new THREE.Mesh(postGeo, woodMat)
    postL.position.set(-1.9, LAND_ELEVATION + 0.45, 0.2)
    const postR = new THREE.Mesh(postGeo, woodMat)
    postR.position.set(1.9, LAND_ELEVATION + 0.45, 0.2)
    const lantern = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.18, 0.38, 8)), lanternMat)
    lantern.position.set(-1.9, LAND_ELEVATION + 1.32, 0.2)
    g.add(postL, postR, lantern)
    scene.add(g)
  }

  // 7. Curved Stone Arch Bridges (江南石拱桥)
  for (const b of BRIDGES) {
    scene.add(buildStoneBridge(b, stoneMat, stoneTrimMat, lanternMat, track))
  }

  // 8. Fine Jiehua Jiangnan Buildings (界画粉墙黛瓦 + 飞檐翘角 + 茶楼酒肆室内)
  const indoorScrollMat1 = track(
    new THREE.MeshBasicMaterial({ map: skyTextures['misty-rain'] }),
  )
  const indoorScrollMat2 = track(
    new THREE.MeshBasicMaterial({ map: skyTextures['blue-green'] }),
  )
  for (const b of BUILDINGS) {
    scene.add(
      buildJiangnanBuilding(
        b,
        facadeMat,
        wallMat,
        roofMat,
        woodMat,
        redPillarMat,
        lanternMat,
        b.openInterior === 'teahouse' ? indoorScrollMat1 : indoorScrollMat2,
        track,
      ),
    )
  }

  // 9. Octagonal Water Pavilion & Delicate Lotus Pond (荷风曲院 at -86, 0)
  scene.add(buildLotusPavilion(woodMat, redPillarMat, roofMat, lanternMat, reedsMat, track))

  // 10. Grand Two-Tier Painted Pleasure Boat (烟雨画舫 at 86, 0)
  scene.add(buildPaintedPleasureBoat(woodMat, redPillarMat, roofMat, lanternMat, facadeMat, track))

  // 11. Hand-Painted Song-Yuan Willows, Scholar Pines, Crimson Maples & Waterside Reeds!
  const swayingFlora: THREE.Object3D[] = []

  const willowSpots: Array<[number, number, number]> = [
    [-14.5, -14.5, 9.2], [-14.5, -45, 8.6], [14.5, -14.5, 9.0], [14.5, -46, 8.8],
    [-14.5, 14.5, 9.2], [-14.5, 48, 8.5], [14.5, 14.5, 9.0], [14.5, 48, 8.8],
    [-53, -14.5, 8.4], [53, -14.5, 8.6], [-53, 14.5, 8.4], [53, 14.5, 8.6],
    [-33, -14.2, 8.0], [33, -14.2, 8.2], [-34, 14.2, 8.0], [36, 14.2, 8.2],
  ]
  for (const [wx, wz, size] of willowSpots) {
    const t = buildPainterlyTree(willowMat, size, size, track)
    t.position.set(wx, LAND_ELEVATION - 0.1, wz)
    scene.add(t)
    swayingFlora.push(t)
  }

  // Gnarled Scholar Pines framing rooftops & corners
  const pineSpots: Array<[number, number, number]> = [
    [-54, -52, 10.2], [54, -52, 10.4], [-54, 50, 9.8], [54, 50, 10.0],
    [-32, -54, 9.2], [32, -54, 9.4], [-90, -7, 8.5], [-82, 7, 8.2],
  ]
  for (const [px, pz, size] of pineSpots) {
    const t = buildPainterlyTree(pineMat, size, size, track)
    t.position.set(px, LAND_ELEVATION - 0.1, pz)
    scene.add(t)
  }

  // Autumn Crimson Maples around Maple Bridge (枫桥夜泊)
  const mapleSpots: Array<[number, number, number]> = [
    [-15, -73, 8.8], [-30, -75, 9.4], [-15, -94, 9.0], [-31, -93, 8.6],
    [15, -75, 8.8], [28, -77, 9.2], [16, -91, 8.6], [29, -90, 9.0],
  ]
  for (const [mx, mz, size] of mapleSpots) {
    const t = buildPainterlyTree(mapleMat, size, size, track)
    t.position.set(mx, LAND_ELEVATION - 0.1, mz)
    scene.add(t)
    swayingFlora.push(t)
  }

  // Delicate Waterside Bamboo & Reed Clumps softening canal banks & islets (芦苇翠竹)
  const reedSpots: Array<[number, number, number]> = [
    [-12.2, 52, 4.6], [12.2, 52, 4.8], [-12.2, 18, 4.2], [12.2, 18, 4.2],
    [-12.2, -18, 4.4], [12.2, -18, 4.4], [-12.2, -52, 4.5], [12.2, -52, 4.5],
    [-12.2, -72, 4.8], [12.2, -74, 4.6], [-12.2, -94, 4.6], [12.2, -90, 4.6],
    [-57.5, -30, 4.8], [57.5, -30, 4.8], [-57.5, 30, 4.8], [57.5, 30, 4.8],
    [-75.5, -7, 5.2], [-75.5, 7, 5.2], [-95, -5, 5.4], [-95, 5, 5.4],
  ]
  for (const [rx, rz, size] of reedSpots) {
    const r = buildPainterlyTree(reedsMat, size, size, track)
    r.position.set(rx, 0.05, rz)
    scene.add(r)
    swayingFlora.push(r)
  }

  // 12. Graceful Ink-Styled Jiangnan NPCs
  for (const npc of NPCS) {
    const mesh = buildNpcFigure(npc.role, npc.onBoat, woodMat, lanternMat, track)
    mesh.position.set(npc.x, npc.y, npc.z)
    mesh.rotation.y = npc.facing
    scene.add(mesh)
  }

  // 13. Ambient Drifting Wupeng Boats
  const ambientBoats: AmbientBoatRig[] = []
  const ambientConfigs = [
    { cx: 0, cz: 0, rx: 68, rz: 66, speed: 0.075, phase: 0.4 },
    { cx: 0, cz: 0, rx: 72, rz: 68, speed: -0.068, phase: 2.3 },
    { cx: 0, cz: 88, rx: 46, rz: 16, speed: 0.095, phase: 1.1 },
    { cx: 0, cz: -108, rx: 42, rz: 12, speed: -0.085, phase: 3.9 },
  ]
  for (const cfg of ambientConfigs) {
    const { group } = buildWupengBoat(woodMat, roofMat, lanternMat, true, track)
    scene.add(group)
    ambientBoats.push({
      group,
      centerX: cfg.cx,
      centerZ: cfg.cz,
      radiusX: cfg.rx,
      radiusZ: cfg.rz,
      speed: cfg.speed,
      phase: cfg.phase,
    })
  }

  // 14. Player Sleek Curved Wupeng Boat & Slender Ink-Robed Scholar
  const playerBoat = buildWupengBoat(woodMat, roofMat, lanternMat, false, track)
  scene.add(playerBoat.group)

  const playerChar = buildScholarCharacter(track)
  scene.add(playerChar.group)

  // 15. Antique Vermilion Calligraphy Seal Tablets (朱砂篆印 instead of cartoon crystals!)
  const sealMeshes = new Map<string, THREE.Group>()
  const sealTabletGeo = track(new THREE.BoxGeometry(1.1, 1.1, 0.24))
  const sealHaloGeo = track(new THREE.RingGeometry(0.86, 0.96, 28))
  const sealHaloMat = track(
    new THREE.MeshBasicMaterial({
      color: '#e5c07b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    }),
  )
  const sealMatByLandmark = new Map<string, THREE.MeshStandardMaterial>()
  for (const lm of LANDMARKS) {
    const tex = track(createSealTabletTexture(lm.sealChar))
    sealMatByLandmark.set(
      lm.id,
      track(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: '#8f251c',
          emissiveIntensity: 0.38,
          roughness: 0.42,
        }),
      ),
    )
  }
  for (const seal of SEALS) {
    const g = new THREE.Group()
    g.position.set(seal.x, seal.y, seal.z)
    const mat = sealMatByLandmark.get(seal.landmarkId) ?? redPillarMat
    const tablet = new THREE.Mesh(sealTabletGeo, mat)
    const halo = new THREE.Mesh(sealHaloGeo, sealHaloMat)
    g.add(tablet, halo)
    scene.add(g)
    sealMeshes.set(seal.id, g)
  }

  // 16. Dynamic Guide Lantern Container
  const orbGroup = new THREE.Group()
  scene.add(orbGroup)

  // 17. Atmospheric Particles (Silky Misty Rain, Soft Glowing Fireflies, Delicate Petals, Ink Mist Wake)
  const softDotTex = track(createSoftParticleTexture())
  const rainPoints = buildParticleCloud(440, 140, 48, '#e8e0cf', 0.2, 0.36, softDotTex, false, track)
  const fireflyPoints = buildParticleCloud(180, 140, 16, '#f8cf7a', 0.58, 0.85, softDotTex, true, track)
  const petalPoints = buildParticleCloud(160, 130, 24, '#e8a8a4', 0.36, 0.65, softDotTex, false, track)
  scene.add(rainPoints, fireflyPoints, petalPoints)

  const wakeCount = 72
  const wakePositions = new Float32Array(wakeCount * 3)
  const wakeVelocities = new Float32Array(wakeCount * 3)
  const wakeLife = new Float32Array(wakeCount)
  const wakeGeo = track(new THREE.BufferGeometry())
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3))
  const wakeMat = track(
    new THREE.PointsMaterial({
      color: '#f2ead9',
      map: softDotTex,
      size: 0.34,
      transparent: true,
      opacity: 0.24,
      alphaTest: 0.02,
      depthWrite: false,
    }),
  )
  const wakePoints = new THREE.Points(wakeGeo, wakeMat)
  wakePoints.frustumCulled = false
  scene.add(wakePoints)

  const applyStyle = (style: InkStylePreset, targetScene: THREE.Scene): void => {
    applyStyleToShaders(skyMat, skyTextures, waterMat, mountainMat, postMat, style)
    if (targetScene.fog instanceof THREE.FogExp2) {
      targetScene.fog.color.set(style.fogColor)
      targetScene.fog.density = style.fogDensity
    }
    targetScene.background = new THREE.Color(style.fogColor)

    ambientLight.color.set(style.ambientColor)
    ambientLight.intensity = style.ambientIntensity
    sunLight.color.set(style.sunColor)
    sunLight.intensity = style.sunIntensity
    sunLight.position.set(...style.sunPosition)
    hemiLight.color.set(style.skyMid)
    hemiLight.groundColor.set(style.waterShallow)

    facadeMat.color.set(style.wallLight)
    wallMat.color.set(style.wallLight)
    roofMat.color.set(style.roofTile)

    const tint = style.isDarkTheme ? '#728994' : style.id === 'blue-green' ? '#faf5e4' : '#f2ead8'
    for (const bm of botanicalMats) {
      bm.color.set(tint)
    }

    const isNight = style.isDarkTheme
    for (const m of lanternMats) {
      m.emissive.set(style.lanternGlow)
      m.emissiveIntensity = isNight ? 1.85 : 0.72
    }
    playerBoat.lanternLight.intensity = isNight ? 4.8 : 1.1

    ;(rainPoints.material as THREE.PointsMaterial).opacity = style.rainStrength * 0.36
    rainPoints.visible = style.rainStrength > 0.05
    ;(fireflyPoints.material as THREE.PointsMaterial).opacity = style.fireflyStrength * 0.85
    fireflyPoints.visible = style.fireflyStrength > 0.05
    ;(petalPoints.material as THREE.PointsMaterial).opacity = style.petalStrength * 0.62
    petalPoints.visible = style.petalStrength > 0.05
  }

  applyStyle(initialStyle, scene)

  return {
    skyMat,
    skyTextures,
    waterMat,
    mountainMat,
    postMat,
    ambientLight,
    sunLight,
    hemiLight,
    boatGroup: playerBoat.group,
    boatOar: playerBoat.oar,
    boatLanternLight: playerBoat.lanternLight,
    characterGroup: playerChar.group,
    characterScarf: playerChar.scarf,
    characterLeftLeg: playerChar.leftLeg,
    characterRightLeg: playerChar.rightLeg,
    sealMeshes,
    orbGroup,
    swayingFlora,
    lanternMats,
    botanicalMats,
    wallMat,
    facadeMat,
    roofMat,
    rainPoints,
    fireflyPoints,
    petalPoints,
    wakePoints,
    wakePositions,
    wakeVelocities,
    wakeLife,
    ambientBoats,
    applyStyle,
    dispose: () => {
      for (const d of disposables) {
        d.dispose()
      }
    },
  }
}

/** Organically sculpted 3D Chinese Shan-Shui mountain ridge with craggy peaks */
function buildSculptedMountain(
  radiusX: number,
  radiusZ: number,
  maxHeight: number,
  seed: number,
  mat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Mesh {
  const segs = 28
  const geo = track(new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2, segs, segs))
  geo.rotateX(-Math.PI * 0.5)
  const pos = geo.attributes.position as THREE.BufferAttribute

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const nx = x / radiusX
    const nz = z / radiusZ
    const r = Math.hypot(nx, nz)
    if (r >= 1.0) {
      pos.setY(i, -0.6)
      continue
    }
    // Dual-peak organic Chinese mountain silhouette
    const falloff = Math.pow(Math.cos(r * Math.PI * 0.5), 1.45)
    const ridge1 = Math.sin(nx * 3.2 + seed) * Math.cos(nz * 2.8 - seed * 0.7) * 0.28
    const ridge2 = Math.sin((nx + nz) * 5.6 + seed * 1.9) * 0.12
    const secondaryPeak =
      Math.exp(-((nx - 0.35) * (nx - 0.35) + (nz + 0.18) * (nz + 0.18)) * 5.2) * 0.55
    const h = Math.max(-0.5, (falloff * (0.85 + ridge1 + ridge2) + secondaryPeak * falloff) * maxHeight)
    pos.setY(i, h)
  }
  geo.computeVertexNormals()
  return new THREE.Mesh(geo, mat)
}

/** Intersecting 3-plane hand-painted Chinese ink-wash botanical cluster (zero toy spheres!) */
function buildPainterlyTree(
  mat: THREE.Material,
  width: number,
  height: number,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group()
  const planeGeo = track(new THREE.PlaneGeometry(width, height))
  planeGeo.translate(0, height * 0.48, 0)
  for (let i = 0; i < 3; i++) {
    const card = new THREE.Mesh(planeGeo, mat)
    card.rotation.y = (i / 3) * Math.PI + 0.25
    g.add(card)
  }
  return g
}

/** Graceful Chinese Curved Sweeping Roof (黛瓦反宇飞檐) */
function buildCurvedChineseRoof(
  width: number,
  depth: number,
  height: number,
  roofMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Mesh {
  const geo = track(new THREE.PlaneGeometry(width + 1.8, depth + 1.8, 12, 12))
  geo.rotateX(-Math.PI * 0.5)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const hw = (width + 1.8) * 0.5
  const hd = (depth + 1.8) * 0.5

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const nx = Math.abs(x) / hw
    const nz = Math.abs(z) / hd
    // Traditional concave roof sweep + upturned corner eaves (飞檐翘角)
    const distFromRidge = Math.max(nz, nx * 0.88)
    const concave = Math.pow(1 - Math.min(1, distFromRidge), 1.65)
    const cornerFlare = Math.pow(nx * nz, 2.2) * 0.32
    pos.setY(i, (concave + cornerFlare) * height)
  }
  geo.computeVertexNormals()
  return new THREE.Mesh(geo, roofMat)
}

function buildStoneBridge(
  b: BridgeDef,
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
  lanternMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const group = new THREE.Group()
  group.position.set(b.x, 0, b.z)
  if (b.axis === 'z') {
    group.rotation.y = Math.PI * 0.5
  }

  const segments = 20
  const segLen = b.length / segments
  const deckGeo = track(new THREE.BoxGeometry(segLen + 0.22, 0.42, b.width))
  const railGeo = track(new THREE.BoxGeometry(segLen + 0.14, 0.62, 0.22))
  const postGeo = track(new THREE.BoxGeometry(0.28, 0.92, 0.28))

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments
    const t1 = (i + 1) / segments
    const tm = (t0 + t1) * 0.5
    const y0 = LAND_ELEVATION + (b.apexY - LAND_ELEVATION) * Math.sin(t0 * Math.PI)
    const y1 = LAND_ELEVATION + (b.apexY - LAND_ELEVATION) * Math.sin(t1 * Math.PI)
    const ym = (y0 + y1) * 0.5
    const slope = Math.atan2(y1 - y0, segLen)
    const lx = -b.length * 0.5 + tm * b.length

    const deck = new THREE.Mesh(deckGeo, stoneMat)
    deck.position.set(lx, ym - 0.22, 0)
    deck.rotation.z = slope
    group.add(deck)

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, trimMat)
      rail.position.set(lx, ym + 0.34, side * (b.width * 0.5 - 0.16))
      rail.rotation.z = slope
      group.add(rail)

      if (i % 5 === 0) {
        const post = new THREE.Mesh(postGeo, trimMat)
        post.position.set(lx, ym + 0.46, side * (b.width * 0.5 - 0.16))
        group.add(post)
      }
    }
  }

  const abutmentGeo = track(new THREE.BoxGeometry(2.4, 2.0, b.width + 0.35))
  const lampGeo = track(new THREE.CylinderGeometry(0.16, 0.19, 0.36, 8))
  for (const end of [-1, 1]) {
    const abut = new THREE.Mesh(abutmentGeo, trimMat)
    abut.position.set(end * (b.length * 0.5 - 0.8), 0.65, 0)
    group.add(abut)

    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(lampGeo, lanternMat)
      lamp.position.set(end * (b.length * 0.5 - 0.4), LAND_ELEVATION + 1.38, side * (b.width * 0.5 - 0.18))
      group.add(lamp)
    }
  }

  return group
}

function buildJiangnanBuilding(
  b: BuildingDef,
  facadeMat: THREE.Material,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  woodMat: THREE.Material,
  redPillarMat: THREE.Material,
  lanternMat: THREE.Material,
  scrollMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group()
  g.position.set(b.x, LAND_ELEVATION, b.z)
  if (b.rotY) g.rotation.y = b.rotY

  if (b.openInterior) {
    // Open walk-in Teahouse / Tavern interior with wooden colonnade & hanging scroll painting!
    const floor = new THREE.Mesh(track(new THREE.BoxGeometry(b.width, 0.2, b.depth)), woodMat)
    floor.position.y = 0.1
    g.add(floor)

    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(b.width, b.wallHeight, 0.42)), facadeMat)
    backWall.position.set(0, b.wallHeight * 0.5, -b.depth * 0.5 + 0.22)
    g.add(backWall)

    const colGeo = track(new THREE.CylinderGeometry(0.2, 0.23, b.wallHeight, 10))
    const xs = [-b.width * 0.46, -b.width * 0.16, b.width * 0.16, b.width * 0.46]
    const zs = [-b.depth * 0.46, b.depth * 0.46]
    for (const cx of xs) {
      for (const cz of zs) {
        const col = new THREE.Mesh(colGeo, redPillarMat)
        col.position.set(cx, b.wallHeight * 0.5, cz)
        g.add(col)
      }
    }

    const fascia = new THREE.Mesh(track(new THREE.BoxGeometry(b.width + 0.3, 0.85, b.depth + 0.3)), woodMat)
    fascia.position.y = b.wallHeight - 0.42
    g.add(fascia)

    // Wide horizontal scroll painting hanging inside the Tea House / Tavern
    const scrollMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(4.4, 2.5)), scrollMat)
    scrollMesh.position.set(0, 3.1, -b.depth * 0.5 + 0.52)
    g.add(scrollMesh)

    const tableTopGeo = track(new THREE.BoxGeometry(1.9, 0.14, 1.25))
    const tableLegGeo = track(new THREE.BoxGeometry(1.4, 0.8, 0.85))
    for (const tx of [-3.4, 3.4]) {
      const top = new THREE.Mesh(tableTopGeo, woodMat)
      top.position.set(tx, 0.9, 0.8)
      const base = new THREE.Mesh(tableLegGeo, redPillarMat)
      base.position.set(tx, 0.44, 0.8)
      const pot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 8)), lanternMat)
      pot.position.set(tx + 0.2, 1.08, 0.8)
      g.add(top, base, pot)
    }

    const lanGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.54, 10))
    for (const lx of [-b.width * 0.32, 0, b.width * 0.32]) {
      const lan = new THREE.Mesh(lanGeo, lanternMat)
      lan.position.set(lx, b.wallHeight - 1.25, b.depth * 0.46)
      g.add(lan)
    }
  } else {
    // Authentic hand-painted Jiehua Jiangnan house using our bespoke carved-lattice facade!
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(b.width, b.wallHeight, b.depth)), facadeMat)
    body.position.y = b.wallHeight * 0.5
    g.add(body)
  }

  // Sweeping concave dark-tile roof with upturned eaves (黛瓦飞檐)
  const roof = buildCurvedChineseRoof(b.width, b.depth, b.roofHeight, roofMat, track)
  roof.position.y = b.wallHeight - 0.12
  g.add(roof)

  // Ridge beam (正脊)
  const ridge = new THREE.Mesh(track(new THREE.BoxGeometry(b.width * 0.82, 0.28, 0.26)), roofMat)
  ridge.position.y = b.wallHeight + b.roofHeight - 0.18
  g.add(ridge)

  // Stepped Horse-Head Gable Walls (江南马头墙)
  if (b.horseHeadGable) {
    const gableGeo = track(new THREE.BoxGeometry(0.36, b.roofHeight * 0.72, b.depth * 0.74))
    const capGeo = track(new THREE.BoxGeometry(0.62, 0.2, b.depth * 0.8))
    for (const side of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, wallMat)
      gable.position.set(side * (b.width * 0.5 + 0.08), b.wallHeight + b.roofHeight * 0.26, 0)
      const cap = new THREE.Mesh(capGeo, roofMat)
      cap.position.set(side * (b.width * 0.5 + 0.08), b.wallHeight + b.roofHeight * 0.62, 0)
      g.add(gable, cap)
    }
  }

  // Traditional Hanging Calligraphy Shop Banner
  if (b.bannerText) {
    const bannerTex = track(createBannerTexture(b.bannerText))
    const bannerMat = track(new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide }))
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.05, 2.3, 6)), woodMat)
    pole.rotation.z = Math.PI * 0.5
    pole.position.set(b.width * 0.5 + 0.95, b.wallHeight - 0.55, b.depth * 0.34)
    const cloth = new THREE.Mesh(track(new THREE.PlaneGeometry(1.05, 2.05)), bannerMat)
    cloth.position.set(b.width * 0.5 + 1.45, b.wallHeight - 1.62, b.depth * 0.34)
    g.add(pole, cloth)
  }

  // Second pagoda tier for 寒山钟楼
  if (b.id === 'hanshan-tower') {
    const tier2 = new THREE.Mesh(track(new THREE.BoxGeometry(b.width * 0.64, 3.2, b.depth * 0.64)), redPillarMat)
    tier2.position.y = b.wallHeight + 1.6
    const roof2 = buildCurvedChineseRoof(b.width * 0.72, b.depth * 0.72, 3.4, roofMat, track)
    roof2.position.y = b.wallHeight + 3.1
    g.add(tier2, roof2)
  }

  return g
}

function buildLotusPavilion(
  woodMat: THREE.Material,
  redPillarMat: THREE.Material,
  roofMat: THREE.Material,
  lanternMat: THREE.Material,
  reedsMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group()
  g.position.set(-86, 0, 0)

  const floor = new THREE.Mesh(track(new THREE.CylinderGeometry(6.6, 7.0, 0.4, 8)), woodMat)
  floor.position.y = LAND_ELEVATION + 0.2
  g.add(floor)

  const colGeo = track(new THREE.CylinderGeometry(0.18, 0.2, 4.4, 8))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const col = new THREE.Mesh(colGeo, redPillarMat)
    col.position.set(Math.cos(a) * 5.4, LAND_ELEVATION + 2.4, Math.sin(a) * 5.4)
    g.add(col)
  }

  const roofLower = new THREE.Mesh(track(new THREE.ConeGeometry(8.4, 2.6, 8)), roofMat)
  roofLower.position.y = LAND_ELEVATION + 5.7
  const roofUpper = new THREE.Mesh(track(new THREE.ConeGeometry(4.8, 2.3, 8)), roofMat)
  roofUpper.position.y = LAND_ELEVATION + 7.6
  const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 8, 8)), lanternMat)
  finial.position.y = LAND_ELEVATION + 8.85
  g.add(roofLower, roofUpper, finial)

  // Muted mineral-green lotus leaves & soft ivory-rose blossoms
  const padGeo = track(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 14))
  const padMat = track(new THREE.MeshStandardMaterial({ color: '#5b7664', roughness: 0.92 }))
  const bloomGeo = track(new THREE.ConeGeometry(0.34, 0.46, 7))
  const bloomMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e8b6b4',
      emissive: '#a86b6d',
      emissiveIntensity: 0.16,
      roughness: 0.75,
    }),
  )
  for (let i = 0; i < 56; i++) {
    const angle = i * 2.39996
    const radius = 12.2 + (i / 56) * 20
    const lx = Math.cos(angle) * radius
    const lz = Math.sin(angle) * radius
    const pad = new THREE.Mesh(padGeo, padMat)
    const s = 0.65 + (i % 5) * 0.15
    pad.scale.set(s, 1, s)
    pad.position.set(lx, 0.06, lz)
    g.add(pad)
    if (i % 3 === 0) {
      const bloom = new THREE.Mesh(bloomGeo, bloomMat)
      bloom.position.set(lx, 0.32, lz)
      g.add(bloom)
    }
    if (i % 10 === 0) {
      const reed = buildPainterlyTree(reedsMat, 3.6, 3.6, track)
      reed.position.set(lx, 0.04, lz)
      g.add(reed)
    }
  }

  return g
}

function buildPaintedPleasureBoat(
  woodMat: THREE.Material,
  redPillarMat: THREE.Material,
  roofMat: THREE.Material,
  lanternMat: THREE.Material,
  facadeMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group()
  g.position.set(86, 0, 0)

  const hull = new THREE.Mesh(track(new THREE.BoxGeometry(22, 1.5, 7.8)), woodMat)
  hull.position.y = 0.65
  const bow = new THREE.Mesh(track(new THREE.ConeGeometry(4.1, 5.4, 4)), woodMat)
  bow.rotation.z = -Math.PI * 0.5
  bow.rotation.x = Math.PI * 0.25
  bow.scale.set(1, 1, 0.42)
  bow.position.set(-12.8, 0.92, 0)
  const stern = bow.clone()
  stern.rotation.z = Math.PI * 0.5
  stern.position.set(12.8, 0.92, 0)
  g.add(hull, bow, stern)

  const lowerHall = new THREE.Mesh(track(new THREE.BoxGeometry(14.5, 3.4, 6.2)), facadeMat)
  lowerHall.position.y = 3.2
  g.add(lowerHall)

  const upperDeck = new THREE.Mesh(track(new THREE.BoxGeometry(15.2, 0.3, 7.0)), woodMat)
  upperDeck.position.y = 5.15
  const upperRoof = buildCurvedChineseRoof(14.8, 6.6, 2.8, roofMat, track)
  upperRoof.position.y = 7.75
  g.add(upperDeck, upperRoof)

  const colGeo = track(new THREE.CylinderGeometry(0.15, 0.17, 2.7, 8))
  const lanGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 10))
  for (const cx of [-6.0, 0, 6.0]) {
    for (const cz of [-2.7, 2.7]) {
      const col = new THREE.Mesh(colGeo, redPillarMat)
      col.position.set(cx, 6.5, cz)
      g.add(col)
      const lan = new THREE.Mesh(lanGeo, lanternMat)
      lan.position.set(cx, 4.75, cz * 1.18)
      g.add(lan)
    }
  }

  return g
}

/** Graceful curved Jiangnan Wupeng Boat (细腻乌篷舟) */
function buildWupengBoat(
  woodMat: THREE.Material,
  canopyMat: THREE.Material,
  lanternMat: THREE.Material,
  isAmbient: boolean,
  track: <T extends { dispose: () => void }>(item: T) => T,
): { group: THREE.Group; oar: THREE.Object3D; lanternLight: THREE.PointLight } {
  const group = new THREE.Group()

  // Sleek tapered curved hull profile using ExtrudeGeometry
  const hullShape = new THREE.Shape()
  hullShape.moveTo(0, -3.5)
  hullShape.quadraticCurveTo(1.05, -1.5, 0.92, 0)
  hullShape.quadraticCurveTo(0.85, 1.8, 0, 3.7)
  hullShape.quadraticCurveTo(-0.85, 1.8, -0.92, 0)
  hullShape.quadraticCurveTo(-1.05, -1.5, 0, -3.5)

  const hullGeo = track(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.08,
      bevelSegments: 2,
    }),
  )
  hullGeo.rotateX(Math.PI * 0.5)
  // Subtle upturned bow & stern sheer curve (船头微翘)
  const hPos = hullGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < hPos.count; i++) {
    const z = hPos.getZ(i)
    const sheer = Math.pow(Math.abs(z) / 3.7, 2.2) * 0.52
    hPos.setY(i, hPos.getY(i) + sheer + 0.36)
  }
  hullGeo.computeVertexNormals()
  const hull = new THREE.Mesh(hullGeo, woodMat)
  group.add(hull)

  // Arched woven bamboo canopy (乌篷)
  const canopyGeo = track(new THREE.CylinderGeometry(0.82, 0.88, 2.55, 16, 1, true, 0, Math.PI))
  canopyGeo.rotateZ(Math.PI * 0.5)
  canopyGeo.rotateY(Math.PI * 0.5)
  const canopy = new THREE.Mesh(canopyGeo, canopyMat)
  canopy.position.set(0, 0.44, 0.25)
  group.add(canopy)

  const ribGeo = track(new THREE.TorusGeometry(0.85, 0.032, 6, 16, Math.PI))
  for (const rz of [-0.95, 0.25, 1.45]) {
    const rib = new THREE.Mesh(ribGeo, woodMat)
    rib.position.set(0, 0.44, rz)
    group.add(rib)
  }

  // Slender curving lantern pole & warm Xuan-paper bow lantern
  const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.03, 1.35, 6)), woodMat)
  pole.position.set(0.32, 1.15, 2.85)
  pole.rotation.x = 0.26
  const lantern = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.15, 0.32, 10)), lanternMat)
  lantern.position.set(0.32, 1.62, 3.05)
  group.add(pole, lantern)

  const lanternLight = new THREE.PointLight('#f5b45c', isAmbient ? 0 : 1.1, 16)
  lanternLight.position.set(0.32, 1.7, 3.1)
  if (!isAmbient) {
    group.add(lanternLight)
  }

  // Slender sculling oar (摇橹)
  const oarPivot = new THREE.Group()
  oarPivot.position.set(0.38, 0.65, -2.25)
  const oarShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.038, 3.4, 6)), woodMat)
  oarShaft.rotation.x = -0.68
  oarShaft.position.set(0, -0.52, -1.0)
  oarPivot.add(oarShaft)
  group.add(oarPivot)

  return { group, oar: oarPivot, lanternLight }
}

/** Graceful slender Song-Yuan ink-robed scholar-boatman with wide bamboo hat (青箬笠) */
function buildScholarCharacter(track: <T extends { dispose: () => void }>(item: T) => T): {
  group: THREE.Group
  scarf: THREE.Object3D
  leftLeg: THREE.Object3D
  rightLeg: THREE.Object3D
} {
  const group = new THREE.Group()
  const robeMat = track(new THREE.MeshStandardMaterial({ color: '#31444a', roughness: 0.92 }))
  const innerMat = track(new THREE.MeshStandardMaterial({ color: '#dfd5c0', roughness: 0.92 }))
  const hatMat = track(new THREE.MeshStandardMaterial({ color: '#c8b388', roughness: 0.94 }))
  const scarfMat = track(new THREE.MeshStandardMaterial({ color: '#a83c32', roughness: 0.82, side: THREE.DoubleSide }))

  // Flowing A-line scholar robe
  const robe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.44, 1.28, 12)), robeMat)
  robe.position.y = 0.88
  group.add(robe)

  const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 10)), innerMat)
  collar.position.y = 1.44
  group.add(collar)

  const legGeo = track(new THREE.CylinderGeometry(0.075, 0.065, 0.48, 6))
  const leftLeg = new THREE.Mesh(legGeo, robeMat)
  leftLeg.position.set(-0.11, 0.24, 0)
  const rightLeg = new THREE.Mesh(legGeo, robeMat)
  rightLeg.position.set(0.11, 0.24, 0)
  group.add(leftLeg, rightLeg)

  // Wide delicate woven bamboo rain hat (斗笠)
  const hat = new THREE.Mesh(track(new THREE.ConeGeometry(0.76, 0.28, 18)), hatMat)
  hat.position.y = 1.82
  group.add(hat)

  // Slender trailing vermilion silk sash
  const scarf = new THREE.Mesh(track(new THREE.PlaneGeometry(0.13, 0.92)), scarfMat)
  scarf.position.set(0.08, 1.24, -0.3)
  scarf.rotation.x = 0.4
  group.add(scarf)

  return { group, scarf, leftLeg, rightLeg }
}

function buildNpcFigure(
  role: 'fisherman' | 'scholar' | 'teaGuest' | 'tavernKeeper' | 'lotusMaiden',
  onBoat: boolean | undefined,
  woodMat: THREE.Material,
  lanternMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group()
  const colorByRole: Record<typeof role, string> = {
    fisherman: '#5c6655',
    scholar: '#3d515c',
    teaGuest: '#6d5e4e',
    tavernKeeper: '#7a4538',
    lotusMaiden: '#b0727a',
  }
  const robeMat = track(new THREE.MeshStandardMaterial({ color: colorByRole[role], roughness: 0.92 }))
  const hatMat = track(new THREE.MeshStandardMaterial({ color: '#cbb68c', roughness: 0.94 }))

  if (onBoat) {
    const skiff = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 0.34, 3.8)), woodMat)
    skiff.position.y = 0.14
    const lamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 0.28, 8)), lanternMat)
    lamp.position.set(0, 0.65, 1.65)
    g.add(skiff, lamp)
  }

  const baseY = onBoat ? 0.3 : 0
  const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.36, 1.26, 10)), robeMat)
  body.position.y = baseY + 0.64
  g.add(body)

  const hat = new THREE.Mesh(track(new THREE.ConeGeometry(role === 'fisherman' ? 0.68 : 0.45, 0.24, 14)), hatMat)
  hat.position.y = baseY + 1.54
  if (role === 'fisherman' || role === 'lotusMaiden') {
    g.add(hat)
  } else {
    const head = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.17, 10, 10)),
      track(new THREE.MeshStandardMaterial({ color: '#e6d3ba', roughness: 0.85 })),
    )
    head.position.y = baseY + 1.42
    g.add(head)
  }

  return g
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.68)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

function buildParticleCloud(
  count: number,
  spread: number,
  height: number,
  color: string,
  size: number,
  opacity: number,
  map: THREE.Texture,
  additive: boolean,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Points {
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread
    positions[i * 3 + 1] = 1 + Math.random() * height
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread
  }
  const geo = track(new THREE.BufferGeometry())
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const mat = track(
    new THREE.PointsMaterial({
      color,
      map,
      size,
      transparent: true,
      opacity,
      alphaTest: 0.02,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    }),
  )
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  return points
}
