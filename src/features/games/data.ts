import { getGameManifest, registeredGameCatalog } from '@/games/registry.ts'
import type { Game } from '@/types'

export const gameCatalog: Game[] = [...registeredGameCatalog]

export function getCatalogGame(id: string): Game | undefined {
  return getGameManifest(id)?.game
}
