// npm run art: turns the original pictures in art/raw into the sheets the game loads.
//
// For each folder with an art.json it cuts the figures out of their white
// background, swaps the magenta cloth for each army's colour, stands them all
// on the same spot and packs them into public/art/<name>.webp. The originals
// are only read. src/board/artSheets.json tells the game where everything is.
// It also makes the app's icon, for the web and for Android.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp, { type Sharp } from 'sharp'

interface Settings {
  piece: string
  /** How tall the resting figure is, in hundredths of a square. */
  height: number
  /** A dark edge around the figure, in original pixels, for art without painted outlines. */
  edge?: number
  /** How light a grey must be to count as ground shadow, for a figure that is grey itself. */
  shadow?: number
  /** The same for a cool grey, more blue than green. For a figure of warm grey stone. */
  coolShadow?: number
  /** The smallest white spot, in pixels, that is a hole in the lower half. Higher for shiny armour. */
  hole?: number
  /** The same for the upper half. It must stay above the size of the whites of the eyes. */
  gap?: number
  /** The figure carries a lantern. Its yellow glass gets the army's light, and the game is told where it is. */
  lantern?: boolean
  /**
   * Corrections by eye: `scale` for a figure painted too big or small, `right` moves it, in
   * original pixels. `shadow`, `hole` and `gap` replace the ones above for this picture.
   */
  pictures?: Record<string, { scale?: number; right?: number; shadow?: number; hole?: number; gap?: number }>
}

interface Figure {
  name: string
  armies: Buffer[]
  width: number
  height: number
  /** Where it stands, from its left edge. */
  footX: number
  scale: number
  /** The middle of the lantern's glass, from the top left corner. */
  lantern?: { x: number; y: number }
}

const ROOT = join(import.meta.dirname, '..')
const RAW = join(ROOT, 'art/raw')
const ARMIES = [
  { cloth: [0xe3, 0xa7, 0x2f], edge: [0x4a, 0x2f, 0x17], light: [0xff, 0xe2, 0x7a] }, // Dawn, White
  { cloth: [0xa8, 0x8a, 0xf2], edge: [0x17, 0x12, 0x2f], light: [0xb8, 0xff, 0xf1] }, // Dusk, Black
]
const REST_PIXELS = 220 // the resting figure on the sheet, sharp enough for a tablet
const GAP = 2
const WHITE = 242 // background, if it is joined to the edge of the picture. Shiny steel is just below
// The model often paints a shadow on the ground: grey, joined to the background, and low in the picture
const SHADOW = { from: 0.62, light: 70, colour: 42 }
const SPECK = 400 // anything smaller that is not joined to the figure is a leftover
// Background between a spear and an arm. In the upper half, eyes and shiny helmets have smaller white spots
const HOLE = { white: 240, above: 1200, below: 12 }

const TILES = { 'square-light': [0xee, 0xdc, 0xb3], 'square-dark': [0xa9, 0x7a, 0x52] }
const EFFECT = 256 // one effect's side, in pixels
const BOLT = { left: 89, top: 60, width: 380, height: 380 } // the ball is in the middle
const BEAM = { left: 200, top: 28, width: 400, height: 198 } // from one brass strip to the other

const sheets: Record<string, object> = {}
for (const folder of readdirSync(RAW).sort()) {
  const settingsFile = join(RAW, folder, 'art.json')
  if (!existsSync(settingsFile)) continue
  const settings: Settings = JSON.parse(readFileSync(settingsFile, 'utf8'))
  sheets[settings.piece] = await pack(folder, settings)
}
writeFileSync(join(ROOT, 'src/board/artSheets.json'), `${JSON.stringify(sheets, null, 2)}\n`)
await makeScene()
await makeEffects()
await makeIcons()
await makeAppIcon()

