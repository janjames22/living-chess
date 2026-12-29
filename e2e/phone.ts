import type { Page } from '@playwright/test'
import { Chess, type Square } from 'chess.js'
import {
  FILES,
  RANKS,
  fileAndRank,
  fitBoard,
  isLightSquare,
  squareCorner,
} from '../src/board/layout'

/** What one square looks like: a small thumbnail as a list of colour values. */
type Thumbnail = number[]
type Photo = Map<Square, Thumbnail>

const RANKS_FROM_TOP = [...RANKS].reverse()

/** Taps the middle of a square, as a finger would. */
export async function tap(page: Page, square: Square): Promise<void> {
  const { box, layout } = await findBoard(page)
  const { file, rank } = fileAndRank(square)
  const corner = squareCorner(layout, file, rank)
  await page.touchscreen.tap(
    box.x + corner.x + layout.square / 2,
    box.y + corner.y + layout.square / 2,
  )
}

/** Takes a photo of the board and cuts it into 64 thumbnails. */
export async function photograph(page: Page): Promise<Photo> {
  const { layout } = await findBoard(page)
  const png = await page.getByTestId('board').screenshot({ scale: 'css' })

  const areas = FILES.flatMap((fileName, file) =>
    RANKS.map((rankName, rank) => {
      const { x, y } = squareCorner(layout, file, rank)
      // The outer fifths hold the file letters and rank numbers, so leave them out
      const edge = layout.square / 5
      return {
        square: `${fileName}${rankName}` as Square,
        x: x + edge,
        y,
        width: layout.square - edge * 2,
        height: layout.square,
      }
    }),
  )

  const thumbnails = await page.evaluate(
    async ({ data, areas }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()

      const canvas = new OffscreenCanvas(12, 12)
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      return areas.map(({ square, x, y, width, height }): [Square, number[]] => {
        context.drawImage(image, x, y, width, height, 0, 0, 12, 12)
        return [square, [...context.getImageData(0, 0, 12, 12).data]]
      })
    },
    { data: png.toString('base64'), areas },
  )
  return new Map(thumbnails)
}

/**
 * Reads the pieces off a photo, using a photo of the starting position as the
 * key. Gives a board like chess.js does: capitals are White, dots are empty.
 *
 * The starting position has no White queen or Black king on a dark square, and
 * no Black queen or White king on a light one, so it can't recognise those.
 */
export function readPieces(photo: Photo, start: Photo): string[] {
  const startingPieces = piecesOf(new Chess())

  return RANKS_FROM_TOP.map((rankName) =>
    FILES.map((fileName) => {
      const square = `${fileName}${rankName}` as Square
      let best = { name: '?', difference: Infinity }

      for (const [known, thumbnail] of start) {
        if (isLight(known) !== isLight(square)) continue
        const difference = compare(photo.get(square)!, thumbnail)
        if (difference < best.difference) {
          best = { name: startingPieces.get(known) ?? '.', difference }
        }
      }
      return best.name
    }).join(' '),
  )
}

/** The same kind of board, straight from chess.js. */
export function expectedPieces(chess: Chess): string[] {
  const pieces = piecesOf(chess)
  return RANKS_FROM_TOP.map((rankName) =>
    FILES.map((fileName) => pieces.get(`${fileName}${rankName}`) ?? '.').join(' '),
  )
}

async function findBoard(page: Page) {
  const box = await page.getByTestId('board').boundingBox()
  if (!box) throw new Error('The board is not on screen')
  return { box, layout: fitBoard(box.width, box.height) }
}

function piecesOf(chess: Chess): Map<Square, string> {
  return new Map(
    chess
      .board()
      .flat()
      .filter((piece) => piece !== null)
      .map(({ square, type, color }) => [square, color === 'w' ? type.toUpperCase() : type]),
  )
}

function isLight(square: Square): boolean {
  const { file, rank } = fileAndRank(square)
  return isLightSquare(file, rank)
}

function compare(a: Thumbnail, b: Thumbnail): number {
  return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0)
}
