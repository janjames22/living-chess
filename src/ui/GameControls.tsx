import { useState } from 'react'
import { useStore } from 'zustand'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import { canUndo, type Match } from '../core/match'
import { NewGame } from './NewGame'

interface Props {
  game: Game
  side: BoardSide
  match: Match
}

/** Undo, the choice to flip the board when two friends play, and New game. */
export function GameControls({ game, side, match }: Props) {
  const state = useStore(game)
  const setup = useStore(match)
  const { flips, setFlips } = useStore(side)
  const [asking, setAsking] = useState(false)

  return (
    <div className="controls">
      <button type="button" disabled={!canUndo(setup, state)} onClick={setup.undo}>
        Undo
      </button>
      {setup.rival === 'friend' && (
        <button
          type="button"
          aria-label={`Flip: ${flips ? 'on' : 'off'}. The board turns to whoever plays next`}
          onClick={() => setFlips(!flips)}
        >
          Flip: {flips ? 'on' : 'off'}
        </button>
      )}
      <button type="button" onClick={() => setAsking(true)}>
        New game
      </button>

      {asking && <NewGame game={game} match={match} onClose={() => setAsking(false)} />}
    </div>
  )
}
