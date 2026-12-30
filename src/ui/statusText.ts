import type { Color } from 'chess.js'
import type { GameState, Result } from '../core/game'
import { COLOR_NAMES } from './pieceNames'

export type RivalName = 'Bot' | 'Rival'

/** One line that says whose turn it is, or how the game ended. `you` is your side against `rival`. */
export function statusText(
  { turn, inCheck, result }: Pick<GameState, 'turn' | 'inCheck' | 'result'>,
  you?: Color,
  rival: RivalName = 'Bot',
): string {
  switch (result?.reason) {
    case 'checkmate':
      return `Checkmate! ${winnerText(result.winner, you, rival)}`
    case 'resignation':
      return result.winner === you ? `${rival} gave up. You win` : 'You gave up'
    case 'timeout':
      if (!result.winner) return 'Draw: time ran out'
      return `Time's up! ${winnerText(result.winner, you, rival)}`
    case 'cancelled':
      return 'Game cancelled'
    case 'agreement':
      return 'You agreed to a draw'
    case 'stalemate':
      return 'Draw by stalemate'
    case 'repetition':
      return 'Draw by repetition'
    case 'fifty-moves':
      return 'Draw by the 50-move rule'
    case 'too-few-pieces':
      return 'Draw: too few pieces left'
  }

  // Short enough for one line on a small phone, or the board would jump at every check
  if (you && turn !== you) {
    if (inCheck) return `Check! ${rival}'s turn`
    return rival === 'Bot' ? 'Bot is thinking…' : `${rival}'s turn`
  }
  const whose = you ? 'Your' : `${COLOR_NAMES[turn]}'s`
  return `${inCheck ? 'Check! ' : ''}${whose} turn`
}

function winnerText(winner: Color, you: Color | undefined, rival: RivalName): string {
  if (!you) return `${COLOR_NAMES[winner]} wins`
  return winner === you ? 'You win' : `${rival} wins`
}

/** The headline and the reason on the result screen. `turn` is the side that would move next. */
export function resultText(
  result: Result,
  turn: Color,
  you?: Color,
  rival: RivalName = 'Bot',
): { title: string; reason: string } {
  switch (result.reason) {
    case 'checkmate':
      return { title: `${winnerText(result.winner, you, rival)}!`, reason: 'Checkmate' }
    case 'resignation':
      return {
        title: `${winnerText(result.winner, you, rival)}!`,
        reason: result.winner === you ? 'Your rival gave up.' : 'You gave up.',
      }
    case 'timeout':
      if (!result.winner) {
        return { title: "It's a draw", reason: 'Time ran out, but a king alone cannot win.' }
      }
      return {
        title: `${winnerText(result.winner, you, rival)}!`,
        reason: `${result.winner === you ? 'Your rival' : 'You'} ran out of time.`,
      }
    case 'cancelled':
      return { title: 'Game cancelled', reason: 'It ended before both had moved. Nobody wins or loses.' }
    case 'agreement':
      return { title: "It's a draw", reason: 'You both agreed to it.' }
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
