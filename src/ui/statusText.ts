import type { Color } from 'chess.js'
import type { GameState, Result } from '../core/game'
import { COLOR_NAMES } from './pieceNames'

/** One line that says whose turn it is, or how the game ended. */
export function statusText({
  turn,
  inCheck,
  result,
}: Pick<GameState, 'turn' | 'inCheck' | 'result'>): string {
  switch (result?.reason) {
    case 'checkmate':
      return `Checkmate! ${COLOR_NAMES[result.winner]} wins`
    case 'stalemate':
      return 'Draw by stalemate'
    case 'repetition':
      return 'Draw by repetition'
    case 'fifty-moves':
      return 'Draw by the 50-move rule'
    case 'too-few-pieces':
      return 'Draw: too few pieces left'
  }

  return inCheck ? `Check! ${COLOR_NAMES[turn]}'s turn` : `${COLOR_NAMES[turn]}'s turn`
}

/** The headline and the reason on the result screen. `turn` is the side that would move next. */
export function resultText(result: Result, turn: Color): { title: string; reason: string } {
  switch (result.reason) {
    case 'checkmate':
      return { title: `${COLOR_NAMES[result.winner]} wins!`, reason: 'Checkmate' }
    case 'stalemate':
      return {
        title: "It's a draw",
        reason: `Stalemate: ${COLOR_NAMES[turn]} is not in check, but has no legal move.`,
      }
    case 'repetition':
      return { title: "It's a draw", reason: 'The same position came up three times.' }
    case 'fifty-moves':
      return {
        title: "It's a draw",
        reason: 'Fifty moves each without taking a piece or moving a pawn.',
      }
    case 'too-few-pieces':
      return { title: "It's a draw", reason: 'Neither side has enough pieces left to win.' }
  }
}
