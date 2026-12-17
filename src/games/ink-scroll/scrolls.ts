export type AtmosphereId = 'clear' | 'rain' | 'night'
export type TravelMode = 'shore' | 'boat'
export type PlayStyle = 'challenge' | 'serene'
export type HazardKind = 'rock' | 'reef' | 'branch' | 'squall'
export type MotifKind = 'lotus' | 'pine' | 'sail' | 'lantern' | 'blossom' | 'reed'

export type AlchemyEffect =
  | 'sunburst'
  | 'dusk'
  | 'mist'
  | 'tranquil_rain'
  | 'storm'
  | 'chill'
  | 'golden_flow'
  | 'autumn_drift'
  | 'still_ink'
  | 'emerald_rain'
  | 'moon_near'
  | 'moon_high'
  | 'frost'
  | 'spring_green'
  | 'plain_wind'
  | 'swift_gale'

export interface PoeticEyeChoice {
  char: string
  isOriginal: boolean
  effect: AlchemyEffect
  moodTag: string
  critique: string
}

export interface PoeticEyeConfig {
  line: string
  eyeIndex: number
  prompt: string
  choices: [PoeticEyeChoice, PoeticEyeChoice, PoeticEyeChoice]
}

export interface ScrollHazard {
  t: number
  kind: HazardKind
  width: number
  altitude: number
  height: number
}

export interface WindUpdraft {
  t: number
  width: number
}

export interface ScenicStop {
  name: string
  line: string
  note: string
  artNote: string
  mode: TravelMode
  motif: MotifKind
  lifts: number[]
  hazards: ScrollHazard[]
  updrafts: WindUpdraft[]
}

export interface ScrollPalette {
  skyTop: string
  skyEdge: string
  waterDeep: string
  waterSurface: string
  mist: string
  ink: string
  accent: string
  petal: string
  shoreTop: string
  shoreEdge: string
}

export interface MasterScroll {
  id: 'qianli' | 'xiaoxiang' | 'xishan' | 'xihu' | 'fuchun' | 'jinjiao'
  dynasty: string
  artist: string
  year: string
  painting: string
  museum: string
  artStyle: string
  artIntro: string
  poemKind: '唐诗' | '宋词' | '宋诗' | '五代词'
  poemDynasty: string
  poet: string
  poem: string
  fullPoemLines: string[]
  defaultAtmosphere: AtmosphereId
  cover: string
  tiles: string[]
  palette: ScrollPalette
  stops: ScenicStop[]
  poeticEye: PoeticEyeConfig
}

export interface AtmosphereMeta {
  id: AtmosphereId
  label: string
  poeticName: string
  hint: string
}

export const ATMOSPHERES: readonly AtmosphereMeta[] = [
  { id: 'clear', label: '晴岚', poeticName: '晴岚飞花', hint: '原卷天光 · 云岚浮翠' },
  { id: 'rain', label: '烟雨', poeticName: '烟雨空蒙', hint: '斜风细雨 · 水晕涟漪' },
  { id: 'night', label: '夜泊', poeticName: '月夜渔火', hint: '澄江月色 · 孤舟灯萤' },
] as const

export const PLAY_STYLES: readonly { id: PlayStyle; label: string; desc: string }[] = [
  { id: 'challenge', label: '雅趣行旅', desc: '跃苔石 · 避飞岚 · 清韵连拾' },
  { id: 'serene', label: '悠然卧游', desc: '无碍漫游 · 静心赏画寻诗' },
] as const

export const LEISURE_SEALS = ['卧游', '听雨', '烟波', '松月', '清风', '诗心'] as const
export type LeisureSeal = (typeof LEISURE_SEALS)[number]

export interface ContextualVerse {
  line: string
  poet: string
  tag: string
}

export const CONTEXTUAL_VERSES: Record<
  'enter' | 'boat' | 'wind' | 'contemplate' | 'clear' | 'rain' | 'night' | 'streak',
  readonly ContextualVerse[]
