export type LandmarkKind = 'bridge' | 'teahouse' | 'tower' | 'lotus' | 'boat' | 'tavern'

export interface RectBounds {
  id: string
  xMin: number
  xMax: number
  zMin: number
  zMax: number
  yTop: number
}

export interface BridgeDef {
  id: string
  name: string
  /** Bridge centerline anchor */
  x: number
  z: number
  /** 'x' means deck spans along X (crossing a N-S canal); 'z' spans along Z (crossing an E-W canal) */
  axis: 'x' | 'z'
  length: number
  width: number
  /** Height at apex above water (y = 0) */
  apexY: number
  /** Clearance under arch center for boat passage */
  clearanceY: number
}

export interface BuildingDef {
  id: string
  label?: string
  x: number
  z: number
  width: number
  depth: number
  wallHeight: number
  roofHeight: number
  /** Facing angle in radians (0 = +Z) */
  rotY?: number
  /** If true, ground floor has an open walk-in interior with pillars & furniture */
  openInterior?: 'teahouse' | 'tavern'
  /** Warm lantern / glowing windows */
  warmWindows?: boolean
  /** Decorative shop banner text */
  bannerText?: string
  /** Horse-head gable wall (马头墙) style */
  horseHeadGable?: boolean
}

export interface SealDef {
  id: string
  landmarkId: string
  hint: string
  x: number
  y: number
  z: number
  /** 'water' reachable by boat, 'land' reachable on foot, 'roof' high above/rooftop */
  zone: 'water' | 'land' | 'roof'
}

export interface LandmarkDef {
  id: string
  name: string
  kind: LandmarkKind
  subtitle: string
  x: number
  y: number
  z: number
  arrivalRadius: number
  poemTitle: string
  poet: string
  dynasty: string
  poemLines: readonly string[]
  sealChar: string
}

export interface NpcDef {
  id: string
  name: string
  role: 'fisherman' | 'scholar' | 'teaGuest' | 'tavernKeeper' | 'lotusMaiden'
  x: number
  y: number
  z: number
  facing: number
  onBoat?: boolean
  idleLines: readonly string[]
  fastLines: readonly string[]
  trickLines: readonly string[]
}

export interface PierDef {
  id: string
  x: number
  z: number
  /** Unit normal pointing from pier into the water */
  waterDirX: number
  waterDirZ: number
}

export const WORLD_RADIUS = 138
export const LAND_ELEVATION = 1.2

/**
 * Land islands (粉墙黛瓦四坊 + 枫桥古屿 + 荷风石矶)
 * Water covers everything outside these land rectangles (y = 0).
 */
export const LAND_ISLANDS: readonly RectBounds[] = [
  // NW Quarter: 听雨茶楼坊
  { id: 'nw-quarter', xMin: -58, xMax: -12, zMin: -58, zMax: -12, yTop: LAND_ELEVATION },
  // NE Quarter: 东市诗画坊
  { id: 'ne-quarter', xMin: 12, xMax: 58, zMin: -58, zMax: -12, yTop: LAND_ELEVATION },
  // SW Quarter: 西溪青石坊
  { id: 'sw-quarter', xMin: -58, xMax: -12, zMin: 12, zMax: 54, yTop: LAND_ELEVATION },
  // SE Quarter: 杏花酒肆坊
  { id: 'se-quarter', xMin: 12, xMax: 58, zMin: 12, zMax: 54, yTop: LAND_ELEVATION },
  // North-West Maple Islet (寒山古钟楼屿)
  { id: 'maple-islet', xMin: -34, xMax: -12, zMin: -98, zMax: -70, yTop: LAND_ELEVATION },
  // North-East Maple Bank
  { id: 'maple-east', xMin: 12, xMax: 32, zMin: -94, zMax: -72, yTop: LAND_ELEVATION },
  // West Lotus Pavilion Islet (荷风亭榭)
  { id: 'lotus-islet', xMin: -96, xMax: -76, zMin: -10, zMax: 10, yTop: LAND_ELEVATION },
]

/**
 * Stone Arch Bridges (江南石拱桥)
 * Wide & tall enough for the Wupeng boat to row underneath smoothly,
 * walkable on top when on foot, and jumpable over via triple-tap glide!
 */
