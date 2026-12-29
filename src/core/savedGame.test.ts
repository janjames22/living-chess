import { describe, expect, it, vi } from 'vitest'
import { createBoardSide } from './boardSide'
import { createGame } from './game'
import { createMatch } from './match'
import { keepGame } from './savedGame'
import { createStage } from './stage'

/** A phone's storage. It outlives the app. */
function createStorage(text?: string) {
  let saved = text ?? null
  return {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  } as unknown as Storage
}

function openApp(storage: Storage | (() => Storage)) {
  const game = createGame()
  const match = createMatch(game)
  const side = createBoardSide(game, createStage(game, () => 0), match)
  keepGame(game, side, match, typeof storage === 'function' ? storage : () => storage)
  const play = (moves: string) => {
    for (const move of moves.split(' ')) {
      const { play } = game.getState()
      const ok = play(move.slice(0, 2) as 'a1', move.slice(2, 4) as 'a1', move[4] as 'q' | undefined)
      expect(ok, move).toBe(true)
    }
  }
  return { game, side, match, play }
}

/** Everything a game knows, without its functions. */
const facts = ({ game }: ReturnType<typeof openApp>) => JSON.stringify(game.getState())

describe('a saved game', () => {
  it('comes back whole, with captures, castling, en passant and a promotion', () => {
    const storage = createStorage()
    const before = openApp(storage)
    before.play('a2a4 e7e5 a4a5 b7b5 a5b6 g8f6 b6b7 f8c5 b7a8n e8g8')
    expect(facts(openApp(storage))).toBe(facts(before))
  })

  it('still counts positions from before the app was closed', () => {
    const storage = createStorage()
    openApp(storage).play('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1')
    const after = openApp(storage)
    after.play('f6g8')
    expect(after.game.getState().result?.reason).toBe('repetition')
  })

  it('stays finished after checkmate, facing the winner', () => {
    const storage = createStorage()
    const before = openApp(storage)
    before.side.getState().setFlips(true)
    before.play('f2f3 e7e5 g2g4 d8h4')
    const after = openApp(storage)
    expect(after.game.getState().result).toEqual({ winner: 'b', reason: 'checkmate' })
    expect(after.side.getState()).toMatchObject({ flips: true, bottom: 'b' })
  })

  it('follows undo, a new game and the Flip choice', () => {
    const storage = createStorage()
    const first = openApp(storage)
    first.play('e2e4 e7e5')
    first.game.getState().undo()
    first.side.getState().setFlips(true)

    const second = openApp(storage)
    expect(facts(second)).toBe(facts(first))
    expect(second.side.getState()).toMatchObject({ flips: true, bottom: 'b' })
    second.game.getState().restart()
    second.side.getState().setFlips(false)

    const third = openApp(storage)
    expect(third.game.getState().events).toEqual([])
    expect(third.side.getState().flips).toBe(false)
  })

  it('remembers the bot, its level and your side', () => {
    const storage = createStorage()
    const before = openApp(storage)
    before.match.getState().start({ rival: 'bot', level: 4, you: 'b' })
    before.play('e2e4 e7e5')
    const after = openApp(storage)
    expect(after.match.getState()).toMatchObject({ rival: 'bot', level: 4, you: 'b' })
    expect(after.game.getState()).toMatchObject({ taps: 'b', turn: 'w' })
    expect(after.side.getState().bottom).toBe('b')
  })

  it('reads a game from before there was a bot, and one with a strange level', () => {
    const old = openApp(createStorage('{"version":1,"moves":["e2e4"],"flips":true}'))
    expect(old.game.getState()).toMatchObject({ taps: 'both', turn: 'b' })
    expect(old.match.getState()).toMatchObject({ rival: 'friend', level: 2, you: 'w' })

    const strange = openApp(createStorage('{"version":1,"moves":[],"rival":"bot","level":9,"you":"x"}'))
    expect(strange.match.getState()).toMatchObject({ rival: 'bot', level: 2, you: 'w' })
  })

  it.each(['', 'not json', 'null', '[]', '{"version":1}', '{"version":99,"moves":["e2e4"]}'])(
    'starts a new game when it finds %j',
    (text) => {
      const storage = createStorage(text)
      const app = openApp(storage)
      expect(app.game.getState().events).toEqual([])
      app.play('e2e4')
      expect(openApp(storage).game.getState().events).toHaveLength(1)
    },
  )

  it('keeps the moves up to one that chess.js refuses', () => {
    const { game } = openApp(createStorage('{"version":1,"moves":["e2e4","e7e4","d7d5"]}'))
    expect(game.getState().events).toHaveLength(1)
  })

  it('does not stop the game when the phone refuses to store anything', () => {
    const refuse = vi.fn(() => {
      throw new Error('storage is off')
    })
    const app = openApp(refuse)
    app.play('e2e4')
    expect(refuse).toHaveBeenCalledTimes(2)
  })
})
