// Turns a move into a scene: a list of cues with exact times. Plain code with no
// Phaser in it, so tests can check every scene. BoardPieces plays the cues.
import type { PieceSymbol, Square } from 'chess.js'
import type { MoveEvent } from '../core/moveEvent'
import type { Speed } from '../core/stage'
import type { Action } from './CharacterView'
import { fileAndRank } from './layout'
import { ACTION_MS, wayCovered } from './poses'

/** The rook only acts when castling, the rival when it is taken, and the king when he is in check. */
export type Role = 'mover' | 'rook' | 'rival' | 'king'

export type Effect =
  | 'dust' // a little, at the feet
  | 'puff' // a big cloud, where a captured character stood
  | 'hit' // a flash where a blow lands
  | 'slash' // the streak of Vesna's blade
  | 'light' // a glowing dot that Orla leaves behind
  | 'burst' // rays of light, for a promotion
  | 'afterimage' // a fading copy of the character
  | 'shake' // the whole board, a little

type Deed =
  | { do: 'face'; who: Role; toward: Square }
  | {
      do: 'travel'
      who: Role
      to: Square
      /** Stops this many squares before `to`. */
      short: number
      /** Walks in a curve around whoever is in between. */
      around: boolean
    }
  | { do: 'slide'; who: Role; to: Square }
  | { do: 'play'; who: Role; action: Exclude<Action, 'rest' | 'move'> }
  /** The mover turns into another piece. */
  | { do: 'become'; type: PieceSymbol }
  | { do: 'bolt'; from: Role; to: Role }
  | { do: 'effect'; effect: Effect; on: Role }
  /** The camera moves in on a square, or back out to the whole board. */
  | { do: 'zoom'; on: Square | null }

/** Something that starts `at` and lasts `ms`, both in milliseconds. */
export type Cue = Deed & { at: number; ms: number }

/** Taking a move back is a plain, quick slide. So is every move when animations are off. */
export const SLIDE_MS = 250

const SHORTEST_MS = 350
const LONGEST_MS = 900
const LEAP_MS = 750 // a short gallop and one high leap
const HIT_MS = 200 // from the start of an attack to the moment it lands
const BOLT_MS = 140
const STEP_IN_MS = 180 // the winner steps onto the square
const LAND_MS = ACTION_MS.land
const ZOOM_IN_MS = 350
const ZOOM_OUT_MS = 300

/** How far from its rival a character stops to strike, in squares. */
const REACH: Record<PieceSymbol, number> = { p: 0.7, n: 0, b: 1, r: 0.75, q: 0.7, k: 0.65 }

/** How long a character takes to cross this many squares. */
export function travelMs(piece: PieceSymbol, squares: number): number {
  if (piece === 'n') return LEAP_MS
  const slowness = piece === 'k' || piece === 'r' ? 1.4 : 1 // old, or made of stone
  const ms = (SHORTEST_MS + 80 * (squares - 1)) * slowness
  return Math.round(Math.min(Math.max(ms, SHORTEST_MS), LONGEST_MS))
}

/** When the last cue of a scene ends. */
export function lengthOf(cues: Cue[]): number {
  return Math.max(0, ...cues.map(({ at, ms }) => at + ms))
}

/** How long the board takes to act out a move, or to take it back. */
export function sceneMs(event: MoveEvent, speed: Speed, back = false): number {
  return lengthOf(sceneFor(event, event.to, speed, back)) // where the king stands changes no times
}

/** The scene for a move, or for taking it back, at the player's speed. */
export function sceneFor(event: MoveEvent, king: Square, speed: Speed, back = false): Cue[] {
  if (back || speed === 'off') return slideScene(event, back)

  const scene = choreograph(event, king)
  if (speed === 'full') return scene
  return scene
    .filter((cue) => cue.do !== 'zoom')
    .map((cue) => ({ ...cue, at: cue.at / 2, ms: cue.ms / 2 }))
}

/**
 * The scene for one move, in the order things start.
 *
 * `king` is the square of the king whose turn it is after the move.
 */
