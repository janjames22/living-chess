import { expect, test, type Page } from '@playwright/test'
import { Chess } from 'chess.js'
import { changedSquares, expectBoard, holdStill, photograph, play, skipScene, tap } from './phone'

let problems: string[]

function watch(page: Page) {
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
}

test.beforeEach(async ({ page }) => {
  problems = []
  watch(page)

  await page.goto('/')
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true')
})

/** The position before the last move. */
function before(chess: Chess): string {
  return chess.history({ verbose: true }).at(-1)!.before
}

test.afterEach(() => {
  expect(problems).toEqual([])
})

test('the board opens and fills a small phone screen', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Living Chess' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText("White's turn")

  // React runs effects twice in development, but only one board may start
  const canvas = page.getByTestId('board').locator('canvas')
  await expect(canvas).toHaveCount(1)

  // 8 squares of 45 px fill the 360 px screen. The canvas is a little taller, so
  // a picked-up piece on the top row has room to rise
  const box = await canvas.boundingBox()
  expect(box?.width).toBeCloseTo(360, 0)
  expect(box?.height).toBeGreaterThan(370)

  await page.screenshot({ path: 'test-results/start.png' })
})

test('the game still opens and plays when the painted art does not load', async ({ page }) => {
  await holdStill(page)
  const painted = await photograph(page)
  await page.route('**/art/*', (route) => route.abort())
  await page.reload()
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true')
  await holdStill(page)

  const simple = await photograph(page)
  expect(changedSquares(painted, simple)).toContain('e2') // the simple pawn is back
  const chess = new Chess()
  await play(page, chess, 'e2e4 d7d5 e4d5')
  await expectBoard(page, simple, chess)
  problems = [] // the browser reports the missing picture
})

