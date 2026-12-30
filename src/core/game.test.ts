import type { PieceSymbol, Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { createGame, type Game } from './game'
import { stepBetween } from './moveEvent'

// Plays moves written like "e2e4", or "a7a8n" to turn the pawn into a knight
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

// Picks a piece up and lists where it may go. "x" marks a capture and "=" a promotion
function targetsOf(game: Game, square: Square): string {
  game.getState().tap(square)
  return game
    .getState()
    .targets.map((t) => (t.captures ? 'x' : '') + t.square + (t.promotes ? '=' : ''))
    .sort()
    .join(' ')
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

  it.each(['q', 'r', 'b', 'n'] as const)('turns a pawn into the chosen piece: %s', (piece) => {
    const game = createGame(almostThere)
    play(game, `a7a8${piece}`)

    expect(lastEvent(game)).toMatchObject({ piece: 'p', promotion: piece })
    expect(pieceOn(game, 'a8')).toBe(`w${piece}`)
  })

  it('is refused without a choice, or with a piece the rules forbid', () => {
    const game = createGame(almostThere)

    expect(game.getState().play('a7', 'a8')).toBe(false)
    expect(game.getState().play('a7', 'a8', 'k')).toBe(false)
    expect(game.getState().play('a7', 'a8', 'p')).toBe(false)
  })

  it('works together with a capture', () => {
    const game = createGame('1n5k/P7/8/8/8/8/8/K7 w - - 0 1')
    play(game, 'a7b8q')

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

describe('legal squares', () => {
  it('lists where the picked-up piece may go, and forgets them when it is put down', () => {
    const game = createGame()

    expect(targetsOf(game, 'e2')).toBe('e3 e4')
    expect(targetsOf(game, 'b1')).toBe('a3 c3')
    expect(targetsOf(game, 'a1')).toBe('') // a rook shut in by its own side

    game.getState().tap('b1')
    game.getState().putDown()
    expect(game.getState()).toMatchObject({ selected: null, targets: [] })
  })

  it('forgets them when a move is made', () => {
    const game = createGame()
    game.getState().tap('e2')
    game.getState().tap('e4')

    expect(game.getState().targets).toEqual([])
  })

  it('marks the squares where a piece is taken, also with en passant', () => {
    const game = createGame()
    play(game, 'e2e4 a7a6 e4e5 d7d5')
    expect(targetsOf(game, 'e5')).toBe('e6 xd6')

    play(game, 'e5d6 e8d7')
    expect(targetsOf(game, 'd6')).toBe('xc7 xe7')
  })

  it('includes castling', () => {
    const game = createGame('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1')

    expect(targetsOf(game, 'e1')).toBe('c1 d1 f1 g1')
  })

  it('leaves out moves that would leave your own king in check', () => {
    // The bishop on e2 shields the king from the rook on e4
    const pinned = createGame('4k3/8/8/8/4r3/8/4B3/4K3 w - - 0 1')
    expect(targetsOf(pinned, 'e2')).toBe('')

    // In check from h4, White can only put something in between
    const inCheck = createGame()
    play(inCheck, 'f2f3 e7e5 b1c3 d8h4')
    expect(targetsOf(inCheck, 'g2')).toBe('g3')
    expect(targetsOf(inCheck, 'c3')).toBe('')
  })

  it('lists the last row once, although a pawn can become four pieces there', () => {
    const game = createGame('1n5k/P7/8/8/8/8/8/K7 w - - 0 1')

    expect(targetsOf(game, 'a7')).toBe('a8= xb8=')
  })
})

describe('choosing a new piece', () => {
  const almostThere = '1n5k/P7/8/8/8/8/8/K7 w - - 0 1'

  it('waits for the choice before anything moves', () => {
    const game = createGame(almostThere)
    game.getState().tap('a7')
    game.getState().tap('b8')

    expect(game.getState()).toMatchObject({
      promoting: { from: 'a7', to: 'b8' },
      selected: 'a7',
      turn: 'w',
      events: [],
    })
    expect(pieceOn(game, 'a7')).toBe('wp')

    game.getState().promote('r')
    expect(lastEvent(game)).toMatchObject({ san: 'axb8=R+', promotion: 'r' })
    expect(game.getState()).toMatchObject({ promoting: null, selected: null, targets: [], turn: 'b' })
  })

  it('can be called off, which puts the pawn back', () => {
    const game = createGame(almostThere)
    game.getState().tap('a7')
    game.getState().tap('a8')
    game.getState().putDown()

    expect(game.getState()).toMatchObject({ promoting: null, selected: null, turn: 'w', events: [] })
    game.getState().promote('q') // too late: nothing is waiting any more
    expect(game.getState().events).toEqual([])
  })
})

describe('undo', () => {
  // The state without its functions, to compare two moments of a game
  const snapshot = (game: Game) => JSON.parse(JSON.stringify(game.getState()))

  it('does nothing when no move has been made', () => {
    const game = createGame()
    const before = game.getState()

    before.undo()
    expect(game.getState()).toBe(before)
  })

  it('goes back one move at a time, through every kind of move', () => {
    const game = createGame()
    // En passant, a promotion on a capture, castling by both sides, and checks
    const moves =
      'a2a4 e7e5 a4a5 b7b5 a5b6 g8f6 b6b7 f8c5 b7a8n e8g8 g1f3 d7d6 e2e3 f6g4 ' +
      'f1d3 a7a5 e1g1 a5a4 d3h7 g8h8 h7g6 d8h4 f3h4 g4f6 d1h5 f6h5 g6h5 f7f5 h4g6'
    const history = [snapshot(game)]
    for (const move of moves.split(' ')) {
      play(game, move)
      history.push(snapshot(game))
    }

    while (history.length > 0) {
      expect(snapshot(game)).toEqual(history.pop())
      game.getState().undo()
    }
  })

  it('takes back a checkmate, and the game goes on', () => {
    const game = createGame()
    play(game, 'f2f3 e7e5 g2g4 d8h4')
    game.getState().undo()

    expect(game.getState()).toMatchObject({ result: null, turn: 'b', inCheck: false })
    play(game, 'd8e7')
    expect(lastEvent(game).san).toBe('Qe7')
  })

  it('counts repeated positions correctly afterwards', () => {
    const game = createGame()
    const backAndForth = 'g1f3 g8f6 f3g1 f6g8'
    play(game, `${backAndForth} ${backAndForth}`)
    expect(game.getState().result?.reason).toBe('repetition')

    // Taking the last move back and playing it again is still the third time, not the fourth
    game.getState().undo()
    expect(game.getState().result).toBeNull()
    play(game, 'f6g8')
    expect(game.getState().result?.reason).toBe('repetition')

    // Back to the second time: the draw needs the whole dance again
    for (let i = 0; i < 4; i++) game.getState().undo()
    expect(game.getState().result).toBeNull()
    play(game, 'g1f3 g8f6 f3g1')
    expect(game.getState().result).toBeNull()
    play(game, 'f6g8')
    expect(game.getState().result?.reason).toBe('repetition')
  })

  it('also puts down a piece that was picked up', () => {
    const game = createGame()
    play(game, 'e2e4')
    game.getState().tap('e7')
    game.getState().undo()

    expect(game.getState()).toMatchObject({ selected: null, targets: [], turn: 'w' })
  })
})

describe('a new game', () => {
  it('puts every piece back and starts with White', () => {
    const game = createGame()
    const start = game.getState()
    play(game, 'f2f3 e7e5 g2g4 d8h4')
    game.getState().restart()

    expect(game.getState()).toEqual(start)
    play(game, 'e2e4')
  })

  it('forgets the positions of the last game', () => {
    const game = createGame()
    const backAndForth = 'g1f3 g8f6 f3g1 f6g8'
    play(game, backAndForth) // the starting position for the second time
    game.getState().restart()
    play(game, backAndForth) // only the second time in this game

    expect(game.getState().result).toBeNull()
  })
})

describe('a loaded game', () => {
  it('has all its moves, and stops at one that chess.js refuses', () => {
    const game = createGame()
    game.getState().load(['e2e4', 'e7e5', 'e4e5', 'a7a6'])
    expect(game.getState().events.map(({ san }) => san)).toEqual(['e4', 'e5'])
    expect(game.getState()).toMatchObject({ turn: 'w', result: null })
  })

  it('is a jump for the board, also when it is one move longer', () => {
    const game = createGame()
    game.getState().play('e2', 'e4')
    const before = game.getState().events
    game.getState().play('e7', 'e5')
    const after = game.getState().events
    expect([stepBetween(before, after), stepBetween(after, before)]).toEqual([1, -1])

    game.getState().load(['d2d4', 'd7d5'])
    expect(stepBetween(before, game.getState().events)).toBe(0)
  })

  it('can end without a move, once', () => {
    const game = createGame()
    game.getState().end({ winner: 'b', reason: 'resignation' })
    game.getState().end({ winner: null, reason: 'agreement' })
    expect(game.getState().result).toEqual({ winner: 'b', reason: 'resignation' })
    expect(game.getState().play('e2', 'e4')).toBe(false)
    game.getState().restart()
    expect(game.getState().result).toBeNull()
  })
})
