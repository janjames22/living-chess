import { describe, expect, it } from 'vitest'
import type { Result } from '../core/game'
import { resultText, statusText } from './statusText'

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
    [{ winner: null, reason: 'repetition' }, 'Draw by repetition'],
    [{ winner: null, reason: 'fifty-moves' }, 'Draw by the 50-move rule'],
    [{ winner: null, reason: 'too-few-pieces' }, 'Draw: too few pieces left'],
  ])('says how the game ended: %o', (result, text) => {
    // At checkmate the losing king is still in check, but the result is what matters
    const inCheck = result.reason === 'checkmate'
    expect(statusText({ turn: 'b', inCheck, result })).toBe(text)
  })
})

describe('resultText', () => {
  it('names the winner', () => {
    expect(resultText({ winner: 'w', reason: 'checkmate' }, 'b')).toEqual({
      title: 'White wins!',
      reason: 'Checkmate',
    })
    expect(resultText({ winner: 'b', reason: 'checkmate' }, 'w').title).toBe('Black wins!')
  })

  it('names the side that cannot move at stalemate', () => {
    const stalemate: Result = { winner: null, reason: 'stalemate' }
    expect(resultText(stalemate, 'w').reason).toContain('White is not in check')
    expect(resultText(stalemate, 'b').reason).toContain('Black is not in check')
  })

  it.each(['stalemate', 'repetition', 'fifty-moves', 'too-few-pieces'] as const)(
    'calls it a draw: %s',
    (reason) => {
      expect(resultText({ winner: null, reason }, 'w').title).toBe("It's a draw")
    },
  )
})
