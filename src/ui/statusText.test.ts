import { describe, expect, it } from 'vitest'
import type { Result } from '../core/game'
import { resultText, statusText } from './statusText'

describe('statusText', () => {
  it('says whose turn it is', () => {
    expect(statusText({ turn: 'w', inCheck: false, result: null })).toBe("White's turn")
    expect(statusText({ turn: 'b', inCheck: false, result: null })).toBe("Black's turn")
    expect(statusText({ turn: 'b', inCheck: true, result: null })).toBe("Check! Black's turn")
  })

  it('speaks to you when you play the bot', () => {
    const playing = { inCheck: false, result: null }
    expect(statusText({ ...playing, turn: 'b' }, 'b')).toBe('Your turn')
    expect(statusText({ ...playing, turn: 'w' }, 'b')).toBe('Bot is thinking…')
    expect(statusText({ turn: 'w', inCheck: true, result: null }, 'w')).toBe('Check! Your turn')
    expect(statusText({ turn: 'w', inCheck: true, result: null }, 'b')).toBe("Check! Bot's turn")
    const mate: Result = { winner: 'w', reason: 'checkmate' }
    expect(statusText({ turn: 'b', inCheck: true, result: mate }, 'w')).toBe('Checkmate! You win')
    expect(statusText({ turn: 'b', inCheck: true, result: mate }, 'b')).toBe('Checkmate! Bot wins')
    expect(resultText(mate, 'b', 'w').title).toBe('You win!')
    expect(resultText(mate, 'b', 'b').title).toBe('Bot wins!')
  })

  it('speaks to you when you play online', () => {
    const playing = { inCheck: false, result: null }
    expect(statusText({ ...playing, turn: 'b' }, 'w', 'Rival')).toBe("Rival's turn")
    expect(statusText({ turn: 'b', inCheck: true, result: null }, 'w', 'Rival')).toBe("Check! Rival's turn")
    const gaveUp: Result = { winner: 'w', reason: 'resignation' }
    expect(statusText({ ...playing, turn: 'w', result: gaveUp }, 'w', 'Rival')).toBe('Rival gave up. You win')
    expect(statusText({ ...playing, turn: 'w', result: gaveUp }, 'b', 'Rival')).toBe('You gave up')
    expect(resultText(gaveUp, 'w', 'b', 'Rival').title).toBe('Rival wins!')
    expect(resultText({ winner: null, reason: 'agreement' }, 'w', 'b', 'Rival').title).toBe("It's a draw")
  })

  it('says who ran out of time', () => {
    const late: Result = { winner: 'w', reason: 'timeout' }
    const state = { turn: 'b', inCheck: false, result: late } as const
    expect(statusText(state, 'w', 'Rival')).toBe("Time's up! You win")
    expect(statusText(state, 'b', 'Rival')).toBe("Time's up! Rival wins")
    expect(resultText(late, 'b', 'w', 'Rival').reason).toBe('Your rival ran out of time.')
    expect(resultText(late, 'b', 'b', 'Rival').reason).toBe('You ran out of time.')
    const draw: Result = { winner: null, reason: 'timeout' }
    expect(statusText({ ...state, result: draw }, 'w', 'Rival')).toBe('Draw: time ran out')
    expect(resultText(draw, 'b', 'w', 'Rival').title).toBe("It's a draw")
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
