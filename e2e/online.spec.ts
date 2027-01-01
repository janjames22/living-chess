import { expect, test, type Browser, type Page } from '@playwright/test'
import { Chess } from 'chess.js'
import { build, preview, type PreviewServer } from 'vite'
import { expectBoard, photograph, play, tap } from './phone'
import { createPretendSupabase, SUPABASE_URL } from './pretendSupabase'

// The built app, because it has the address of a server only when it is built with one
test.describe.configure({ mode: 'default' })
test.use({ deviceScaleFactor: 1 }) // fewer pixels to draw

const port = 4280 + Number(process.env.TEST_PARALLEL_INDEX)
const address = `http://localhost:${port}/`

let server: PreviewServer
let problems: string[]

test.beforeAll(async () => {
  const outDir = test.info().outputPath('online')
  process.env.VITE_SUPABASE_URL = SUPABASE_URL
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_pretend'
  process.env.VITE_SUPABASE_REGION = 'eu-west-1'
  await build({ logLevel: 'error', build: { outDir } })
  delete process.env.VITE_SUPABASE_URL
  delete process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  delete process.env.VITE_SUPABASE_REGION
  server = await preview({ logLevel: 'error', build: { outDir }, preview: { port, strictPort: true } })
})
test.afterAll(() => server.close())

test.beforeEach(() => {
  problems = []
})
test.afterEach(async ({ browser }) => {
  // Phones that stay open go on drawing, and slow the next test down
  for (const phone of browser.contexts()) await phone.close()
  expect(problems).toEqual([])
})

async function open(page: Page, url = address): Promise<void> {
  await page.goto(url)
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true')
}

/** Another phone, with its own storage. Service workers would hide requests from the test. */
async function createPhone(browser: Browser, supabase: ReturnType<typeof createPretendSupabase>) {
  const { viewport, deviceScaleFactor, isMobile, hasTouch } = test.info().project.use
  const phone = await browser.newContext({
    ...{ viewport, deviceScaleFactor, isMobile, hasTouch },
    serviceWorkers: 'block',
  })
  const line = await supabase.connect(phone)
  const page = await phone.newPage()
  page.on('pageerror', (error) => problems.push(error.message))
  return { page, line, status: page.getByRole('status') }
}

async function openRoom(page: Page, clock?: string): Promise<string> {
  await page.getByRole('button', { name: 'New game' }).click()
  const dialog = page.getByRole('dialog', { name: 'New game' })
  await dialog.getByRole('radio', { name: 'Online' }).tap()
  if (clock) await dialog.getByRole('radio', { name: clock, exact: true }).tap()
  await page.screenshot({ path: 'test-results/online-new-game.png' })
  await dialog.getByRole('button', { name: 'Open a room' }).click()
  const invitation = page.getByRole('dialog', { name: 'Invite a friend' })
  await expect(invitation).toBeVisible()
  await page.screenshot({ path: 'test-results/online-invite.png' })
  return (await invitation.locator('.code').textContent())!
}

test('two phones play a whole game through a link', async ({ browser }) => {
  const supabase = createPretendSupabase()
  const ann = await createPhone(browser, supabase)
  const ben = await createPhone(browser, supabase)
  await open(ann.page)
  const start = await photograph(ann.page)
  const code = await openRoom(ann.page)
  await ann.page.getByRole('button', { name: 'See the board' }).click()
  await expect(ann.status).toHaveText('Waiting for a friend')

  await open(ben.page, `${address}#join=${code}`)
  await expect(ben.status).toHaveText("Rival's turn")
  expect(ben.page.url()).toBe(address)
  await expect(ann.status).toHaveText('Your turn')
  await expect(ben.page.getByRole('img', { name: 'Taken by Black' })).toHaveClass('tray near')

  const chess = new Chess()
  await tap(ben.page, 'e2') // not his piece
  await tap(ben.page, 'e4')
  await play(ann.page, chess, 'f2f3')
  await expect(ben.status).toHaveText('Your turn')
  await expectBoard(ben.page, start, chess)
  await ann.page.screenshot({ path: 'test-results/online-game.png' })
  await play(ben.page, chess, 'e7e5')
  await expect(ann.status).toHaveText('Your turn')
  await play(ann.page, chess, 'g2g4')
  await expect(ben.status).toHaveText('Your turn')
  await play(ben.page, chess, 'd8h4')

  await expect(ben.page.getByRole('dialog', { name: 'You win!' })).toBeVisible()
  const lost = ann.page.getByRole('dialog', { name: 'Rival wins!' })
  await expect(lost).toBeVisible()
  expect(supabase.games[0]).toMatchObject({ status: 'finished', result: 'b', end_reason: 'checkmate' })

  await lost.getByRole('button', { name: 'New game' }).click()
  await expect(ann.page.getByRole('dialog', { name: 'New game' })).toBeVisible()
  await expect(ann.page.locator('.status')).toHaveText("White's turn")
})