export const BRIDGES: readonly BridgeDef[] = [
  // Iconic central bridge right ahead of spawn
  {
    id: 'chuihong-bridge',
    name: '垂虹石桥',
    x: 0,
    z: -24,
    axis: 'x',
    length: 28,
    width: 6.2,
    apexY: 6.4,
    clearanceY: 5.2,
  },
  // South grand canal bridge
  {
    id: 'nanxun-bridge',
    name: '南津拱桥',
    x: 0,
    z: 28,
    axis: 'x',
    length: 28,
    width: 5.8,
    apexY: 6.0,
    clearanceY: 4.9,
  },
  // West cross-canal bridge
  {
    id: 'xixi-bridge',
    name: '西溪柳桥',
    x: -28,
    z: 0,
    axis: 'z',
    length: 28,
    width: 5.4,
    apexY: 5.8,
    clearanceY: 4.7,
  },
  // East cross-canal bridge
  {
    id: 'dongshi-bridge',
    name: '杏花水桥',
    x: 28,
    z: 0,
    axis: 'z',
    length: 28,
    width: 5.4,
    apexY: 5.8,
    clearanceY: 4.7,
  },
  // Northern Maple Bridge (枫桥)
  {
    id: 'maple-bridge',
    name: '枫桥古渡',
    x: 0,
    z: -82,
    axis: 'x',
    length: 28,
    width: 6.0,
    apexY: 6.8,
    clearanceY: 5.5,
  },
]

/** Stone steps & mooring piers for effortless embark / disembark */
export const PIERS: readonly PierDef[] = [
  { id: 'pier-nw-e', x: -12, z: -36, waterDirX: 1, waterDirZ: 0 },
  { id: 'pier-nw-s', x: -38, z: -12, waterDirX: 0, waterDirZ: 1 },
  { id: 'pier-ne-w', x: 12, z: -36, waterDirX: -1, waterDirZ: 0 },
  { id: 'pier-ne-s', x: 38, z: -12, waterDirX: 0, waterDirZ: 1 },
  { id: 'pier-sw-e', x: -12, z: 40, waterDirX: 1, waterDirZ: 0 },
  { id: 'pier-se-w', x: 12, z: 38, waterDirX: -1, waterDirZ: 0 },
  { id: 'pier-se-n', x: 38, z: 12, waterDirX: 0, waterDirZ: -1 },
  { id: 'pier-maple', x: -12, z: -76, waterDirX: 1, waterDirZ: 0 },
  { id: 'pier-lotus', x: -76, z: 0, waterDirX: 1, waterDirZ: 0 },
]

/**
 * Buildings across the 4 town quarters & islets.
 * Open interiors ('teahouse', 'tavern') allow walking directly inside!
 */
