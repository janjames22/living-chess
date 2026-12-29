import { useStore } from 'zustand'
import type { Game } from '../core/game'
import { statusText } from './statusText'

/** Whose turn it is, or how the game ended. Screen readers read out each change. */
export function GameStatus({ game }: { game: Game }) {
  const state = useStore(game)

  return (
    <p className="status" role="status">
      {!state.result && <span className={`status-turn status-turn-${state.turn}`} />}
      {statusText(state)}
    </p>
  )
}
