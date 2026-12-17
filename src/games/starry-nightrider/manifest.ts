import type { GameManifest } from '@/games/manifest.ts'

export default {
  game: {
    id: 'starry-nightrider',
    aiAgent: 'GPT',
    name: 'Starry Nightrider 星夜骑行',
    description:
      '步入梵高《星月夜》3D 油画世界，骑行穿梭于柏树与灯火村庄之间，收集星光球并在旋转夜空中腾跃滑翔。',
    tags: ['3D', '骑行', '艺术'],
    difficulties: ['自由骑行'],
  },
  presentation: {
    coverGradient: 'from-[#0b1a5c] via-[#2b5ea8] to-[#ffd94a]',
    icon: '🌙',
    badge: '外链游戏',
    actionLabel: '前往游玩',
  },
  runtime: {
    kind: 'external',
    href: 'https://starrynightrider.com/',
    openIn: 'new-tab',
  },
} satisfies GameManifest
