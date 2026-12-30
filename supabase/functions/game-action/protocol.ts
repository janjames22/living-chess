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

/** One row of the table `games`, without the clocks. */
export interface GameRow {
  id: string
  code: string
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
  created_at: string
  updated_at: string
}

export type Action =
  | { type: 'create'; color: Side }
  | { type: 'join'; code: string }
  /** `ply` is how many moves came before this one. */
  | { type: 'move'; id: string; ply: number; move: string }
  | { type: 'resign' | 'offer-draw' | 'accept-draw' | 'cancel'; id: string }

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

/** Letters and digits that nobody mixes up: no 0 and O, no 1, I and L. */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6

/** Reads a code as people type it: small letters, spaces, dashes. */
export function readCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '')
  const fits = code.length === CODE_LENGTH && [...code].every((c) => CODE_LETTERS.includes(c))
  return fits ? code : null
}
