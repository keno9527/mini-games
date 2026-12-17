import { useState } from 'react'
import { GameToolbar } from '@/components/GameToolbar'
import type { GameComponentProps } from '@/games/manifest'
import { ClassicMinesweeper } from './ClassicMinesweeper'
import { LogicCampaign } from './LogicCampaign'
import './minesweeper.css'

type MinesweeperMode = 'classic' | 'logic'

export default function Minesweeper(props: GameComponentProps) {
  const [mode, setMode] = useState<MinesweeperMode>('classic')
  const sessionKey = JSON.stringify([props.gameId, props.userId])

  return (
    <>
      <GameToolbar>
        <div role="tablist" aria-label="扫雷模式">
          <button
            data-game-control
            type="button"
            role="tab"
            aria-selected={mode === 'classic'}
            aria-pressed={mode === 'classic'}
            onClick={() => setMode('classic')}
          >
            经典扫雷
          </button>
          <button
            data-game-control
            type="button"
            role="tab"
            aria-selected={mode === 'logic'}
            aria-pressed={mode === 'logic'}
            onClick={() => setMode('logic')}
          >
            逻辑闯关
          </button>
        </div>
      </GameToolbar>
      {mode === 'classic' ? (
        <ClassicMinesweeper key={`classic:${sessionKey}`} {...props} />
      ) : (
        <LogicCampaign key={`logic:${sessionKey}`} {...props} />
      )}
    </>
  )
}
