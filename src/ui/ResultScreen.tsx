import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import type { Game, Result } from '../core/game'
import { yourSide, type Match } from '../core/match'
import type { Stage } from '../core/stage'
import { Dialog } from './Dialog'
import { PieceIcon } from './PieceIcon'
import { resultText } from './statusText'

const PAUSE_MS = 700 // time to look at the board once the last move has ended

interface Props {
  game: Game
  onNewGame: () => void
  stage: Stage
  match: Match
}

/** Shows how the game ended, once the last move has landed. */
export function ResultScreen({ game, stage, match, onNewGame }: Props) {
  const { result, turn, restart } = useStore(game)
  const you = useStore(match, yourSide)
  const playsOnline = useStore(match, ({ rival }) => rival === 'online')
  const acting = useStore(stage, (state) => state.acting)
  const [opened, setOpened] = useState<Result | null>(null)

  useEffect(() => {
    if (!result || acting) return

    const timer = window.setTimeout(() => setOpened(result), PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [result, acting])

  // Also closes at once when a new game starts or the last move is taken back
  if (!result || opened !== result) return null

  const { title, reason } = resultText(result, turn, you, playsOnline ? 'Rival' : 'Bot')
  return (
    <Dialog
      title={
        <>
          {result.winner !== 'b' && <PieceIcon type="k" color="w" size={56} />}
          {title}
          {result.winner !== 'w' && <PieceIcon type="k" color="b" size={56} />}
        </>
      }
      onClose={() => setOpened(null)}
    >
      <p>{reason}</p>
      <div className="dialog-buttons">
        <button type="button" onClick={() => setOpened(null)}>
          See the board
        </button>
        <button type="button" className="primary" onClick={playsOnline ? onNewGame : restart}>
          {playsOnline ? 'New game' : 'Play again'}
        </button>
      </div>
    </Dialog>
  )
}
