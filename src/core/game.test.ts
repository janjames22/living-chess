import type { PieceSymbol, Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { createGame, type Game } from './game'

// Plays moves written like "e2e4", or "b7b8n" to promote to a knight
function play(game: Game, moves: string): void {
  for (const move of moves.split(' ')) {
    const from = move.slice(0, 2) as Square
    const to = move.slice(2, 4) as Square
    const promotion = (move[4] || undefined) as PieceSymbol | undefined
    expect(game.getState().play(from, to, promotion), `${move} should be allowed`).toBe(true)
  }
}

function lastEvent(game: Game) {
  const { events } = game.getState()
  return events[events.length - 1]
}

function pieceOn(game: Game, square: Square): string | undefined {
  const piece = game.getState().pieces.find((p) => p.square === square)
  return piece && piece.color + piece.type
}

describe('taking turns', () => {
  it('starts with White and passes the turn after each move', () => {
    const game = createGame()
    expect(game.getState().turn).toBe('w')

    play(game, 'e2e4')
    expect(game.getState().turn).toBe('b')
    expect(lastEvent(game)).toMatchObject({ san: 'e4', piece: 'p', bigPawn: true, outcome: 'none' })

    play(game, 'e7e5')
    expect(game.getState().turn).toBe('w')
  })

  it('refuses illegal moves and changes nothing', () => {
    const game = createGame()
    const before = game.getState()

    expect(before.play('e2', 'e5')).toBe(false) // pawns don't move three squares
    expect(before.play('e7', 'e5')).toBe(false) // it's not Black's turn
    expect(before.play('d1', 'd3')).toBe(false) // the queen can't jump over a pawn

    expect(game.getState()).toBe(before)
  })

  it('refuses a move that leaves your own king in check', () => {
    // The bishop on e2 shields the king from the rook on e4
    const game = createGame('4k3/8/8/8/4r3/8/4B3/4K3 w - - 0 1')

    expect(game.getState().play('e2', 'd3')).toBe(false)
  })
})

describe('castling', () => {
  const bothSides = 'r3k2r/8/8/8/8/8/8/R3K2R'

  it.each([
    { name: 'White, kingside', fen: `${bothSides} w KQkq - 0 1`, move: 'e1g1', san: 'O-O', rookFrom: 'h1', rookTo: 'f1' },
    { name: 'White, queenside', fen: `${bothSides} w KQkq - 0 1`, move: 'e1c1', san: 'O-O-O', rookFrom: 'a1', rookTo: 'd1' },
    { name: 'Black, kingside', fen: `${bothSides} b KQkq - 0 1`, move: 'e8g8', san: 'O-O', rookFrom: 'h8', rookTo: 'f8' },
    { name: 'Black, queenside', fen: `${bothSides} b KQkq - 0 1`, move: 'e8c8', san: 'O-O-O', rookFrom: 'a8', rookTo: 'd8' },
  ])('moves the king and the rook together: $name', ({ fen, move, san, rookFrom, rookTo }) => {
    const game = createGame(fen)
    play(game, move)

    expect(lastEvent(game)).toMatchObject({ san, piece: 'k', castle: { rookFrom, rookTo } })
    const color = lastEvent(game).color
    expect(pieceOn(game, move.slice(2) as Square)).toBe(`${color}k`)
    expect(pieceOn(game, rookTo as Square)).toBe(`${color}r`)
    expect(pieceOn(game, rookFrom as Square)).toBeUndefined()
  })

  it('is refused when the king would cross an attacked square', () => {
    // The rook on f4 attacks f1, which the king would cross to reach g1
    const game = createGame('4k3/8/8/8/5r2/8/8/R3K2R w KQ - 0 1')

    expect(game.getState().play('e1', 'g1')).toBe(false)
    expect(game.getState().play('e1', 'c1')).toBe(true)
  })
})

describe('en passant', () => {
  it('lets White take a pawn that just ran past', () => {
    const game = createGame()
    play(game, 'e2e4 a7a6 e4e5 d7d5 e5d6')

    expect(lastEvent(game).captured).toEqual({ piece: 'p', square: 'd5' })
    expect(pieceOn(game, 'd6')).toBe('wp')
    expect(pieceOn(game, 'd5')).toBeUndefined()
  })

  it('lets Black take a pawn that just ran past', () => {
    const game = createGame()
    play(game, 'a2a3 d7d5 a3a4 d5d4 e2e4 d4e3')

    expect(lastEvent(game).captured).toEqual({ piece: 'p', square: 'e4' })
    expect(pieceOn(game, 'e3')).toBe('bp')
    expect(pieceOn(game, 'e4')).toBeUndefined()
  })

  it('is only allowed straight away', () => {
    const game = createGame()
    play(game, 'e2e4 a7a6 e4e5 d7d5 h2h3 h7h6')

    expect(game.getState().play('e5', 'd6')).toBe(false)
  })
})

describe('promotion', () => {
  const almostThere = '8/P6k/8/8/8/8/8/K7 w - - 0 1'

  it('turns a pawn into a queen unless another piece is chosen', () => {
    const queen = createGame(almostThere)
    play(queen, 'a7a8')
    expect(lastEvent(queen)).toMatchObject({ piece: 'p', promotion: 'q' })
    expect(pieceOn(queen, 'a8')).toBe('wq')

    const knight = createGame(almostThere)
    play(knight, 'a7a8n')
    expect(lastEvent(knight)).toMatchObject({ piece: 'p', promotion: 'n' })
    expect(pieceOn(knight, 'a8')).toBe('wn')
  })

  it('works together with a capture', () => {
    const game = createGame('1n5k/P7/8/8/8/8/8/K7 w - - 0 1')
    play(game, 'a7b8')

    expect(lastEvent(game)).toMatchObject({
      san: 'axb8=Q+',
      captured: { piece: 'n', square: 'b8' },
      promotion: 'q',
      outcome: 'check',
    })
  })
})

describe('how a game ends', () => {
  it('says when a king is in check', () => {
    const game = createGame()
    play(game, 'e2e4 f7f5 d1h5')

    expect(game.getState().inCheck).toBe(true)
    expect(game.getState().result).toBeNull()
    expect(lastEvent(game).outcome).toBe('check')
  })

  it('ends with checkmate, and no more moves are allowed', () => {
    const game = createGame()
    play(game, 'f2f3 e7e5 g2g4 d8h4')

    expect(game.getState().result).toEqual({ winner: 'b', reason: 'checkmate' })
    expect(lastEvent(game)).toMatchObject({ san: 'Qh4#', outcome: 'checkmate' })
    expect(game.getState().play('a2', 'a3')).toBe(false)
  })

  it('is a draw by stalemate', () => {
    const game = createGame()
    // Sam Loyd's ten-move stalemate
    play(
      game,
      'e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 ' +
        'c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6',
    )

    expect(game.getState().result).toEqual({ winner: null, reason: 'stalemate' })
    expect(lastEvent(game).outcome).toBe('stalemate')
  })

  it('is a draw when the same position comes up three times', () => {
    const game = createGame()
    const backAndForth = 'g1f3 g8f6 f3g1 f6g8'

    play(game, backAndForth) // the starting position for the second time
    expect(game.getState().result).toBeNull()

    play(game, backAndForth) // and the third
    expect(game.getState().result).toEqual({ winner: null, reason: 'repetition' })
    expect(lastEvent(game).outcome).toBe('draw')
  })

  it('is a draw after 50 moves each without a capture or a pawn move', () => {
    // 99 half-moves have passed already
    const game = createGame('6k1/8/8/8/8/8/8/K6R w - - 99 80')
    play(game, 'h1h2')

    expect(game.getState().result).toEqual({ winner: null, reason: 'fifty-moves' })
    expect(lastEvent(game).outcome).toBe('draw')
  })

  it('is a draw when neither side has enough pieces left to win', () => {
    const game = createGame('7k/8/8/8/8/8/1p6/K7 w - - 0 1')
    play(game, 'a1b2')

    expect(game.getState().result).toEqual({ winner: null, reason: 'too-few-pieces' })
    expect(lastEvent(game).outcome).toBe('draw')
  })
})

describe('tapping the board', () => {
  it('picks up your own piece, puts it back, or switches to another', () => {
    const game = createGame()
    const { tap } = game.getState()

    tap('e2')
    expect(game.getState().selected).toBe('e2')
    tap('g1')
    expect(game.getState().selected).toBe('g1')
    tap('g1')
    expect(game.getState().selected).toBeNull()
  })

  it('moves the piece you picked up, then passes the turn', () => {
    const game = createGame()
    const { tap } = game.getState()

    tap('e2')
    tap('e4')
    expect(lastEvent(game).san).toBe('e4')
    expect(game.getState()).toMatchObject({ selected: null, turn: 'b' })
  })

  it('puts the piece back when the square is not allowed', () => {
    const game = createGame()
    const { tap } = game.getState()

    tap('e2')
    tap('e5')
    expect(game.getState()).toMatchObject({ selected: null, turn: 'w', events: [] })
  })

  it("ignores empty squares and the other player's pieces", () => {
    const game = createGame()
    const before = game.getState()

    before.tap('e4')
    before.tap('e7')
    expect(game.getState()).toBe(before)
  })

  it('does nothing once the game is over', () => {
    const game = createGame()
    play(game, 'f2f3 e7e5 g2g4 d8h4')

    game.getState().tap('a2')
    expect(game.getState().selected).toBeNull()
  })
})
