import type { Color, Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { createGame } from './game'
import { canUndo, createMatch } from './match'

function setUp(rival: 'friend' | 'bot', you: Color = 'w') {
  const game = createGame()
  const match = createMatch(game)
  match.getState().start({ rival, level: 1, you })
  const play = (moves: string) => {
    for (const move of moves.split(' ')) {
      expect(game.getState().play(move.slice(0, 2) as Square, move.slice(2) as Square), move).toBe(true)
    }
  }
  const count = () => game.getState().events.length
  return { game, match, play, count, undo: match.getState().undo }
}

describe('the seats', () => {
  it('let taps move both sides between friends', () => {
    const { game } = setUp('friend')
    const { tap } = game.getState()
    for (const square of ['e2', 'e4', 'e7', 'e5'] as const) tap(square)
    expect(game.getState().events).toHaveLength(2)
  })

  it('let taps move only your side against the bot', () => {
    const { game, play } = setUp('bot', 'b')
    const { tap } = game.getState()
    tap('e2')
    expect(game.getState().selected).toBeNull()
    play('e2e4') // the bot does not tap
    tap('e7')
    expect(game.getState().selected).toBe('e7')
    tap('e5')
    tap('d2')
    expect(game.getState()).toMatchObject({ selected: null, turn: 'w' })
  })

  it('start a new game', () => {
    const { match, play, game } = setUp('friend')
    play('e2e4')
    match.getState().start({ rival: 'bot', level: 5, you: 'w' })
    expect(game.getState()).toMatchObject({ events: [], taps: 'w', turn: 'w' })
    expect(match.getState()).toMatchObject({ rival: 'bot', level: 5 })
  })
})

describe('undo', () => {
  it('takes back one move between friends', () => {
    const { play, undo, count } = setUp('friend')
    play('e2e4 e7e5')
    undo()
    expect(count()).toBe(1)
  })

  it("takes back the bot's move and yours", () => {
    const { play, undo, count } = setUp('bot')
    play('e2e4 e7e5 g1f3 b8c6')
    undo()
    expect(count()).toBe(2)
  })

  it('takes back only your move while the bot is thinking', () => {
    const { play, undo, count } = setUp('bot')
    play('e2e4 e7e5 g1f3')
    undo()
    expect(count()).toBe(2)
  })

  it("leaves the bot's first move alone", () => {
    const { play, undo, count, game, match } = setUp('bot', 'b')
    play('e2e4')
    expect(canUndo(match.getState(), game.getState())).toBe(false)
    undo()
    expect(count()).toBe(1)
    play('e7e5 g1f3')
    expect(canUndo(match.getState(), game.getState())).toBe(true)
    undo()
    expect(count()).toBe(1)
  })

  it('goes back into a game that has ended', () => {
    const lost = setUp('bot')
    lost.play('f2f3 e7e5 g2g4 d8h4')
    lost.undo()
    expect(lost.count()).toBe(2)

    const won = setUp('bot', 'b')
    won.play('f2f3 e7e5 g2g4 d8h4')
    won.undo()
    expect(won.count()).toBe(3)
    expect(won.game.getState()).toMatchObject({ result: null, turn: 'b' })
  })
})
