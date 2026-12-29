import type { Square } from 'chess.js'

export type Action = 'rest' | 'move' | 'attack' | 'hurt' | 'defeat' | 'special'

/** One character on the board, whether it is drawn in code or painted. */
export interface CharacterView {
  face(direction: 'left' | 'right'): void
  /** Ends when the action does, also when it is skipped. */
  play(action: Action): Promise<void>
  /** Crosses the board in the character's own way. */
  travelTo(square: Square, ms: number): Promise<void>
  /** Jumps to the end of whatever is playing. */
  skip(): void
}
