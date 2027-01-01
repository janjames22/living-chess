import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { Chess } from 'chess.js'
import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { build, preview, type PreviewServer } from 'vite'
import { expectBoard, photograph, play } from './phone'

// These tests use the built app, because the development server saves nothing on the phone.
// One at a time, so the app is built only once
test.describe.configure({ mode: 'default' })
test.use({ deviceScaleFactor: 1 }) // fewer pixels to draw

const port = 4180 + Number(process.env.TEST_PARALLEL_INDEX)
const address = `http://localhost:${port}/`

let now: string // folder with the app as it is now
let newer: string // the same app after a change
let server: PreviewServer | undefined
let problems: string[]

test.beforeAll(async () => {
  now = test.info().outputPath('now')
  newer = test.info().outputPath('newer')
  await build({ logLevel: 'error', build: { outDir: now } })
  await build({
    logLevel: 'error',
    // After a real change the files have new names too
    build: { outDir: newer, assetsDir: 'newer' },
    plugins: [
      {
        name: 'newer-title',
        transformIndexHtml: (html) => html.replace('<title>', '<title>Newer '),
      },
    ],
  })
})

test.beforeEach(() => {
  problems = []
})

test.afterEach(async () => {
  await stopServer()
  expect(problems).toEqual([])
})

async function startServer(folder: string): Promise<void> {
  server = await preview({
    logLevel: 'error',
    build: { outDir: folder },
    preview: { port, strictPort: true },
  })
}

/** After this nothing answers at the app's address, as in airplane mode. */
async function stopServer(): Promise<void> {
  await server?.close()
  server = undefined
}

/** Opens the app in a new tab, as from the home screen. */
async function open(phone: BrowserContext): Promise<Page> {
  const page = await phone.newPage()
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  await page.goto(address)
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true')
  return page
}

/** The first visit, with internet. It ends when the phone has everything it needs. */
async function visitOnce(phone: BrowserContext): Promise<void> {
  await startServer(now)
  const page = await open(phone)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.close()
  await stopServer()
}

/** Every file of a built app, such as "/index.html". */
function filesIn(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .map((file) => `/${file.replaceAll('\\', '/')}`)
}

/** The files that the phone has kept, written the same way. */
function filesOnPhone(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const names = await caches.keys()
    const files = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()))
    return files.flat().map(({ url }) => new URL(url).pathname)
  })
}

async function startBotGame(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'New game' }).click()
  const dialog = page.getByRole('dialog', { name: 'New game' })
  await dialog.getByRole('radio', { name: 'The bot' }).tap()
  await dialog.getByRole('radio', { name: 'White' }).tap()
  await dialog.getByRole('button', { name: 'Start' }).click()
}

/** Plays your move, then waits for the bot's and makes it in `chess` too. */
async function playAgainstBot(page: Page, chess: Chess, move: string): Promise<void> {
  await play(page, chess, move)
  await expect(page.getByRole('status')).toHaveText('Bot is thinking…')
  await expect(page.getByRole('status')).toHaveText(/Your turn$/, { timeout: 10_000 })
  const saved = await page.evaluate(() => localStorage.getItem('living-chess/friend-game')!)
  chess.move((JSON.parse(saved) as { moves: string[] }).moves.at(-1)!)
}

test('after one visit the app opens and plays with no internet', async ({ context }) => {
  await visitOnce(context)
  await expect(fetch(address)).rejects.toThrow() // really nobody there

  let page = await open(context)
  // Everything is there, also what this test doesn't use. The browser keeps the service worker
  // (sw.js and its workbox file) in a place of its own
  const files = filesIn(now).filter((file) => !/^\/(sw|workbox-\w+)\.js$/.test(file))
  expect((await filesOnPhone(page)).sort()).toEqual(files.sort())

  const start = await photograph(page)
  const chess = new Chess()
  await startBotGame(page)
  await playAgainstBot(page, chess, 'e2e4')
  await expectBoard(page, start, chess)
  await page.close()

  page = await open(context)
  await playAgainstBot(page, chess, 'g1f3')
  await expectBoard(page, start, chess)
  await page.screenshot({ path: 'test-results/offline.png' })
})

test('the page about deleting your data opens, also once the phone has kept the game', async ({ context }) => {
  const heading = (page: Page) => page.getByRole('heading', { name: 'Delete your Living Chess data' })
  await startServer(now)
  const page = await context.newPage()
  await page.goto(`${address}delete-data.html`) // straight from the store, without the game
  await expect(heading(page)).toBeVisible()
  await page.screenshot({ path: 'test-results/delete-data.png', fullPage: true })
  await page.getByRole('link', { name: 'open it there' }).click()
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await stopServer()

  await page.goto(`${address}delete-data.html`) // now it must not be answered with the game
  await expect(heading(page)).toBeVisible()
})

test('a new version waits until the app is opened again', async ({ context }) => {
  // Without workers the bot thinks in the page, which must not need a file of the old version
  await context.addInitScript(() => Reflect.deleteProperty(window, 'Worker'))
  await visitOnce(context)

  await startServer(newer)
  let page = await open(context)
  await expect(page).toHaveTitle('Living Chess')
  const start = await photograph(page)
  const chess = new Chess()
  await startBotGame(page)

  // The new version arrives and replaces the saved files, and then the internet is gone
  await expect
    .poll(async () => (await filesOnPhone(page)).filter((file) => file.startsWith('/assets/')))
    .toEqual([])
  await stopServer()

  await playAgainstBot(page, chess, 'e2e4')
  await expectBoard(page, start, chess)
  await expect(page).toHaveTitle('Living Chess')
  await page.close()

  // Next time it is the new version, with the same game
  page = await open(context)
  await expect(page).toHaveTitle('Newer Living Chess')
  await expectBoard(page, start, chess)
})

test('it has the name and the icons that a phone needs to install it', async ({ page, request }) => {
  await startServer(now)
  await page.goto(address)
  const link = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await (await request.get(new URL(link!, address).href)).json()
  expect(manifest).toMatchObject({
    name: 'Living Chess',
    start_url: '/',
    display: 'standalone',
  })

  // Phones refuse an icon that is missing or has another size than the manifest says
  const icons = [
    ...(manifest.icons as { src: string; sizes: string }[]),
    { src: (await page.locator('link[rel="apple-touch-icon"]').getAttribute('href'))!, sizes: '180x180' },
  ]
  expect(icons.map(({ sizes }) => sizes)).toEqual(['192x192', '512x512', '512x512', '180x180'])
  for (const { src, sizes } of icons) {
    const size = await page.evaluate(async (url) => {
      const icon = new Image()
      icon.src = url
      await icon.decode()
      return `${icon.naturalWidth}x${icon.naturalHeight}`
    }, new URL(src, address).href)
    expect(size, src).toBe(sizes)
  }
})
