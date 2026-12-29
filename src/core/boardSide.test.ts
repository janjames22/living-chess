import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PAUSE_MS, createBoardSide } from './boardSide'
import { createGame } from './game'
import { createMatch } from './match'
import { createStage } from './stage'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function setUp(flips: boolean) {
  const game = createGame()
  const match = createMatch(game)
  const stage = createStage(game, (event) => (event.captured ? 900 : 400))
  const side = createBoardSide(game, stage, match)
  side.getState().setFlips(flips)
  const { play, undo, restart } = game.getState()
  return { side, stage, match, play, undo, restart, bottom: () => side.getState().bottom }
}
const settle = () => vi.advanceTimersByTime(2000)

describe('the side at the bottom', () => {
  it('stays White unless the players choose to flip', () => {
    const { play, bottom } = setUp(false)
    play('e2', 'e4')
    settle()
    expect(bottom()).toBe('w')
  })

  it('turns to the next player once the move has landed', () => {
    const { play, undo, bottom } = setUp(true)
    play('e2', 'e4')
    vi.advanceTimersByTime(400 + PAUSE_MS - 1)
    expect(bottom()).toBe('w')
    vi.advanceTimersByTime(1)
    expect(bottom()).toBe('b')

    undo()
    settle()
    expect(bottom()).toBe('w')
  })

  it('turns soon after a scene is skipped', () => {
    const { stage, play, bottom } = setUp(true)
    play('e2', 'e4')
    vi.advanceTimersByTime(50)
    stage.getState().end()
    vi.advanceTimersByTime(PAUSE_MS - 1)
    expect(bottom()).toBe('w')
    vi.advanceTimersByTime(1)
    expect(bottom()).toBe('b')
  })

  it('stays put when the answer comes before the board turned', () => {
    const { side, play } = setUp(true)
    const turned = vi.fn()
    side.subscribe(turned)
    play('e2', 'e4')
    play('e7', 'e5')
    settle()
    expect(turned).not.toHaveBeenCalled()
  })

  it('changes at once when the choice changes', () => {
    const { side, play, bottom } = setUp(false)
    play('e2', 'e4')
    side.getState().setFlips(true)
    expect(bottom()).toBe('b')
    side.getState().setFlips(false)
    expect(bottom()).toBe('w')
  })

  it('stays with the winner after checkmate, and a new game starts with White', () => {
    const { play, restart, bottom } = setUp(true)
    play('f2', 'f3')
    play('e7', 'e5')
    play('g2', 'g4')
    settle()
    play('d8', 'h4')
    settle()
    expect(bottom()).toBe('b')

    restart()
    expect(bottom()).toBe('w')
  })

  it('always is yours against the bot, whatever Flip says', () => {
    const { match, side, play, bottom } = setUp(true)
    match.getState().start({ rival: 'bot', level: 1, you: 'b' })
    expect(bottom()).toBe('b')
    play('e2', 'e4')
    play('e7', 'e5')
    settle()
    side.getState().setFlips(false)
    expect(bottom()).toBe('b')

    match.getState().start({ rival: 'friend', level: 1, you: 'b' })
    expect(bottom()).toBe('w')
  })

  it('waits for the whole scene, however long it takes', () => {
    const { play, bottom } = setUp(true)
    play('e2', 'e4')
    play('d7', 'd5')
    settle()
    play('e4', 'd5')
    vi.advanceTimersByTime(900 + PAUSE_MS - 1)
    expect(bottom()).toBe('w')
    vi.advanceTimersByTime(1)
    expect(bottom()).toBe('b')
  })
})