export const BUILDINGS: readonly BuildingDef[] = [
  // --- NW Quarter: 听雨茶楼 (Open Interior!) & surrounding courtyard homes ---
  {
    id: 'tingyu-teahouse',
    label: '听雨茶楼',
    x: -24,
    z: -26,
    width: 14,
    depth: 12,
    wallHeight: 5.6,
    roofHeight: 3.4,
    openInterior: 'teahouse',
    warmWindows: true,
    bannerText: '茶',
    horseHeadGable: true,
  },
  {
    id: 'nw-house-1',
    x: -46,
    z: -24,
    width: 11,
    depth: 11,
    wallHeight: 5.4,
    roofHeight: 2.8,
    warmWindows: true,
    horseHeadGable: true,
  },
  {
    id: 'nw-house-2',
    x: -44,
    z: -45,
    width: 14,
    depth: 10,
    wallHeight: 6.8,
    roofHeight: 3.0,
    warmWindows: true,
    horseHeadGable: true,
  },
  {
    id: 'nw-house-3',
    x: -24,
    z: -46,
    width: 12,
    depth: 9,
    wallHeight: 5.2,
    roofHeight: 2.6,
    warmWindows: true,
    bannerText: '诗',
  },

  // --- NE Quarter: 诗画坊街区 ---
  {
    id: 'ne-gallery',
    label: '墨韵画阁',
    x: 24,
    z: -26,
    width: 12,
    depth: 11,
    wallHeight: 6.2,
    roofHeight: 3.1,
    warmWindows: true,
    bannerText: '画',
    horseHeadGable: true,
  },
  {
    id: 'ne-house-1',
    x: 44,
    z: -24,
    width: 12,
    depth: 10,
    wallHeight: 5.5,
    roofHeight: 2.7,
    warmWindows: true,
    horseHeadGable: true,
  },
  {
    id: 'ne-house-2',
    x: 44,
    z: -45,
    width: 13,
    depth: 11,
    wallHeight: 7.0,
    roofHeight: 3.2,
    warmWindows: true,
    horseHeadGable: true,
  },
  {
    id: 'ne-house-3',
    x: 24,
    z: -46,
    width: 11,
    depth: 10,
    wallHeight: 5.0,
    roofHeight: 2.5,
    warmWindows: true,
  },

  // --- SW Quarter: 西溪民居 ---
  {
    id: 'sw-house-1',
    x: -24,
    z: 24,
    width: 12,
    depth: 10,
    wallHeight: 5.6,
    roofHeight: 2.8,
    warmWindows: true,
    bannerText: '书',
    horseHeadGable: true,
  },
  {
    id: 'sw-house-2',
    x: -46,
    z: 24,
    width: 12,
    depth: 11,
    wallHeight: 6.4,
    roofHeight: 3.0,
    warmWindows: true,
    horseHeadGable: true,
  },
  {
    id: 'sw-house-3',
    x: -36,
    z: 42,
    width: 15,
    depth: 10,
    wallHeight: 5.2,
    roofHeight: 2.7,
    warmWindows: true,
  },

  // --- SE Quarter: 杏花酒肆 (Open Interior!) & waterfront houses ---
  {
    id: 'xinghua-tavern',
    label: '杏花酒肆',
    x: 26,
    z: 26,
    width: 14,
    depth: 12,
    wallHeight: 5.8,
    roofHeight: 3.4,
    openInterior: 'tavern',
    warmWindows: true,
    bannerText: '酒',
    horseHeadGable: true,
  },
  {
    id: 'se-house-1',
    x: 46,
    z: 24,
    width: 11,
    depth: 11,
    wallHeight: 6.5,
    roofHeight: 3.0,
    warmWindows: true,
    horseHeadGable: true,
  },
  {
    id: 'se-house-2',
    x: 40,
    z: 43,
    width: 14,
    depth: 10,
    wallHeight: 5.4,
    roofHeight: 2.8,
    warmWindows: true,
  },

  // --- North-West Maple Islet: 寒山钟楼 ---
  {
    id: 'hanshan-tower',
    label: '寒山钟楼',
    x: -23,
    z: -84,
    width: 11,
    depth: 11,
    wallHeight: 9.8,
    roofHeight: 4.5,
    warmWindows: true,
    bannerText: '禅',
  },
  {
    id: 'maple-cottage',
    x: 22,
    z: -83,
    width: 10,
    depth: 9,
    wallHeight: 4.6,
    roofHeight: 2.4,
    warmWindows: true,
  },
]

/**
 * 6 Iconic Jiangnan Landmarks (江南胜景录)
 * Each landmark is paired with a classic poem and 3 vermilion Poetry Seals (♦♢♢).
 */
