import type { Color, PieceSymbol } from 'chess.js'
import sheets from './artSheets.json'

// The painted characters. `npm run art` makes the picture sheets and
// artSheets.json from the originals in art/raw. A piece that is not in there
// yet, or whose sheet does not load, stays the simple character from pieceArt.ts.

export interface Sheet {
  file: string
  /** The size of one picture on the sheet, in pixels. White's row is above Black's. */
  width: number
  height: number
  /** Where the feet stand in every picture, in pixels. */
  feet: { x: number; y: number }
  /** How many pixels make one unit, a hundredth of a square. */
  unit: number
  /** How tall the resting figure is, in units. */
  tall: number
  /** The pictures from left to right. */
  pictures: string[]
  /** Where the lantern shines in every picture, in units from the feet. Only for Orla. */
  lantern?: Record<string, { x: number; y: number }>
}

const LONGEST_WAIT_MS = 8000

export const SHEETS: Partial<Record<PieceSymbol, Sheet>> = sheets
const images = new Map<PieceSymbol, HTMLImageElement>()

/** Loads every sheet. Call it once, before the first board: art never arrives in the middle of a game. */
export async function loadArt(): Promise<void> {
  const loaded = new Map<PieceSymbol, HTMLImageElement>()
  const all = Promise.allSettled(
    Object.entries(SHEETS).map(async ([type, { file }]) => {
      const image = new Image()
      image.src = `${import.meta.env.BASE_URL}art/${file}`
      await image.decode()
      loaded.set(type as PieceSymbol, image)
    }),
  )
  await Promise.race([all, new Promise((resolve) => setTimeout(resolve, LONGEST_WAIT_MS))])
  for (const [type, image] of loaded) images.set(type, image)
}

/** The sheet of a piece, if it has painted art that is ready to draw. */
export function sheetOf(type: PieceSymbol): Sheet | null {
  return images.has(type) ? (SHEETS[type] ?? null) : null
}

/** Where the lantern shines in a picture, in units from the feet. Null without painted art. */
export function paintedLantern(type: PieceSymbol, picture = 'rest-1'): { x: number; y: number } | null {
  return sheetOf(type)?.lantern?.[picture] ?? null
}

/** The area a picture covers, in units, when its feet stand on `feet`. */
export function areaOf({ width, height, feet, unit }: Sheet, at: { x: number; y: number }) {
  return { x: at.x - feet.x / unit, y: at.y - feet.y / unit, width: width / unit, height: height / unit }
}

/** Draws one picture with its feet on `at`, in units. */
export function drawPicture(
  context: CanvasRenderingContext2D,
  type: PieceSymbol,
  color: Color,
  picture: string,
  at: { x: number; y: number },
): void {
  const sheet = sheetOf(type)
  const image = images.get(type)
  if (!sheet || !image) return

  const { x, y, width, height } = areaOf(sheet, at)
  const column = Math.max(0, sheet.pictures.indexOf(picture))
  const row = color === 'w' ? 0 : 1
  context.imageSmoothingQuality = 'high'
  context.drawImage(
    image,
    column * sheet.width, row * sheet.height, sheet.width, sheet.height,
    x, y, width, height,
  )
}
