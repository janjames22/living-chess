import type { Color, PieceSymbol } from 'chess.js'
import { drawPicture, sheetOf, type Sheet } from './paintedArt'

// The six characters, drawn from simple shapes in code. Painted art replaces
// them one character at a time: see paintedArt.ts.
//
// Each character stands in a box of 100 × 100 units, the size of one square,
// and faces right. Its parts turn around their joints when it moves.

type Paint = 'body' | 'trim' | 'shade' | 'metal' | 'ink' | 'glow'

interface Shape {
  path: string
  fill: Paint
}

export interface Part {
  name: string
  /** The point the part turns around. */
  joint: { x: number; y: number }
  shapes: Shape[]
  /** Thin lines on top of the shapes. */
  lines?: string
  eyes?: { x: number; y: number }[]
}

type Colours = Record<Paint | 'eyes', string>

const ARMIES: Record<Color, Colours> = {
  // Dawn: cream and gold
  w: {
    body: '#fffaf0',
    trim: '#e3a72f',
    shade: '#ecd3a4',
    metal: '#d5dfec',
    ink: '#4a2f17',
    glow: '#fff3a3',
    eyes: '#4a2f17',
  },
  // Dusk: indigo and violet
  b: {
    body: '#4a4299',
    trim: '#a88af2',
    shade: '#332c78',
    metal: '#d9d4ff',
    ink: '#17122f',
    glow: '#b8fff1',
    eyes: '#fffaf0',
  },
}

const LINE = 3
const OUTLINE = 7
const EYE = 3.2

/** Where a character's feet stand on its base, in units from the top of its box. */
export const FEET = 80

/** Classic chess symbols, so that new players can tell which piece is which. */
const SYMBOLS: Record<PieceSymbol, string> = {
  p: `${circle(50, 34, 17)} M38 48 H62 L70 84 H30 Z`,
  n: 'M30 84 C30 62 46 60 46 48 L28 56 L20 44 L42 14 L48 4 L56 14 C76 22 80 50 74 84 Z',
  b: `${circle(50, 10, 7)} M50 18 C72 36 70 56 60 64 L68 84 H32 L40 64 C30 56 28 36 50 18 Z`,
  r: 'M26 10 H38 V20 H44 V10 H56 V20 H62 V10 H74 V36 H66 V64 L74 84 H26 L34 64 V36 H26 Z',
  q: 'M14 22 L34 46 L38 12 L50 42 L62 12 L66 46 L86 22 L72 84 H28 Z',
  k: 'M44 2 H56 V12 H66 V23 H56 V34 C78 28 92 46 74 64 V84 H26 V64 C8 46 22 28 44 34 V23 H34 V12 H44 Z',
}

