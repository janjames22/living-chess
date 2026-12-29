import { useState } from 'react'
import { useStore } from 'zustand'
import type { Game } from '../core/game'
import { Dialog } from './Dialog'

/** Undo and New game. A game that is still going is only thrown away after a question. */
export function GameControls({ game }: { game: Game }) {
  const { events, result, undo, restart } = useStore(game)
  const [asking, setAsking] = useState(false)
  const untouched = events.length === 0

  return (
    <div className="controls">
      <button type="button" disabled={untouched} onClick={undo}>
        Undo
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
