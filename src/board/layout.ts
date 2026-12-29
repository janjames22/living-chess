// Board geometry. Plain maths with no Phaser code, so tests can check it.
// Files and ranks are numbered from 0: file 0 is a, rank 0 is rank 1.
import type { Color, Square } from 'chess.js'

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const

const LIFT = 0.12 // how far a picked-up piece rises, in squares

/** Where the board sits on the canvas, in canvas pixels. */
export interface BoardLayout {
  /** One square's side. A whole number of pixels, so the edges stay sharp. */
  square: number
  /** The whole board's side: 8 squares. */
  size: number
  /** The board's top-left corner. */
  left: number
  top: number
  /** The side that sits at the bottom of the screen. */
  bottom: Color
}

/** The biggest board that fits in the area, centred. */
export function fitBoard(width: number, height: number, bottom: Color = 'w'): BoardLayout {
  const square = Math.max(0, Math.floor(Math.min(width, height) / 8))
  const size = square * 8

  return {
    square,
    size,
    left: Math.floor((width - size) / 2),
    top: Math.floor((height - size) / 2),
    bottom,
  }
}

/** The top-left corner of a square on the canvas. */
export function squareCorner(
  layout: BoardLayout,
  file: number,
  rank: number,
): { x: number; y: number } {
  const { column, row } = cellOf(layout, file, rank)
  return { x: layout.left + column * layout.square, y: layout.top + row * layout.square }
}

/** A square's place on the screen: column 0 is on the left and row 0 at the top. */
export function cellOf(
  { bottom }: BoardLayout,
  file: number,
  rank: number,
): { column: number; row: number } {
  return bottom === 'w' ? { column: file, row: 7 - rank } : { column: 7 - file, row: rank }
}

/**
 * Where a piece's feet go: the middle of the square's bottom edge, or a little
 * higher when it is picked up.
 */
export function feetOf(
  layout: BoardLayout,
  square: Square,
  lifted: boolean,
): { x: number; y: number } {
  const { file, rank } = fileAndRank(square)
  const corner = squareCorner(layout, file, rank)
  const lift = lifted ? Math.round(layout.square * LIFT) : 0
  const feet = corner.y + layout.square - lift

  // A piece is one square high, so with its feet any higher its head would be off the canvas
  return { x: corner.x + layout.square / 2, y: Math.max(feet, layout.square) }
}

/**
 * Where a piece's feet are while the board turns around: at 0 on the opposite
 * side of the board, at 1 on its own square. Pieces walk around the board in
 * rings, so they keep their distance and never leave it.
 */
export function feetWhileTurning(
  layout: BoardLayout,
  square: Square,
  progress: number,
): { x: number; y: number } {
  const { file, rank } = fileAndRank(square)
  const { column, row } = cellOf(layout, file, rank)
  const place = alongRing(column - 3.5, row - 3.5, (1 + progress) / 2)

  return {
    x: layout.left + (place.x + 4) * layout.square,
    y: layout.top + (place.y + 4.5) * layout.square,
  }
}

/** Moves a point clockwise around the centre, along a square. A `part` of 1 is a full lap. */
function alongRing(x: number, y: number, part: number): { x: number; y: number } {
  const reach = Math.max(Math.abs(x), Math.abs(y))
  const side = reach * 2

  // How far the point is from the top-left corner, going clockwise
  let walked: number
  if (y === -reach) walked = x + reach
  else if (x === reach) walked = side + y + reach
  else if (y === reach) walked = side * 2 + reach - x
  else walked = side * 3 + reach - y

  walked = (walked + side * 4 * part) % (side * 4)
  const along = (walked % side) - reach
  if (walked < side) return { x: along, y: -reach }
  if (walked < side * 2) return { x: reach, y: along }
  if (walked < side * 3) return { x: -along, y: reach }
  return { x: -reach, y: -along }
}

/** The square under a point on the canvas, or null if the point is off the board. */
export function squareAt(layout: BoardLayout, x: number, y: number): Square | null {
  const column = Math.floor((x - layout.left) / layout.square)
  const row = Math.floor((y - layout.top) / layout.square)
  const file = layout.bottom === 'w' ? column : 7 - column
  const rank = layout.bottom === 'w' ? 7 - row : row
  const onBoard = file >= 0 && file < 8 && rank >= 0 && rank < 8

  return onBoard ? `${FILES[file]}${RANKS[rank]}` : null
}

/** A square's file and rank: a1 is 0 and 0, h8 is 7 and 7. */
export function fileAndRank(square: Square): { file: number; rank: number } {
  return { file: square.charCodeAt(0) - 'a'.charCodeAt(0), rank: Number(square[1]) - 1 }
}

/** a1 is dark, and the colours alternate from there. */
export function isLightSquare(file: number, rank: number): boolean {
  return (file + rank) % 2 === 1
}
