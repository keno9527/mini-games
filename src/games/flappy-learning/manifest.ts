import type { GameManifest } from '@/games/manifest.ts'

export default {
  game: {
    id: 'flappy-learning',
    aiAgent: 'GPT',
    name: 'FlappyLearning 神经进化',
    description:
      '基于纯前端神经网络与遗传算法的飞行进化实验。观察种群从随机探索逐步学会对齐缺口，支持实时神经决策图、未知赛道泛化大考与人机同屏对战。',
    tags: ['AI', '进化', '街机'],
    difficulties: ['经典 2→2→1', '增强 4→3→1'],
  },
  presentation: {
    coverGradient: 'from-[#0f766e] via-[#155e75] to-[#d97706]',
    icon: '🧠',
    badge: 'AI 实验',
  },
  runtime: {
    kind: 'embedded',
    load: () => import('./index.tsx'),
  },
} satisfies GameManifest
