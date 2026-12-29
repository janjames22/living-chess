import type { PieceSymbol, Square } from 'chess.js'
import type { MoveEvent } from './moveEvent'

/** How long the winner of a fight takes to strike. */
export const STRIKE_MS = 450
/** Taking a move back is a plain, quick slide. */
export const UNDO_MS = 250

const SHORTEST_MS = 350
const LONGEST_MS = 900

/** How long a piece takes to cross from one square to another. */
export function travelMs(piece: PieceSymbol, from: Square, to: Square): number {
  if (piece === 'n') return 750 // a short gallop and one high leap
  const files = to.charCodeAt(0) - from.charCodeAt(0)
  const ranks = Number(to[1]) - Number(from[1])
  const ms = SHORTEST_MS + 80 * (Math.hypot(files, ranks) - 1)
  const slowness = piece === 'k' || piece === 'r' ? 1.4 : 1 // old, or made of stone
  return Math.round(Math.min(ms * slowness, LONGEST_MS))
}

/** How long the board takes to act out a whole move. */
export function moveMs({ piece, from, to, castle, captured }: MoveEvent): number {
  const rook = castle ? travelMs('r', castle.rookFrom, castle.rookTo) : 0
  return Math.max(travelMs(piece, from, to), rook) + (captured ? STRIKE_MS : 0)
}
