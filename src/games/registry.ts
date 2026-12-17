import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import breakout from '@/games/breakout/manifest.ts'
import breakoutMobile from '@/games/breakout-mobile/manifest.ts'
import flappyLearning from '@/games/flappy-learning/manifest.ts'
import gravityGraveyard from '@/games/gravity-graveyard/manifest.ts'
import inkScroll from '@/games/ink-scroll/manifest.ts'
import inkVoyage from '@/games/ink-voyage/manifest.ts'
import jiangnanBoat from '@/games/jiangnan-boat/manifest.ts'
import minesweeper from '@/games/minesweeper/manifest.ts'
import starryNightrider from '@/games/starry-nightrider/manifest.ts'
import tankBattle from '@/games/tank-battle/manifest.ts'
import type { GameComponentProps, GameManifest } from '@/games/manifest.ts'
import type { Game } from '@/types'

const gameManifests: readonly GameManifest[] = [
  gravityGraveyard,
  tankBattle,
  minesweeper,
  flappyLearning,
  breakout,
  breakoutMobile,
  jiangnanBoat,
  inkVoyage,
  inkScroll,
  starryNightrider,
]

const manifestsById = new Map(gameManifests.map((manifest) => [manifest.game.id, manifest]))

const gameComponents = new Map<string, LazyExoticComponent<ComponentType<GameComponentProps>>>()

gameManifests.forEach((manifest) => {
  if (manifest.runtime.kind === 'embedded') {
    gameComponents.set(manifest.game.id, lazy(manifest.runtime.load))
  }
})

export const registeredGameCatalog: readonly Game[] = gameManifests.map((manifest) => manifest.game)

export function getGameManifest(gameId: string): GameManifest | undefined {
  return manifestsById.get(gameId)
}

export function getGameComponent(
  gameId?: string,
): LazyExoticComponent<ComponentType<GameComponentProps>> | undefined {
  return gameId ? gameComponents.get(gameId) : undefined
}
