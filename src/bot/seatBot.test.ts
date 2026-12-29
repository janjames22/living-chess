import type { Color } from 'chess.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGame } from '../core/game'
import { createMatch } from '../core/match'
import { createStage } from '../core/stage'
import type { BotMove, Question } from './chooseMove'
import { seatBot } from './seatBot'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const SCENE_MS = 600

/** A bot that answers when the test says so. `random` 0 is the shortest wait: 400 ms. */
function setUp(you: Color = 'w', random = 0) {
  const game = createGame()
  const match = createMatch(game)
  const stage = createStage(game, () => SCENE_MS)
  let waiting: { question: Question; answer: (move: BotMove) => void } | null = null
  const bot = {
    ask: vi.fn((question: Question, answer: (move: BotMove) => void) => {
      waiting = { question, answer }
    }),
    stop: vi.fn(() => {
      waiting = null
    }),
  }
  seatBot({ game, match, stage, bot }, () => random)
  match.getState().start({ rival: 'bot', level: 3, you })
  const { play } = game.getState()
  return {
    ...{ game, match, stage, bot, play },
    question: () => waiting?.question,
    answer: (move: BotMove) => waiting?.answer(move),
    count: () => game.getState().events.length,
  }
}

describe("the bot's seat", () => {
  it('thinks at once, and answers after the scene and a short pause', () => {
    const { play, question, answer, count } = setUp()
    vi.advanceTimersByTime(1)
    expect(question()).toBeUndefined() // your turn
    play('e2', 'e4')
    vi.advanceTimersByTime(1)
    expect(question()).toEqual({ moves: ['e2e4'], level: 3 })

    answer({ from: 'e7', to: 'e5' })
    vi.advanceTimersByTime(SCENE_MS + 250 - 2)
    expect(count()).toBe(1)
    vi.advanceTimersByTime(1)
    expect(count()).toBe(2)
  })

  it('takes 400 to 900 ms, also when the scene is skipped', () => {
    for (const [random, ms] of [[0, 400], [1, 900]]) {
      const { play, answer, stage, count } = setUp('w', random)
      play('e2', 'e4')
      vi.advanceTimersByTime(1)
      answer({ from: 'e7', to: 'e5' })
      stage.getState().end()
      vi.advanceTimersByTime(ms - 2)
      expect(count()).toBe(1)
      vi.advanceTimersByTime(1)
      expect(count()).toBe(2)
    }
  })

  it('plays as soon as it knows when it thought for long', () => {
    const { play, answer, count } = setUp()
    play('e2', 'e4')
    vi.advanceTimersByTime(3000)
    answer({ from: 'e7', to: 'e5' })
    expect(count()).toBe(2)
  })

  it('starts when it has White, and finishes a promotion', () => {
    const { question } = setUp('b')
    vi.advanceTimersByTime(1)
    expect(question()).toEqual({ moves: [], level: 3 })

    const { play, answer, game } = setUp('b')
    const moves = ['a2a4', 'h7h5', 'a4a5', 'h5h4', 'a5a6', 'h4h3', 'a6b7', 'h3g2'] as const
    for (const move of moves) play(move.slice(0, 2) as 'a2', move.slice(2) as 'a4')
    vi.advanceTimersByTime(2000)
    answer({ from: 'b7', to: 'a8', promotion: 'q' })
    expect(game.getState().events.at(-1)?.promotion).toBe('q')
  })

  it('forgets its move when you take yours back or start again', () => {
    const { play, bot, match, answer, question, count } = setUp()
    play('e2', 'e4')
    vi.advanceTimersByTime(1)
    answer({ from: 'e7', to: 'e5' })
    match.getState().undo()
    vi.advanceTimersByTime(5000)
    expect(count()).toBe(0)
    expect(bot.ask).toHaveBeenCalledTimes(1)

    play('d2', 'd4')
    vi.advanceTimersByTime(1)
    match.getState().start({ rival: 'friend', level: 3, you: 'w' })
    vi.advanceTimersByTime(5000)
    expect(question()).toBeUndefined()
    expect(count()).toBe(0)
  })

  it('stays quiet once the game is over', () => {
    const { play, bot } = setUp('b')
    vi.advanceTimersByTime(1)
    bot.ask.mockClear()
    play('f2', 'f3')
    play('e7', 'e5')
    play('g2', 'g4')
    play('d8', 'h4')
    vi.advanceTimersByTime(5000)
    expect(bot.ask).not.toHaveBeenCalled()
  })
})
