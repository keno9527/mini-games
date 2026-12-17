import type { GameManifest } from '@/games/manifest.ts'

export default {
  game: {
    id: 'ink-voyage',
    aiAgent: 'GPT',
    name: '山河行记',
    description: '循徐霞客访山问水的足迹，走入宋元明清四卷山水。策杖、行舟、御风，沿途拾字成诗。',
    tags: ['横版', '山水', '集诗'],
    difficulties: ['自由游历'],
  },
  presentation: {
    coverGradient: 'from-[#17494c] via-[#539886] to-[#e5c88c]',
    icon: '山',
    actionLabel: '入画游历',
  },
  runtime: { kind: 'embedded', load: () => import('./index.tsx') },
} satisfies GameManifest
