import type { GameManifest } from '@/games/manifest.ts'

export default {
  game: {
    id: 'minesweeper',
    aiAgent: 'Gemini',
    name: '扫雷',
    description:
      '支持经典「晴空扫雷」（初级/中级/高级/自定义难度、首击安全、双击/中键和弦快开、本地最佳纪录与音效）以及四章二十关逻辑闯关模式。',
    tags: ['益智', '经典', '闯关'],
    difficulties: ['初级', '中级', '高级', '自定义', '逻辑闯关'],
  },
  presentation: {
    coverGradient: 'from-[#69c1ff] via-[#879883] to-[#2f5146]',
    icon: '💣',
  },
  runtime: {
    kind: 'embedded',
    load: () => import('./index.tsx'),
  },
} satisfies GameManifest
