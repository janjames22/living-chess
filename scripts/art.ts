// npm run art: turns the original pictures in art/raw into the sheets the game loads.
//
// For each folder with an art.json it cuts the figures out of their white
// background, swaps the magenta cloth for each army's colour, stands them all
// on the same spot and packs them into public/art/<name>.webp. The originals
// are only read. src/board/artSheets.json tells the game where everything is.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

interface Settings {
  piece: string
  /** How tall the resting figure is, in hundredths of a square. */
  height: number
  /** A dark edge around the figure, in original pixels, for art without painted outlines. */
  edge?: number
  /** How light a grey must be to count as ground shadow, for a figure that is grey itself. */
  shadow?: number
  /** The smallest white spot, in pixels, that is a hole in the lower half. Higher for shiny armour. */
  hole?: number
  /**
   * Corrections by eye: `scale` for a figure painted too big or small, `right` moves it, in
   * original pixels. `shadow` and `hole` replace the ones above for this picture.
   */
  pictures?: Record<string, { scale?: number; right?: number; shadow?: number; hole?: number }>
}

interface Figure {
  name: string
  armies: Buffer[]
  width: number
  height: number
  /** Where it stands, from its left edge. */
  footX: number
  scale: number
}

const ROOT = join(import.meta.dirname, '..')
const RAW = join(ROOT, 'art/raw')
const ARMIES = [
  { cloth: [0xe3, 0xa7, 0x2f], edge: [0x4a, 0x2f, 0x17] }, // Dawn, White
  { cloth: [0xa8, 0x8a, 0xf2], edge: [0x17, 0x12, 0x2f] }, // Dusk, Black
]
const REST_PIXELS = 220 // the resting figure on the sheet, sharp enough for a tablet
const GAP = 2
const WHITE = 242 // background, if it is joined to the edge of the picture. Shiny steel is just below
// The model often paints a shadow on the ground: grey, joined to the background, and low in the picture
const SHADOW = { from: 0.62, light: 70, colour: 42 }
const SPECK = 400 // anything smaller that is not joined to the figure is a leftover
// Background between a spear and an arm. In the upper half, eyes and shiny helmets have smaller white spots
const HOLE = { white: 240, above: 1200, below: 12 }

const sheets: Record<string, object> = {}
for (const folder of readdirSync(RAW).sort()) {
  const settingsFile = join(RAW, folder, 'art.json')
  if (!existsSync(settingsFile)) continue
  const settings: Settings = JSON.parse(readFileSync(settingsFile, 'utf8'))
  sheets[settings.piece] = await pack(folder, settings)
}
writeFileSync(join(ROOT, 'src/board/artSheets.json'), `${JSON.stringify(sheets, null, 2)}\n`)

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

  console.log(`${file}: ${placed.length} pictures, ${info.width} × ${info.height}, ${Math.round(info.size / 1024)} kB`)
  return { file, ...cell, feet: { x: left, y: top }, unit: REST_PIXELS / settings.height, tall: settings.height, pictures: names }
}

/** Cuts one figure out and dresses it for both armies. */
async function cutOut(file: string, name: string, settings: Settings): Promise<Figure> {
  const { edge = 0 } = settings
  const { scale = 1, right: moved = 0, ...own } = settings.pictures?.[name] ?? {}
  const { shadow = SHADOW.light, hole = HOLE.below } = { ...settings, ...own }
  const room = edge + 2 // around the picture, for the edge
  const { data, info } = await sharp(file)
    .removeAlpha()
    .extend({ top: room, bottom: room, left: room, right: room, background: '#fff' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const alpha = await soften(findFigure(data, width, height, shadow, hole), width, height)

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
  const area = { left, top, width: right - left, height: bottom - top }
  const armies = await Promise.all(
    ARMIES.map((army) => {
      const pixels = Buffer.alloc(width * height * 4)
      for (let i = 0; i < width * height; i++) {
        const light = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) / bright
        for (let c = 0; c < 3; c++) {
          const own = cloth[i] ? Math.min(255, army.cloth[c] * Math.min(light, 1.25)) : data[i * 3 + c]
          const share = edge ? alpha[i] / 255 : 1 // the edge shows where the figure is thin
          pixels[i * 4 + c] = own * share + army.edge[c] * (1 - share)
        }
        pixels[i * 4 + 3] = outline[i]
      }
      return sharp(pixels, { raw: { width, height, channels: 4 } }).extract(area).png().toBuffer()
    }),
  )

  return { name, armies, width: area.width, height: area.height, footX: middle - left - moved, scale }
}

/** 255 where the figure is and 0 on the background, also in holes such as between spear and arm. */
function findFigure(data: Buffer, width: number, height: number, shadow: number, below: number): Buffer {
  const figure = Buffer.alloc(width * height, 255)
  const seen = new Uint8Array(width * height)
  const whiteness = (i: number) => Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])

  const isShadow = (i: number) => {
    const least = whiteness(i)
    const most = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])
    return i > seen.length * SHADOW.from && least >= shadow && most - least <= SHADOW.colour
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
    const least = i > seen.length / 2 ? below : HOLE.above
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

/** Takes one pixel off the edge, where white shines through, and smooths it. */
async function soften(figure: Buffer, width: number, height: number): Promise<Buffer> {
  const smaller = Buffer.from(figure)
  for (let i = 0; i < figure.length; i++) {
    const x = i % width
    const inside =
      x > 0 && x < width - 1 && i >= width && i < figure.length - width &&
      figure[i - 1] && figure[i + 1] && figure[i - width] && figure[i + width]
    if (!inside) smaller[i] = 0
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
