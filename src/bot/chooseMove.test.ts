import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { LEVELS, type Level } from '../core/match'
import { writeMove } from '../core/moveEvent'
import { THINK_MS, chooseMove } from './chooseMove'

const ask = (startFen: string, level: Level, moves: string[] = []) =>
  writeMove(chooseMove({ startFen, moves, level }))

describe.each(LEVELS)('level %i', (level) => {
  it('only makes legal moves in a whole game', { timeout: 60_000 }, () => {
    const chess = new Chess()
    const moves: string[] = []
    // Against itself, but the strong ones only play the opening here
    for (let i = 0; i < (level > 3 ? 12 : 80) && !chess.isGameOver(); i++) {
      const move = chooseMove({ moves, level })
      chess.move(move) // throws if it is not legal
      moves.push(writeMove(move))
    }
    expect(moves.length).toBeGreaterThan(11)
  })

  it('gives mate in one when it is far ahead, with either colour', () => {
    expect(ask('6k1/5ppp/8/8/8/8/8/K2RR3 w - - 0 30', level)).toMatch(/^[de]1[de]8$/)
    expect(ask('k2rr3/8/8/8/8/8/5PPP/6K1 b - - 0 30', level)).toMatch(/^[de]8[de]1$/)
  })

  it('gives mate in one at any time, unless it is a beginner', () => {
    const move = ask('6k1/5ppp/8/8/8/8/8/K3R3 w - - 0 30', level)
    if (level === 1) expect(move).not.toBe('e1e8')
    else expect(move).toBe('e1e8')
  })

  it('makes a queen', () => {
    expect(ask('7k/P7/8/8/8/8/8/K7 w - - 0 30', level)).toBe('a7a8q')
  })
})

describe('the time to think', () => {
  const middle = 'r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P1B2/2PBPN2/PP1N1PPP/R2QK2R w KQ - 0 8'

  /** Counts how often the bot looks deeper on a phone where each look takes `ms`, then 5 times longer. */
  function looks(level: Level, ms: number): number {
    let [clock, reads, took] = [0, 0, ms]
    chooseMove({ startFen: middle, moves: [], level }, () => {
      // Read at the start, then before and after every look, and once more to decide
      reads++
      if (reads > 1 && (reads - 2) % 3 === 1) {
        clock += took
        took *= 5
      }
      return clock
    })
    return (reads - 1) / 3
  }

  it('is spent on looking deeper on a fast phone, and stays short on a slow one', () => {
    expect(looks(5, 10)).toBe(3)
    expect(looks(4, 10)).toBe(2)
    expect(looks(5, 200)).toBe(2)
    expect(looks(5, THINK_MS / 4)).toBe(1)
  })
})
