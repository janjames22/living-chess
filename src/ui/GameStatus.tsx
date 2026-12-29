import { useStore } from 'zustand'
import type { Game } from '../core/game'
import { yourSide, type Match } from '../core/match'
import { statusText } from './statusText'

/** Whose turn it is, or how the game ended. Screen readers read out each change. */
export function GameStatus({ game, match }: { game: Game; match: Match }) {
  const state = useStore(game)
  const you = useStore(match, yourSide)

  return (
    <p className="status" role="status">
      {!state.result && <span className={`status-turn status-turn-${state.turn}`} />}
      {statusText(state, you)}
    </p>
  )
}
