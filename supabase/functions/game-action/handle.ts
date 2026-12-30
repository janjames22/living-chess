import { Chess, type Move } from 'chess.js'
import {
  CLOCKS,
  CODE_LENGTH,
  CODE_LETTERS,
  readCode,
  type Action,
  type ClockName,
  type EndReason,
  type GameRow,
  type Refusal,
  type Side,
} from './protocol.ts'

const ROOM_MS = 24 * 60 * 60 * 1000 // a room that nobody joins closes after a day
const TRIES = 4
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const MOVE = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/

type Patch = Partial<GameRow>

/** Where the games are kept: the database, or a list in the tests. */
export interface Store {
  byId(id: string): Promise<GameRow | null>
  byCode(code: string): Promise<GameRow | null>
  /** Null if another game has this code. */
  insert(game: Patch): Promise<GameRow | null>
  /** Changes the game only if its ply and status are still those of `seen`. Null if they are not. */
  update(seen: GameRow, patch: Patch): Promise<GameRow | null>
  /** Closes the rooms where this player is still waiting. */
  closeRooms(player: string): Promise<void>
}

export class Refused extends Error {
  readonly reason: Refusal

  constructor(reason: Refusal) {
    super(reason)
    this.reason = reason
  }
}

/** Does what a player asks, if the rules allow it. Everything online goes through here. */
export async function handle(
  store: Store,
  player: string,
  request: unknown,
  now: () => number = Date.now,
): Promise<GameRow> {
  const action = readAction(request)
  if (action.type === 'create') return create(store, player, action.color, action.clock)

  // If the game changes between reading and saving, look again
  for (let i = 0; i < TRIES; i++) {
    const game =
      action.type === 'join' ? await store.byCode(action.code) : await store.byId(action.id)
    if (!game) throw new Refused('not-found')

    const patch =
      action.type === 'join' ? join(game, player, now()) : change(game, player, action, now())
    if (!patch) return game // nothing left to do

    const saved = await store.update(game, { ...patch, updated_at: new Date(now()).toISOString() })
    if (saved) return saved
  }
  throw new Refused('busy')
}

async function create(
  store: Store,
  player: string,
  color: Side,
  clock?: ClockName,
): Promise<GameRow> {
  await store.closeRooms(player)
  for (let i = 0; i < TRIES; i++) {
    const game = await store.insert({
      code: newCode(),
      [color === 'w' ? 'white_id' : 'black_id']: player,
      fen: new Chess().fen(),
      ...(clock && CLOCKS[clock]),
    })
    if (game) return game
  }
  throw new Refused('busy')
}

function join(game: GameRow, player: string, now: number): Patch | null {
  if (sideOf(game, player)) return null // opened the link again
  if (game.status === 'active') throw new Refused('full')
  if (game.status === 'finished' || now - Date.parse(game.created_at) > ROOM_MS) {
    throw new Refused('not-found')
  }
  return {
    status: 'active',
    [game.white_id ? 'black_id' : 'white_id']: player,
    // White's time starts to run
    ...(game.initial_ms !== null && {
      white_ms: game.initial_ms,
      black_ms: game.initial_ms,
      turn_started_at: new Date(now).toISOString(),
    }),
  }
}

function change(
  game: GameRow,
  player: string,
  action: Exclude<Action, { type: 'create' | 'join' }>,
  now: number,
): Patch | null {
  const side = sideOf(game, player)
  if (!side) throw new Refused('not-found') // a stranger does not even learn that it exists

  if (action.type === 'cancel') {
    if (game.status !== 'waiting') throw new Refused('not-active')
    return { status: 'finished', end_reason: 'cancelled' }
  }
  if (game.status !== 'active') throw new Refused('not-active')

  const left = timeLeft(game, now)
  if (left === null) return decide(game, side, action)

  // Then the game is over, whatever the player asked for
  const patch = left > 0 ? decide(game, side, action) : outOfTime(game)
  const clock = turnOf(game) === 'w' ? 'white_ms' : 'black_ms'
  if (patch?.status === 'finished') {
    return { ...patch, [clock]: Math.max(left, 0), turn_started_at: null }
  }
  if (patch?.moves) {
    const turn_started_at = new Date(now).toISOString()
    return { ...patch, [clock]: left + (game.increment_ms ?? 0), turn_started_at }
  }
  return patch
}

