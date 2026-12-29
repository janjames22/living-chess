import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { sceneMs } from '../board/choreographer'
import type { Game, Result } from '../core/game'
import { Dialog } from './Dialog'
import { PieceIcon } from './PieceIcon'
import { resultText } from './statusText'

const PAUSE_MS = 700 // time to look at the board once the last move has ended

/** Shows how the game ended, once the last move has landed. */
export function ResultScreen({ game }: { game: Game }) {
  const { result, turn, events, restart } = useStore(game)
  const [opened, setOpened] = useState<Result | null>(null)

  useEffect(() => {
    if (!result) return

    const wait = sceneMs(events[events.length - 1]) + PAUSE_MS
    const timer = window.setTimeout(() => setOpened(result), wait)
    return () => window.clearTimeout(timer)
  }, [result, events])

  // Also closes at once when a new game starts or the last move is taken back
  if (!result || opened !== result) return null

  const { title, reason } = resultText(result, turn)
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
        <button type="button" className="primary" onClick={restart}>
          New game
        </button>
      </div>
    </Dialog>
  )
}
