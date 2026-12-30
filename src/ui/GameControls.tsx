import { useStore } from 'zustand'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import { canUndo, type Match } from '../core/match'

interface Props {
  game: Game
  side: BoardSide
  match: Match
  onNewGame: () => void
}

/** Undo, the choice to flip the board when two friends play, and New game. */
export function GameControls({ game, side, match, onNewGame }: Props) {
  const state = useStore(game)
  const setup = useStore(match)
  const { flips, setFlips } = useStore(side)

  return (
    <>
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
      <button type="button" onClick={onNewGame}>
        New game
      </button>
    </>
  )
}
