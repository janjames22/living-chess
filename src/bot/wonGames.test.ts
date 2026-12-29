import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { LEVELS, type Level } from '../core/match'
import { writeMove } from '../core/moveEvent'
import { chooseMove } from './chooseMove'

describe('a game that is won', () => {
  /** Plays on against a rival who also looks ahead, but never tries to draw on purpose. */
  function finish(startFen: string, level: Level) {
    const chess = new Chess(startFen)
    const me = chess.turn()
    const moves: string[] = []
    while (!chess.isGameOver()) {
      const move = chooseMove({ startFen, moves, level: chess.turn() === me ? level : 3 })
      chess.move(move)
      moves.push(writeMove(move))
    }
    return { won: chess.isCheckmate() && chess.turn() !== me, moves: moves.length }
  }

  it.each([
    ['queen', '4k3/8/8/8/8/8/8/3QK3 w - - 0 40'],
    ['rook', '4k3/8/8/8/8/8/8/R3K3 w - - 0 40'],
    ['queen, as Black', '3qk3/8/8/8/8/8/8/4K3 b - - 0 40'],
    ['two rooks', 'r3k2r/8/8/8/3K4/8/8/8 b - - 0 40'],
  ])('is won with a %s, from level 3 up', { timeout: 60_000 }, (_, fen) => {
    expect(finish(fen, 3).won).toBe(true)
    expect(finish(fen, 4).won).toBe(true)
  })

  it('is not thrown away with a stalemate', () => {
    // Qb6 and Qc7 leave Black without a move
    for (const level of LEVELS) {
      const chess = new Chess('k7/8/8/2Q5/8/8/8/4K3 w - - 0 60')
      chess.move(chooseMove({ startFen: chess.fen(), moves: [], level }))
      expect(chess.isDraw()).toBe(false)
    }
  })

  it('does not come back to a position for the third time', () => {
    const startFen = '4k3/8/8/8/8/8/8/3QK3 w - - 0 40'
    const moves = ['d1d2', 'e8e7', 'd2d1', 'e7e8', 'd1d2', 'e8e7', 'd2d1', 'e7e8']
    // The position has been there three times by now, and d1d2 would make that one a draw too
    expect(writeMove(chooseMove({ startFen, moves, level: 4 }))).not.toBe('d1d2')
  })
})