/** Every part of each character, from back to front. */
export const CHARACTERS: Record<PieceSymbol, Part[]> = {
  // Pip: small and round, in a helmet that is too big
  p: [
    { name: 'legBack', joint: { x: 43, y: 68 }, shapes: [{ path: 'M38 66 H48 V80 H38 Z', fill: 'shade' }] },
    { name: 'legFront', joint: { x: 57, y: 68 }, shapes: [{ path: 'M52 66 H62 V80 H52 Z', fill: 'shade' }] },
    {
      name: 'torso',
      joint: { x: 50, y: 74 },
      shapes: [{ path: 'M33 72 C33 60 40 54 50 54 C60 54 67 60 67 72 C62 76 38 76 33 72 Z', fill: 'body' }],
    },
    {
      name: 'head',
      joint: { x: 50, y: 56 },
      shapes: [
        { path: circle(51, 46, 14), fill: 'body' },
        { path: 'M27 43 C27 26 37 18 50 18 C63 18 73 26 73 43 Z', fill: 'trim' },
      ],
      eyes: [
        { x: 47, y: 50 },
        { x: 58, y: 50 },
      ],
    },
    {
      name: 'arm',
      joint: { x: 67, y: 62 },
      shapes: [
        { path: 'M76 28 H81 V79 H76 Z', fill: 'trim' },
        { path: 'M78.5 8 L86 24 L78.5 31 L71 24 Z', fill: 'metal' },
        { path: circle(77, 62, 5), fill: 'body' },
      ],
    },
  ],
  // Bram: a cheerful rider on a stubborn horse
  n: [
    { name: 'tail', joint: { x: 25, y: 54 }, shapes: [{ path: 'M28 50 C14 48 8 60 12 74 C19 72 21 64 30 61 Z', fill: 'trim' }] },
    { name: 'farLegBack', joint: { x: 38, y: 64 }, shapes: [{ path: 'M35 62 H43 V78 H35 Z', fill: 'shade' }] },
    { name: 'farLegFront', joint: { x: 63, y: 64 }, shapes: [{ path: 'M60 62 H68 V78 H60 Z', fill: 'shade' }] },
    { name: 'legBack', joint: { x: 30, y: 64 }, shapes: [{ path: 'M25 60 H35 V80 H25 Z', fill: 'body' }] },
    { name: 'legFront', joint: { x: 55, y: 64 }, shapes: [{ path: 'M50 60 H60 V80 H50 Z', fill: 'body' }] },
    {
      name: 'rider',
      joint: { x: 36, y: 52 },
      shapes: [
        { path: 'M26 54 C26 40 29 34 36 34 C43 34 46 40 46 54 Z', fill: 'trim' },
        { path: circle(36, 26, 9), fill: 'body' },
        { path: 'M24 24 C24 13 29 8 36 8 C43 8 48 13 48 24 Z', fill: 'trim' },
      ],
      eyes: [{ x: 39, y: 28 }],
    },
    {
      name: 'torso',
      joint: { x: 44, y: 60 },
      shapes: [{ path: 'M24 62 C22 50 30 48 42 49 H60 C71 49 72 62 66 69 H32 C27 69 25 67 24 62 Z', fill: 'body' }],
    },
    {
      name: 'head',
      joint: { x: 58, y: 58 },
      shapes: [
        {
          path:
            'M48 62 C52 48 52 34 60 25 L63 12 L71 22 C81 26 85 34 94 44 ' +
            'C97 52 91 57 85 54 C79 52 76 51 72 51 C72 57 73 62 69 67 Z',
          fill: 'body',
        },
        { path: 'M61 22 C49 24 43 40 45 60 C51 60 52 54 54 48 C56 38 60 32 67 28 Z', fill: 'trim' },
      ],
      eyes: [{ x: 75, y: 36 }],
    },
  ],
  // Orla: a calm hooded sage with a lantern staff
  b: [
    {
      name: 'torso',
      joint: { x: 48, y: 80 },
      shapes: [{ path: 'M48 40 C57 42 60 56 66 80 H30 C36 56 39 42 48 40 Z', fill: 'body' }],
      lines: 'M48 58 V79',
    },
    {
      name: 'head',
      joint: { x: 48, y: 50 },
      shapes: [
        { path: 'M48 10 C63 24 66 40 58 53 C54 57 42 57 38 53 C30 40 33 24 48 10 Z', fill: 'body' },
        { path: 'M41 42 C41 33 59 33 59 42 C59 51 54 53 50 53 C45 53 41 50 41 42 Z', fill: 'shade' },
        { path: circle(48, 9, 5), fill: 'trim' },
        { path: 'M35 53 C42 58 54 58 61 53 L63 60 C54 65 42 65 33 60 Z', fill: 'trim' },
      ],
      lines: 'M55 19 L49 29',
      eyes: [
        { x: 47, y: 43 },
        { x: 55, y: 43 },
      ],
    },
    {
      name: 'arm',
      joint: { x: 62, y: 64 },
      shapes: [
        { path: 'M75 34 H79 V79 H75 Z', fill: 'trim' },
        { path: circle(77, 26, 10), fill: 'glow' },
        { path: 'M69 17 C71 9 83 9 85 17 Z', fill: 'trim' },
        { path: 'M56 60 L76 57 V66 L58 71 Z', fill: 'body' },
      ],
    },
  ],
  // Dolm: a stone giant shaped like a tower
  r: [
    { name: 'legBack', joint: { x: 39, y: 70 }, shapes: [{ path: 'M30 68 H47 V80 H30 Z', fill: 'shade' }] },
    { name: 'legFront', joint: { x: 61, y: 70 }, shapes: [{ path: 'M53 68 H70 V80 H53 Z', fill: 'shade' }] },
    {
      name: 'torso',
      joint: { x: 50, y: 74 },
      shapes: [
        { path: 'M28 73 V36 H72 V73 Z', fill: 'body' },
        { path: 'M22 39 V12 H36 V22 H43 V12 H57 V22 H64 V12 H78 V39 Z', fill: 'trim' },
      ],
      lines: 'M44 65 H58 M54 65 V72',
      eyes: [
        { x: 48, y: 51 },
        { x: 62, y: 51 },
      ],
    },
    {
      name: 'arm',
      joint: { x: 76, y: 47 },
      shapes: [{ path: 'M70 42 H84 V56 H87 V71 H70 Z', fill: 'body' }],
    },
    {
      name: 'shield',
      joint: { x: 25, y: 48 },
      shapes: [{ path: 'M11 44 H37 V60 C37 69 30 74 24 77 C18 74 11 69 11 60 Z', fill: 'trim' }],
      lines: 'M24 45 V75 M12 57 H36',
    },
  ],
  // Vesna: slim, with a long blade
  q: [
    {
      name: 'torso',
      joint: { x: 48, y: 80 },
      shapes: [
        { path: 'M48 44 C56 44 57 52 55 58 C58 66 66 72 69 80 H27 C30 72 38 66 41 58 C39 52 40 44 48 44 Z', fill: 'body' },
        { path: 'M40 56 H56 V62 H40 Z', fill: 'trim' },
      ],
    },
    {
      name: 'head',
      joint: { x: 48, y: 48 },
      shapes: [
        { path: circle(48, 38, 12), fill: 'body' },
        { path: 'M35 34 L23 12 L38 20 L39 4 L48 17 L57 4 L58 20 L73 12 L61 34 Z', fill: 'trim' },
      ],
      eyes: [
        { x: 44, y: 41 },
        { x: 53, y: 41 },
      ],
    },
    {
      name: 'arm',
      joint: { x: 57, y: 55 },
      shapes: [
        { path: 'M69 58 L88 22 L95 14 L94 25 L75 61 Z', fill: 'metal' },
        { path: 'M63 55 L79 63 L76 68 L61 60 Z', fill: 'trim' },
        { path: circle(68, 64, 5), fill: 'body' },
      ],
    },
  ],
  // Aldric: an old king in a heavy cape
  k: [
    {
      name: 'cape',
      joint: { x: 47, y: 46 },
      shapes: [{ path: 'M47 42 C62 42 68 56 72 80 H10 C15 58 30 42 47 42 Z', fill: 'trim' }],
    },
    {
      name: 'torso',
      joint: { x: 52, y: 80 },
      shapes: [{ path: 'M52 46 C63 46 67 62 69 80 H35 C37 62 41 46 52 46 Z', fill: 'body' }],
    },
    {
      name: 'head',
      joint: { x: 50, y: 52 },
      shapes: [
        { path: circle(51, 39, 13), fill: 'body' },
        { path: 'M39 44 C46 48 57 48 64 44 C66 56 58 64 52 67 C45 64 37 56 39 44 Z', fill: 'shade' },
      ],
      eyes: [
        { x: 46, y: 38 },
        { x: 57, y: 38 },
      ],
    },
    {
      name: 'crown',
      joint: { x: 50, y: 32 },
      shapes: [
        { path: 'M47 20 V15 H41 V9 H47 V4 H54 V9 H60 V15 H54 V20 Z', fill: 'trim' },
        { path: 'M35 34 L31 17 L42 23 L50.5 15 L59 23 L70 17 L66 34 Z', fill: 'trim' },
      ],
    },
    {
      name: 'arm',
      joint: { x: 65, y: 60 },
      shapes: [
        { path: 'M79 38 H84 V78 H79 Z', fill: 'metal' },
        { path: circle(81.5, 32, 8), fill: 'trim' },
        { path: circle(80, 60, 5), fill: 'body' },
      ],
    },
  ],
}

