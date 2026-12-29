import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { toMoveEvent, type MoveEvent, type Outcome } from './moveEvent'

/** A piece and the square it stands on. */
export interface PlacedPiece {
  square: Square
  type: PieceSymbol
  color: Color
}

export type Result =
  | { winner: Color; reason: 'checkmate' }
  | { winner: null; reason: 'stalemate' | 'repetition' | 'fifty-moves' | 'too-few-pieces' }

/** The position after the last move, as chess.js sees it. */
interface Position {
  pieces: PlacedPiece[]
  turn: Color
  inCheck: boolean
  result: Result | null
}

export interface GameState extends Position {
  /** Every move so far, in order. The board acts out the ones it has not shown. */
  events: MoveEvent[]
  /** The square of the piece picked up on this phone, if any. */
  selected: Square | null
  /**
   * Makes a move if chess.js allows it. Every move goes through here, from
   * this phone, the bot or an online rival. Until the promotion picker
   * arrives, a pawn always becomes a queen.
   */
  play(from: Square, to: Square, promotion?: PieceSymbol): boolean
  /** A tap on a square: picks a piece up, puts it down, or moves it there. */
  tap(square: Square): void
}

export type Game = StoreApi<GameState>

/**
 * One game for two people taking turns.
 *
 * `startFen` is for tests and custom positions. Never use it to restore a
 * saved game: a FEN forgets earlier moves, so repetition draws would be missed.
 */
export function createGame(startFen?: string): Game {
  const chess = new Chess(startFen)

  return createStore<GameState>()((set, get) => ({
    ...readPosition(chess),
    events: [],
    selected: null,

    play(from, to, promotion = 'q') {
      if (get().result) return false

      let move: Move
      try {
        move = chess.move({ from, to, promotion })
      } catch {
        return false // chess.js throws when the move is not allowed
      }

      const position = readPosition(chess)
      const event = toMoveEvent(move, outcomeOf(position))
      set({ ...position, events: [...get().events, event], selected: null })
      return true
    },

    tap(square) {
      const { pieces, turn, selected, result, play } = get()
      if (result) return

      const piece = pieces.find((p) => p.square === square)
      if (piece?.color === turn) {
        // Pick it up, put it back, or switch to another of your pieces
        set({ selected: square === selected ? null : square })
      } else if (selected && !play(selected, square)) {
        // Not a legal square, so the piece goes back down
        set({ selected: null })
      }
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
