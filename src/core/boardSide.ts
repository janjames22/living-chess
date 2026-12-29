import type { Color } from 'chess.js'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Game } from './game'
import type { MoveEvent } from './moveEvent'

/** Time to look at the board after a move has ended, before it turns. */
export const PAUSE_MS = 250
/** The same after a move is taken back, which takes a quarter of a second. */
const PAUSE_AFTER_UNDO_MS = 500

export interface BoardSideState {
  /** The players want the board to turn to whoever plays next. */
  flips: boolean
  /** The side whose pieces stand at the bottom of the screen now. */
  bottom: Color
  setFlips(flips: boolean): void
}

export type BoardSide = StoreApi<BoardSideState>

/**
 * Decides which side sits at the bottom while two people share one phone.
 * `sceneMs` says how long the board takes to act out a move.
 */
export function createBoardSide(game: Game, sceneMs: (event: MoveEvent) => number): BoardSide {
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
    const { events } = state
    if (events.length === 0) follow(0)
    else if (events.length < before.events.length) follow(PAUSE_AFTER_UNDO_MS)
    else follow(sceneMs(events[events.length - 1]) + PAUSE_MS)
  })

  return side
}

function wantedBottom(flips: boolean, game: Game): Color {
  if (!flips) return 'w'

  const { turn, result } = game.getState()
  if (!result) return turn
  return turn === 'w' ? 'b' : 'w' // nobody plays next, so the board stays with the last move
}
