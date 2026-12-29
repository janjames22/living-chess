import { expect, test } from '@playwright/test'
import { Chess, type Square } from 'chess.js'
import { expectedPieces, photograph, readPieces, tap } from './phone'

let problems: string[]

test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })

  await page.goto('/')
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true')
})

test.afterEach(() => {
  expect(problems).toEqual([])
})

test('the board opens and fills a small phone screen', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Living Chess' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText("White's turn")

  // React runs effects twice in development, but only one board may start
  const canvas = page.getByTestId('board').locator('canvas')
  await expect(canvas).toHaveCount(1)

  // 8 squares of 45 px fill the 360 px screen
  const box = await canvas.boundingBox()
  expect(box?.width).toBeCloseTo(360, 0)

  await page.screenshot({ path: 'test-results/start.png' })
})

test.describe('a whole game', () => {
  // Fewer pixels to draw, so the game plays faster. The test above covers sharp screens
  test.use({ deviceScaleFactor: 1 })

  test('two people can play a whole game on one phone', async ({ page }) => {
    const start = await photograph(page)
    const chess = new Chess()
    const status = page.getByRole('status')

    // White takes en passant, promotes on a capture, and mates with the new
    // queen. Both sides castle. A move starts before the last slide has ended.
    const moves =
      'a2a4 e7e5 a4a5 b7b5 a5b6 g8f6 b6b7 f8c5 b7a8 e8g8 ' +
      'g1f3 d7d6 e2e3 f6g4 f1d3 a7a5 e1g1 a5a4 a8e4 a4a3 e4h7'

    for (const move of moves.split(' ')) {
      const from = move.slice(0, 2) as Square
      const to = move.slice(2) as Square

      await tap(page, from)
      await tap(page, to)

      chess.move({ from, to, promotion: 'q' })
      if (!chess.isGameOver()) {
        await expect(status).toHaveText(chess.turn() === 'w' ? "White's turn" : "Black's turn")
      }
    }

    await expect(status).toHaveText('Checkmate! White wins')

    // The last slide ends with every piece where chess.js says it is
    await expect
      .poll(async () => readPieces(await photograph(page), start))
      .toEqual(expectedPieces(chess))
    await page.screenshot({ path: 'test-results/checkmate.png' })

    // The game is over, so nothing moves any more
    await tap(page, 'a3')
    await tap(page, 'b2')
    await expect(status).toHaveText('Checkmate! White wins')
  })
})
