import type { Color, Move, PieceSymbol, Square } from 'chess.js'

export type Outcome = 'none' | 'check' | 'checkmate' | 'stalemate' | 'draw'

/** One accepted move, whoever made it. The board acts these out. */
export interface MoveEvent {
  san: string
  color: Color
  piece: PieceSymbol // a promoting pawn is still 'p'
  from: Square
  to: Square
  bigPawn: boolean // the pawn's two-square first step
  captured?: { piece: PieceSymbol; square: Square }
  castle?: { rookFrom: Square; rookTo: Square }
  promotion?: PieceSymbol
  outcome: Outcome
}

/** Describes a move that chess.js has just accepted. */
export function toMoveEvent(move: Move, outcome: Outcome): MoveEvent {
  const event: MoveEvent = {
    san: move.san,
    color: move.color,
    piece: move.piece,
    from: move.from,
    to: move.to,
    bigPawn: move.isBigPawn(),
    outcome,
  }

  if (move.captured) {
    // En passant takes the pawn beside the start square, not on the end square
    const square = move.isEnPassant() ? (`${move.to[0]}${move.from[1]}` as Square) : move.to
    event.captured = { piece: move.captured, square }
  }

  const rank = move.from[1]
  if (move.isKingsideCastle()) {
    event.castle = { rookFrom: `h${rank}` as Square, rookTo: `f${rank}` as Square }
  } else if (move.isQueensideCastle()) {
    event.castle = { rookFrom: `a${rank}` as Square, rookTo: `d${rank}` as Square }
  }

  if (move.promotion) event.promotion = move.promotion

  return event
}

/**
 * How the board gets from one list of moves to another: 1 is one move played,
 * -1 is one move taken back, and 0 is a jump to something else.
 */
export function stepBetween(before: MoveEvent[], after: MoveEvent[]): 1 | -1 | 0 {
  const [short, long] = before.length < after.length ? [before, after] : [after, before]
  if (long.length !== short.length + 1) return 0
  // The same event, not only an equal one: a loaded game has new events
  if (short.length > 0 && short[short.length - 1] !== long[short.length - 1]) return 0
  return long === after ? 1 : -1
}

/** A move in a few letters, like "e2e4", or "a7a8n" for a pawn that became a knight. */
export function writeMove({
  from,
  to,
  promotion = '',
}: Pick<MoveEvent, 'from' | 'to'> & { promotion?: string }): string {
  return from + to + promotion
}

export function readMove(text: string): { from: Square; to: Square; promotion?: PieceSymbol } {
  return {
    from: text.slice(0, 2) as Square,
    to: text.slice(2, 4) as Square,
    promotion: text[4] as PieceSymbol | undefined,
  }
}