/** The board's tiles and rim, the backdrop and the two props: one file each, public/art/scene-<name>.webp. */
async function makeScene(): Promise<void> {
  const raw = (name: string) => join(RAW, 'scene', `${name}.png`)
  const save = async (name: string, picture: Sharp, quality = 88) => {
    const info = await picture.webp({ quality, effort: 6 }).toFile(join(ROOT, 'public/art', `scene-${name}.webp`))
    console.log(`scene-${name}.webp: ${info.width} × ${info.height}, ${Math.round(info.size / 1024)} kB`)
  }

  await save('backdrop', sharp(raw('backdrop')).linear(1.25, 3), 80)

  // The tiles keep their grain and edges, but on average they are the board's own colours
  for (const [name, colour] of Object.entries(TILES)) {
    const size = 192
    const tile = sharp(raw(name)).removeAlpha().resize(size, size).greyscale()
    const grain = await tile.clone().raw().toBuffer()
    const sheen = await tile.clone().blur(24).raw().toBuffer() // light in one corner would show on every square
    const pixels = Buffer.alloc(size * size * 3)
    for (let i = 0; i < pixels.length; i++) {
      const at = Math.floor(i / 3)
      pixels[i] = Math.min(255, (colour[i % 3] * grain[at]) / sheen[at])
    }
    await save(name, sharp(pixels, { raw: { width: size, height: size, channels: 3 } }))
  }

  // A piece of the beam and its mirror image, so copies side by side have no seam
  const { left, top, width, height } = BEAM
  const beam = await sharp(raw('rim')).removeAlpha().extract({ left, top, width, height }).linear(1.5, 0).png().toBuffer()
  const mirrored = await sharp(beam).flop().png().toBuffer()
  const pair = await sharp({ create: { width: width * 2, height, channels: 3, background: '#000' } })
    .composite([{ input: beam, left: 0, top: 0 }, { input: mirrored, left: width, top: 0 }])
    .png()
    .toBuffer()
  await save('rim', sharp(pair).resize({ height: 64 }))

  // The fire bowl is grey itself, so below its rim darker grey can be shadow, too
  for (const [name, low] of [['prop-left', 150], ['prop-right', 110]] as const) {
    await save(name, sharp(await cutThing(raw(name), low)).resize({ height: 216 }))
  }
}

/** The five effects in one row, in the order of EFFECTS in src/board/paintedArt.ts. Painted on black. */
async function makeEffects(): Promise<void> {
  const raw = (name: string) => join(RAW, 'effects', `${name}.png`)
  const gold = { edge: [0xe0, 0x7a, 0x12], light: [0xff, 0xe2, 0x7a] }
  const teal = { edge: [0x12, 0x8a, 0x80], light: [0xb8, 0xff, 0xf1] }
  const cells = [
    await solid(raw('dust')),
    await solid(raw('puff')),
    await solid(raw('spark')),
    await sharp(await glow(raw('slash'), gold)).flop().png().toBuffer(), // it bulges to the right, like a figure faces
    await glow(raw('bolt'), gold, BOLT),
    await glow(raw('bolt'), teal, BOLT),
  ]
  const info = await sharp({
    create: { width: EFFECT * cells.length, height: EFFECT, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite(cells.map((input, i) => ({ input, left: i * EFFECT, top: 0 })))
    .webp({ quality: 88, alphaQuality: 95, effort: 6 })
    .toFile(join(ROOT, 'public/art/effects.webp'))
  console.log(`effects.webp: ${info.width} × ${info.height}, ${Math.round(info.size / 1024)} kB`)
}

/** A cloud or a star: everything that is not black, with a dark edge. */
async function solid(file: string): Promise<Buffer> {
  const edge = 9
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const figure = Buffer.alloc(width * height)
  for (let i = 0; i < figure.length; i++) figure[i] = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) > 60 ? 255 : 0
  const alpha = await soften(figure, width, height)
  const outline = grow(alpha, width, edge)
  const pixels = Buffer.alloc(alpha.length * 4)
  for (let i = 0; i < alpha.length; i++) {
    const share = alpha[i] / 255
    for (let c = 0; c < 3; c++) pixels[i * 4 + c] = data[i * 3 + c] * share + [0x7a, 0x54, 0x34][c] * (1 - share)
    pixels[i * 4 + 3] = outline[i]
  }
  const cut = await sharp(pixels, { raw: { width, height, channels: 4 } }).png().toBuffer()
  return fitCell(await sharp(cut).trim().png().toBuffer())
}

/** A light: white inside, then the army's light, then a darker edge that shows on cream squares. */
async function glow(
  file: string,
  { edge, light }: { edge: number[]; light: number[] },
  area?: { left: number; top: number; width: number; height: number },
): Promise<Buffer> {
  const picture = sharp(file).removeAlpha()
  const { data, info } = await (area ? picture.extract(area) : picture)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const pixels = Buffer.alloc(data.length * 4)
  for (let i = 0; i < data.length; i++) {
    const shine = data[i] / 255
    const [from, to, part] = shine < 0.5 ? [edge, light, shine * 2] : [light, [255, 255, 255], shine * 2 - 1]
    for (let c = 0; c < 3; c++) pixels[i * 4 + c] = from[c] + (to[c] - from[c]) * part
    pixels[i * 4 + 3] = 255 * Math.min(1, Math.max(0, shine - 0.06) * 2.4)
  }
  const cut = sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } }).png()
  return fitCell(area ? await cut.toBuffer() : await sharp(await cut.toBuffer()).trim().png().toBuffer())
}

