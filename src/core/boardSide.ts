import type { Color } from 'chess.js'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Game } from './game'
import { yourSide, type Match } from './match'
import type { Stage } from './stage'

/** Time to look at the board after a move has ended, before it turns. */
export const PAUSE_MS = 250

export interface BoardSideState {
  /** Two friends want the board to turn to whoever plays next. */
  flips: boolean
  /** The side whose pieces stand at the bottom of the screen now. */
  bottom: Color
  setFlips(flips: boolean): void
}

export type BoardSide = StoreApi<BoardSideState>

/**
 * Decides which side sits at the bottom: against the bot or online always yours, and
 * otherwise what the two people who share this phone want.
 * It waits until `stage` has acted out a move, so make the stage first.
 */
export function createBoardSide(game: Game, stage: Stage, match: Match): BoardSide {
  let timer: ReturnType<typeof setTimeout> | undefined

  const side = createStore<BoardSideState>()((set) => ({
    flips: false,
    bottom: 'w',
    setFlips(flips) {
      set({ flips })
      follow(0)
    },
  }))

  function follow(wait: number): void {
    clearTimeout(timer) // a newer move decides
    const bottom = yourSide(match.getState()) ?? wantedBottom(side.getState().flips, game)
    if (bottom === side.getState().bottom) return

    if (wait === 0) side.setState({ bottom })
    else timer = setTimeout(() => side.setState({ bottom }), wait)
  }

  game.subscribe((state, before) => {
    if (state.events === before.events) return
    if (stage.getState().acting) clearTimeout(timer) // the end of this scene decides
    else follow(0)
  })
  match.subscribe(() => follow(0))
  stage.subscribe((state, before) => {
    if (before.acting && !state.acting) follow(PAUSE_MS)
  })

  return side
}

function wantedBottom(flips: boolean, game: Game): Color {
  if (!flips) return 'w'

  const { turn, result } = game.getState()
  if (!result) return turn
  return turn === 'w' ? 'b' : 'w' // nobody plays next, so the board stays with the last move
}