export const LANDMARKS: readonly LandmarkDef[] = [
  {
    id: 'chuihong-bridge',
    name: '垂虹石桥',
    kind: 'bridge',
    subtitle: '虹桥卧波 · 河网中枢',
    x: 0,
    y: 5.5,
    z: -24,
    arrivalRadius: 16,
    poemTitle: '菩萨蛮 · 其二',
    poet: '韦庄',
    dynasty: '晚唐',
    poemLines: ['人人尽说江南好，', '游人只合江南老。', '春水碧于天，', '画船听雨眠。'],
    sealChar: '桥',
  },
  {
    id: 'tingyu-teahouse',
    name: '听雨茶楼',
    kind: 'teahouse',
    subtitle: '临水轩窗 · 可入室品茗',
    x: -24,
    y: 2.8,
    z: -26,
    arrivalRadius: 15,
    poemTitle: '渔歌子',
    poet: '张志和',
    dynasty: '唐',
    poemLines: ['西塞山前白鹭飞，', '桃花流水鳜鱼肥。', '青箬笠，绿蓑衣，', '斜风细雨不须归。'],
    sealChar: '茶',
  },
  {
    id: 'maple-bridge',
    name: '枫桥夜泊',
    kind: 'tower',
    subtitle: '古渡寒钟 · 红枫渔火',
    x: 0,
    y: 6.0,
    z: -82,
    arrivalRadius: 18,
    poemTitle: '枫桥夜泊',
    poet: '张继',
    dynasty: '唐',
    poemLines: ['月落乌啼霜满天，', '江枫渔火对愁眠。', '姑苏城外寒山寺，', '夜半钟声到客船。'],
    sealChar: '枫',
  },
  {
    id: 'lotus-pavilion',
    name: '荷风曲院',
    kind: 'lotus',
    subtitle: '西溪荷塘 · 八角水榭',
    x: -86,
    y: 2.5,
    z: 0,
    arrivalRadius: 19,
    poemTitle: '晓出净慈寺送林子方',
    poet: '杨万里',
    dynasty: '南宋',
    poemLines: ['毕竟西湖六月中，', '风光不与四时同。', '接天莲叶无穷碧，', '映日荷花别样红。'],
    sealChar: '荷',
  },
  {
    id: 'painted-boat',
    name: '烟雨画舫',
    kind: 'boat',
    subtitle: '东湖双层彩舫 · 灯影画帘',
    x: 86,
    y: 3.5,
    z: 0,
    arrivalRadius: 19,
    poemTitle: '忆江南',
    poet: '白居易',
    dynasty: '唐',
    poemLines: ['江南好，风景旧曾谙。', '日出江花红胜火，', '春来江水绿如蓝。', '能不忆江南？'],
    sealChar: '舫',
  },
  {
    id: 'xinghua-tavern',
    name: '杏花酒肆',
    kind: 'tavern',
    subtitle: '青旗临岸 · 檐下藏印',
    x: 26,
    y: 2.8,
    z: 26,
    arrivalRadius: 15,
    poemTitle: '江南春',
    poet: '杜牧',
    dynasty: '唐',
    poemLines: ['千里莺啼绿映红，', '水村山郭酒旗风。', '南朝四百八十寺，', '多少楼台烟雨中。'],
    sealChar: '酒',
  },
]

/**
 * 18 Vermilion Poetry Seals (3 per landmark: water, shore/interior, high/rooftop)
 */
