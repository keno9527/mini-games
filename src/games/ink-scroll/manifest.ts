import type { GameManifest } from '@/games/manifest.ts'

export default {
  game: {
    id: 'ink-scroll',
    aiAgent: 'Gemini',
    name: '丹青诗卷',
    description:
      '入历代传世山水真迹，泛乌篷轻舟、踏烟岚石径。跃苔石、避飞岚、借清风御空，于唐诗宋词与活水墨画境中寻诗落印。',
    tags: ['长卷', '水墨', '诗词'],
    difficulties: ['雅趣行旅', '悠然卧游'],
  },
  presentation: {
    coverGradient: 'from-[#1e4346] via-[#5a7d6d] to-[#e6cfa2]',
    icon: '卷',
    actionLabel: '展卷入画',
  },
  runtime: {
    kind: 'embedded',
    load: () => import('./index.tsx'),
  },
} satisfies GameManifest
