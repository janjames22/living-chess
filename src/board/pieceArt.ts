import type { Color, PieceSymbol } from 'chess.js'

// Simple stand-in characters, drawn in code. Milestone 2 replaces them with
// puppets and milestone 5 with painted art.
//
// Each piece is drawn in a box of 100 × 100 units, the size of one square.

interface Shape {
  path: string
  fill: 'body' | 'trim'
}

interface Drawing {
  shapes: Shape[]
  /** Thin lines on top of the shapes. */
  lines?: string
  eyes: { x: number; y: number }[]
}

interface Colours {
  body: string
  trim: string
  ink: string
  eyes: string
}

const ARMIES: Record<Color, Colours> = {
  // Dawn: cream and gold
  w: { body: '#fffaf0', trim: '#e3a72f', ink: '#4a2f17', eyes: '#4a2f17' },
  // Dusk: indigo and violet
  b: { body: '#4a4299', trim: '#a88af2', ink: '#17122f', eyes: '#fffaf0' },
}

const LINE = 3
const OUTLINE = 7
const EYE = 3.2

const BASE: Shape = { path: 'M22 91 C22 83 28 80 34 79 H66 C72 80 78 83 78 91 Z', fill: 'trim' }

const DRAWINGS: Record<PieceSymbol, Drawing> = {
  // Small and round, in a helmet that is too big
  p: {
    shapes: [
      { path: 'M34 81 C34 68 40 62 50 62 C60 62 66 68 66 81 Z', fill: 'body' },
      { path: circle(50, 51, 14), fill: 'body' },
      { path: 'M30 48 C30 32 39 26 50 26 C61 26 70 32 70 48 Z', fill: 'trim' },
      BASE,
    ],
    eyes: [
      { x: 45, y: 55 },
      { x: 55, y: 55 },
    ],
  },
  // A horse's head, facing right like the final art
  n: {
    shapes: [
      {
        path:
          'M32 81 C32 66 27 52 34 38 C38 30 44 25 50 22 L53 10 L61 22 C69 27 73 35 77 43 ' +
          'L85 55 C87 62 82 67 76 66 C69 65 66 62 60 62 C62 69 69 72 69 81 Z',
        fill: 'body',
      },
      { path: 'M50 21 C36 20 18 36 24 66 C29 62 32 56 34 50 C37 40 43 32 52 28 Z', fill: 'trim' },
      BASE,
    ],
    eyes: [{ x: 62, y: 38 }],
  },
  // Tall and thin, in a pointed hood
  b: {
    shapes: [
      {
        path:
          'M50 14 C64 26 68 40 61 52 C58 57 58 60 59 64 C60 71 64 75 64 81 ' +
          'H36 C36 75 40 71 41 64 C42 60 42 57 39 52 C32 40 36 26 50 14 Z',
        fill: 'body',
      },
      { path: circle(50, 12, 5), fill: 'trim' },
      { path: 'M37 57 H63 V64 H37 Z', fill: 'trim' },
      BASE,
    ],
    lines: 'M58 24 L51 35',
    eyes: [
      { x: 45, y: 45 },
      { x: 55, y: 45 },
    ],
  },
  // A square stone tower
  r: {
    shapes: [
      { path: 'M31 81 V42 H69 V81 Z', fill: 'body' },
      { path: 'M25 44 V20 H38 V29 H44 V20 H56 V29 H62 V20 H75 V44 Z', fill: 'trim' },
      BASE,
    ],
    eyes: [
      { x: 43, y: 58 },
      { x: 57, y: 58 },
    ],
  },
  // Slim, with a tall spiked crown
  q: {
    shapes: [
      { path: 'M32 81 C38 72 39 62 36 50 H64 C61 62 62 72 68 81 Z', fill: 'body' },
      { path: 'M32 52 L19 26 L35 38 L37 17 L50 35 L63 17 L65 38 L81 26 L68 52 Z', fill: 'trim' },
      { path: circle(19, 25, 5), fill: 'trim' },
      { path: circle(37, 15, 5), fill: 'trim' },
      { path: circle(63, 15, 5), fill: 'trim' },
      { path: circle(81, 25, 5), fill: 'trim' },
      BASE,
    ],
    eyes: [
      { x: 45, y: 62 },
      { x: 55, y: 62 },
    ],
  },
  // A wide cape, and a crown with a cross
  k: {
    shapes: [
      { path: 'M45 30 V22 H37 V13 H45 V5 H55 V13 H63 V22 H55 V30 Z', fill: 'trim' },
      { path: 'M24 81 C22 62 30 52 50 52 C70 52 78 62 76 81 Z', fill: 'body' },
      { path: circle(50, 48, 16), fill: 'body' },
      { path: 'M31 43 L28 25 L41 32 L50 23 L59 32 L72 25 L69 43 Z', fill: 'trim' },
      BASE,
    ],
    eyes: [
      { x: 44, y: 51 },
      { x: 56, y: 51 },
    ],
  },
}

/** Draws a piece into the top-left corner of a canvas, `size` pixels wide and high. */
export function drawPiece(
  context: CanvasRenderingContext2D,
  type: PieceSymbol,
  color: Color,
  size: number,
): void {
  const { shapes, lines, eyes } = DRAWINGS[type]
  const colours = ARMIES[color]

  context.save()
  context.scale(size / 100, size / 100)
  context.lineJoin = 'round'
  context.lineCap = 'round'
  context.strokeStyle = colours.ink

  // A thick outline behind everything keeps the piece clear on both square colours
  context.lineWidth = OUTLINE
  for (const { path } of shapes) context.stroke(new Path2D(path))

  context.lineWidth = LINE
  for (const { path, fill } of shapes) {
    const shape = new Path2D(path)
    context.fillStyle = colours[fill]
    context.fill(shape)
    context.stroke(shape)
  }
  if (lines) context.stroke(new Path2D(lines))

  context.fillStyle = colours.eyes
  for (const { x, y } of eyes) context.fill(new Path2D(circle(x, y, EYE)))

  context.restore()
}

function circle(x: number, y: number, radius: number): string {
  return `M${x - radius} ${y} a${radius} ${radius} 0 1 0 ${radius * 2} 0 a${radius} ${radius} 0 1 0 ${-radius * 2} 0 Z`
}