export function choreograph(event: MoveEvent, king: Square): Cue[] {
  const cues: Cue[] = []
  const add = (at: number, ms: number, deed: Deed) => cues.push({ ...deed, at, ms })

  let now = event.captured ? fight(event, event.captured.square, add) : cross(event, add)
  if (event.castle) now = Math.max(now, castle(event.castle, add))
  if (event.promotion) now = promote(event.promotion, now, add)
  react(event, king, now, add)

  return cues.sort((a, b) => a.at - b.at)
}

/** The quick, plain version of a move, or of taking it back. */
export function slideScene({ from, to, castle }: MoveEvent, back: boolean): Cue[] {
  const slides: Cue[] = [{ do: 'slide', who: 'mover', to: back ? from : to, at: 0, ms: SLIDE_MS }]
  if (castle) {
    const home = back ? castle.rookFrom : castle.rookTo
    slides.push({ do: 'slide', who: 'rook', to: home, at: 0, ms: SLIDE_MS })
  }
  return slides
}

type Add = (at: number, ms: number, deed: Deed) => void

/** A move to an empty square. Gives back when it ends. */
function cross({ piece, from, to }: MoveEvent, add: Add): number {
  add(0, 0, { do: 'face', who: 'mover', toward: to })
  const arrival = travel('mover', piece, from, to, 0, 0, add)
  return land('mover', piece, arrival, add)
}

/** Walks up, strikes, and steps onto the square once the rival is out of the way. */
function fight({ piece, from, to }: MoveEvent, rivalOn: Square, add: Add): number {
  add(0, 0, { do: 'face', who: 'mover', toward: rivalOn })
  add(0, 0, { do: 'face', who: 'rival', toward: from })

  // Bram needs no blow: he lands on his rival
  if (piece === 'n') {
    const arrival = travel('mover', piece, from, to, 0, 0, add)
    fall(arrival - 40, add)
    add(arrival, 120, { do: 'effect', effect: 'shake', on: 'mover' })
    const landed = land('mover', piece, arrival, add)
    closeUp(rivalOn, arrival, landed, add)
    return landed
  }

  // En passant: the rival stands right beside the pawn, so he strikes first and walks after
  const enPassant = rivalOn !== to
  const oneStep = distance(from, to) / steps(from, to)
  const short = piece === 'b' ? oneStep : REACH[piece]
  const ready = enPassant ? 0 : travel('mover', piece, from, to, short, 0, add)

  add(ready, ACTION_MS.attack, { do: 'play', who: 'mover', action: 'attack' })
  let hit = ready + HIT_MS
  if (piece === 'b') {
    add(hit, BOLT_MS, { do: 'bolt', from: 'mover', to: 'rival' })
    hit += BOLT_MS
  }
  add(hit, 160, { do: 'effect', effect: 'hit', on: 'rival' })
  if (piece === 'q') add(hit - 40, 200, { do: 'effect', effect: 'slash', on: 'mover' })
  if (piece === 'r') add(hit, 120, { do: 'effect', effect: 'shake', on: 'mover' })
  fall(hit, add)

  const struck = ready + ACTION_MS.attack
  closeUp(rivalOn, ready || HIT_MS, struck, add)
  if (enPassant) {
    add(struck, 0, { do: 'face', who: 'mover', toward: to })
    return land('mover', piece, travel('mover', piece, from, to, 0, struck, add), add)
  }
  add(struck, STEP_IN_MS, { do: 'travel', who: 'mover', to, short: 0, around: false })
  return land('mover', piece, struck + STEP_IN_MS, add)
}

/** Moves the camera in just before the blow, and out again while the winner steps in. */
function closeUp(on: Square, near: number, over: number, add: Add): void {
  const ms = Math.min(ZOOM_IN_MS, near)
  add(near - ms, ms, { do: 'zoom', on })
  add(over, ZOOM_OUT_MS, { do: 'zoom', on: null })
}

/** The rival tumbles over and vanishes in a puff of dust. */
function fall(at: number, add: Add): void {
  add(at, ACTION_MS.defeat, { do: 'play', who: 'rival', action: 'defeat' })
  add(at + 120, 300, { do: 'effect', effect: 'puff', on: 'rival' })
}