export const SEALS: readonly SealDef[] = [
  // 1. 垂虹石桥
  { id: 'seal-bridge-1', landmarkId: 'chuihong-bridge', hint: '桥洞水心', x: 0, y: 1.8, z: -24, zone: 'water' },
  { id: 'seal-bridge-2', landmarkId: 'chuihong-bridge', hint: '桥顶石栏', x: 0, y: 7.7, z: -24, zone: 'roof' },
  { id: 'seal-bridge-3', landmarkId: 'chuihong-bridge', hint: '桥畔柳荫', x: 5.5, y: 2.1, z: -12, zone: 'water' },

  // 2. 听雨茶楼
  { id: 'seal-tea-1', landmarkId: 'tingyu-teahouse', hint: '茶楼堂内', x: -24, y: 2.6, z: -26, zone: 'land' },
  { id: 'seal-tea-2', landmarkId: 'tingyu-teahouse', hint: '茶楼黛瓦', x: -24, y: 10.6, z: -26, zone: 'roof' },
  { id: 'seal-tea-3', landmarkId: 'tingyu-teahouse', hint: '轩外码头', x: -10, y: 1.9, z: -34, zone: 'water' },

  // 3. 枫桥夜泊
  { id: 'seal-maple-1', landmarkId: 'maple-bridge', hint: '枫桥水门', x: 0, y: 2.0, z: -82, zone: 'water' },
  { id: 'seal-maple-2', landmarkId: 'maple-bridge', hint: '枫桥飞拱', x: 0, y: 8.3, z: -82, zone: 'roof' },
  { id: 'seal-maple-3', landmarkId: 'maple-bridge', hint: '寒山钟台', x: -23, y: 15.8, z: -84, zone: 'roof' },

  // 4. 荷风曲院
  { id: 'seal-lotus-1', landmarkId: 'lotus-pavilion', hint: '荷塘东径', x: -67, y: 1.8, z: -4, zone: 'water' },
  { id: 'seal-lotus-2', landmarkId: 'lotus-pavilion', hint: '水榭亭心', x: -86, y: 2.9, z: 0, zone: 'land' },
  { id: 'seal-lotus-3', landmarkId: 'lotus-pavilion', hint: '莲叶凌空', x: -86, y: 9.2, z: 0, zone: 'roof' },

  // 5. 烟雨画舫
  { id: 'seal-boat-1', landmarkId: 'painted-boat', hint: '画舫船首', x: 75, y: 2.4, z: 0, zone: 'water' },
  { id: 'seal-boat-2', landmarkId: 'painted-boat', hint: '彩舫二楼', x: 86, y: 6.4, z: 0, zone: 'roof' },
  { id: 'seal-boat-3', landmarkId: 'painted-boat', hint: '舫后碧波', x: 98, y: 2.0, z: 5, zone: 'water' },

  // 6. 杏花酒肆
  { id: 'seal-tavern-1', landmarkId: 'xinghua-tavern', hint: '酒肆堂中', x: 26, y: 2.6, z: 26, zone: 'land' },
  { id: 'seal-tavern-2', landmarkId: 'xinghua-tavern', hint: '青旗飞檐', x: 26, y: 10.8, z: 26, zone: 'roof' },
  { id: 'seal-tavern-3', landmarkId: 'xinghua-tavern', hint: '岸边酒船', x: 9, y: 2.0, z: 36, zone: 'water' },
]

/**
 * Living Jiangnan NPCs reacting to boat speed, tricks, and proximity!
 */
