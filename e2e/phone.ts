import { expect, type Page } from '@playwright/test'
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
export type Photo = Map<Square, Thumbnail>

const RANKS_FROM_TOP = [...RANKS].reverse()

// Two photos of the same square are the same, and the smallest mark changes it by over 3000
const NOISE = 500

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

/**
 * Plays moves by tapping, and makes the same moves in `chess`. Moves are written
 * like "e2e4", or "a7a8n" to choose a knight when the picker opens.
 */
export async function play(page: Page, chess: Chess, moves: string): Promise<void> {
  const names: Record<string, string> = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }

  for (const move of moves.split(' ')) {
    const from = move.slice(0, 2) as Square
    const to = move.slice(2, 4) as Square
    const promotion = move[4]

    await skipScene(page)
    await tap(page, from)
    await tap(page, to)
    if (promotion) await page.getByRole('button', { name: names[promotion] }).click()
    chess.move({ from, to, promotion })
  }
}

/** Taps the dark edge above the board if a scene is playing, which skips to its end. */
export async function skipScene(page: Page): Promise<void> {
  const board = page.getByTestId('board')
  if ((await board.getAttribute('data-acting')) === 'false') return

  const { box } = await findBoard(page)
  await page.touchscreen.tap(box.x + box.width / 2, box.y + 3)
  await expect(board).toHaveAttribute('data-acting', 'false', { timeout: 300 })
  // Phaser reads the next tap with the camera it last drew with
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
}

/** Sets the phone to reduce motion, so two photos of the same board are the same. */
export async function holdStill(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(100) // a few frames, for the breathing to stop
}

/** Waits until the pieces on screen stand where chess.js says they do. */
export async function expectBoard(page: Page, start: Photo, chess: Chess): Promise<void> {
  await expect
    .poll(async () => readPieces(await photograph(page), start, chess))
    .toEqual(expectedPieces(chess))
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
 * no Black queen or White king on a light one, so it can't recognise those. Nor
 * can it recognise a king who is mated, because he kneels: it only sees that
 * somebody is there.
 */
function readPieces(photo: Photo, start: Photo, chess: Chess): string[] {
  const [beaten] = chess.isCheckmate()
    ? chess.findPiece({ type: 'k', color: chess.turn() })
    : []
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
      if (square === beaten && best.name !== '.') return chess.turn() === 'w' ? 'K' : 'k'
      return best.name
    }).join(' '),
  )
}

/** The same kind of board, straight from chess.js. */
function expectedPieces(chess: Chess): string[] {
  const pieces = piecesOf(chess)
  return RANKS_FROM_TOP.map((rankName) =>
    FILES.map((fileName) => pieces.get(`${fileName}${rankName}`) ?? '.').join(' '),
  )
}

/** The squares that look different in two photos, from a1 to h8. */
export function changedSquares(before: Photo, after: Photo): Square[] {
  return [...before.keys()].filter(
    (square) => compare(before.get(square)!, after.get(square)!) > NOISE,
  )
}

async function findBoard(page: Page) {
  const box = await page.getByTestId('board').boundingBox()
  if (!box) throw new Error('The board is not on screen')

  // The tray below the board belongs to the side at the bottom
  const near = await page.locator('.tray.near').getAttribute('aria-label')
  const bottom = near?.startsWith('Taken by Black') ? 'b' : 'w'
  return { box, layout: fitBoard(box.width, box.height, bottom) }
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