/** Dolm walks around the king and plants his shield beside him. */
function castle({ rookFrom, rookTo }: NonNullable<MoveEvent['castle']>, add: Add): number {
  const start = 150 // the king sets off first
  const ms = travelMs('r', distance(rookFrom, rookTo))
  add(start, 0, { do: 'face', who: 'rook', toward: rookTo })
  add(start, ms, { do: 'travel', who: 'rook', to: rookTo, short: 0, around: true })
  const arrival = start + ms
  add(arrival, ACTION_MS.special, { do: 'play', who: 'rook', action: 'special' })
  add(arrival + ACTION_MS.special * 0.4, 250, { do: 'effect', effect: 'dust', on: 'rook' })
  return arrival + ACTION_MS.special
}

/** Pip kneels in a burst of light and stands up as the new piece. */
function promote(type: PieceSymbol, at: number, add: Add): number {
  const change = at + ACTION_MS.special / 2 // when he is down
  add(at, ACTION_MS.special / 2, { do: 'play', who: 'mover', action: 'special' })
  add(change - 100, 450, { do: 'effect', effect: 'burst', on: 'mover' })
  add(change, 0, { do: 'become', type })
  add(change, ACTION_MS.rise, { do: 'play', who: 'mover', action: 'rise' })
  return change + ACTION_MS.rise
}

function react({ piece, to, promotion, outcome }: MoveEvent, king: Square, at: number, add: Add): void {
  if (outcome !== 'check' && outcome !== 'checkmate') return

  if ((promotion ?? piece) === 'q') {
    add(at, 0, { do: 'face', who: 'mover', toward: king })
    add(at, ACTION_MS.special, { do: 'play', who: 'mover', action: 'special' })
  }
  add(at, 0, { do: 'face', who: 'king', toward: to })
  const action = outcome === 'check' ? 'special' : 'yield'
  add(at, ACTION_MS[action], { do: 'play', who: 'king', action })
}

/** Crosses the board in the character's own style. Gives back when it arrives. */
function travel(
  who: Role,
  piece: PieceSymbol,
  from: Square,
  to: Square,
  short: number,
  at: number,
  add: Add,
): number {
  const squares = distance(from, to) - short
  if (squares < 0.1) return at // it already stands close enough

  const ms = travelMs(piece, squares)
  add(at, ms, { do: 'travel', who, to, short, around: false })

  if (piece === 'r') {
    // One stomp for every step that travelPose takes
    const stomps = Math.max(1, Math.round(squares))
    for (let i = 1; i <= stomps; i++) {
      const down = at + (ms * i) / stomps
      add(down, 250, { do: 'effect', effect: 'dust', on: who })
      add(down, 80, { do: 'effect', effect: 'shake', on: who })
    }
  }
  if (piece === 'b') {
    const dots = Math.ceil(squares * 3)
    for (let i = 1; i < dots; i++) add(whenAt(piece, i / dots, at, ms), 400, { do: 'effect', effect: 'light', on: who })
  }
  if (piece === 'q') {
    const copies = Math.min(5, Math.ceil(squares * 1.5))
    for (let i = 0; i < copies; i++) {
      add(whenAt(piece, (i + 0.5) / copies, at, ms), 250, { do: 'effect', effect: 'afterimage', on: who })
    }
  }
  return at + ms
}

/** A small squash and a little dust. */
function land(who: Role, piece: PieceSymbol, at: number, add: Add): number {
  add(at, LAND_MS, { do: 'play', who, action: 'land' })
  if (piece !== 'b') add(at, 250, { do: 'effect', effect: 'dust', on: who })
  return at + LAND_MS
}

/** The moment a travelling character has covered this much of its way. */
function whenAt(piece: PieceSymbol, way: number, at: number, ms: number): number {
  let [early, late] = [0, 1]
  for (let i = 0; i < 12; i++) {
    const middle = (early + late) / 2
    if (wayCovered(piece, middle) < way) early = middle
    else late = middle
  }
  return at + ms * late
}

function distance(from: Square, to: Square): number {
  const { files, ranks } = offset(from, to)
  return Math.hypot(files, ranks)
}

function steps(from: Square, to: Square): number {
  const { files, ranks } = offset(from, to)
  return Math.max(files, ranks)
}

function offset(from: Square, to: Square): { files: number; ranks: number } {
  const [a, b] = [fileAndRank(from), fileAndRank(to)]
  return { files: Math.abs(a.file - b.file), ranks: Math.abs(a.rank - b.rank) }
}