export const NPCS: readonly NpcDef[] = [
  {
    id: 'npc-fisherman-south',
    name: '蓑衣渔翁',
    role: 'fisherman',
    x: -7.5,
    y: 0.4,
    z: 46,
    facing: 1.2,
    onBoat: true,
    idleLines: ['慢些摇橹，江心正起烟雾哩。', '往北穿过垂虹石桥，便是听雨茶楼。'],
    fastLines: ['哎哟！浪花打湿老夫的蓑衣啦！', '轻舟已过万重山，好快的一手橹功！'],
    trickLines: ['好俊的凌波身法！惊起一滩鸥鹭！', '舟还能这般翻飞，真乃水上谪仙！'],
  },
  {
    id: 'npc-scholar-bridge',
    name: '桥头书生',
    role: 'scholar',
    x: 13.5,
    y: LAND_ELEVATION,
    z: -19,
    facing: -2.1,
    idleLines: ['春水碧于天，阁下不妨登岸一游（按 F）。', '悄悄告诉你，茶楼黛瓦顶上藏着一枚朱砂诗印。'],
    fastLines: ['好风好水好舟行，把我的折扇都吹偏了！', '快慢由心，不负江南好春光。'],
    trickLines: ['妙极！且再来一式“醉卧翻波”！', '这一跃直欲上青天揽明月！'],
  },
  {
    id: 'npc-tea-guest',
    name: '品茗老客',
    role: 'teaGuest',
    x: -22,
    y: LAND_ELEVATION,
    z: -24,
    facing: -0.6,
    idleLines: ['细雨敲檐，坐下来听一壶龙井沸水声。', '听雨茶楼檐高墙白，借轻功（Space+W）可踏瓦观河。'],
    fastLines: ['堂内清静，客官步履竟如清风！', '茶烟未散，人已穿堂。'],
    trickLines: ['好个青衫振袖，茶盏里的水纹都跟着起舞！', '此等逸兴，合该浮一大白！'],
  },
  {
    id: 'npc-tavern-keeper',
    name: '杏花掌柜',
    role: 'tavernKeeper',
    x: 24,
    y: LAND_ELEVATION,
    z: 23,
    facing: -2.4,
    idleLines: ['新酿的女儿红开坛啦，客官停船进屋歇脚！', '东湖烟雨画舫今夜点灯，极是好看。'],
    fastLines: ['客官这船划得比酒旗还快！', '莫急莫急，酒香不怕巷子深！'],
    trickLines: ['好一招惊鸿掠影！掌柜送你一壶杏花春！', '楼上酒客都在给你叫好呢！'],
  },
  {
    id: 'npc-lotus-maiden',
    name: '采莲姑娘',
    role: 'lotusMaiden',
    x: -74,
    y: 0.4,
    z: -14,
    facing: 0.5,
    onBoat: true,
    idleLines: ['西溪荷叶田田，莫要撞翻我的莲蓬篮子。', '八角亭顶上似有朱砂微光闪烁呢。'],
    fastLines: ['呀！水波把莲花都摇晃起来啦！', '船儿轻些，花瓣落满乌篷啦。'],
    trickLines: ['哇！船从莲叶上飞过去了！', '恰似惊鸿照影来，真好看！'],
  },
  {
    id: 'npc-maple-monk',
    name: '寒山听钟客',
    role: 'scholar',
    x: -15,
    y: LAND_ELEVATION,
    z: -77,
    facing: 1.4,
    idleLines: ['江枫渔火，试着切换「渔火夜泊」画风看看？', '登上寒山钟楼顶，可览整个水乡棋局。'],
    fastLines: ['钟声悠远，快舟亦须留听片刻。', '一苇渡江，迅若惊风。'],
    trickLines: ['钟楼飞檐亦可凌空而越，佩服佩服！', '满船清梦压星河，大雅！'],
  },
  {
    id: 'npc-boat-poet',
    name: '画舫词客',
    role: 'scholar',
    x: 78,
    y: 0.4,
    z: 14,
    facing: -1.8,
    onBoat: true,
    idleLines: ['东湖烟波浩渺，正是纵舟凌波的好去处！', '三连按 Space 可御风浮空，直跃彩舫二楼！'],
    fastLines: ['长风破浪，好个潇洒舟子！', '激起千层墨浪，甚合我意！'],
    trickLines: ['好诗！好舟！好身法！', '我已将你方才一跃写进新词里了！'],
  },
]

/** Default spawn position: southern grand canal looking north toward 垂虹石桥 & town skyline */
export const SPAWN_STATE = {
  x: 0,
  y: 0,
  z: 66,
  yaw: Math.PI, // Facing -Z (north toward Chuihong Bridge and the watertown)
} as const

/** Helper: check whether world (x, z) is inside any land island */
export function getLandIslandAt(x: number, z: number, margin = 0): RectBounds | null {
  for (const island of LAND_ISLANDS) {
    if (
      x >= island.xMin - margin &&
      x <= island.xMax + margin &&
      z >= island.zMin - margin &&
      z <= island.zMax + margin
    ) {
      return island
    }
  }
  return null
}

/** Helper: evaluate stone arch bridge deck height at (x, z), or null if outside bridge footprint */
export function getBridgeDeckHeightAt(x: number, z: number, margin = 0): { bridge: BridgeDef; y: number } | null {
  for (const b of BRIDGES) {
    const halfLen = b.length * 0.5 + margin
    const halfWid = b.width * 0.5 + margin
    if (b.axis === 'x') {
      if (Math.abs(x - b.x) <= halfLen && Math.abs(z - b.z) <= halfWid) {
        const t = Math.max(0, Math.min(1, (x - (b.x - b.length * 0.5)) / b.length))
        const arch = Math.sin(t * Math.PI)
        const y = LAND_ELEVATION + (b.apexY - LAND_ELEVATION) * arch
        return { bridge: b, y }
      }
    } else {
      if (Math.abs(z - b.z) <= halfLen && Math.abs(x - b.x) <= halfWid) {
        const t = Math.max(0, Math.min(1, (z - (b.z - b.length * 0.5)) / b.length))
        const arch = Math.sin(t * Math.PI)
        const y = LAND_ELEVATION + (b.apexY - LAND_ELEVATION) * arch
        return { bridge: b, y }
      }
    }
  }
  return null
}

