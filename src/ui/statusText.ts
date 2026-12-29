import type { Color } from 'chess.js'
import type { GameState } from '../core/game'

const NAMES: Record<Color, string> = { w: 'White', b: 'Black' }

/** One line that says whose turn it is, or how the game ended. */
export function statusText({
  turn,
  inCheck,
  result,
}: Pick<GameState, 'turn' | 'inCheck' | 'result'>): string {
  switch (result?.reason) {
    case 'checkmate':
      return `Checkmate! ${NAMES[result.winner]} wins`
    case 'stalemate':
      return 'Draw by stalemate'
    case 'repetition':
      return 'Draw: same position three times'
    case 'fifty-moves':
      return 'Draw by the 50-move rule'
    case 'too-few-pieces':
      return 'Draw: too few pieces left to win'
  }

  return inCheck ? `Check! ${NAMES[turn]}'s turn` : `${NAMES[turn]}'s turn`
}