> = {
  enter: [
    { line: '披图坐对万重山，身在烟霞水墨间', poet: '展卷入画', tag: '入画' },
    { line: '澄怀味象，卧以游之', poet: '南朝 · 宗炳《画山水序》', tag: '卧游' },
  ],
  boat: [
    { line: '轻舟短棹西湖好，绿水逶迤', poet: '北宋 · 欧阳修《采桑子》', tag: '泛舟' },
    { line: '春水碧于天，画船听雨眠', poet: '五代 · 韦庄《菩萨蛮》', tag: '摇橹' },
  ],
  wind: [
    { line: '欲穷千里目，更上一层楼', poet: '唐 · 王之涣《登鹳雀楼》', tag: '御风' },
    { line: '乘风好去，长空万里，直下看山河', poet: '南宋 · 辛弃疾《太常引》', tag: '凌虚' },
  ],
  contemplate: [
    { line: '行到水穷处，坐看云起时', poet: '唐 · 王维《终南别业》', tag: '驻足' },
    { line: '淡烟流水画屏幽', poet: '北宋 · 秦观《浣溪沙》', tag: '赏画' },
    { line: '水光潋滟晴方好，山色空蒙雨亦奇', poet: '北宋 · 苏轼《饮湖上初晴后雨》', tag: '观澜' },
  ],
  clear: [
    { line: '日出江花红胜火，春来江水绿如蓝', poet: '唐 · 白居易《忆江南》', tag: '晴岚' },
    { line: '青箬笠，绿蓑衣，斜风细雨不须归', poet: '唐 · 张志和《渔歌子》', tag: '天光' },
  ],
  rain: [
    { line: '自在飞花轻似梦，无边丝雨细如愁', poet: '北宋 · 秦观《浣溪沙》', tag: '烟雨' },
    { line: '南朝四百八十寺，多少楼台烟雨中', poet: '唐 · 杜牧《江南春》', tag: '空蒙' },
  ],
  night: [
    { line: '月落乌啼霜满天，江枫渔火对愁眠', poet: '唐 · 张继《枫桥夜泊》', tag: '夜泊' },
    { line: '醉后不知天在水，满船清梦压星河', poet: '元 · 唐温如《题龙阳县青草湖》', tag: '星河' },
  ],
  streak: [
    { line: '两岸猿声啼不住，轻舟已过万重山', poet: '唐 · 李白《早发白帝城》', tag: '清韵' },
    { line: '莫听穿林打叶声，何妨吟啸且徐行', poet: '北宋 · 苏轼《定风波》', tag: '从容' },
  ],
}

export const scrollAsset = (file: string) =>
  `${import.meta.env?.BASE_URL ?? '/'}ink-scroll/${file}`

/**
 * Six curated public-domain museum horizontal handscrolls (PD-Old-100) spanning
 * Five Dynasties, Northern Song, Southern Song, Yuan, and Ming dynasties.
 */
