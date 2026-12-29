import type { PieceSymbol, Square } from 'chess.js'
import type { BoardSide } from './boardSide'
import type { Game } from './game'

const KEY = 'living-chess/friend-game'
const VERSION = 1 // raise it when an older app's save can no longer be read

interface SavedGame {
  version: number
  /** Every move in order, like "e2e4", or "a7a8n" for a pawn that became a knight. */
  moves: string[]
  flips: boolean
}

/**
 * Brings back the last game on this phone, then saves after every change.
 *
 * Call it before the board starts, so the old moves are not acted out again.
 * A browser can refuse to store anything. The game then plays on unsaved.
 */
export function keepGame(
  game: Game,
  side: BoardSide,
  openStorage: () => Storage = () => window.localStorage,
): void {
  try {
    restore(game, side, openStorage().getItem(KEY))
  } catch {
    // Nothing readable was saved. Keep the moves that did come back
  }

  const save = () => {
    const saved: SavedGame = {
      version: VERSION,
      moves: game.getState().events.map(({ from, to, promotion = '' }) => from + to + promotion),
      flips: side.getState().flips,
    }
    try {
      openStorage().setItem(KEY, JSON.stringify(saved))
    } catch {
      // Storage is full or switched off
    }
  }

  game.subscribe((state, before) => {
    if (state.events !== before.events) save()
  })
  side.subscribe((state, before) => {
    if (state.flips !== before.flips) save()
  })
}

/** Plays the saved moves again, so chess.js also knows about repeated positions. */
function restore(game: Game, side: BoardSide, text: string | null): void {
  if (!text) return

  const saved = JSON.parse(text) as SavedGame
  if (saved.version !== VERSION) return

  for (const move of saved.moves) {
    const from = move.slice(0, 2) as Square
    const to = move.slice(2, 4) as Square
    const promotion = move[4] as PieceSymbol | undefined
    if (!game.getState().play(from, to, promotion)) break
  }
  side.getState().setFlips(saved.flips === true) // after the moves, so the board turns at once
}