function decide(
  game: GameRow,
  side: Side,
  action: Exclude<Action, { type: 'create' | 'join' | 'cancel' }>,
): Patch | null {
  const rival = side === 'w' ? 'b' : 'w'
  switch (action.type) {
    case 'move':
      return move(game, side, action.ply, action.move)
    case 'resign':
      return end(rival, 'resignation')
    case 'offer-draw':
      if (game.draw_offered_by === side) return null
      // Both want a draw
      return game.draw_offered_by ? end('draw', 'agreement') : { draw_offered_by: side }
    case 'accept-draw':
      if (game.draw_offered_by !== rival) throw new Refused('no-offer')
      return end('draw', 'agreement')
    case 'claim-timeout':
      return null // there is time left. The answer tells the phone how much
  }
}

function turnOf(game: GameRow): Side {
  return game.ply % 2 === 0 ? 'w' : 'b'
}

/** What the side to move has left, by the server's time only. Null without clocks. */
function timeLeft(game: GameRow, now: number): number | null {
  const ms = turnOf(game) === 'w' ? game.white_ms : game.black_ms
  if (ms === null || game.turn_started_at === null) return null
  return ms - Math.max(0, now - Date.parse(game.turn_started_at))
}

/** The side to move loses, unless the rival has only a king left, which can never win. */
function outOfTime(game: GameRow): Patch {
  const winner = turnOf(game) === 'w' ? 'b' : 'w'
  const pieces = new Chess(game.fen).board().flat().filter((piece) => piece?.color === winner)
  return end(pieces.length > 1 ? winner : 'draw', 'timeout')
}

function move(game: GameRow, side: Side, ply: number, text: string): Patch {
  if (ply !== game.ply) throw new Refused('stale') // a double tap or a late message

  // From all the moves, not from the FEN, which forgets repeated positions
  const chess = new Chess()
  for (const earlier of game.moves) make(chess, earlier)
  if (chess.turn() !== side) throw new Refused('not-your-turn')

  let made: Move
  try {
    made = make(chess, text)
  } catch {
    throw new Refused('illegal') // chess.js throws when the move is not allowed
  }

  return {
    moves: [...game.moves, made.from + made.to + (made.promotion ?? '')],
    ply: game.ply + 1,
    fen: chess.fen(),
    // An offer stands until the rival answers it, and a move is a no
    draw_offered_by: game.draw_offered_by === side ? side : null,
    ...ending(chess),
  }
}

function make(chess: Chess, text: string): Move {
  const [, from, to, promotion] = MOVE.exec(text)!
  return chess.move({ from, to, promotion })
}

/** The same order as in src/core/game.ts. */
function ending(chess: Chess): Patch {
  if (chess.isCheckmate()) return end(chess.turn() === 'w' ? 'b' : 'w', 'checkmate')
  if (chess.isStalemate()) return end('draw', 'stalemate')
  if (chess.isInsufficientMaterial()) return end('draw', 'too-few-pieces')
  if (chess.isThreefoldRepetition()) return end('draw', 'repetition')
  if (chess.isDrawByFiftyMoves()) return end('draw', 'fifty-moves')
  return {}
}

function end(result: Side | 'draw', end_reason: EndReason): Patch {
  return { status: 'finished', result, end_reason, draw_offered_by: null }
}

function sideOf(game: GameRow, player: string): Side | null {
  if (game.white_id === player) return 'w'
  return game.black_id === player ? 'b' : null
}

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
  return Array.from(bytes, (byte) => CODE_LETTERS[byte % CODE_LETTERS.length]).join('')
}

/** Trusts nothing: anyone can send anything to the server. */
function readAction(request: unknown): Action {
  const { type, color, clock, code, id, ply, move } = (request ?? {}) as Record<string, unknown>
  switch (type) {
    case 'create':
      if (color !== 'w' && color !== 'b') break
      if (clock === undefined) return { type, color }
      if (isClock(clock)) return { type, color, clock }
      break
    case 'join': {
      const read = typeof code === 'string' ? readCode(code) : null
      if (read) return { type, code: read }
      throw new Refused('not-found')
    }
    case 'move':
      if (isId(id) && Number.isInteger(ply) && typeof move === 'string' && MOVE.test(move)) {
        return { type, id, ply: ply as number, move }
      }
      break
    case 'claim-timeout':
    case 'resign':
    case 'offer-draw':
    case 'accept-draw':
    case 'cancel':
      if (isId(id)) return { type, id }
  }
  throw new Refused('bad-request')
}

function isClock(clock: unknown): clock is ClockName {
  return typeof clock === 'string' && Object.hasOwn(CLOCKS, clock)
}

function isId(id: unknown): id is string {
  return typeof id === 'string' && UUID.test(id)
}