function fitCell(picture: Buffer): Promise<Buffer> {
  return sharp(picture)
    .resize(EFFECT, EFFECT, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
}

async function makeIcons(): Promise<void> {
  // Below `ground` there is only shadow. The bot is as pale as a shadow, so nothing else of it may go
  const icons = { online: { ground: 379 }, friend: { ground: 380 }, bot: { ground: 407, low: 255 }, settings: { ground: 512 } }
  for (const [name, { ground, ...own }] of Object.entries(icons)) {
    const { low = 110 } = own as { low?: number }
    const info = await sharp(await cutThing(join(RAW, 'icons', `${name}.png`), low, Math.max(185, low), ground))
      .resize(96, 96, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 88, alphaQuality: 95, effort: 6 })
      .toFile(join(ROOT, 'public/art', `icon-${name}.webp`))
    console.log(`icon-${name}.webp: ${Math.round(info.size / 1024)} kB`)
  }
}

/**
 * The app's icon: Bram close up in front of a chessboard. A phone shows it as small as 48 pixels,
 * where his whole figure is too small to see.
 */
async function makeAppIcon(): Promise<void> {
  const zoom = 3 // the shop shows him large, so cut him out finely
  const { armies } = await cutOut(join(RAW, 'bram/rest-1.png'), 'rest-1', { piece: 'n', height: 94, edge: 12, hole: 200, gap: 200 }, zoom)
  const bram = { picture: armies[0], height: 1.27, x: 0.37, y: 0.73 } // in parts of the area that always shows

  /** One picture of `size` pixels. Whatever shape the phone cuts, the middle `shown` pixels stay. */
  const draw = async (size: number, shown: number, layers: 'both' | 'board' | 'bram' = 'both') => {
    const edge = (size - shown) / 2
    const figure = sharp(bram.picture).resize({ height: Math.round(bram.height * shown) })
    const { data, info } = await figure.png().toBuffer({ resolveWithObject: true })
    const left = Math.round(edge + bram.x * shown - info.width / 2)
    const top = Math.round(edge + bram.y * shown - info.height / 2)
    const cut = { left: Math.max(0, -left), top: Math.max(0, -top) }
    const seen = await sharp(data)
      .extract({
        ...cut,
        width: Math.min(info.width, size - left) - cut.left,
        height: Math.min(info.height, size - top) - cut.top,
      })
      .toBuffer()
    const square = shown / 4
    const squares = Array.from({ length: 64 }, (_, i) => ({ column: i % 8, row: Math.floor(i / 8) }))
      .filter(({ column, row }) => (column + row) % 2 === 1)
      .map(({ column, row }) => `<rect x="${edge + (column - 2) * square}" y="${edge + (row - 2) * square}" width="${square}" height="${square}"/>`)
    const board = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <radialGradient id="light" gradientUnits="userSpaceOnUse" cx="${size / 2}" cy="${edge + shown * 0.4}" r="${shown * 0.72}">
        <stop offset="0" stop-color="#a08bff"/><stop offset="0.55" stop-color="#6a50d8"/><stop offset="1" stop-color="#35277f"/>
      </radialGradient>
      <rect width="100%" height="100%" fill="url(#light)"/><g fill="#160c4a" opacity="0.28">${squares.join('')}</g></svg>`
    const clear = { width: size, height: size, channels: 4 as const, background: { r: 0, g: 0, b: 0, alpha: 0 } }
    const pictures = [
      ...(layers === 'bram' ? [] : [{ input: Buffer.from(board), left: 0, top: 0 }]),
      ...(layers === 'board' ? [] : [{ input: seen, left: Math.max(0, left), top: Math.max(0, top) }]),
    ]
    return sharp({ create: clear }).composite(pictures).png().toBuffer()
  }

  const small = { palette: true, quality: 95, effort: 10 } // every visitor's phone saves these
  const web = (name: string) => join(ROOT, 'public/icons', `${name}.png`)
  const android = (name: string) => join(ROOT, 'android/app/src/main/res/drawable-xxxhdpi', `${name}.webp`)
  for (const size of [192, 512]) {
    const corners = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="100%" height="100%" rx="${size * 0.2}"/></svg>`)
    await sharp(await draw(size, size)).composite([{ input: corners, blend: 'dest-in' }]).png(small).toFile(web(`icon-${size}`))
  }
  // Android may cut off everything outside the middle 80%. An iPhone rounds the corners itself
  await sharp(await draw(512, 410)).removeAlpha().png(small).toFile(web('icon-maskable-512'))
  await sharp(await draw(180, 180)).removeAlpha().png(small).toFile(web('apple-touch-icon'))
  // The app's icon has two layers of 108 parts each, of which the phone shows the middle 72
  await sharp(await draw(432, 288, 'board')).removeAlpha().webp({ quality: 90 }).toFile(android('ic_launcher_background'))
  await sharp(await draw(432, 288, 'bram')).webp({ quality: 90, alphaQuality: 100 }).toFile(android('ic_launcher_foreground'))
  console.log('The app icon: 4 for the web, 2 layers for Android')
}