export const MASTER_SCROLLS: readonly MasterScroll[] = [
  {
    id: 'qianli',
    dynasty: '北宋',
    artist: '王希孟',
    year: '1113',
    painting: '千里江山图',
    museum: '北京故宫博物院藏',
    artStyle: '青绿重彩 · 绢本设色',
    artIntro: '以赭石打底，层叠敷染石青石绿矿物质颜料，将峰峦、飞瀑、长桥与帆影织入盛世江山。',
    poemKind: '唐诗',
    poemDynasty: '唐',
    poet: '李白',
    poem: '望天门山',
    fullPoemLines: [
      '天门中断楚江开，',
      '碧水东流至此回。',
      '两岸青山相对出，',
      '孤帆一片日边来。',
    ],
    defaultAtmosphere: 'clear',
    cover: 'qianli-cover.webp',
    tiles: ['qianli-0.webp', 'qianli-1.webp'],
    palette: {
      skyTop: '#8f7d43',
      skyEdge: '#78672d',
      waterDeep: '#354c3b',
      waterSurface: '#5c6b42',
      mist: '#f5e2b5',
      ink: '#1f3632',
      accent: '#a93424',
      petal: '#f6d8b8',
      shoreTop: '#c4a66a',
      shoreEdge: '#435e47',
    },
    stops: [
      {
        name: '烟柳沙渚',
        line: '天门中断楚江开',
        note: '初入画卷，柳堤低垂，渔舟静泊。前方群峰青绿拔地，江水豁然东开。',
        artNote: '画卷起首以平远江村引入，细笔点染柳林茅舍，为后段高耸主峰蓄势。',
        mode: 'shore',
        motif: 'blossom',
        lifts: [0, 0, 0, 96, 0, 0, 0],
        hazards: [
          { t: 0.32, kind: 'rock', width: 42, altitude: 0, height: 34 },
          { t: 0.68, kind: 'rock', width: 46, altitude: 0, height: 36 },
        ],
        updrafts: [],
      },
      {
        name: '层峦飞瀑',
        line: '碧水东流至此回',
        note: '峰顶石青沉郁，山腰石绿明润。谷间细瀑垂落，碧水遇矶折转而去。',
        artNote: '王希孟以“三远法”经营群山，山脚用赭石过渡，峰顶罩染石青，层次分明。',
        mode: 'shore',
        motif: 'pine',
        lifts: [0, 0, 92, 0, 0, 148, 0],
        hazards: [
          { t: 0.21, kind: 'rock', width: 44, altitude: 0, height: 36 },
          { t: 0.45, kind: 'branch', width: 88, altitude: 68, height: 38 },
          { t: 0.69, kind: 'rock', width: 46, altitude: 0, height: 38 },
        ],
        updrafts: [{ t: 0.72, width: 92 }],
      },
      {
        name: '长桥卧波',
        line: '两岸青山相对出',
        note: '解缆入江，忽见木构长桥横卧碧波，桥心水榭凌空，两岸青峦遥遥相望。',
        artNote: '全卷最具代表性的亭桥段落，细如发丝的界画栏杆与奔涌山水相得益彰。',
        mode: 'boat',
        motif: 'lotus',
        lifts: [0, 95, 0, 0, 152, 165, 0],
        hazards: [
          { t: 0.2, kind: 'reef', width: 52, altitude: 0, height: 30 },
          { t: 0.44, kind: 'squall', width: 96, altitude: 72, height: 38 },
          { t: 0.56, kind: 'reef', width: 52, altitude: 0, height: 32 },
        ],
        updrafts: [{ t: 0.59, width: 112 }],
      },
      {
        name: '远浦孤帆',
        line: '孤帆一片日边来',
        note: '过桥出湾，江天骤阔。暮色金晖映水，一叶轻帆正自天际烟波缓缓而来。',
        artNote: '卷尾山势渐缓、水面铺展，以开阔的平远留白收束全卷雄浑气象。',
        mode: 'boat',
        motif: 'sail',
        lifts: [0, 0, 95, 0, 150, 168, 0],
        hazards: [
          { t: 0.21, kind: 'reef', width: 52, altitude: 0, height: 32 },
          { t: 0.45, kind: 'squall', width: 94, altitude: 72, height: 36 },
          { t: 0.56, kind: 'reef', width: 48, altitude: 0, height: 30 },
        ],
        updrafts: [{ t: 0.61, width: 118 }],
      },
    ],
    poeticEye: {
      line: '孤帆一片日边来',
      eyeIndex: 6,
      prompt: '试择尾字，观江天日色与孤帆气象之变',
      choices: [
        {
          char: '去',
          isOriginal: false,
          effect: 'dusk',
          moodTag: '暮霭远逝',
          critique: '「去」字意远而偏寂，孤舟背光渐隐，少了一份破浪而至的开阔气象。',
        },
        {
          char: '来',
          isOriginal: true,
          effect: 'sunburst',
          moodTag: '朝阳破云 · 原字诗眼',
          critique: '一字「来」，令孤帆乘朝阳金晖自天际奔赴眼前，尽显盛唐豪情与江天阔远。',
        },
        {
          char: '浮',
          isOriginal: false,
          effect: 'mist',
          moodTag: '云烟停泊',
          critique: '「浮」字写水态虽真，却定格在原地沉浮，失却自日边驰来的动势。',
        },
      ],
    },
  },
  {
    id: 'xiaoxiang',
    dynasty: '五代南唐',
    artist: '董源',
    year: '约 950',
    painting: '潇湘图',
    museum: '北京故宫博物院藏',
    artStyle: '南派水墨 · 披麻烟岚',
    artIntro: '笔墨温润浑厚，以柔和的披麻皴与点子皴描绘江南低山阔水，被奉为南宗山水开山典范。',
    poemKind: '五代词',
    poemDynasty: '五代',
    poet: '韦庄',
    poem: '菩萨蛮 · 其二',
    fullPoemLines: [
      '人人尽说江南好，',
      '游人只合江南老。',
      '春水碧于天，',
      '画船听雨眠。',
    ],
    defaultAtmosphere: 'rain',
    cover: 'xiaoxiang-cover.webp',
    tiles: ['xiaoxiang-0.webp'],
    palette: {
      skyTop: '#967e61',
      skyEdge: '#856d53',
      waterDeep: '#4e4838',
      waterSurface: '#887458',
      mist: '#efe1c8',
      ink: '#2d2922',
      accent: '#a43526',
      petal: '#e8d9be',
      shoreTop: '#a68f6f',
      shoreEdge: '#544a3a',
    },
    stops: [
      {
        name: '松林渔网',
        line: '人人尽说江南好',
        note: '细雨润林，岸畔渔人齐曳长网，涟漪轻漾。江南山水不以险峻胜，而以温润动人。',
        artNote: '近景林木以密集墨点攒簇成丛，白衣渔人拖网的弧线为静谧水乡添一抹生机。',
        mode: 'shore',
        motif: 'reed',
        lifts: [0, 0, 88, 0, 0, 0, 0],
        hazards: [
          { t: 0.21, kind: 'rock', width: 42, altitude: 0, height: 34 },
          { t: 0.56, kind: 'branch', width: 88, altitude: 68, height: 36 },
        ],
        updrafts: [],
      },
      {
        name: '烟岚山麓',
        line: '游人只合江南老',
        note: '系缆放舟，望见披麻远山如覆青螺，白雾自山麓漫出，半隐树梢半笼水色。',
        artNote: '董源少用硬折线条，多以长短披麻皴层层擦染，山体浑圆丰腴，极具江南湿润感。',
        mode: 'boat',
        motif: 'lotus',
        lifts: [0, 92, 0, 0, 148, 0, 0],
        hazards: [
          { t: 0.32, kind: 'reef', width: 52, altitude: 0, height: 30 },
          { t: 0.44, kind: 'squall', width: 92, altitude: 72, height: 36 },
          { t: 0.8, kind: 'reef', width: 50, altitude: 0, height: 30 },
        ],
        updrafts: [{ t: 0.57, width: 100 }],
      },
      {
        name: '潇湘画船',
        line: '春水碧于天',
        note: '江面浩渺无垠，遇一叶华盖画船缓缓行过，雨点落水成环，天地唯余水色。',
        artNote: '中景江心朱衣华盖小舟点题“潇湘游赏”，大片淡墨平水拉开浩渺空间。',
        mode: 'boat',
        motif: 'lantern',
        lifts: [0, 0, 96, 152, 0],
        hazards: [
          { t: 0.23, kind: 'reef', width: 52, altitude: 0, height: 32 },
          { t: 0.41, kind: 'squall', width: 96, altitude: 72, height: 36 },
          { t: 0.77, kind: 'reef', width: 52, altitude: 0, height: 32 },
        ],
        updrafts: [{ t: 0.65, width: 106 }],
      },
      {
        name: '苇岸晚渡',
        line: '画船听雨眠',
        note: '舟近苇洲，岸上白衣行人隔水相迎。暮雨未歇，正宜泊舟听雨，枕波而眠。',
        artNote: '卷末沙渚斜出，芦苇以淡墨轻勾，人物虽小却顾盼生姿，余韵悠长。',
        mode: 'shore',
        motif: 'lantern',
        lifts: [0, 95, 0, 148, 0],
        hazards: [
          { t: 0.23, kind: 'rock', width: 44, altitude: 0, height: 34 },
          { t: 0.42, kind: 'branch', width: 88, altitude: 68, height: 36 },
          { t: 0.58, kind: 'rock', width: 44, altitude: 0, height: 36 },
        ],
        updrafts: [{ t: 0.66, width: 96 }],
      },
    ],
    poeticEye: {
      line: '画船听雨眠',
      eyeIndex: 4,
      prompt: '试择尾字，听江南潇湘雨势与心境流转',
      choices: [
        {
          char: '喧',
          isOriginal: false,
          effect: 'storm',
          moodTag: '骤雨拍舟',
          critique: '「喧」字骤雨翻浪、喧闹盈耳，失却画船听雨独有的温软闲适。',
        },
        {
          char: '寒',
          isOriginal: false,
          effect: 'chill',
          moodTag: '冷雾凄清',
          critique: '「寒」字转作幽冷凄清，与上句「春水碧于天」的暖润缱绻略有违和。',
        },
        {
          char: '眠',
          isOriginal: true,
          effect: 'tranquil_rain',
          moodTag: '枕雨入梦 · 原字诗眼',
          critique: '一字「眠」，化春雨为催梦清音，灯暖水静，堪称江南慢意境的千古绝唱。',
        },
      ],
    },
  },
  {
    id: 'xishan',
    dynasty: '南宋',
    artist: '夏圭',
    year: '约 1200',
    painting: '溪山清远图',
    museum: '台北故宫博物院藏',
    artStyle: '边角留白 · 斧劈水墨',
    artIntro: '以刚劲大斧劈皴刻画绝壁苍松，与大面积虚空烟水形成强烈黑白节奏，尽显南宋空灵诗意。',
    poemKind: '宋词',
    poemDynasty: '北宋',
    poet: '苏轼',
    poem: '浣溪沙 · 游蕲水清泉寺',
    fullPoemLines: [
      '山下兰芽短浸溪，',
      '松间沙路净无泥，',
      '萧萧暮雨子规啼。',
      '谁道人生无再少？门前流水尚能西！休将白发唱黄鸡。',
    ],
    defaultAtmosphere: 'clear',
    cover: 'xishan-cover.webp',
    tiles: ['xishan-0.webp', 'xishan-1.webp'],
    palette: {
      skyTop: '#ead0b3',
      skyEdge: '#e0ba9b',
      waterDeep: '#6c5f53',
      waterSurface: '#c8ab91',
      mist: '#fdf0dc',
      ink: '#2a2623',
      accent: '#a63322',
      petal: '#e7d2b5',
      shoreTop: '#cfa988',
      shoreEdge: '#5b5046',
    },
    stops: [
      {
        name: '斧劈绝壁',
        line: '山下兰芽短浸溪',
        note: '仰望巨崖如削，笔锋所至棱角分明。崖底溪石清浅，数名行旅携杖穿行其间。',
        artNote: '夏圭以侧锋大斧劈皴扫出岩壁肌理，浓淡干湿一气呵成，气势雄奇却不失清润。',
        mode: 'shore',
        motif: 'pine',
        lifts: [0, 0, 0, 92, 0, 0, 0],
        hazards: [
          { t: 0.21, kind: 'rock', width: 46, altitude: 0, height: 36 },
          { t: 0.57, kind: 'branch', width: 92, altitude: 68, height: 38 },
          { t: 0.8, kind: 'rock', width: 46, altitude: 0, height: 36 },
        ],
        updrafts: [],
      },
      {
        name: '烟波留白',
        line: '松间沙路净无泥',
        note: '转出山角，陡然一片无垠烟水。远山淡若轻烟，数点帆影悬于素纸留白之上。',
        artNote: '“夏半边”构图精髓所在：大片空白不着一墨，反令观者觉江天浩瀚、烟岚流动。',
        mode: 'boat',
        motif: 'sail',
        lifts: [0, 94, 0, 0, 150, 0, 0],
        hazards: [
          { t: 0.32, kind: 'squall', width: 98, altitude: 72, height: 38 },
          { t: 0.56, kind: 'reef', width: 54, altitude: 0, height: 32 },
          { t: 0.8, kind: 'squall', width: 96, altitude: 72, height: 38 },
        ],
        updrafts: [{ t: 0.61, width: 108 }],
      },
      {
        name: '苍崖古松',
        line: '萧萧暮雨子规啼',
        note: '扁舟掠过悬崖，古松虬曲探水，松针劲利如铁。谷风微起，山林间似闻清啼。',
        artNote: '近岸陡石斜压画面一角，以焦墨写出劲松与泊舟，与前段空灵水域形成强烈呼应。',
        mode: 'boat',
        motif: 'pine',
        lifts: [0, 0, 96, 156, 0, 102, 0],
        hazards: [
          { t: 0.21, kind: 'reef', width: 52, altitude: 0, height: 32 },
          { t: 0.69, kind: 'squall', width: 96, altitude: 72, height: 38 },
          { t: 0.93, kind: 'reef', width: 54, altitude: 0, height: 34 },
        ],
        updrafts: [{ t: 0.48, width: 108 }],
      },
      {
        name: '松林深寺',
        line: '门前流水尚能西',
        note: '弃舟登桥，深松掩映古刹飞檐。清溪自林间曲折流过，回望来路，烟云已满山谷。',
        artNote: '尾段以繁密松林、隐现楼阁与曲桥收拢笔势，由放归收，尽得宋人诗画意趣。',
        mode: 'shore',
        motif: 'blossom',
        lifts: [0, 95, 0, 152, 168, 0, 0],
        hazards: [
          { t: 0.21, kind: 'rock', width: 46, altitude: 0, height: 36 },
          { t: 0.32, kind: 'branch', width: 90, altitude: 68, height: 38 },
          { t: 0.8, kind: 'rock', width: 48, altitude: 0, height: 38 },
        ],
        updrafts: [{ t: 0.46, width: 112 }],
      },
    ],
    poeticEye: {
      line: '门前流水尚能西',
      eyeIndex: 6,
      prompt: '试择尾字，体味东坡以溪水逆流喻人生旷达之奇思',
      choices: [
        {
          char: '东',
          isOriginal: false,
          effect: 'autumn_drift',
          moodTag: '顺流东逝',
          critique: '百川东流本是常理，若用「东」字，反落时光一去不返的惆怅俗套。',
        },
        {
          char: '清',
          isOriginal: false,
          effect: 'still_ink',
          moodTag: '素镜微澜',
          critique: '「清」字仅状水色，却托不起「谁道人生无再少」的昂扬逆转。',
        },
        {
          char: '西',
          isOriginal: true,
          effect: 'golden_flow',
          moodTag: '逆波金鳞 · 原字诗眼',
          critique: '清泉寺前溪水实向西流，东坡借「西」字奇思翻案，写尽老当益壮的潇洒胸襟！',
        },
      ],
    },
  },
  {
    id: 'xihu',
    dynasty: '南宋',
    artist: '李嵩',
    year: '约 1230',
    painting: '西湖图卷',
    museum: '上海博物馆藏',
    artStyle: '湖山清润 · 纸本淡墨',
    artIntro: '南宋宫廷画师全景俯瞰西子湖，自雷峰塔、苏堤六桥至孤山、断桥与保俶塔，笔墨清雅如雾中观镜。',
    poemKind: '宋诗',
    poemDynasty: '北宋',
    poet: '苏轼',
    poem: '饮湖上初晴后雨',
    fullPoemLines: [
      '水光潋滟晴方好，',
      '山色空蒙雨亦奇。',
      '欲把西湖比西子，',
      '淡妆浓抹总相宜。',
    ],
    defaultAtmosphere: 'rain',
    cover: 'xihu-cover.webp',
    tiles: ['xihu-0.webp'],
    palette: {
      skyTop: '#c4b891',
      skyEdge: '#b3a57b',
      waterDeep: '#5d5d4a',
      waterSurface: '#b5ab84',
      mist: '#f6f0dc',
      ink: '#2d2d25',
      accent: '#a93424',
      petal: '#f4dcd2',
      shoreTop: '#bfb288',
      shoreEdge: '#5e5b48',
    },
    stops: [
      {
        name: '南屏雷峰',
        line: '水光潋滟晴方好',
        note: '南屏山麓古塔凌空，湖面波光碎金。风过堤岸，游舫三五点缀清波之间。',
        artNote: '卷首以南山古木与雷峰塔作近景支点，将视线自然引入开阔明亮的湖心留白。',
        mode: 'shore',
        motif: 'blossom',
        lifts: [0, 0, 92, 0, 0, 0, 0],
        hazards: [
          { t: 0.21, kind: 'rock', width: 42, altitude: 0, height: 34 },
          { t: 0.56, kind: 'branch', width: 88, altitude: 68, height: 36 },
        ],
        updrafts: [],
      },
      {
        name: '苏堤六桥',
        line: '山色空蒙雨亦奇',
        note: '放舟入湖，远岸六桥如卧虹浮于烟水之上。微雨忽至，群峰渐作淡墨轻烟。',
        artNote: '细笔勾出的六座小拱桥横贯中远景，精准留存南宋临安西湖盛景的地理实录。',
        mode: 'boat',
        motif: 'lotus',
        lifts: [0, 95, 0, 0, 150, 0, 0],
        hazards: [
          { t: 0.32, kind: 'reef', width: 52, altitude: 0, height: 30 },
          { t: 0.44, kind: 'squall', width: 92, altitude: 72, height: 36 },
          { t: 0.8, kind: 'reef', width: 50, altitude: 0, height: 30 },
        ],
        updrafts: [{ t: 0.57, width: 104 }],
      },
      {
        name: '孤山梅影',
        line: '欲把西湖比西子',
        note: '系舟孤山坡岸，林木深秀、亭台隐现。轻岚绕树，湖山眉黛宛若佳人顾盼。',
        artNote: '中后段孤山以层层淡墨点染林荫，疏密有致，与周围大片素水形成清雅节奏。',
        mode: 'shore',
        motif: 'pine',
        lifts: [0, 0, 96, 152, 0, 96, 0],
        hazards: [
          { t: 0.21, kind: 'branch', width: 88, altitude: 68, height: 36 },
          { t: 0.69, kind: 'rock', width: 44, altitude: 0, height: 34 },
          { t: 0.8, kind: 'rock', width: 44, altitude: 0, height: 34 },
        ],
        updrafts: [{ t: 0.45, width: 106 }],
      },
      {
        name: '断桥保俶',
        line: '淡妆浓抹总相宜',
        note: '复登轻舟过白堤断桥，抬头望见保俶塔影立于北山烟云间，晴雨皆成绝色。',
        artNote: '卷尾以断桥流水、轻舟与北山保俶塔收笔，首尾两塔遥遥相望，章法严整。',
        mode: 'boat',
        motif: 'lantern',
        lifts: [0, 94, 0, 150, 165, 0, 0],
        hazards: [
          { t: 0.21, kind: 'reef', width: 52, altitude: 0, height: 32 },
          { t: 0.32, kind: 'squall', width: 92, altitude: 72, height: 36 },
          { t: 0.8, kind: 'reef', width: 52, altitude: 0, height: 32 },
        ],
        updrafts: [{ t: 0.46, width: 112 }],
      },
    ],
    poeticEye: {
      line: '山色空蒙雨亦奇',
      eyeIndex: 6,
      prompt: '试择尾字，赏西湖雨色在空蒙与灵秀间的微妙切换',
      choices: [
        {
          char: '奇',
          isOriginal: true,
          effect: 'emerald_rain',
          moodTag: '晴雨翠光 · 原字诗眼',
          critique: '一字「奇」，将阴雨朦胧点化为灵动仙韵，与上句「晴方好」双峰并峙。',
        },
        {
          char: '迷',
          isOriginal: false,
          effect: 'mist',
          moodTag: '烟重山迷',
          critique: '「迷」字仅言烟雾遮望，偏于沉闷，少了西湖细雨空灵生姿的惊喜。',
        },
        {
          char: '微',
          isOriginal: false,
          effect: 'still_ink',
          moodTag: '淡影渐隐',
          critique: '「微」字气韵稍弱，难以呼应后文「淡妆浓抹总相宜」的自信赞叹。',
        },
      ],
    },
  },
  {
    id: 'fuchun',
    dynasty: '元',
    artist: '黄公望',
    year: '1350',
    painting: '富春山居图',
    museum: '台北故宫博物院藏 · 无用师卷',
    artStyle: '文人枯笔 · 纸本水墨',
    artIntro: '历时数年随兴点染，干湿披麻皴交错成趣，以纯墨写就富春江百里平淡天真的文人气象。',
    poemKind: '唐诗',
    poemDynasty: '唐',
    poet: '孟浩然',
    poem: '宿建德江',
    fullPoemLines: [
      '移舟泊烟渚，',
      '日暮客愁新。',
      '野旷天低树，',
      '江清月近人。',
    ],
    defaultAtmosphere: 'night',
    cover: 'fuchun-cover.webp',
    tiles: ['fuchun-0.webp', 'fuchun-1.webp', 'fuchun-2.webp'],
    palette: {
      skyTop: '#ece0c7',
      skyEdge: '#e4d4b7',
      waterDeep: '#4c4b43',
      waterSurface: '#b9ae95',
      mist: '#f6ecd7',
      ink: '#2b2b27',
      accent: '#a93424',
      petal: '#e8dfc9',
      shoreTop: '#cabca0',
      shoreEdge: '#545349',
    },
    stops: [
      {
        name: '烟渚泊舟',
        line: '移舟泊烟渚',
        note: '暮色初合，移舟近沙渚。枯笔淡墨扫出平缓水岸，芦风微动，江面如镜。',
        artNote: '无用师卷入画之初坡岸低伏、水色平阔，正合建德江与富春江一脉相承的水乡风貌。',
        mode: 'boat',
        motif: 'lantern',
        lifts: [0, 0, 92, 0, 0],
        hazards: [
          { t: 0.23, kind: 'reef', width: 52, altitude: 0, height: 32 },
          { t: 0.6, kind: 'squall', width: 96, altitude: 72, height: 36 },
        ],
        updrafts: [],
      },
      {
        name: '富春主峰',
        line: '日暮客愁新',
        note: '登岸仰望主峰拔起，长披麻皴如丝垂落，峰顶焦墨苔点历历，暮云绕于山麓。',
        artNote: '全卷最高峻的主峰段落：先以淡墨勾勒轮廓，再层层干笔皴擦，最后焦墨点苔提神。',
        mode: 'shore',
        motif: 'pine',
        lifts: [0, 96, 0, 150, 0],
        hazards: [
          { t: 0.23, kind: 'rock', width: 46, altitude: 0, height: 36 },
          { t: 0.42, kind: 'branch', width: 92, altitude: 68, height: 38 },
          { t: 0.58, kind: 'rock', width: 46, altitude: 0, height: 38 },
        ],
        updrafts: [{ t: 0.66, width: 102 }],
      },
      {
        name: '水亭长堤',
        line: '野旷天低树',
        note: '过长堤水亭，远野骤然平旷。沙岸疏树遥接天际，静听风声掠过枯枝。',
        artNote: '中段转为清旷平远，临水茅亭与三两枯树仅寥寥数笔，却极具“逸笔草草”的文人风骨。',
        mode: 'boat',
        motif: 'reed',
        lifts: [0, 0, 148, 165, 0],
        hazards: [
          { t: 0.23, kind: 'squall', width: 94, altitude: 72, height: 36 },
          { t: 0.41, kind: 'reef', width: 52, altitude: 0, height: 32 },
          { t: 0.78, kind: 'reef', width: 54, altitude: 0, height: 34 },
        ],
        updrafts: [{ t: 0.46, width: 118 }],
      },
      {
        name: '近月清江',
        line: '江清月近人',
        note: '夜泊清江，月影随波微颤，似伸手可掬。群山绵延入夜色，人与画卷俱静。',
        artNote: '后段群峦连绵起伏、墨韵愈发松灵，将富春江月夜清寂的诗意推向极致。',
        mode: 'boat',
        motif: 'lantern',
        lifts: [0, 98, 0, 162, 0],
        hazards: [
          { t: 0.23, kind: 'reef', width: 54, altitude: 0, height: 34 },
          { t: 0.42, kind: 'squall', width: 98, altitude: 72, height: 38 },
          { t: 0.58, kind: 'reef', width: 54, altitude: 0, height: 34 },
        ],
        updrafts: [{ t: 0.67, width: 104 }],
      },
    ],
    poeticEye: {
      line: '江清月近人',
      eyeIndex: 3,
      prompt: '试择诗眼，观富春江上明月与舟中孤客的距离之变',
      choices: [
        {
          char: '照',
          isOriginal: false,
          effect: 'moon_high',
          moodTag: '高月清辉',
          critique: '「照」字明月高悬远天，写实平直，少了水月相亲的温柔慰藉。',
        },
        {
          char: '近',
          isOriginal: true,
          effect: 'moon_near',
          moodTag: '月落清江 · 原字诗眼',
          critique: '一字「近」，写江清见月、俯身可掬，孤舟羁旅忽得明月相伴，余韵无穷。',
        },
        {
          char: '冷',
          isOriginal: false,
          effect: 'frost',
          moodTag: '霜雾凝寒',
          critique: '「冷」字虽贴客愁，却将清澈澄净的江月意境锁入寒凉之中。',
        },
      ],
    },
  },
  {
    id: 'jinjiao',
    dynasty: '明',
    artist: '文徵明',
    year: '1495',
    painting: '金焦落照图',
    museum: '公有领域馆藏传世卷',
    artStyle: '吴门细笔 · 绢本水波',
    artIntro: '吴门巨擘青年力作，满幅工细水波托起京口金山、焦山双屿与远岸瓜洲，古雅清丽，正合《泊船瓜洲》地理实景。',
    poemKind: '宋诗',
    poemDynasty: '北宋',
    poet: '王安石',
    poem: '泊船瓜洲',
    fullPoemLines: [
      '京口瓜洲一水间，',
      '钟山只隔数重山。',
      '春风又绿江南岸，',
      '明月何时照我还。',
    ],
    defaultAtmosphere: 'clear',
    cover: 'jinjiao-cover.webp',
    tiles: ['jinjiao-0.webp'],
    palette: {
      skyTop: '#9c8a4f',
      skyEdge: '#8e7c42',
      waterDeep: '#565232',
      waterSurface: '#9f8f53',
      mist: '#f6e7bd',
      ink: '#2d2b20',
      accent: '#a93424',
      petal: '#d8e8bf',
      shoreTop: '#b7a66a',
      shoreEdge: '#5b5936',
    },
    stops: [
      {
        name: '京口启帆',
        line: '京口瓜洲一水间',
        note: '江天一色，细波绵延千里。轻舟离京口北望，对岸瓜洲渡口桅樯隐约可辨。',
        artNote: '文徵明以极工整细密的弧线绘满全江水纹，令观者如置身浩渺长江波心。',
        mode: 'boat',
        motif: 'sail',
        lifts: [0, 0, 92, 0, 0, 0, 0],
        hazards: [
          { t: 0.21, kind: 'reef', width: 50, altitude: 0, height: 30 },
          { t: 0.56, kind: 'squall', width: 92, altitude: 72, height: 36 },
        ],
        updrafts: [],
      },
      {
        name: '金山古寺',
        line: '钟山只隔数重山',
        note: '绕过江心金山翠屿，林木葱茏间古刹檐角微露，回首江南钟山已在云烟数重之外。',
        artNote: '左屿金山拔水而起，青绿敷色清淡雅致，绕岛数叶小舟点出江行尺度。',
        mode: 'boat',
        motif: 'pine',
        lifts: [0, 95, 0, 0, 150, 0, 0],
        hazards: [
          { t: 0.32, kind: 'reef', width: 52, altitude: 0, height: 32 },
          { t: 0.44, kind: 'squall', width: 92, altitude: 72, height: 36 },
          { t: 0.8, kind: 'reef', width: 52, altitude: 0, height: 32 },
        ],
        updrafts: [{ t: 0.57, width: 106 }],
      },
      {
        name: '焦山烟树',
        line: '春风又绿江南岸',
        note: '行至焦山渡口，春风拂水，满洲新翠如染。岸边渔帆轻荡，春意正自江南扑面而来。',
        artNote: '右屿焦山平缓秀润，楼阁掩映春树，与左屿陡峭金山一峻一舒，相映成趣。',
        mode: 'shore',
        motif: 'blossom',
        lifts: [0, 0, 96, 152, 0, 98, 0],
        hazards: [
          { t: 0.21, kind: 'branch', width: 88, altitude: 68, height: 36 },
          { t: 0.69, kind: 'rock', width: 44, altitude: 0, height: 34 },
          { t: 0.8, kind: 'rock', width: 44, altitude: 0, height: 34 },
        ],
        updrafts: [{ t: 0.45, width: 108 }],
      },
      {
        name: '瓜洲望月',
        line: '明月何时照我还',
        note: '泊舟长波尽处，暮晖将敛、天水苍茫。遥望江南归路，唯盼清月伴舟早还。',
        artNote: '全卷不画两岸繁闹，独留空阔江波与双岛对峙，正衬游子临风怀归的悠远思绪。',
        mode: 'boat',
        motif: 'lantern',
        lifts: [0, 95, 0, 152, 166, 0, 0],
        hazards: [
          { t: 0.21, kind: 'reef', width: 52, altitude: 0, height: 32 },
          { t: 0.32, kind: 'squall', width: 92, altitude: 72, height: 36 },
          { t: 0.8, kind: 'reef', width: 52, altitude: 0, height: 32 },
        ],
        updrafts: [{ t: 0.46, width: 112 }],
      },
    ],
    poeticEye: {
      line: '春风又绿江南岸',
      eyeIndex: 3,
      prompt: '王安石曾十余易稿——试择诗眼，看春色如何染透江南',
      choices: [
        {
          char: '到',
          isOriginal: false,
          effect: 'plain_wind',
          moodTag: '初稿 · 意直无色',
          critique: '初稿作「到」，虽言春风已至，却平淡无色，画卷亦静默如常。',
        },
        {
          char: '过',
          isOriginal: false,
          effect: 'swift_gale',
          moodTag: '再改 · 风过无痕',
          critique: '再改作「过」，一阵疾风掠水而去，终究留不住满岸生机。',
        },
        {
          char: '绿',
          isOriginal: true,
          effect: 'spring_green',
          moodTag: '一字春潮 · 原字诗眼',
          critique: '化色为动，一字「绿」令石绿春潮瞬间染遍万里江南岸，堪称中国诗史炼字第一典范！',
        },
      ],
    },
  },
] as const
