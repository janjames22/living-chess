import { useState } from 'react'
import { useStore } from 'zustand'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import { Dialog } from './Dialog'

/** Undo, the choice to flip the board, and New game. A game that is still going is only thrown away after a question. */
export function GameControls({ game, side }: { game: Game; side: BoardSide }) {
  const { events, result, undo, restart } = useStore(game)
  const { flips, setFlips } = useStore(side)
  const [asking, setAsking] = useState(false)
  const untouched = events.length === 0

  return (
    <div className="controls">
      <button type="button" disabled={untouched} onClick={undo}>
        Undo
      </button>
      <button
        type="button"
        aria-label={`Flip: ${flips ? 'on' : 'off'}. The board turns to whoever plays next`}
        onClick={() => setFlips(!flips)}
      >
        Flip: {flips ? 'on' : 'off'}
      </button>
      <button
        type="button"
        disabled={untouched}
        onClick={() => (result ? restart() : setAsking(true))}
      >
        New game
      </button>

      {asking && (
        <Dialog title="Start a new game?" onClose={() => setAsking(false)}>
          <p>The game you are playing will be lost.</p>
          <div className="dialog-buttons">
            <button type="button" onClick={() => setAsking(false)}>
              Keep playing
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                setAsking(false)
                restart()
              }}
            >
              New game
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