/** Cuts a thing without army cloth out of its white background. `low` is how light its shadow must be, near the ground. */
async function cutThing(file: string, low: number, high = 185, ground = Infinity): Promise<Buffer> {
  const edge = 7
  const room = edge + 2
  const { data, info } = await sharp(file)
    .removeAlpha()
    .extend({ top: room, bottom: room, left: room, right: room, background: '#fff' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  data.fill(255, Math.min(data.length, (room + ground) * info.width * 3))
  const find = (shadow: number, from: number) =>
    findFigure(data, info.width, info.height, shadow, HOLE.below, HOLE.above, shadow, from)
  const [light, dark] = [find(high, 0.4), find(low, 0.71)]
  const alpha = await soften(light.map((value, i) => Math.min(value, dark[i])) as Buffer, info.width, info.height)
  const outline = grow(alpha, info.width, edge)
  const pixels = Buffer.alloc(alpha.length * 4)
  for (let i = 0; i < alpha.length; i++) {
    const share = alpha[i] / 255
    for (let c = 0; c < 3; c++) pixels[i * 4 + c] = data[i * 3 + c] * share + ARMIES[1].edge[c] * (1 - share)
    pixels[i * 4 + 3] = outline[i]
  }
  const cut = await sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer()
  return sharp(cut).trim().png().toBuffer()
}

async function pack(folder: string, settings: Settings) {
  const names = readdirSync(join(RAW, folder))
    .filter((file) => file.endsWith('.png'))
    .map((file) => file.slice(0, -4))
    .sort()
  const figures: Figure[] = []
  for (const name of names) figures.push(await cutOut(join(RAW, folder, `${name}.png`), name, settings))

  const rest = figures.find(({ name }) => name === 'rest-1')
  if (!rest) throw new Error(`${folder} has no rest-1.png`)
  const shrink = REST_PIXELS / (rest.height * rest.scale)

  const placed = figures.map((figure) => {
    const scale = figure.scale * shrink
    return {
      ...figure,
      width: Math.round(figure.width * scale),
      height: Math.round(figure.height * scale),
      footX: Math.round(figure.footX * scale),
    }
  })
  const left = Math.max(...placed.map(({ footX }) => footX)) + GAP
  const right = Math.max(...placed.map(({ footX, width }) => width - footX)) + GAP
  const top = Math.max(...placed.map(({ height }) => height)) + GAP
  const cell = { width: left + right, height: top + GAP }

  const layers = await Promise.all(
    placed.flatMap((figure, column) =>
      figure.armies.map(async (picture, row) => ({
        input: await sharp(picture).resize(figure.width, figure.height, { fit: 'fill' }).png().toBuffer(),
        left: column * cell.width + left - figure.footX,
        top: row * cell.height + top - figure.height,
      })),
    ),
  )
  const file = `${folder}.webp`
  const info = await sharp({
    create: {
      width: cell.width * placed.length,
      height: cell.height * ARMIES.length,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(layers)
    .webp({ quality: 88, alphaQuality: 95, effort: 6 })
    .toFile(join(ROOT, 'public/art', file))

  const unit = REST_PIXELS / settings.height
  const round = (pixels: number) => Math.round((pixels / unit) * 10) / 10
  const lantern = Object.fromEntries(
    figures.flatMap(({ name, lantern, footX, height, scale }) =>
      lantern
        ? [[name, { x: round((lantern.x - footX) * scale * shrink), y: round((lantern.y - height) * scale * shrink) }]]
        : [],
    ),
  )

  console.log(`${file}: ${placed.length} pictures, ${info.width} × ${info.height}, ${Math.round(info.size / 1024)} kB`)
  return { file, ...cell, feet: { x: left, y: top }, unit, tall: settings.height, pictures: names, ...(settings.lantern && { lantern }) }
}

/** Cuts one figure out and dresses it for both armies. */
async function cutOut(file: string, name: string, settings: Settings, zoom = 1): Promise<Figure> {
  const { edge = 0 } = settings
  const { scale = 1, right: moved = 0, ...own } = settings.pictures?.[name] ?? {}
  const { shadow = SHADOW.light, hole = HOLE.below, gap = HOLE.above } = { ...settings, ...own }
  const room = edge + 2 // around the picture, for the edge
  const painted = sharp(file).removeAlpha()
  if (zoom > 1) painted.resize({ width: (await sharp(file).metadata()).width * zoom })
  const { data, info } = await sharp(await painted.png().toBuffer())
    .extend({ top: room, bottom: room, left: room, right: room, background: '#fff' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const alpha = await soften(findFigure(data, width, height, shadow, hole, gap, settings.coolShadow), width, height, zoom > 1 ? zoom + 2 : 1)

  const outline = grow(alpha, width, edge)

  let [left, top, right, bottom] = [width, height, 0, 0]
  for (let i = 0; i < alpha.length; i++) {
    if (outline[i] < 40) continue
    const [x, y] = [i % width, Math.floor(i / width)]
    left = Math.min(left, x)
    right = Math.max(right, x + 1)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + 1)
  }

  const { cloth, middle, bright } = findCloth(data, alpha, width)
  const glass = settings.lantern ? findGlass(data, alpha, width) : null
  const area = { left, top, width: right - left, height: bottom - top }
  const armies = await Promise.all(
    ARMIES.map((army) => {
      const pixels = Buffer.alloc(width * height * 4)
      for (let i = 0; i < width * height; i++) {
        const light = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) / bright
        for (let c = 0; c < 3; c++) {
          const own = cloth[i]
            ? Math.min(255, army.cloth[c] * Math.min(light, 1.25))
            : glass?.pixels[i]
              ? army.light[c] * Math.min(1, Math.max(data[i * 3], data[i * 3 + 1]) / 255)
              : data[i * 3 + c]
          const share = edge ? alpha[i] / 255 : 1 // the edge shows where the figure is thin
          pixels[i * 4 + c] = own * share + army.edge[c] * (1 - share)
        }
        pixels[i * 4 + 3] = outline[i]
      }
      return sharp(pixels, { raw: { width, height, channels: 4 } }).extract(area).png().toBuffer()
    }),
  )

  return {
    name,
    armies,
    width: area.width,
    height: area.height,
    footX: middle - left - moved,
    scale,
    ...(glass && { lantern: { x: glass.x - left, y: glass.y - top } }),
  }
}

/** 255 where the figure is and 0 on the background, also in holes such as between spear and arm. */
function findFigure(
  data: Buffer,
  width: number,
  height: number,
  shadow: number,
  below: number,
  above: number,
  coolShadow = shadow,
  from = SHADOW.from,
): Buffer {
  const figure = Buffer.alloc(width * height, 255)
  const seen = new Uint8Array(width * height)
  const whiteness = (i: number) => Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])

  const isShadow = (i: number) => {
    const least = whiteness(i)
    const most = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])
    return i > seen.length * from && least >= (data[i * 3 + 2] > data[i * 3 + 1] ? coolShadow : shadow) && most - least <= SHADOW.colour
  }

  const flood = (start: number, white: number): number[] => {
    const found = [start]
    seen[start] = 1
    for (let n = 0; n < found.length; n++) {
      const i = found[n]
      const x = i % width
      for (const next of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (next < 0 || next >= seen.length || seen[next]) continue
        if (whiteness(next) < white && !isShadow(next)) continue
        seen[next] = 1
        found.push(next)
      }
    }
    return found
  }

  for (let i = 0; i < seen.length; i++) {
    const x = i % width
    const onEdge = x === 0 || x === width - 1 || i < width || i >= seen.length - width
    if (onEdge && !seen[i] && whiteness(i) >= WHITE) for (const p of flood(i, WHITE)) figure[p] = 0
  }
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || whiteness(i) < HOLE.white) continue
    const hole = flood(i, HOLE.white)
    const least = i > seen.length / 2 ? below : above
    if (hole.length >= least) for (const p of hole) figure[p] = 0
  }
  removeSpecks(figure, width)
  return figure
}

