export type InkStyleId = 'misty-rain' | 'blue-green' | 'night-lantern'

export const boatArt = (name: string) => `${import.meta.env?.BASE_URL ?? '/'}jiangnan-boat/${name}.jpg`

export interface InkStylePreset {
  id: InkStyleId
  name: string
  subtitle: string
  sealLabel: string
  verse: string
  poet: string
  panoUrl: string
  isDarkTheme: boolean
  // Visual palette calibrated pixel-for-pixel to our Song/Yuan scroll panoramas
  paperBg: string
  skyTop: string
  skyMid: string
  skyHorizon: string
  fogColor: string
  fogDensity: number
  waterDeep: string
  waterShallow: string
  waterFoam: string
  wallLight: string
  wallShade: string
  roofTile: string
  woodDark: string
  foliageTint: string
  mountainBase: string
  mountainMid: string
  mountainPeak: string
  inkContourColor: string
  inkContourStrength: number
  paperGrainStrength: number
  lanternGlow: string
  ambientColor: string
  ambientIntensity: number
  sunColor: string
  sunIntensity: number
  sunPosition: [number, number, number]
  rainStrength: number
  fireflyStrength: number
  petalStrength: number
}

export const INK_STYLES: readonly InkStylePreset[] = [
  {
    id: 'misty-rain',
    name: '富春烟雨',
    subtitle: '仿《富春山居图》 · 披麻水墨',
    sealLabel: '烟雨',
    verse: '春水碧于天，画船听雨眠',
    poet: '韦庄 · 菩萨蛮',
    panoUrl: boatArt('pano-fuchun'),
    isDarkTheme: false,
    paperBg: '#ebe1cc',
    skyTop: '#eae0cc',
    skyMid: '#e6dcc6',
    skyHorizon: '#dfd4bc',
    fogColor: '#e2d7c0',
    fogDensity: 0.0046,
    waterDeep: '#8c8a7a',
    waterShallow: '#cfc4ad',
    waterFoam: '#f3ebd8',
    wallLight: '#f3ead8',
    wallShade: '#c6baa3',
    roofTile: '#3b3e3b',
    woodDark: '#594738',
    foliageTint: '#c9ccb8',
    mountainBase: '#dfd4bc',
    mountainMid: '#9d9785',
    mountainPeak: '#4e524b',
    inkContourColor: '#36322b',
    inkContourStrength: 0.42,
    paperGrainStrength: 0.14,
    lanternGlow: '#e8a258',
    ambientColor: '#f2e8d4',
    ambientIntensity: 1.25,
    sunColor: '#fff5df',
    sunIntensity: 0.95,
    sunPosition: [-55, 85, -60],
    rainStrength: 0.65,
    fireflyStrength: 0,
    petalStrength: 0.25,
  },
  {
    id: 'blue-green',
    name: '千里江山',
    subtitle: '仿《千里江山图》 · 青绿设色',
    sealLabel: '青绿',
    verse: '日出江花红胜火，春来江水绿如蓝',
    poet: '白居易 · 忆江南',
    panoUrl: boatArt('pano-qianli'),
    isDarkTheme: false,
    paperBg: '#ecd9a8',
    skyTop: '#e7cf98',
    skyMid: '#ebd6a6',
    skyHorizon: '#dfd1a8',
    fogColor: '#dfd2ad',
    fogDensity: 0.0036,
    waterDeep: '#567a73',
    waterShallow: '#c7c5a1',
    waterFoam: '#f6edd4',
    wallLight: '#f4e9cf',
    wallShade: '#cab892',
    roofTile: '#32444a',
    woodDark: '#694a31',
    foliageTint: '#dce0c6',
    mountainBase: '#c8a875',
    mountainMid: '#5f9a82',
    mountainPeak: '#355f86',
    inkContourColor: '#3a3428',
    inkContourStrength: 0.36,
    paperGrainStrength: 0.13,
    lanternGlow: '#eda24c',
    ambientColor: '#f6e8c4',
    ambientIntensity: 1.22,
    sunColor: '#ffedc4',
    sunIntensity: 1.15,
    sunPosition: [70, 98, 45],
    rainStrength: 0,
    fireflyStrength: 0,
    petalStrength: 0.75,
  },
  {
    id: 'night-lantern',
    name: '枫桥夜泊',
    subtitle: '姑苏月夜 · 靛墨渔火',
    sealLabel: '夜泊',
    verse: '月落乌啼霜满天，江枫渔火对愁眠',
    poet: '张继 · 枫桥夜泊',
    panoUrl: boatArt('pano-night'),
    isDarkTheme: true,
    paperBg: '#192936',
    skyTop: '#13202b',
    skyMid: '#233645',
    skyHorizon: '#354b58',
    fogColor: '#253846',
    fogDensity: 0.0048,
    waterDeep: '#152532',
    waterShallow: '#2d4454',
    waterFoam: '#a6bcc4',
    wallLight: '#a9b5bc',
    wallShade: '#536470',
    roofTile: '#1b262f',
    woodDark: '#362720',
    foliageTint: '#6a8288',
    mountainBase: '#334856',
    mountainMid: '#263a47',
    mountainPeak: '#16242f',
    inkContourColor: '#0e171f',
    inkContourStrength: 0.34,
    paperGrainStrength: 0.1,
    lanternGlow: '#f6b258',
    ambientColor: '#7a95ab',
    ambientIntensity: 0.92,
    sunColor: '#d4e2f4',
    sunIntensity: 0.82,
    sunPosition: [-40, 74, -95],
    rainStrength: 0.18,
    fireflyStrength: 0.9,
    petalStrength: 0,
  },
] as const

