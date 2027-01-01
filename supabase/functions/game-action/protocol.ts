// What the app and the server say to each other. The app imports this file too.

export type Side = 'w' | 'b'

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'repetition'
  | 'fifty-moves'
  | 'too-few-pieces'
  | 'resignation'
  | 'agreement'
  | 'cancelled'
  | 'timeout'

/** The clocks to choose from: the time each player starts with, and what every move adds. */
export const CLOCKS = {
  '5+3': { initial_ms: 5 * 60_000, increment_ms: 3_000 },
  '10+5': { initial_ms: 10 * 60_000, increment_ms: 5_000 },
  '15+10': { initial_ms: 15 * 60_000, increment_ms: 10_000 },
} as const

/** The clock of every quick match, so that all who wait can be paired. */
export const QUICK_CLOCK = '10+5'

export type ClockName = keyof typeof CLOCKS

/** One row of the table `games`. */
export interface GameRow {
  id: string
  code: string
  /** A game between strangers, who were paired by the server. */
  quick: boolean
  white_id: string | null
  black_id: string | null
  status: 'waiting' | 'active' | 'finished'
  result: Side | 'draw' | null
  end_reason: EndReason | null
  /** Every move in order, like "e2e4". */
  moves: string[]
  fen: string
  ply: number
  draw_offered_by: Side | null
  /** The clocks. All empty in a game without them. */
  initial_ms: number | null
  increment_ms: number | null
  /** The time each side had left at `turn_started_at`, when the side to move began to use its own. */
  white_ms: number | null
  black_ms: number | null
  /** Empty while the clocks stand still: before and after the game. */
  turn_started_at: string | null
  created_at: string
  updated_at: string
  /** The server's time when it sent this. */
  server_now: string
}

export type Action =
  | { type: 'create'; color: Side; clock?: ClockName }
  | { type: 'join'; code: string }
  /** Looks for a stranger. The app repeats it while it waits, which keeps its place. */
  | { type: 'quick' }
  /** `ply` is how many moves came before this one. */
  | { type: 'move'; id: string; ply: number; move: string }
  /** `claim-timeout` asks the server to look whether a player's time is up. */
  | { type: 'claim-timeout' | 'resign' | 'offer-draw' | 'accept-draw'; id: string }
  /** Closes an empty room, or a quick match in which not both have moved. */
  | { type: 'cancel'; id: string }

/** Asks the server to delete whoever sends it. It answers with nothing but `{ deleted: true }`. */
export const DELETE_ME = { type: 'delete-me' } as const

/** Why the server said no. */
export type Refusal =
  | 'bad-request'
  | 'not-found'
  | 'full'
  | 'not-active'
  | 'not-your-turn'
  | 'stale'
  | 'illegal'
  | 'no-offer'
  | 'busy'

/** What to ask the database for. `server_now` is a function there, not a column. */
export const COLUMNS =
  'id, code, quick, white_id, black_id, status, result, end_reason, moves, fen, ply, draw_offered_by, ' +
  'initial_ms, increment_ms, white_ms, black_ms, turn_started_at, created_at, updated_at, server_now'

/** Letters and digits that nobody mixes up: no 0 and O, no 1, I and L. */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6

/** Reads a code as people type it: small letters, spaces, dashes. */
export function readCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '')
  const fits = code.length === CODE_LENGTH && [...code].every((c) => CODE_LETTERS.includes(c))
  return fits ? code : null
}
