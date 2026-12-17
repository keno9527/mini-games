export type Terrain = 'ridge' | 'bridge' | 'ferry' | 'pass'
export type Landmark = 'pavilion' | 'tower' | 'gate' | 'cottage'

export interface Stop {
  name: string
  line: string
  note: string
  terrain: Terrain
  landmark: Landmark
  // Heights of the characters above the normal walking route.
  lifts: number[]
}

export interface Scroll {
  id: string
  dynasty: string
  artist: string
  painting: string
  poem: string
  poet: string
  palette: { ink: string; rock: string; earth: string; grass: string; water: string; mist: string }
  stops: Stop[]
}

// The verse, the inspiration for the landscape and the fictional field notes are different works.
export const scrolls: Scroll[] = [
  {
    id: 'song',
    dynasty: '北宋',
    artist: '王希孟',
    painting: '千里江山图',
    poem: '望天门山',
    poet: '李白',
    palette: {
      ink: '#163e42',
      rock: '#356b69',
      earth: '#d7a35d',
      grass: '#819545',
      water: '#528e83',
      mist: '#ffdfa5',
    },
    stops: [
      {
        name: '天门渡',
        line: '天门中断楚江开',
        note: '缘石径东行，山忽中断。隔江两峰如门，水从门中出。',
        terrain: 'ridge',
        landmark: 'gate',
        lifts: [0, 0, 0, 105, 0, 0, 0],
      },
      {
        name: '回澜桥',
        line: '碧水东流至此回',
        note: '桥下水急，遇石折而北。投叶试之，绕矶三匝方去。',
        terrain: 'bridge',
        landmark: 'pavilion',
        lifts: [0, 0, 100, 0, 0, 130, 0],
      },
      {
        name: '对山亭',
        line: '两岸青山相对出',
        note: '登坡回望，两山一青一碧。移步数十，前后之势顿易。',
        terrain: 'pass',
        landmark: 'tower',
        lifts: [0, 110, 0, 0, 165, 180, 0],
      },
      {
        name: '日边浦',
        line: '孤帆一片日边来',
        note: '乘舟至浦口，水面豁然。日影碎金，一叶帆自远而近。',
        terrain: 'ferry',
        landmark: 'cottage',
        lifts: [0, 0, 105, 0, 155, 180, 0],
      },
    ],
  },
  {
    id: 'yuan',
    dynasty: '元',
    artist: '黄公望',
    painting: '富春山居图',
    poem: '宿建德江',
    poet: '孟浩然',
    palette: {
      ink: '#443d30',
      rock: '#786952',
      earth: '#d3ae78',
      grass: '#868048',
      water: '#969579',
      mist: '#ffe3bc',
    },
    stops: [
      {
        name: '烟渚',
        line: '移舟泊烟渚',
        note: '循水行，沙渚横出，芦花尽白。系舟柳下，烟已满川。',
        terrain: 'ferry',
        landmark: 'cottage',
        lifts: [0, 0, 95, 0, 0],
      },
      {
        name: '暮山坞',
        line: '日暮客愁新',
        note: '过竹坞，日没西岭。数家炊烟起，始知林深有人居。',
        terrain: 'ridge',
        landmark: 'gate',
        lifts: [0, 95, 0, 135, 0],
      },
      {
        name: '平野桥',
        line: '野旷天低树',
        note: '出坞过桥，野忽平旷。远树仅露梢头，与天相接。',
        terrain: 'bridge',
        landmark: 'pavilion',
        lifts: [0, 0, 155, 170, 0],
      },
      {
        name: '近月汀',
        line: '江清月近人',
        note: '夜泊浅汀，俯见石子历历。舟移月亦移，伸手可掬。',
        terrain: 'ferry',
        landmark: 'tower',
        lifts: [0, 110, 0, 175, 0],
      },
    ],
  },
  {
    id: 'ming',
    dynasty: '明',
    artist: '沈周',
    painting: '庐山高图',
    poem: '望庐山瀑布',
    poet: '李白',
    palette: {
      ink: '#403a2d',
      rock: '#706145',
      earth: '#d39751',
      grass: '#a45527',
      water: '#608b82',
      mist: '#ffe5c6',
    },
    stops: [
      {
        name: '香炉岭',
        line: '日照香炉生紫烟',
        note: '循涧入山，雾从峰腰起。初白，日出而微紫，似炉烟。',
        terrain: 'pass',
        landmark: 'pavilion',
        lifts: [0, 0, 100, 0, 105, 0, 0],
      },
      {
        name: '望川桥',
        line: '遥看瀑布挂前川',
        note: '隔谷听水，声若雷。行至桥心，遥见白练悬于峭壁。',
        terrain: 'bridge',
        landmark: 'gate',
        lifts: [0, 100, 0, 0, 160, 170, 0],
      },
      {
        name: '飞泉涧',
        line: '飞流直下三千尺',
        note: '探瀑之下，石滑难立。水自崖顶直坠，碎作万斛珠。',
        terrain: 'ridge',
        landmark: 'cottage',
        lifts: [0, 0, 175, 170, 0, 100, 0],
      },
      {
        name: '九天台',
        line: '疑是银河落九天',
        note: '攀至台上，群峰皆在足下。仰看飞泉，源头仍隐云间。',
        terrain: 'pass',
        landmark: 'tower',
        lifts: [0, 100, 0, 115, 170, 190, 0],
      },
    ],
  },
  {
    id: 'qing',
    dynasty: '清',
    artist: '石涛',
    painting: '搜尽奇峰图',
    poem: '登鹳雀楼',
    poet: '王之涣',
    palette: {
      ink: '#282f3b',
      rock: '#505966',
      earth: '#c2a47a',
      grass: '#626f5b',
      water: '#738594',
      mist: '#ffebd5',
    },
    stops: [
      {
        name: '落日关',
        line: '白日依山尽',
        note: '循岭至关，西山如削。日轮半衔其上，顷刻遂没。',
        terrain: 'ridge',
        landmark: 'gate',
        lifts: [0, 0, 105, 0, 0],
      },
      {
        name: '长河口',
        line: '黄河入海流',
        note: '下关渡河，水色浑黄。问舟人东去几许，指云际而笑。',
        terrain: 'ferry',
        landmark: 'cottage',
        lifts: [0, 105, 0, 155, 0],
      },
      {
        name: '千里台',
        line: '欲穷千里目',
        note: '沿桥上台，目尽处尚有重山。更觅高处，以究河流所向。',
        terrain: 'bridge',
        landmark: 'pavilion',
        lifts: [0, 115, 0, 185, 0],
      },
      {
        name: '鹳雀楼',
        line: '更上一层楼',
        note: '复登一层，见长河出山，曲折而东。向所行之路，细如一线。',
        terrain: 'pass',
        landmark: 'tower',
        lifts: [0, 100, 160, 185, 0],
      },
    ],
  },
]

export const artwork = (name: string) => `${import.meta.env?.BASE_URL ?? '/'}ink-voyage/${name}.webp`
export const background = (scroll: Scroll) => artwork(scroll.id)