/** The little stand under each character, with its chess symbol. */
export function baseOf(type: PieceSymbol): Part {
  return {
    name: 'base',
    joint: { x: 50, y: 97 },
    shapes: [
      { path: 'M20 96 C20 84 26 78 32 78 H68 C74 78 80 84 80 96 Z', fill: 'trim' },
      { path: shrink(SYMBOLS[type], 0.17, 41.5, 80), fill: 'ink' },
    ],
  }
}

/** The thick edge that keeps a character clear on both square colours. It goes behind every part. */
export function drawOutline(context: CanvasRenderingContext2D, part: Part, color: Color): void {
  setPen(context, color)
  context.lineWidth = OUTLINE
  for (const { path } of part.shapes) context.stroke(new Path2D(path))
}

export function drawPart(context: CanvasRenderingContext2D, part: Part, color: Color): void {
  const colours = ARMIES[color]
  setPen(context, color)
  context.lineWidth = LINE

  for (const { path, fill } of part.shapes) {
    const shape = new Path2D(path)
    context.fillStyle = colours[fill]
    context.fill(shape)
    if (fill !== 'ink') context.stroke(shape)
  }
  if (part.lines) context.stroke(new Path2D(part.lines))

  context.fillStyle = colours.eyes
  for (const { x, y } of part.eyes ?? []) context.fill(new Path2D(circle(x, y, EYE)))
}

