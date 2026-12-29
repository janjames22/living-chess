import { describe, expect, it } from 'vitest'
import type { Result } from '../core/game'
import { statusText } from './statusText'

describe('statusText', () => {
  it('says whose turn it is', () => {
    expect(statusText({ turn: 'w', inCheck: false, result: null })).toBe("White's turn")
    expect(statusText({ turn: 'b', inCheck: false, result: null })).toBe("Black's turn")
    expect(statusText({ turn: 'b', inCheck: true, result: null })).toBe("Check! Black's turn")
  })

  it.each<[Result, string]>([
    [{ winner: 'w', reason: 'checkmate' }, 'Checkmate! White wins'],
    [{ winner: 'b', reason: 'checkmate' }, 'Checkmate! Black wins'],
    [{ winner: null, reason: 'stalemate' }, 'Draw by stalemate'],
    [{ winner: null, reason: 'repetition' }, 'Draw: same position three times'],
    [{ winner: null, reason: 'fifty-moves' }, 'Draw by the 50-move rule'],
    [{ winner: null, reason: 'too-few-pieces' }, 'Draw: too few pieces left to win'],
  ])('says how the game ended: %o', (result, text) => {
    // At checkmate the losing king is still in check, but the result is what matters
    const inCheck = result.reason === 'checkmate'
    expect(statusText({ turn: 'b', inCheck, result })).toBe(text)
  })
})
