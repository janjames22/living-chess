import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { Game as Engine } from 'js-chess-engine'
import type { Level } from '../core/match'
import { readMove } from '../core/moveEvent'

/** What the bot needs to know. The whole game, because a position alone forgets repetitions. */
export interface Question {
  /** Every move so far, like "e2e4". */
  moves: string[]
  level: Level
  /** Where the game started, if not from the usual position. For tests. */
  startFen?: string
}

export interface BotMove {
  from: Square
  to: Square
  promotion?: PieceSymbol
}

interface Candidate extends BotMove {
  score: number
  /** The position after the move. */
  fen: string
  mates: boolean
  draws: boolean
}

/** The longest the bot looks for a move. A slow phone looks less deep instead of taking longer. */
export const THINK_MS = 4000
const GROWTH = 7 // looking one step deeper takes 4 to 7 times as long

const VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const WINNING = 3 // points of material ahead
const REPEAT_PENALTY = 200
const BLUNDER = 150 // a third of a rook, in the engine's points

/** Picks the bot's move. It looks with js-chess-engine, and chess.js says what is legal. */
export function chooseMove(
  { moves, level, startFen }: Question,
  now: () => number = () => performance.now(),
): BotMove {
  const chess = new Chess(startFen)
  const seen = new Map<string, number>([[positionOf(chess.fen()), 1]])
  for (const code of moves) {
    chess.move(readMove(code))
    const position = positionOf(chess.fen())
    seen.set(position, (seen.get(position) ?? 0) + 1)
  }

  const candidates = toCandidates(chess, look(chess.fen(), level, now))
  const best = candidates[0]
  if (!best) {
    // The engine had nothing to say. Any legal move keeps the game going
    const { from, to, promotion } = chess.moves({ verbose: true })[0]
    return { from, to, promotion }
  }
  if (leadOf(chess, chess.turn()) < WINNING) return best

  return finishOff(chess, candidates, seen, level) ?? best
}

type Scores = { from: Square; to: Square; score: number }[]

/**
 * Asks the engine for a score for every move, the best one first.
 *
 * The strong levels look one step deeper at a time, and stop when the next step
 * would take too long. The engine remembers its work, so this costs little.
 */
function look(fen: string, level: Level, now: () => number): Scores {
  const engine = new Engine(fen)
  const ask = (base?: number): Scores => {
    const { move: picked, analysis = [] } = engine.ai({
      level,
      play: false,
      analysis: true,
      ...(base && { depth: { base } }),
    })
    // On the first move the engine picks among several good ones, so not every game is the same
    const isPicked = ({ move }: (typeof analysis)[number]) =>
      Object.entries(move).join() === Object.entries(picked).join()
    const sorted = [...analysis.filter(isPicked), ...analysis.filter((move) => !isPicked(move))]
    return sorted.map(({ move, score }) => {
      const [[from, to]] = Object.entries(move)
      return { from: from.toLowerCase() as Square, to: to.toLowerCase() as Square, score }
    })
  }
  if (level < 4) return ask()

  const start = now()
  const deepest = level - 1 // the engine's own setting for levels 4 and 5
  let scores: Scores = []
  for (let base = 2; base <= deepest; base++) {
    const before = now()
    scores = ask(base)
    const took = now() - before
    if (now() - start + took * GROWTH > THINK_MS) break
  }
  return scores
}

/** Keeps the moves that chess.js allows, and looks at what each one leads to. */
function toCandidates(chess: Chess, scores: Scores): Candidate[] {
  const candidates: Candidate[] = []
  for (const { from, to, score } of scores) {
    let promotion: PieceSymbol | undefined
    try {
      // The engine only thinks about queens. chess.js ignores this for other moves
      promotion = chess.move({ from, to, promotion: 'q' }).promotion
    } catch {
      continue
    }
    const [fen, mates, draws] = [chess.fen(), chess.isCheckmate(), chess.isDraw()]
    chess.undo()
    candidates.push({ from, to, promotion, score, fen, mates, draws })
  }
  return candidates
}

/**
 * Wins a won game. On its own, the engine often repeats moves until it's a draw.
 *
 * It gives mate if it can, never makes a draw, stays away from positions that
 * were there before, and drives a lonely king to the edge of the board.
 */
function finishOff(
  chess: Chess,
  candidates: Candidate[],
  seen: Map<string, number>,
  level: Level,
): Candidate | undefined {
  const mate = candidates.find(({ mates }) => mates)
  if (mate) return mate

  const me = chess.turn()
  const rivals = chess.board().flat().filter((piece) => piece && piece.color !== me)
  const ranked = candidates
    .filter(({ draws }) => !draws)
    .map((move) => {
      const repeats = seen.get(positionOf(move.fen)) ?? 0
      const chase = rivals.length === 1 ? corner(move.fen, me) : 0
      return { move, worth: move.score - repeats * REPEAT_PENALTY + chase }
    })
    .sort((a, b) => b.worth - a.worth)

  // Only the engine's best score is exact. The others are "no better than this", so a
  // move that wins on extra points alone gets a second look before the bot trusts it
  for (const { move } of ranked) {
    if (move === candidates[0] || !isBlunder(move, level)) return move
  }
  return ranked[0]?.move
}

/** How well a move pens in a king who is all alone, once he has made his best reply. */
function corner(fen: string, me: Color): number {
  const chess = new Chess(fen)
  const [king] = chess.findPiece({ type: 'k', color: me })
  const replies = chess.moves({ verbose: true }).map(({ to, captured }) => {
    if (captured) return -1000 // he takes the last pieces that could give mate
    return 40 * fromCentre(to) - 15 * kingSteps(to, king)
  })
  return Math.min(...replies)
}

function isBlunder({ fen, score }: Candidate, level: Level): boolean {
  const { bestScore = 0 } = new Engine(fen).ai({
    level,
    play: false,
    analysis: true,
    randomness: 0,
    depth: { base: 2 },
  })
  return -bestScore < score - BLUNDER // the engine counts from the side to move
}

/** Points of material ahead of the rival. */
function leadOf(chess: Chess, me: Color): number {
  let lead = 0
  for (const piece of chess.board().flat()) {
    if (piece) lead += piece.color === me ? VALUES[piece.type] : -VALUES[piece.type]
  }
  return lead
}

/** What counts when positions are compared: the pieces, the turn, castling and en passant. */
function positionOf(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ')
}

function place(square: Square): { file: number; rank: number } {
  return { file: square.charCodeAt(0) - 96, rank: Number(square[1]) }
}

function fromCentre(square: Square): number {
  const { file, rank } = place(square)
  return Math.max(Math.abs(file - 4.5), Math.abs(rank - 4.5))
}

function kingSteps(a: Square, b: Square): number {
  const [from, to] = [place(a), place(b)]
  return Math.max(Math.abs(from.file - to.file), Math.abs(from.rank - to.rank))
}
