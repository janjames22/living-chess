import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { readMove, toMoveEvent, type MoveEvent, type Outcome } from './moveEvent'

/** A piece and the square it stands on. */
export interface PlacedPiece {
  square: Square
  type: PieceSymbol
  color: Color
}

export type Result =
  | { winner: Color; reason: 'checkmate' | 'resignation' | 'timeout' }
  | {
      winner: null
      reason:
        | 'stalemate'
        | 'repetition'
        | 'fifty-moves'
        | 'too-few-pieces'
        | 'agreement'
        | 'timeout'
        | 'cancelled'
    }

/** The position after the last move, as chess.js sees it. */
interface Position {
  pieces: PlacedPiece[]
  turn: Color
  inCheck: boolean
  result: Result | null
}

/** A square the picked-up piece may move to. */
export interface Target {
  square: Square
  /** The move takes a piece. With en passant, that piece stands on another square. */
  captures: boolean
  /** The move takes a pawn to the last row, so the player must choose a new piece. */
  promotes: boolean
}

/** What the player on this phone is doing between moves. */
interface Hand {
  /** The square of the piece picked up, if any. */
  selected: Square | null
  /** Where that piece may go. */
  targets: Target[]
  /** A pawn move that waits for the player to choose the new piece. */
  promoting: { from: Square; to: Square } | null
}

export interface GameState extends Position, Hand {
  /** Every move so far, in order. The board acts out the ones it has not shown. */
  events: MoveEvent[]
  /** The side that taps on this phone move. The bot or an online rival has the other seat. */
  taps: Color | 'both' | 'nobody'
  giveTaps(taps: Color | 'both' | 'nobody'): void
  /**
   * Makes a move if chess.js allows it. Every move goes through here, from
   * this phone, the bot or an online rival. A pawn that reaches the last row
   * needs `promotion`; without it the move is refused.
   */
  play(from: Square, to: Square, promotion?: PieceSymbol): boolean
  /** A tap on a square: picks a piece up, puts it down, or moves it there. Only on your own turn. */
  tap(square: Square): void
  /** Makes the waiting pawn move, with the piece the player chose. */
  promote(piece: PieceSymbol): void
  /** Puts the picked-up piece back, and forgets a waiting pawn move. */
  putDown(): void
  /** Takes back the last move, even one that ended the game. */
  undo(): void
  /** Starts again from the first position. */
  restart(): void
  /** Jumps to a game with these moves, up to the first one that chess.js refuses. */
  load(moves: string[]): void
  /** Ends the game without a move: a player gives up, runs out of time, or both agree to a draw. */
  end(result: Result): void
}

export type Game = StoreApi<GameState>

const EMPTY_HAND: Hand = { selected: null, targets: [], promoting: null }

/**
 * One game. At first, taps on this phone move both sides.
 *
 * `startFen` is for tests and custom positions. Never use it to restore a
 * saved game: a FEN forgets earlier moves, so repetition draws would be missed.
 */
export function createGame(startFen?: string): Game {
  let chess = new Chess(startFen)

  return createStore<GameState>()((set, get) => ({
    ...readPosition(chess),
    ...EMPTY_HAND,
    events: [],
    taps: 'both',

    giveTaps(taps) {
      set({ ...EMPTY_HAND, taps })
    },

    play(from, to, promotion) {
      if (get().result) return false

      let move: Move
      try {
        move = chess.move({ from, to, promotion })
      } catch {
        return false // chess.js throws when the move is not allowed
      }

      const position = readPosition(chess)
      const event = toMoveEvent(move, outcomeOf(position))
      set({ ...position, ...EMPTY_HAND, events: [...get().events, event] })
      return true
    },

    tap(square) {
      const { pieces, turn, taps, selected, targets, result, play, putDown } = get()
      if (result || (taps !== 'both' && taps !== turn)) return

      const piece = pieces.find((p) => p.square === square)
      if (piece?.color === turn && square !== selected) {
        // Pick it up, or switch to another of your pieces
        set({ selected: square, targets: readTargets(chess, square), promoting: null })
        return
      }
      if (!selected) return

      const target = targets.find((t) => t.square === square)
      if (target?.promotes) {
        set({ promoting: { from: selected, to: square } })
      } else if (!target || !play(selected, square)) {
        putDown() // the piece's own square, or one it may not move to
      }
    },

    promote(piece) {
      const { promoting, play } = get()
      if (promoting) play(promoting.from, promoting.to, piece)
    },

    putDown() {
      set(EMPTY_HAND)
    },

    undo() {
      if (!chess.undo()) return // there is no move to take back
      set({ ...readPosition(chess), ...EMPTY_HAND, events: get().events.slice(0, -1) })
    },

    restart() {
      chess = new Chess(startFen)
      set({ ...readPosition(chess), ...EMPTY_HAND, events: [] })
    },

    load(moves) {
      chess = new Chess(startFen)
      const events: MoveEvent[] = []
      for (const text of moves) {
        if (readResult(chess)) break
        try {
          const move = chess.move(readMove(text))
          events.push(toMoveEvent(move, outcomeOf(readPosition(chess))))
        } catch {
          break
        }
      }
      set({ ...readPosition(chess), ...EMPTY_HAND, events })
    },

    end(result) {
      if (!get().result) set({ ...EMPTY_HAND, result })
    },
  }))
}

function readPosition(chess: Chess): Position {
  return {
    pieces: chess.board().flat().filter((piece) => piece !== null),
    turn: chess.turn(),
    inCheck: chess.inCheck(),
    result: readResult(chess),
  }
}

/** The squares chess.js lets the piece on `square` move to, each one once. */
function readTargets(chess: Chess, square: Square): Target[] {
  const targets = new Map<Square, Target>()
  // A promotion is listed four times, once for each new piece
  for (const move of chess.moves({ square, verbose: true })) {
    targets.set(move.to, {
      square: move.to,
      captures: move.captured !== undefined,
      promotes: move.isPromotion(),
    })
  }
  return [...targets.values()]
}

function readResult(chess: Chess): Result | null {
  if (chess.isCheckmate()) {
    return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' }
  }
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' }
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'too-few-pieces' }
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'repetition' }
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty-moves' }
  return null
}

function outcomeOf({ inCheck, result }: Position): Outcome {
  if (!result) return inCheck ? 'check' : 'none'
  return result.reason === 'checkmate' || result.reason === 'stalemate' ? result.reason : 'draw'
}
