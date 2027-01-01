import type { Color, PieceSymbol } from 'chess.js'
import type Phaser from 'phaser'
import { areaOf, drawPicture, sheetOf } from './paintedArt'
import { CHARACTERS, FEET, baseOf, drawOutline, drawPart, type Part } from './pieceArt'

export const CHARACTER_TEXTURE = 'characters'

type Layer = 'outline' | 'paint'

interface Box {
  x: number
  y: number
  width: number
  height: number
}

const MARGIN = 20 // room to measure in, beside the 100 units of a square
const GAP = 2 // pixels between two pictures, so neighbours don't shine through
const boxes = new Map<string, Box>()

export function frameName(color: Color, type: PieceSymbol, part: Part, layer: Layer): string {
  return `${color}${type}-${part.name}-${layer}`
}

export function pictureName(color: Color, type: PieceSymbol, picture: string): string {
  return `${color}${type}-painted-${picture}`
}

/** The point of a painted picture where the feet stand, for Phaser's setOrigin. */
export function feetOrigin(type: PieceSymbol, square: number): { x: number; y: number } {
  const box = toPixels(paintedArea(type), square)
  const unit = square / 100
  return { x: (50 * unit - box.x) / box.width, y: (FEET * unit - box.y) / box.height }
}

/** The point of a part's picture that its joint sits on, for Phaser's setOrigin. */
export function originOf(type: PieceSymbol, part: Part, square: number): { x: number; y: number } {
  const { x, y, width, height } = pixelBox(type, part, square)
  const unit = square / 100
  return { x: (part.joint.x * unit - x) / width, y: (part.joint.y * unit - y) / height }
}

/**
 * Draws every part of all twelve characters into one picture, at the size it is
 * shown. That keeps them sharp, and one picture is the quickest to draw from.
 */
export function drawCharacterTexture(textures: Phaser.Textures.TextureManager, square: number): void {
  const drawings: { name: string; box: Box; draw: (context: CanvasRenderingContext2D) => void }[] = []
  for (const color of ['w', 'b'] as const) {
    for (const type of ['p', 'n', 'b', 'r', 'q', 'k'] as const) {
      const sheet = sheetOf(type)
      for (const picture of sheet?.pictures ?? []) {
        drawings.push({
          name: pictureName(color, type, picture),
          box: toPixels(paintedArea(type), square),
          draw: (c) => drawPicture(c, type, color, picture, { x: 50, y: FEET }),
        })
      }
      for (const part of [baseOf(type), ...(sheet ? [] : CHARACTERS[type])]) {
        const box = pixelBox(type, part, square)
        drawings.push(
          { name: frameName(color, type, part, 'outline'), box, draw: (c) => drawOutline(c, part, color) },
          { name: frameName(color, type, part, 'paint'), box, draw: (c) => drawPart(c, part, color) },
        )
      }
    }
  }

  // Fill rows from left to right, tallest pictures first
  drawings.sort((a, b) => b.box.height - a.box.height)
  const width = Math.max(64, square * 10)
  let x = 0
  let y = 0
  let rowHeight = 0
  const places = drawings.map(({ box }) => {
    if (x + box.width > width) {
      x = 0
      y += rowHeight + GAP
      rowHeight = 0
    }
    const place = { x, y }
    x += box.width + GAP
    rowHeight = Math.max(rowHeight, box.height)
    return place
  })

  if (textures.exists(CHARACTER_TEXTURE)) textures.remove(CHARACTER_TEXTURE)
  const texture = textures.createCanvas(CHARACTER_TEXTURE, width, y + rowHeight)
  if (!texture) return

  const { context } = texture
  drawings.forEach(({ name, box, draw }, i) => {
    const place = places[i]
    context.save()
    context.translate(place.x - box.x, place.y - box.y)
    context.scale(square / 100, square / 100)
    draw(context)
    context.restore()
    texture.add(name, 0, place.x, place.y, box.width, box.height)
  })
  texture.refresh()
}

/** Where a part's picture lies on its square, in whole pixels. */
function pixelBox(type: PieceSymbol, part: Part, square: number): Box {
  return toPixels(measure(type, part), square)
}

function paintedArea(type: PieceSymbol): Box {
  const sheet = sheetOf(type)
  return sheet ? areaOf(sheet, { x: 50, y: FEET }) : { x: 0, y: 0, width: 100, height: 100 }
}

function toPixels(box: Box, square: number): Box {
  const unit = square / 100
  const x = Math.floor(box.x * unit)
  const y = Math.floor(box.y * unit)
  return {
    x,
    y,
    width: Math.max(1, Math.ceil((box.x + box.width) * unit) - x),
    height: Math.max(1, Math.ceil((box.y + box.height) * unit) - y),
  }
}

/** The area a part covers, in units. Draws it once and looks where the ink is. */
function measure(type: PieceSymbol, part: Part): Box {
  const key = `${type}-${part.name}`
  const known = boxes.get(key)
  if (known) return known

  const size = 100 + MARGIN * 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.translate(MARGIN, MARGIN)
  drawOutline(context, part, 'w')

  const { data } = context.getImageData(0, 0, size, size)
  let [left, top, right, bottom] = [size, size, 0, 0]
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] === 0) continue
    const pixel = (i - 3) / 4
    const x = pixel % size
    const y = Math.floor(pixel / size)
    left = Math.min(left, x)
    right = Math.max(right, x + 1)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + 1)
  }

  const box = { x: left - MARGIN - 1, y: top - MARGIN - 1, width: right - left + 2, height: bottom - top + 2 }
  boxes.set(key, box)
  return box
}