test.describe('playing', () => {
  // Fewer pixels to draw, so the game plays faster. The test above covers sharp screens
  test.use({ deviceScaleFactor: 1 })

  test('two people can play a whole game on one phone', async ({ page }) => {
    const start = await photograph(page)
    const chess = new Chess()
    const status = page.getByRole('status')

    // White takes en passant, promotes on a capture, and mates with the new
    // queen. Both sides castle. A move starts before the last slide has ended.
    const moves =
      'a2a4 e7e5 a4a5 b7b5 a5b6 g8f6 b6b7 f8c5 b7a8q e8g8 ' +
      'g1f3 d7d6 e2e3 f6g4 f1d3 a7a5 e1g1 a5a4 a8e4 a4a3 e4h7'

    for (const move of moves.split(' ')) {
      await play(page, chess, move)
      if (!chess.isGameOver()) {
        await expect(status).toHaveText(chess.turn() === 'w' ? "White's turn" : "Black's turn")
      }
    }

    // The board stays in view for a moment, then the result opens over it
    await expect(status).toHaveText('Checkmate! White wins')
    const result = page.getByRole('dialog', { name: 'White wins!' })
    await expect(result).toBeVisible()
    await page.screenshot({ path: 'test-results/result.png' })

    await result.getByRole('button', { name: 'See the board' }).click()
    await expect(result).toBeHidden()
    await expectBoard(page, start, chess)
    await page.screenshot({ path: 'test-results/checkmate.png' })

    // The game is over, so nothing moves any more
    await tap(page, 'a3')
    await tap(page, 'b2')
    await expect(status).toHaveText('Checkmate! White wins')

    // There is no game left to lose, so there is no warning
    await page.getByRole('button', { name: 'New game' }).click()
    const newGame = page.getByRole('dialog', { name: 'New game' })
    await expect(newGame).not.toContainText('will be lost')
    await newGame.getByRole('button', { name: 'Start' }).click()
    await expect(status).toHaveText("White's turn")
    await expectBoard(page, start, new Chess())
  })

  test('a picked-up piece lights up the squares it may go to', async ({ page }) => {
    await holdStill(page)
    const start = await photograph(page)
    const chess = new Chess()
    await play(page, chess, 'e2e4 d7d5')
    await expectBoard(page, start, chess)
    const resting = await photograph(page)
    const lit = async () => changedSquares(resting, await photograph(page))

    await tap(page, 'e4') // it can step forward or take on d5
    await expect.poll(lit).toEqual(['d5', 'e4', 'e5'])

    // g2 is not lit, but Bram is tall: when he is picked up, his head covers part of it
    await tap(page, 'g1')
    await expect.poll(lit).toEqual(['e2', 'f3', 'g1', 'g2', 'h3'])

    await tap(page, 'g1')
    await expect.poll(lit).toEqual([])
  })

  test('a pawn on the last row becomes the piece the player picks', async ({ page }) => {
    await holdStill(page)
    const start = await photograph(page)
    const chess = new Chess()
    await play(page, chess, 'a2a4 e7e5 a4a5 b7b5 a5b6 g8f6 b6b7 f8c5')
    await expectBoard(page, start, chess)
    const resting = await photograph(page)

    // Tapping beside the picker puts the pawn back
    const picker = page.getByRole('dialog', { name: 'Your pawn becomes a…' })
    await tap(page, 'b7')
    await tap(page, 'a8')
    await expect(picker).toBeVisible()
    await page.screenshot({ path: 'test-results/picker.png' })
    await page.touchscreen.tap(180, 20)
    await expect(picker).toBeHidden()
    expect(changedSquares(resting, await photograph(page))).toEqual([])

    await play(page, chess, 'b7a8n')
    await expect(picker).toBeHidden()
    await expectBoard(page, start, chess)
  })

  test('characters breathe, unless the phone is set to reduce motion', async ({ page }) => {
    const board = page.getByTestId('board')
    const moment = async () => (await board.screenshot()).toString('base64')

    const first = await moment()
    await expect.poll(moment).not.toBe(first)

    await holdStill(page)
    const still = await moment()
    await page.waitForTimeout(400)
    expect(await moment()).toBe(still)
  })

  test('a scene ends on the same board when it is watched, cut short or skipped', async ({ page }) => {
    const chess = new Chess()
    const still = async () => {
      await holdStill(page)
      const picture = await page.getByTestId('board').screenshot()
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      return picture.toString('base64')
    }
    await play(page, chess, 'a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2')

    // The longest scene there is: a fight, then a promotion
    await play(page, chess, 'b7a8q')
    await page.waitForTimeout(2600)
    const watched = await still()

    for (const ms of [50, 500, 900, 1300]) {
      await page.getByRole('button', { name: 'Undo' }).click()
      await play(page, new Chess(before(chess)), 'b7a8q')
      await page.waitForTimeout(ms)
      await skipScene(page)
      expect(await still(), `cut short after ${ms} ms`).toBe(watched)
    }

    // Turning the phone, or any other new size, ends the scene too
    await page.getByRole('button', { name: 'Undo' }).click()
    await play(page, new Chess(before(chess)), 'b7a8q')
    await page.waitForTimeout(500)
    await page.setViewportSize({ width: 360, height: 600 })
    await page.setViewportSize({ width: 360, height: 640 })
    expect(await still(), 'cut short by a new size').toBe(watched)

    await page.reload() // no scene at all
    await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true')
    expect(await still()).toBe(watched)
  })

  test('a tap in the middle of a close-up lands on the square under the finger', async ({ page }) => {
    const start = await photograph(page)
    const chess = new Chess()
    await play(page, chess, 'e2e4 d7d5 e4d5')
    await page.waitForTimeout(500) // the camera is close by now

    // d5 is in the middle of the picture now, and c7 is where c8 was before
    const box = (await page.getByTestId('board').locator('canvas').boundingBox())!
    await page.touchscreen.tap(box.x + 108, box.y + 47)
    await expect(page.getByTestId('board')).toHaveAttribute('data-acting', 'false', { timeout: 300 })

    // That one tap ended the scene and picked up the pawn as well
    await tap(page, 'c6')
    chess.move('c6')
    await expect(page.getByRole('status')).toHaveText("White's turn")
    await expectBoard(page, start, chess)
  })

  test('the game can be heard, until the player turns the sound off', async ({ page }) => {
    // Writes down how long every sound is that the page really starts, in milliseconds
    await page.addInitScript(() => {
      const heard: number[] = []
      const speakers: AudioContext[] = []
      Object.assign(window, { heard, speakers })
      window.AudioContext = class extends AudioContext {
        constructor(options?: AudioContextOptions) {
          super(options)
          speakers.push(this)
        }
      }
      const { start } = AudioBufferSourceNode.prototype
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.context.state === 'running') heard.push(Math.round(this.buffer!.duration * 1000))
        return start.apply(this, args)
      }
    })
    await page.reload()
    const board = page.getByTestId('board')
    await expect(board).toHaveAttribute('data-ready', 'true')
    const heard = () => page.evaluate(() => (window as unknown as { heard: number[] }).heard)
    const chess = new Chess()
    const settings = page.getByRole('dialog', { name: 'Settings' })
    const sound = settings.getByRole('checkbox', { name: 'Sound effects' })

    await play(page, chess, 'e2e4 d7d5 e4d5')
    await expect(board).toHaveAttribute('data-acting', 'false')
    const [step, jab, puff] = [110, 200, 380]
    expect(await heard()).toEqual(expect.arrayContaining([step, jab, puff]))
    // Phaser would open a second one that plays nothing, and keeps the phone busy after the player has left
    expect(await page.evaluate(() => (window as unknown as { speakers: unknown[] }).speakers.length)).toBe(1)

    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(sound).toBeChecked()
    await settings.getByText('Sound effects').click()
    await expect(sound).not.toBeChecked()
    await page.screenshot({ path: 'test-results/settings-sound.png' })
    await settings.getByRole('button', { name: 'Done' }).click()
    const before = (await heard()).length
    await play(page, chess, 'd8d5')
    await expect(board).toHaveAttribute('data-acting', 'false')
    expect(await heard()).toHaveLength(before)

    await page.reload()
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(sound).not.toBeChecked()
  })

  test('the player sets the speed, and the app remembers it', async ({ page }) => {
    const start = await photograph(page)
    const chess = new Chess()
    const board = page.getByTestId('board')
    const settings = page.getByRole('dialog', { name: 'Settings' })
    const choose = async (name: string) => {
      await page.getByRole('button', { name: 'Settings' }).click()
      await settings.getByText(name, { exact: true }).click()
      await expect(settings.getByRole('radio', { name })).toBeChecked()
      await page.screenshot({ path: 'test-results/settings.png' })
      await settings.getByRole('button', { name: 'Done' }).click()
      await expect(settings).toBeHidden()
    }
    /** How long the board says it is busy after a move. */
    const time = async (move: string) => {
      const busy = board.evaluate(
        (element) =>
          new Promise<number>((done) => {
            let began = 0
            new MutationObserver((_, observer) => {
              if (element.dataset.acting === 'true') began = performance.now()
              else if (began) {
                observer.disconnect()
                done(performance.now() - began)
              }
            }).observe(element, { attributeFilter: ['data-acting'] })
          }),
      )
      await play(page, chess, move)
      return busy
    }

    await choose('Quick')
    await play(page, chess, 'e2e4 d7d5')
    await expect(board).toHaveAttribute('data-acting', 'false')
    const quick = await time('e4d5')
    expect(quick).toBeGreaterThan(400)
    expect(quick).toBeLessThan(900)

    await choose('Off')
    await page.reload()
    await expect(board).toHaveAttribute('data-ready', 'true')
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(settings.getByRole('radio', { name: 'Off' })).toBeChecked()
    await settings.getByRole('button', { name: 'Done' }).click()
    expect(await time('g8f6')).toBeLessThan(400)
    await expectBoard(page, start, chess)
  })

  test('undo gives a captured piece back', async ({ page }) => {
    const start = await photograph(page)
    const chess = new Chess()
    const byWhite = page.getByRole('img', { name: 'Taken by White' })
    const byBlack = page.getByRole('img', { name: 'Taken by Black' })
    const undo = page.getByRole('button', { name: 'Undo' })
    await expect(undo).toBeDisabled()

    await play(page, chess, 'd2d4 e7e5 d4e5 d8g5 a2a3 g5e5 g1f3 a7a6 f3e5')
    await expect(byWhite).toHaveAccessibleName('Taken by White: queen, pawn')
    await expect(byBlack).toHaveAccessibleName('Taken by Black: pawn')

    // Undo doesn't wait for the last slide to end
    await undo.click()
    chess.undo()
    await expect(byWhite).toHaveAccessibleName('Taken by White: pawn')
    await expect(page.getByRole('status')).toHaveText("White's turn")
    await expectBoard(page, start, chess)

    // All the way back to the start
    for (let i = 0; i < 8; i++) await undo.click()
    await expect(undo).toBeDisabled()
    await expect(byBlack).toHaveAccessibleName('Taken by Black: nothing')
    await expectBoard(page, start, new Chess())
  })

  test('a new game warns first when a game is still going', async ({ page }) => {
    const start = await photograph(page)
    const chess = new Chess()
    await play(page, chess, 'e2e4 e7e5')

    const question = page.getByRole('dialog', { name: 'New game' })
    await page.getByRole('button', { name: 'New game' }).click()
    await expect(question).toContainText('The game you are playing will be lost.')
    await question.getByRole('button', { name: 'Keep playing' }).click()
    await expect(question).toBeHidden()
    await expectBoard(page, start, chess)

    await page.getByRole('button', { name: 'New game' }).click()
    await question.getByRole('button', { name: 'Start' }).click()
    await expect(question).toBeHidden()
    await expect(page.getByRole('status')).toHaveText("White's turn")
    await expectBoard(page, start, new Chess())
  })

  test('the board can turn to whoever plays next', async ({ page }) => {
    const start = await photograph(page)
    const chess = new Chess()
    const taken = (color: string) => page.getByRole('img', { name: `Taken by ${color}` })
    const near = (color: string) => expect(taken(color)).toHaveClass('tray near')

    await page.getByRole('button', { name: 'Flip: off' }).click()
    await near('White')
    await play(page, chess, 'e2e4')
    await near('Black')
    await expectBoard(page, start, chess)
    await page.screenshot({ path: 'test-results/black-side.png' })

    // Black taps the squares where they are now
    await play(page, chess, 'd7d5')
    await near('White')
    await play(page, chess, 'e4d5')
    await near('Black')
    await expectBoard(page, start, chess)

    await page.getByRole('button', { name: 'Flip: on' }).click()
    await near('White')
    await expectBoard(page, start, chess)
  })

  test('closing the app loses nothing', async ({ page }) => {
    const start = await photograph(page)
    const chess = new Chess()
    const context = page.context()
    const taken = (app: Page, color: string) => app.getByRole('img', { name: `Taken by ${color}` })
    const reopen = async (app: Page) => {
      await app.close()
      const next = await context.newPage()
      watch(next)
      await next.goto('/')
      await expect(next.getByTestId('board')).toHaveAttribute('data-ready', 'true')
      return next
    }

    // Close it right after a move, while the piece is still sliding
    await play(page, chess, 'e2e4 d7d5 e4d5')
    let app = await reopen(page)
    await expect(app.getByRole('status')).toHaveText("Black's turn")
    await expect(taken(app, 'White')).toHaveAccessibleName('Taken by White: pawn')
    await expectBoard(app, start, chess)

    // Undo still reaches the moves from before, and the Flip choice is kept
    await app.getByRole('button', { name: 'Undo' }).click()
    chess.undo()
    await play(app, chess, 'f2f3 d5e4 g2g4')
    await app.getByRole('button', { name: 'Flip: off' }).click()
    app = await reopen(app)
    await expect(app.getByRole('button', { name: 'Flip: on' })).toBeVisible()
    await expect(taken(app, 'Black')).toHaveClass('tray near')
    await expectBoard(app, start, chess)

    // A new game replaces the old one
    await app.getByRole('button', { name: 'New game' }).click()
    await app.getByRole('dialog').getByRole('button', { name: 'Start' }).click()
    app = await reopen(app)
    await expect(app.getByRole('button', { name: 'Undo' })).toBeDisabled()
    await expectBoard(app, start, new Chess())
  })
})
