import { expect, test } from '@playwright/test'

test('the empty board opens and fills a small phone screen', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })

  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Living Chess' })).toBeVisible()

  const board = page.getByTestId('board')
  await expect(board).toHaveAttribute('data-ready', 'true')

  // React runs effects twice in development, but only one game may start
  const canvas = board.locator('canvas')
  await expect(canvas).toHaveCount(1)

  // 8 squares of 45 px fill the 360 px screen
  const box = await canvas.boundingBox()
  expect(box?.width).toBeCloseTo(360, 0)

  await page.screenshot({ path: 'test-results/empty-board.png' })
  expect(problems).toEqual([])
})
