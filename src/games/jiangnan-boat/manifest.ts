import type { GameManifest } from '@/games/manifest.ts'

export default {
  game: {
    id: 'jiangnan-boat',
    aiAgent: 'Gemini',
    name: '烟雨行舟',
    description:
      '展卷入画，泛一叶乌篷轻舟漫游 3D 水墨江南。穿桥跃浪、弃舟登岸、踏檐听雨，沿途拾诗印、赏名句。',
    tags: ['3D', '水墨', '行船', '诗词'],
    difficulties: ['自由行舟'],
  },
  presentation: {
    coverGradient: 'from-[#1f3a3d] via-[#4a746c] to-[#d9c8a4]',
    icon: '舟',
    actionLabel: '展卷入画',
  },
  runtime: {
    kind: 'embedded',
    load: () => import('./index.tsx'),
  },
} satisfies GameManifest