function removeSpecks(figure: Buffer, width: number): void {
  const seen = new Uint8Array(figure.length)
  for (let start = 0; start < figure.length; start++) {
    if (!figure[start] || seen[start]) continue
    const piece = [start]
    seen[start] = 1
    for (let n = 0; n < piece.length; n++) {
      // The white room around the picture keeps these inside it
      for (const next of [piece[n] - 1, piece[n] + 1, piece[n] - width, piece[n] + width]) {
        if (!figure[next] || seen[next]) continue
        seen[next] = 1
        piece.push(next)
      }
    }
    if (piece.length < SPECK) for (const p of piece) figure[p] = 0
  }
}

/** Takes `off` pixels off the edge, where white shines through, and smooths it. */
async function soften(figure: Buffer, width: number, height: number, off = 1): Promise<Buffer> {
  let smaller = figure
  for (let n = 0; n < off; n++) {
    const before = smaller
    smaller = Buffer.from(before)
    for (let i = 0; i < before.length; i++) {
      const x = i % width
      const inside =
        x > 0 && x < width - 1 && i >= width && i < before.length - width &&
        before[i - 1] && before[i + 1] && before[i - width] && before[i + width]
      if (!inside) smaller[i] = 0
    }
  }
  return sharp(smaller, { raw: { width, height, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer()
}

/** Makes a shape `edge` pixels bigger all around. */
function grow(alpha: Buffer, width: number, edge: number): Buffer {
  if (edge === 0) return alpha
  const steps: { by: number; light: number }[] = []
  for (let y = -edge - 1; y <= edge + 1; y++) {
    for (let x = -edge - 1; x <= edge + 1; x++) {
      const light = Math.min(1, edge + 1 - Math.hypot(x, y)) // soft at the outside
      if (light > 0) steps.push({ by: y * width + x, light })
    }
  }
  const grown = Buffer.alloc(alpha.length)
  for (let i = 0; i < alpha.length; i++) {
    if (alpha[i] === 0) continue
    for (const { by, light } of steps) grown[i + by] = Math.max(grown[i + by], alpha[i] * light)
  }
  return grown
}

/** Finds the magenta by its hue, because the painted shade is never exactly #FF00FF. */
function findCloth(data: Buffer, alpha: Buffer, width: number) {
  const cloth = new Uint8Array(alpha.length)
  const lights: number[] = []
  let sum = 0
  for (let i = 0; i < alpha.length; i++) {
    const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]
    const most = Math.max(r, g, b)
    const range = most - Math.min(r, g, b)
    if (alpha[i] === 0 || range < most * 0.35 || most !== r || g > b) continue
    if ((60 * (b - g)) / range < 15) continue // red, like a cheek: hue above 345
    cloth[i] = 1
    lights.push(most)
    sum += i % width
  }
  if (lights.length === 0) throw new Error('No magenta cloth in the picture')
  lights.sort((a, b) => a - b)
  return { cloth, middle: Math.round(sum / lights.length), bright: lights[Math.floor(lights.length * 0.6)] }
}

/** Finds the lantern's glass: the largest patch of strong, light yellow. Light on skin makes small ones. */
function findGlass(data: Buffer, alpha: Buffer, width: number) {
  const isYellow = (i: number) => {
    const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]
    return alpha[i] > 0 && r >= 170 && g >= r * 0.62 && b <= g * 0.72
  }
  const seen = new Uint8Array(alpha.length)
  let largest: number[] = []
  for (let start = 0; start < alpha.length; start++) {
    if (seen[start] || !isYellow(start)) continue
    const patch = [start]
    seen[start] = 1
    for (let n = 0; n < patch.length; n++) {
      for (const next of [patch[n] - 1, patch[n] + 1, patch[n] - width, patch[n] + width]) {
        if (seen[next] || !isYellow(next)) continue
        seen[next] = 1
        patch.push(next)
      }
    }
    if (patch.length > largest.length) largest = patch
  }
  if (largest.length === 0) throw new Error('No yellow lantern in the picture')

  const pixels = new Uint8Array(alpha.length)
  let [x, y] = [0, 0]
  for (const i of largest) {
    pixels[i] = 1
    x += i % width
    y += Math.floor(i / width)
  }
  return { pixels, x: x / largest.length, y: y / largest.length }
}
