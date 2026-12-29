import type { Color, PieceSymbol } from 'chess.js'
import type { MoveEvent } from './moveEvent'

const STRONGEST_FIRST: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p']

/** The pieces one side has taken so far, strongest first. */
export function capturedBy(color: Color, events: MoveEvent[]): PieceSymbol[] {
  return events
    .flatMap((event) => (event.color === color && event.captured ? [event.captured.piece] : []))
    .sort((a, b) => STRONGEST_FIRST.indexOf(a) - STRONGEST_FIRST.indexOf(b))
}
