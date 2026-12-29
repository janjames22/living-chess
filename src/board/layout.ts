// Board geometry. Plain maths with no Phaser code, so tests can check it.
// Files and ranks are numbered from 0: file 0 is a, rank 0 is rank 1.
import type { Square } from 'chess.js'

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
}

/** The biggest board that fits in the area, centred. */
export function fitBoard(width: number, height: number): BoardLayout {
  const square = Math.max(0, Math.floor(Math.min(width, height) / 8))
  const size = square * 8

  return {
    square,
    size,
    left: Math.floor((width - size) / 2),
    top: Math.floor((height - size) / 2),
  }
}

/** The top-left corner of a square, with White at the bottom. */
export function squareCorner(
  layout: BoardLayout,
  file: number,
  rank: number,
): { x: number; y: number } {
  return {
    x: layout.left + file * layout.square,
    y: layout.top + (7 - rank) * layout.square,
  }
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

/** The square under a point on the canvas, or null if the point is off the board. */
export function squareAt(layout: BoardLayout, x: number, y: number): Square | null {
  const file = Math.floor((x - layout.left) / layout.square)
  const rank = 7 - Math.floor((y - layout.top) / layout.square)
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
