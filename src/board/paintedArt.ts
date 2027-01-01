import type { Color, PieceSymbol } from 'chess.js'
import type Phaser from 'phaser'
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

/** The painted board. The backdrop and the props are in index.css. */
export const BOARD_ART = {
  light: 'scene-square-light.webp',
  dark: 'scene-square-dark.webp',
  rim: 'scene-rim.webp',
}
/** The effects from left to right, and how wide each one is on the board, in squares. `npm run art` draws them in this order. */
export const EFFECTS = { dust: 0.3, puff: 1.15, spark: 0.85, slash: 1.1, 'bolt-w': 0.75, 'bolt-b': 0.75 }
export type EffectPicture = keyof typeof EFFECTS
export const EFFECTS_FILE = 'effects.webp'
export const EFFECTS_TEXTURE = 'effects'
let effectsImage: HTMLImageElement | null = null

/** The pictures in the menus. Loaded with the rest, so that opening a menu needs no network. */
export const ICON_NAMES = ['online', 'friend', 'bot', 'settings'] as const
export const iconFile = (name: (typeof ICON_NAMES)[number]) => `icon-${name}.webp`
const icons = new Map<string, string>()

/** An icon's picture, kept in memory because the browser asks the network again for a file. Missing if it did not load. */
export const iconUrl = (name: (typeof ICON_NAMES)[number]) => icons.get(name)

type BoardImages = Record<keyof typeof BOARD_ART, HTMLImageElement>
let boardImages: BoardImages | null = null

/** Loads every sheet. Call it once, before the first board: art never arrives in the middle of a game. */
export async function loadArt(): Promise<void> {
  const loaded = new Map<PieceSymbol, HTMLImageElement>()
  let board: BoardImages | null = null
  let effects: HTMLImageElement | null = null
  const all = Promise.allSettled([
    ...Object.entries(SHEETS).map(async ([type, { file }]) => {
      loaded.set(type as PieceSymbol, await load(file))
    }),
    // All of the board or nothing: a half-painted one would look broken
    Promise.all([load(BOARD_ART.light), load(BOARD_ART.dark), load(BOARD_ART.rim)]).then(([light, dark, rim]) => {
      board = { light, dark, rim }
    }),
    ...ICON_NAMES.map(async (name) => {
      const answer = await fetch(`${import.meta.env.BASE_URL}art/${iconFile(name)}`)
      if (answer.ok) icons.set(name, URL.createObjectURL(await answer.blob()))
    }),
    load(EFFECTS_FILE).then((image) => {
      effects = image
    }),
  ])
  await Promise.race([all, new Promise((resolve) => setTimeout(resolve, LONGEST_WAIT_MS))])
  for (const [type, image] of loaded) images.set(type, image)
  boardImages = board
  effectsImage = effects
}

async function load(file: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = `${import.meta.env.BASE_URL}art/${file}`
  await image.decode()
  return image
}

/**
 * Draws the painted board with its rim around it: 8 squares of `square` pixels
 * and a rim of `rim` pixels on every side. Returns false if its art is not there.
 */
export function drawPaintedBoard(context: CanvasRenderingContext2D, square: number, rim: number): boolean {
  if (!boardImages) return false
  const { light, dark, rim: beam } = boardImages
  const side = square * 8 + rim * 2
  const length = (beam.width / beam.height) * rim
  context.imageSmoothingQuality = 'high'

  const drawBeam = () => {
    for (let x = 0; x < side; x += length) context.drawImage(beam, x, 0, length, rim)
  }
  const turned = (draw: () => void, ...matrix: [number, number, number, number, number, number]) => {
    context.save()
    context.transform(...matrix)
    draw()
    context.restore()
  }
  turned(drawBeam, 0, 1, 1, 0, 0, 0) // left
  turned(drawBeam, 0, 1, 1, 0, side - rim, 0) // right
  drawBeam()
  turned(drawBeam, 1, 0, 0, 1, 0, side - rim) // bottom

  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const tile = (row + column) % 2 === 0 ? light : dark
      // Every other pair is mirrored, so the grain doesn't repeat. Never upside down: light comes from above
      const mirror = (row * 3 + (column >> 1)) % 2 === 1
      const [x, y] = [rim + column * square, rim + row * square]
      const draw = () => context.drawImage(tile, 0, 0, square, square)
      if (mirror) turned(draw, -1, 0, 0, 1, x + square, y)
      else turned(draw, 1, 0, 0, 1, x, y)
    }
  }
  return true
}

/** Draws the effects at the size they are shown, one frame each. Without their art, there is no such texture. */
export function drawEffectsTexture(textures: Phaser.Textures.TextureManager, square: number): void {
  if (textures.exists(EFFECTS_TEXTURE)) textures.remove(EFFECTS_TEXTURE)
  if (!effectsImage) return

  const cell = effectsImage.height
  const entries = Object.entries(EFFECTS)
  const sides = entries.map(([, squares]) => Math.max(1, Math.ceil(squares * square)))
  const gap = 2
  const width = sides.reduce((sum, side) => sum + side + gap, 0)
  const texture = textures.createCanvas(EFFECTS_TEXTURE, width, Math.max(...sides))
  if (!texture) return

  texture.context.imageSmoothingQuality = 'high'
  let x = 0
  entries.forEach(([name], i) => {
    texture.context.drawImage(effectsImage!, i * cell, 0, cell, cell, x, 0, sides[i], sides[i])
    texture.add(name, 0, x, 0, sides[i], sides[i])
    x += sides[i] + gap
  })
  texture.refresh()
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