test('the app returns to the game, and gets over a lost connection', async ({ browser }) => {
  const supabase = createPretendSupabase()
  const ann = await createPhone(browser, supabase)
  const ben = await createPhone(browser, supabase)
  const code = await open(ann.page).then(() => openRoom(ann.page))

  // Ben types the code. At first he gets it wrong
  await open(ben.page)
  const start = await photograph(ben.page)
  await ben.page.getByRole('button', { name: 'New game' }).click()
  const dialog = ben.page.getByRole('dialog', { name: 'New game' })
  await dialog.getByRole('radio', { name: 'Online' }).tap()
  const input = dialog.getByRole('textbox', { name: "Your friend's code" })
  await input.fill(code === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA')
  await dialog.getByRole('button', { name: 'Join' }).click()
  await expect(dialog.getByRole('alert')).toContainText('no open room')
  await ben.page.screenshot({ path: 'test-results/online-wrong-code.png' })
  await input.fill(code.toLowerCase())
  await dialog.getByRole('button', { name: 'Join' }).click()
  await expect(ben.status).toHaveText("Rival's turn")
  await expect(ann.status).toHaveText('Your turn')

  const chess = new Chess()
  await ben.line.cut()
  await play(ann.page, chess, 'e2e4')
  await expect(ann.status).toHaveText("Rival's turn")
  ben.line.restore()
  await expect(ben.status).toHaveText('Your turn', { timeout: 20_000 })
  await expectBoard(ben.page, start, chess)

  // Ann's connection is gone while she moves, and comes back
  await play(ben.page, chess, 'e7e5')
  await expect(ann.status).toHaveText('Your turn')
  await ann.line.cut()
  await play(ann.page, chess, 'g1f3')
  await expect(ann.page.getByRole('heading', { name: 'No connection' })).toBeVisible()
  await ann.page.screenshot({ path: 'test-results/online-no-connection.png' })
  ann.line.restore()
  await expect(ben.status).toHaveText('Your turn', { timeout: 10_000 })

  // Ben closes the app and opens it again
  await open(ben.page)
  await expect(ben.status).toHaveText('Your turn')
  await expectBoard(ben.page, start, chess)
  await play(ben.page, chess, 'b8c6')
  await expect(ann.status).toHaveText('Your turn')

  // A draw offer that he refuses by moving on, and then she gives up
  await ann.page.getByRole('button', { name: 'Offer draw' }).click()
  await expect(ben.page.getByRole('button', { name: 'Accept draw' })).toBeVisible()
  await expect(ben.page.getByRole('heading', { name: 'offers a draw' })).toBeVisible()
  await ben.page.screenshot({ path: 'test-results/online-draw-offer.png' })
  await play(ann.page, chess, 'f1b5')
  await expect(ben.status).toHaveText('Your turn')
  await play(ben.page, chess, 'a7a6')
  await expect(ann.page.getByRole('button', { name: 'Offer draw' })).toBeEnabled()
  await ann.page.getByRole('button', { name: 'Give up' }).click()
  await ann.page.getByRole('dialog').getByRole('button', { name: 'Give up' }).click()
  await expect(ben.page.getByRole('dialog', { name: 'You win!' })).toBeVisible()
  await ben.page.screenshot({ path: 'test-results/online-gave-up.png' })
})

test('the clocks run on both phones, and the one who waits too long loses', async ({ browser }) => {
  test.slow() // it really waits for a clock to run out, and for a rival to be away
  const supabase = createPretendSupabase()
  const ann = await createPhone(browser, supabase)
  const ben = await createPhone(browser, supabase)
  await open(ann.page)
  const code = await openRoom(ann.page, '5 min')
  await ann.page.getByRole('button', { name: 'See the board' }).click()
  await open(ben.page, `${address}#join=${code}`)
  const time = (page: Page, color: string) => page.getByRole('timer', { name: `${color}'s time` })
  await expect(time(ann.page, 'White')).toHaveClass('clock runs')
  await expect(time(ann.page, 'White')).toHaveText(/^4:5\d$/)
  await expect(time(ben.page, 'Black')).toHaveText('5:00')

  const chess = new Chess()
  await play(ann.page, chess, 'e2e4')
  await expect(time(ben.page, 'Black')).toHaveClass('clock runs')
  await expect(time(ann.page, 'Black')).toHaveClass('clock runs')
  await ben.page.screenshot({ path: 'test-results/online-clocks.png' })

  // They talk
  await ann.page.getByRole('button', { name: 'Say something' }).click()
  const words = ann.page.getByRole('dialog', { name: 'Say something' })
  await expect(words.locator('.emotes button')).toHaveCount(6)
  await ann.page.screenshot({ path: 'test-results/online-emotes.png' })
  await words.getByRole('button', { name: 'Nice move!' }).click()
  await expect(ben.page.locator('.edge.far .speech')).toContainText('Nice move!')
  await expect(ann.page.locator('.edge.near .speech')).toContainText('Nice move!')
  await ben.page.screenshot({ path: 'test-results/online-speech.png' })
  await expect(ben.page.locator('.speech p')).toHaveCount(0)
  await expect(ann.page.getByRole('button', { name: 'Say something' })).toBeEnabled()

  // Ben looks at another app for a while, and comes back
  const lookAway = (hidden: boolean) =>
    ben.page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  const away = ann.page.getByRole('heading', { name: 'is away' })
  await lookAway(true)
  await expect(away).toBeVisible({ timeout: 10_000 })
  await ann.page.screenshot({ path: 'test-results/online-away.png' })
  await lookAway(false)
  await expect(away).toHaveCount(0)
  await ben.line.cut()
  await expect(away).toBeVisible({ timeout: 10_000 })
  ben.line.restore()
  await expect(away).toHaveCount(0, { timeout: 20_000 })

  // Most of Ben's time goes by, and all of it runs out while Ann watches
  const now = new Date().toISOString()
  Object.assign(supabase.games[0], { black_ms: 15_000, turn_started_at: now, updated_at: now })
  await open(ann.page)
  await open(ben.page)
  await expect(time(ben.page, 'Black')).toHaveClass('clock runs low')
  await expect(time(ben.page, 'Black')).toHaveText(/^0:[01]\d\.\d$/)
  await ben.page.screenshot({ path: 'test-results/online-low-time.png' })
  await expect(ann.page.getByRole('dialog', { name: 'You win!' })).toBeVisible({ timeout: 25_000 })
  await expect(ben.page.getByRole('dialog', { name: 'Rival wins!' })).toContainText('You ran out of time.')
  await expect(time(ben.page, 'Black')).toHaveText('0:00.0')
  await ben.page.screenshot({ path: 'test-results/online-time-up.png' })
})

test('two strangers find each other, and one of them would rather play the bot', async ({ browser }) => {
  const supabase = createPretendSupabase()
  const ann = await createPhone(browser, supabase)
  const ben = await createPhone(browser, supabase)
  const look = async (page: Page) => {
    await page.getByRole('button', { name: 'New game' }).click()
    const dialog = page.getByRole('dialog', { name: 'New game' })
    await dialog.getByRole('radio', { name: 'Online' }).tap()
    await dialog.getByRole('radio', { name: 'Anyone' }).tap()
    await page.screenshot({ path: 'test-results/quick-new-game.png' })
    await dialog.getByRole('button', { name: 'Find a rival' }).click()
  }
  await open(ann.page)
  await look(ann.page)
  await expect(ann.status).toHaveText('Looking for a rival')
  await ann.page.screenshot({ path: 'test-results/quick-looking.png' })
  await open(ben.page)
  await look(ben.page)
  await expect(ben.status).toHaveText(/turn$/)
  await expect(ann.status).toHaveText(/turn$/)
  const starts = (await ann.status.textContent()) === 'Your turn' ? ann : ben
  const waits = starts === ann ? ben : ann
  await play(starts.page, new Chess(), 'e2e4')
  await expect(waits.status).toHaveText('Your turn')
  await waits.page.screenshot({ path: 'test-results/quick-started.png' })

  await waits.page.getByRole('button', { name: 'Cancel game' }).click()
  for (const { page } of [ann, ben]) {
    await expect(page.getByRole('dialog', { name: 'Game cancelled' })).toBeVisible()
  }
  await ann.page.screenshot({ path: 'test-results/quick-cancelled.png' })
  await ann.page.getByRole('dialog').getByRole('button', { name: 'New game' }).click()
  await ann.page.getByRole('dialog', { name: 'New game' }).getByRole('button', { name: 'Cancel' }).click()
  await look(ann.page)
  await ann.page.getByRole('button', { name: 'Play the bot' }).click()
  const dialog = ann.page.getByRole('dialog', { name: 'New game' })
  await expect(dialog.getByRole('radio', { name: 'The bot' })).toBeChecked()
  expect(supabase.games.filter(({ status }) => status !== 'finished')).toEqual([])
})

test('friend and bot games send nothing to the server', async ({ browser }) => {
  const supabase = createPretendSupabase()
  const { page } = await createPhone(browser, supabase)
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  page.on('websocket', (socket) => requests.push(socket.url()))
  await open(page)
  await play(page, new Chess(), 'e2e4 e7e5')
  expect(requests.filter((url) => url.includes('supabase'))).toEqual([])

  // Nothing at all after the start, not even a picture for a menu
  requests.length = 0
  await page.getByRole('button', { name: 'New game' }).click()
  await page.getByRole('dialog', { name: 'New game' }).getByRole('radio', { name: 'The bot' }).tap()
  await expect(page.locator('.segment .art-icon')).toHaveCount(3)
  await page.waitForTimeout(300)
  expect(requests.filter((url) => !url.startsWith('blob:'))).toEqual([]) // a blob is in memory already
})

test('a player deletes their online data, and the rival wins', async ({ browser }) => {
  const supabase = createPretendSupabase()
  const ann = await createPhone(browser, supabase)
  const ben = await createPhone(browser, supabase)
  const code = await open(ann.page).then(() => openRoom(ann.page))
  await open(ben.page, `${address}#join=${code}`)
  await expect(ann.status).toHaveText('Your turn')
  const { player } = ann.line.guest
  expect(JSON.stringify(supabase.games)).toContain(player)

  const ask = async () => {
    await ann.page.getByRole('button', { name: 'Settings' }).click()
    await ann.page.screenshot({ path: 'test-results/online-settings.png' })
    await ann.page.getByRole('button', { name: 'Delete my online data' }).click()
  }
  const sure = ann.page.getByRole('dialog', { name: 'Delete your online data?' })
  await ask()
  await ann.page.screenshot({ path: 'test-results/online-delete.png' })
  await sure.getByRole('button', { name: 'Keep it' }).click()
  await expect(sure).toBeHidden()
  await expect(ann.status).toHaveText('Your turn')

  // Without a connection nothing happens, and it says so
  await ann.line.cut()
  await ask()
  await sure.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(sure.getByRole('alert')).toContainText('try again', { timeout: 20_000 })
  await ann.page.screenshot({ path: 'test-results/online-delete-failed.png' })
  ann.line.restore()
  await sure.getByRole('button', { name: 'Delete', exact: true }).click()
  const gone = ann.page.getByRole('dialog', { name: 'Your online data is deleted' })
  await expect(gone).toBeVisible()
  await ann.page.screenshot({ path: 'test-results/online-deleted.png' })
  await gone.getByRole('button', { name: 'Done' }).click()

  await expect(ben.page.getByRole('dialog', { name: 'You win!' })).toBeVisible({ timeout: 20_000 })
  await expect(ben.page.locator('h1')).toHaveText('You and a guest')
  await ben.page.screenshot({ path: 'test-results/online-rival-deleted.png' })
  expect(JSON.stringify(supabase.games)).not.toContain(player)
  expect(await ann.page.evaluate(() => Object.keys(localStorage))).not.toContain('living-chess/guest')

  // Also after opening the app again. Then she plays as somebody new
  await open(ann.page)
  await expect(ann.status).toHaveText("White's turn")
  await openRoom(ann.page)
  expect(supabase.games).toHaveLength(2)
  expect(JSON.stringify(supabase.games)).not.toContain(player)
})
