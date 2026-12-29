import type { Color } from 'chess.js'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Game } from './game'

/** Time to see a move land, and its dust settle, before the board turns. */
export const TURN_AFTER_MS = 600

export interface BoardSideState {
  /** The players want the board to turn to whoever plays next. */
  flips: boolean
  /** The side whose pieces stand at the bottom of the screen now. */
  bottom: Color
  setFlips(flips: boolean): void
}

export type BoardSide = StoreApi<BoardSideState>

/** Decides which side sits at the bottom while two people share one phone. */
export function createBoardSide(game: Game): BoardSide {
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
    const bottom = wantedBottom(side.getState().flips, game)
    if (bottom === side.getState().bottom) return

    if (wait === 0) side.setState({ bottom })
    else timer = setTimeout(() => side.setState({ bottom }), wait)
  }

  game.subscribe((state, before) => {
    if (state.events === before.events) return
    follow(state.events.length === 0 ? 0 : TURN_AFTER_MS)
  })

  return side
}

function wantedBottom(flips: boolean, game: Game): Color {
  if (!flips) return 'w'

  const { turn, result } = game.getState()
  if (!result) return turn
  return turn === 'w' ? 'b' : 'w' // nobody plays next, so the board stays with the last move
}