/** How much a small picture shrinks, so that a figure taller than a square keeps its head. */
export function iconScale(sheet: Sheet | null): number {
  const above = sheet ? Math.max(0, sheet.tall - FEET) : 0
  return 100 / (100 + above)
}

/** Draws a character at rest into the top-left corner of a canvas, `size` pixels wide and high. */
export function drawPiece(
  context: CanvasRenderingContext2D,
  type: PieceSymbol,
  color: Color,
  size: number,
): void {
  const sheet = sheetOf(type)
  const painted = sheet !== null
  const parts = [baseOf(type), ...(painted ? [] : CHARACTERS[type])]

  context.save()
  context.scale(size / 100, size / 100)
  // Shrinks towards the middle of the bottom edge, where the base stands
  const scale = iconScale(sheet)
  context.translate(50 * (1 - scale), 100 * (1 - scale))
  context.scale(scale, scale)
  for (const part of parts) drawOutline(context, part, color)
  for (const part of parts) drawPart(context, part, color)
  if (painted) drawPicture(context, type, color, 'rest-1', { x: 50, y: FEET })
  context.restore()
}

function setPen(context: CanvasRenderingContext2D, color: Color): void {
  context.strokeStyle = ARMIES[color].ink
  context.lineJoin = 'round'
  context.lineCap = 'round'
}

/** Scales a path of absolute M, L, H, V and C steps and relative arcs, then moves it. */
function shrink(path: string, scale: number, x: number, y: number): string {
  let step = ''
  let count = 0
  return path.replace(/[A-Za-z]|-?[\d.]+/g, (token) => {
    if (/[A-Za-z]/.test(token)) {
      step = token
      count = 0
      return token
    }
    const index = count++
    const value = Number(token) * scale
    if (step === 'a') return index % 7 >= 2 && index % 7 <= 4 ? token : value.toFixed(2)
    const sideways = step === 'H' || (step !== 'V' && index % 2 === 0)
    return (value + (sideways ? x : y)).toFixed(2)
  })
}

function circle(x: number, y: number, radius: number): string {
  return `M${x - radius} ${y} a${radius} ${radius} 0 1 0 ${radius * 2} 0 a${radius} ${radius} 0 1 0 ${-radius * 2} 0 Z`
}