export function getInkStyle(id: InkStyleId): InkStylePreset {
  return INK_STYLES.find((preset) => preset.id === id) ?? INK_STYLES[0]
}

export interface ContextualVerse {
  line: string
  poet: string
  tag: string
}

export const CONTEXTUAL_VERSES: Record<
  'bridge' | 'speed' | 'trick' | 'glide' | 'disembark' | 'rooftop' | 'lotus' | 'teahouse' | 'tavern' | 'welcome',
  readonly ContextualVerse[]
> = {
  welcome: [
    { line: '人人尽说江南好，游人只合江南老', poet: '韦庄 · 菩萨蛮', tag: '展卷入画' },
  ],
  bridge: [
    { line: '枯藤老树昏鸦，小桥流水人家', poet: '马致远 · 天净沙', tag: '穿桥而过' },
    { line: '二十四桥明月夜，玉人何处教吹箫', poet: '杜牧 · 寄扬州韩绰判官', tag: '石拱映波' },
    { line: '长桥卧波，未云何龙', poet: '杜牧 · 阿房宫赋', tag: '桥影渡舟' },
  ],
  speed: [
    { line: '两岸猿声啼不住，轻舟已过万重山', poet: '李白 · 早发白帝城', tag: '轻舟疾行' },
    { line: '潮平两岸阔，风正一帆悬', poet: '王湾 · 次北固山下', tag: '顺水推舟' },
    { line: '长风破浪会有时，直挂云帆济沧海', poet: '李白 · 行路难', tag: '乘风破浪' },
  ],
  trick: [
    { line: '俱怀逸兴壮思飞，欲上青天揽明月', poet: '李白 · 宣州谢朓楼饯别校书叔云', tag: '凌波惊鸿' },
    { line: '翩若惊鸿，婉若游龙', poet: '曹植 · 洛神赋', tag: '回舟拂袖' },
    { line: '醉后不知天在水，满船清梦压星河', poet: '唐温如 · 题龙阳县青草湖', tag: '醉卧翻波' },
  ],
  glide: [
    { line: '大鹏一日同风起，扶摇直上九万里', poet: '李白 · 上李邕', tag: '御风凌空' },
    { line: '御风而行，泠然善也', poet: '庄子 · 逍遥游', tag: '踏浪乘风' },
  ],
  disembark: [
    { line: '移舟泊烟渚，日暮客愁新', poet: '孟浩然 · 宿建德江', tag: '泊舟登岸' },
    { line: '青砖伴瓦漆，白马踏新泥', poet: '江南水巷谣', tag: '漫步石街' },
  ],
  rooftop: [
    { line: '欲穷千里目，更上一层楼', poet: '王之涣 · 登鹳雀楼', tag: '踏檐远眺' },
    { line: '不畏浮云遮望眼，自缘身在最高层', poet: '王安石 · 登飞来峰', tag: '飞檐凌瓦' },
  ],
  lotus: [
    { line: '江南可采莲，莲叶何田田', poet: '汉乐府 · 江南', tag: '碧叶田田' },
    { line: '接天莲叶无穷碧，映日荷花别样红', poet: '杨万里 · 晓出净慈寺送林子方', tag: '荷风送香' },
  ],
  teahouse: [
    { line: '寒夜客来茶当酒，竹炉汤沸火初红', poet: '杜耒 · 寒夜', tag: '入室品茗' },
    { line: '一曲新词酒一杯，去年天气旧亭台', poet: '晏殊 · 浣溪沙', tag: '听雨轩中' },
  ],
  tavern: [
    { line: '兰陵美酒郁金香，玉碗盛来琥珀光', poet: '李白 · 客中行', tag: '杏花酒香' },
    { line: '借问酒家何处有，牧童遥指杏花村', poet: '杜牧 · 清明', tag: '青旗招客' },
  ],
}

export interface TrickMove {
  name: string
  poeticHint: string
  basePoints: number
  kind: 'spin' | 'flip' | 'barrel'
}

export const BOAT_TRICKS: readonly TrickMove[] = [
  { name: '回舟拂袖', poeticHint: '水墨旋转', basePoints: 120, kind: 'spin' },
  { name: '醉卧翻波', poeticHint: '腾空前翻', basePoints: 150, kind: 'flip' },
  { name: '惊鸿掠影', poeticHint: '侧身滚波', basePoints: 140, kind: 'barrel' },
]

export const WALK_TRICKS: readonly TrickMove[] = [
  { name: '青衫振袖', poeticHint: '腾空转身', basePoints: 110, kind: 'spin' },
  { name: '踏云翻身', poeticHint: '轻功前翻', basePoints: 140, kind: 'flip' },
]
