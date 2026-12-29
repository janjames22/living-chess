import { expect, test, type Page } from '@playwright/test'
import { Chess } from 'chess.js'
import { expectBoard, holdStill, photograph, play, tap } from './phone'

// Fewer pixels to draw, so the game plays faster
test.use({ deviceScaleFactor: 1 })

const SAVED = 'living-chess/friend-game'

let problems: string[]

test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  await open(page)
})

test.afterEach(() => {
  expect(problems).toEqual([])
})

async function open(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true')
}

async function startBotGame(page: Page, level: string, color: 'White' | 'Black'): Promise<void> {
  await page.getByRole('button', { name: 'New game' }).click()
  const dialog = page.getByRole('dialog', { name: 'New game' })
  await dialog.getByRole('radio', { name: 'The bot' }).tap()
  await dialog.getByRole('radio', { name: level }).tap()
  await dialog.getByRole('radio', { name: color }).tap()
  await page.screenshot({ path: `test-results/new-game-${color}.png` })
  await dialog.getByRole('button', { name: 'Start' }).click()
}

/** Waits for the bot's move, and makes it in `chess` too. */
async function botMoves(page: Page, chess: Chess): Promise<void> {
  await expect(page.getByRole('status')).toHaveText(/Your turn$/, { timeout: 10_000 })
  const saved = await page.evaluate((key) => localStorage.getItem(key)!, SAVED)
  const { moves } = JSON.parse(saved) as { moves: string[] }
  expect(moves).toHaveLength(chess.history().length + 1)
  chess.move(moves.at(-1)!)
}

test('the bot answers, needs no network, and has its pieces to itself', async ({ page, context }) => {
  const start = await photograph(page)
  const chess = new Chess()
  const status = page.getByRole('status')

  await startBotGame(page, '5, Expert', 'White')
  await expect(status).toHaveText('Your turn')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Flip' })).toBeHidden()

  await play(page, chess, 'e2e4')
  await expect(status).toHaveText('Bot is thinking…')
  await tap(page, 'd7') // these taps only skip the scene
  await tap(page, 'd5')
  await botMoves(page, chess)
  await expectBoard(page, start, chess)

  // Like airplane mode. Only from here, because the development server sends the bot's
  // worker as a file of its own. In the built app it is part of the page
  await context.setOffline(true)
  await play(page, chess, 'g1f3')
  await botMoves(page, chess)
  await expectBoard(page, start, chess)

  // Undo takes back the bot's move and yours
  await page.getByRole('button', { name: 'Undo' }).click()
  chess.undo()
  chess.undo()
  await expect(status).toHaveText('Your turn')
  await expectBoard(page, start, chess)
  await context.setOffline(false)
})

test('you can take a move back while the bot is thinking', async ({ page }) => {
  const start = await photograph(page)
  await startBotGame(page, '3, Medium', 'White')
  await play(page, new Chess(), 'e2e4')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('status')).toHaveText('Your turn')

  await page.waitForTimeout(1200) // longer than the bot ever waits
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expectBoard(page, start, new Chess())
})

test('the bot starts when you play Black, on your side of the board', async ({ page }) => {
  const start = await photograph(page)
  const chess = new Chess()
  const mine = page.getByRole('img', { name: 'Taken by Black' })

  await startBotGame(page, '1, Beginner', 'Black')
  await expect(mine).toHaveClass('tray near')
  await botMoves(page, chess)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expectBoard(page, start, chess)

  await play(page, chess, 'g8f6')
  await botMoves(page, chess)
  await expect(mine).toHaveClass('tray near')
  await holdStill(page)
  await expectBoard(page, start, chess)
  await page.screenshot({ path: 'test-results/bot-as-white.png' })
})

test('a bot game goes on after closing the app, to the end', async ({ page }) => {
  // The app was closed while the bot was about to give mate
  await page.evaluate(
    ([key, game]) => localStorage.setItem(key, game),
    [
      SAVED,
      JSON.stringify({
        version: 1,
        moves: ['f2f3', 'e7e5', 'g2g4'],
        flips: false,
        rival: 'bot',
        level: 2,
        you: 'w',
      }),
    ],
  )
  await open(page)

  const result = page.getByRole('dialog', { name: 'Bot wins!' })
  await expect(result).toBeVisible()
  await expect(page.locator('.status')).toHaveText('Checkmate! Bot wins')
  await page.screenshot({ path: 'test-results/bot-wins.png' })

  // Straight into the next game, against the same bot
  await result.getByRole('button', { name: 'Play again' }).click()
  await expect(page.getByRole('status')).toHaveText('Your turn')
  await play(page, new Chess(), 'e2e4')
  await expect(page.getByRole('status')).toHaveText('Bot is thinking…')
  await expect(page.getByRole('status')).toHaveText('Your turn')

  // And back to a friend
  await page.getByRole('button', { name: 'New game' }).click()
  const dialog = page.getByRole('dialog', { name: 'New game' })
  await expect(dialog.getByRole('radio', { name: '2, Easy' })).toBeChecked()
  await dialog.getByRole('radio', { name: 'A friend' }).tap()
  await dialog.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('status')).toHaveText("White's turn")
  await expect(page.getByRole('button', { name: 'Flip: off' })).toBeVisible()
})
