import type { Square } from 'chess.js'

export type Action =
  | 'rest'
  | 'move'
  | 'attack'
  | 'hurt'
  | 'defeat'
  | 'special'
  | 'land' // a small squash after a move
  | 'rise' // a promoted pawn stands up as the new piece
  | 'yield' // the king kneels and puts his crown down

export interface Route {
  /** Stops this many squares before the end. */
  short?: number
  /** Walks in a curve that bends this many squares down the screen, or up if below 0. */
  bend?: number
}

/** One character on the board, whether it is drawn in code or painted. */
export interface CharacterView {
  face(direction: 'left' | 'right'): void
  /** Ends when the action does, also when it is skipped. Without `ms` it takes its usual time. */
  play(action: Action, ms?: number): Promise<void>
  /** Crosses the board in the character's own way. */
  travelTo(square: Square, ms: number, route?: Route): Promise<void>
  /** Jumps to the end of whatever is playing. */
  skip(): void
}