/** Helper: evaluate roof/surface height of a building at (x, z) */
export function getBuildingRoofHeightAt(b: BuildingDef, x: number, z: number): number {
  const halfW = b.width * 0.5
  const halfD = b.depth * 0.5
  const nx = Math.min(1, Math.abs(x - b.x) / Math.max(0.1, halfW))
  const nz = Math.min(1, Math.abs(z - b.z) / Math.max(0.1, halfD))
  const slope = Math.max(nx, nz)
  return LAND_ELEVATION + b.wallHeight + b.roofHeight * (1 - slope * 0.72)
}

/** Helper: check if (x, z) is on the East Painted Boat deck (烟雨画舫) */
export function getPaintedBoatDeckAt(x: number, z: number): number | null {
  // Hull centered at (86, 0), length 24 along X, width 9 along Z
  if (Math.abs(x - 86) <= 11.5 && Math.abs(z) <= 4.3) {
    // Upper pavilion deck in center
    if (Math.abs(x - 86) <= 6.2 && Math.abs(z) <= 3.1) {
      return 5.4
    }
    return 1.65
  }
  return null
}

/**
 * Generate glowing ink-lantern guide orb waypoints along waterways/routes
 * from a starting (x, z) toward a landmark target.
 */
export function buildGuideOrbPath(
  fromX: number,
  fromZ: number,
  landmark: LandmarkDef,
  count = 14,
): Array<{ x: number; y: number; z: number }> {
  // Route via central canal hubs when crossing islands so orbs mostly float gracefully along water
  const waypoints: Array<[number, number]> = [[fromX, fromZ]]
  const targetX = landmark.x
  const targetZ = landmark.z

  // If moving across quarters, route via nearest canal axis (X=0 or Z=0)
  const needsHub = Math.hypot(targetX - fromX, targetZ - fromZ) > 36
  if (needsHub) {
    if (Math.abs(fromX) > 14 && Math.abs(fromZ) > 14) {
      // Exit into nearest main canal first
      if (Math.abs(fromX) < Math.abs(fromZ)) {
        waypoints.push([0, fromZ])
      } else {
        waypoints.push([fromX, 0])
      }
    }
    if (Math.abs(targetX) > 14 && Math.abs(targetZ) > 14) {
      waypoints.push([0, targetZ * 0.65])
    } else if (Math.abs(fromX - targetX) > 30 && Math.abs(fromZ - targetZ) > 30) {
      waypoints.push([0, 0])
    }
  }
  waypoints.push([targetX, targetZ])

  // Compute polyline length
  const segLengths: number[] = []
  let totalLen = 0
  for (let i = 0; i < waypoints.length - 1; i++) {
    const len = Math.hypot(waypoints[i + 1][0] - waypoints[i][0], waypoints[i + 1][1] - waypoints[i][1])
    segLengths.push(len)
    totalLen += len
  }
  if (totalLen < 6) return []

  const orbs: Array<{ x: number; y: number; z: number }> = []
  for (let i = 1; i <= count; i++) {
    const frac = i / (count + 1)
    let dist = frac * totalLen
    let segIdx = 0
    while (segIdx < segLengths.length - 1 && dist > segLengths[segIdx]) {
      dist -= segLengths[segIdx]
      segIdx++
    }
    const segLen = Math.max(0.001, segLengths[segIdx])
    const t = dist / segLen
    const x = waypoints[segIdx][0] + (waypoints[segIdx + 1][0] - waypoints[segIdx][0]) * t
    const z = waypoints[segIdx][1] + (waypoints[segIdx + 1][1] - waypoints[segIdx][1]) * t
    const onLand = getLandIslandAt(x, z, -0.5)
    const bridge = getBridgeDeckHeightAt(x, z, -0.5)
    let y = 1.45 + Math.sin(i * 0.85) * 0.28
    if (onLand) {
      y = LAND_ELEVATION + 1.45
    } else if (bridge && Math.abs(landmark.y - bridge.y) < 3) {
      y = 1.55 // Under the bridge arch along the canal
    }
    orbs.push({ x, y, z })
  }
  return orbs
}
