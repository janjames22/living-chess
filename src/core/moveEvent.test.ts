import { Chess, type Move, type Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { createGame, type PlacedPiece } from './game'

// A small seeded random number generator, so every run plays the same games
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function asMap(pieces: PlacedPiece[]): Map<Square, string> {
  return new Map(pieces.map((p) => [p.square, p.color + p.type]))
}

function isSpecial(move: Move): boolean {
  return (
    move.isEnPassant() || move.isKingsideCastle() || move.isQueensideCastle() || move.isPromotion()
  )
}

describe('MoveEvent', () => {
  it('describes everything a move does to the pieces, in 8 random games', () => {
    const random = seeded(1)
    const seen = { enPassant: 0, castles: 0, promotions: 0 }

    for (let g = 0; g < 8; g++) {
      const game = createGame()
      const chess = new Chess() // a second copy of the game, to pick legal moves
      const board = asMap(game.getState().pieces)

      // Moves one piece on our copy of the board. The square it goes to must be empty by now
      const slide = (from: Square, to: Square, san: string) => {
        const piece = board.get(from)
        expect(piece, `${san} moves nothing`).toBeDefined()
        expect(board.has(to), `${san} lands on a piece`).toBe(false)
        board.delete(from)
        board.set(to, piece!)
      }

      for (let ply = 0; ply < 120 && !chess.isGameOver(); ply++) {
        // Random play hardly ever takes en passant, so special moves go first
        const moves = chess.moves({ verbose: true })
        const special = moves.filter(isSpecial)
        const choices = special.length > 0 ? special : moves
        const move = choices[Math.floor(random() * choices.length)]

        chess.move(move)
        expect(game.getState().play(move.from, move.to, move.promotion)).toBe(true)

        // Act out the event on our copy, then compare it with chess.js
        const { events, pieces } = game.getState()
        const { san, color, from, to, captured, castle, promotion } = events[events.length - 1]

        if (captured) {
          expect(board.get(captured.square), `${san} takes the wrong piece`).toBe(
            (color === 'w' ? 'b' : 'w') + captured.piece,
          )
          board.delete(captured.square)
        }
        slide(from, to, san)
        if (castle) slide(castle.rookFrom, castle.rookTo, san)
        if (promotion) board.set(to, color + promotion)

        expect(board).toEqual(asMap(pieces))

        if (captured && captured.square !== to) seen.enPassant++
        if (castle) seen.castles++
        if (promotion) seen.promotions++
      }

      expect(game.getState().result !== null).toBe(chess.isGameOver())
    }

    // Make sure the games really tried every special move
    expect(seen.enPassant).toBeGreaterThan(0)
    expect(seen.castles).toBeGreaterThan(0)
    expect(seen.promotions).toBeGreaterThan(0)
  })
})
