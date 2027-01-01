import type { PieceSymbol } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { BOARD_ART, EFFECTS_FILE, ICON_NAMES, SHEETS, areaOf, iconFile } from './paintedArt'
import { FEET, iconScale } from './pieceArt'
import { PAINTED_BEATEN, REST, actionPose, paintedActionPose, paintedTravelPose } from './poses'

const FILES = Object.keys(import.meta.glob('../../public/art/*'))
const MOMENTS = Array.from({ length: 41 }, (_, i) => i / 40)
const ACTIONS = ['attack', 'hurt', 'special', 'land', 'rise', 'defeat'] as const

describe.each(Object.entries(SHEETS))('the painted art for %s', (type, sheet) => {
  const piece = type as PieceSymbol

  it('is in the app, and fits under the top of the board', () => {
    expect(FILES).toContain(`../../public/art/${sheet.file}`)
    // 100 units is one square, and the canvas ends a quarter of a square above the board
    expect(areaOf(sheet, { x: 50, y: FEET }).y).toBeGreaterThan(-25)
  })

  it('keeps its head in the small pictures, such as the taken pieces', () => {
    const scale = iconScale(sheet)
    const head = 100 + (FEET - sheet.tall - 100) * scale
    expect(head).toBeGreaterThanOrEqual(-0.001)
  })

  it('has every picture that the poses ask for', () => {
    expect(sheet.pictures).toContain('rest-1')
    const poses = MOMENTS.flatMap((t) => [
      ...[1, 1.41, 2, 7].map((squares) => paintedTravelPose(piece, t, squares)),
      ...ACTIONS.map((action) => paintedActionPose(piece, action, t)),
    ])
    for (const { picture } of poses) if (picture) expect(sheet.pictures).toContain(picture)
  })

  it('uses all four walking pictures, and sets off and arrives at rest', () => {
    const walk = MOMENTS.map((t) => paintedTravelPose(piece, t, 2).picture)
    expect(walk).toEqual(expect.arrayContaining(['move-1', 'move-2', 'move-3', 'move-4']))
    expect([walk[0], walk.at(-1)]).toEqual([undefined, undefined])
  })

  it('ends its actions the way the simple character does', () => {
    for (const action of ['attack', 'hurt', 'land', 'rise'] as const) {
      const end = paintedActionPose(piece, action, 1)
      expect(end.picture).toBeUndefined()
      expect(end.hop).toBeCloseTo(REST.hop)
      expect(end.lean).toBeCloseTo(REST.lean)
    }
    expect(paintedActionPose(piece, 'defeat', 1).alpha).toBe(actionPose(piece, 'defeat', 1).alpha)
  })
})

it('keeps a pawn on his knees until he becomes the new piece', () => {
  expect(paintedActionPose('p', 'special', 1).picture).toBe('special-1')
})

it('shows the knight rearing up, leaping and coming down', () => {
  expect(paintedTravelPose('n', 0.35, 2.24).picture).toBe('attack-1')
  expect(paintedTravelPose('n', 0.5, 2.24).picture).toBe('special-1')
  expect(paintedTravelPose('n', 0.95, 2.24).picture).toBe('attack-2')
})

it('has the queen facing her rival when the slash lands, and pointing her blade to give check', () => {
  for (const t of [0.36, 0.44, 0.6]) {
    expect(paintedActionPose('q', 'attack', t)).toMatchObject({ picture: 'attack-2', width: 1 })
  }
  expect(paintedActionPose('q', 'attack', 0.17).width).toBeLessThan(0)
  expect(paintedActionPose('q', 'special', 0.5).picture).toBe('special-1')
})

it('knows where the sage holds her lantern, in front of her when the bolt flies', () => {
  const { lantern = {}, pictures } = SHEETS.b!
  expect(Object.keys(lantern)).toEqual(pictures)
  const throwing = paintedActionPose('b', 'attack', 200 / 450).picture!
  expect(lantern[throwing].x).toBeGreaterThan(20)
  for (const { y } of Object.values(lantern)) expect(y).toBeLessThan(-30)
  for (const t of MOMENTS) {
    const { picture } = paintedTravelPose('b', t, 4)
    if (picture) expect(lantern[picture].x).toBeGreaterThan(0) // it never jumps behind her
  }
})

it('shows the rook with his shield when he castles, and charging when his blow lands', () => {
  expect(paintedActionPose('r', 'special', 0.5).picture).toBe('special-1')
  expect(paintedActionPose('r', 'special', 1).picture).toBeUndefined()
  expect(paintedActionPose('r', 'attack', 200 / 450).picture).toBe('attack-2')
})

it('shows the king clutching his crown in check, and on his knees without it once he has lost', () => {
  const { pictures } = SHEETS.k!
  expect(paintedActionPose('k', 'special', 0.5).picture).toBe('special-1')
  expect(paintedActionPose('k', 'special', 1).picture).toBeUndefined()

  for (const t of MOMENTS) {
    const { picture = 'rest-1' } = paintedActionPose('k', 'yield', t)
    expect(pictures).toContain(picture)
  }
  expect(paintedActionPose('k', 'yield', 0).picture).toBeUndefined()
  // He stays like this after the animation, and after a reload
  const end = paintedActionPose('k', 'yield', 1)
  expect(end.picture).toBe('special-2')
  expect(end.height).toBeCloseTo(PAINTED_BEATEN.height)
  expect(end.width).toBeCloseTo(PAINTED_BEATEN.width)
  expect(PAINTED_BEATEN.picture).toBe('special-2')
})

it('has every picture of the board, the scene, the effects and the icons in the app', () => {
  const scene = ['scene-backdrop.webp', 'scene-prop-left.webp', 'scene-prop-right.webp']
  for (const file of [...Object.values(BOARD_ART), ...scene, ...ICON_NAMES.map(iconFile), EFFECTS_FILE]) expect(FILES).toContain(`../../public/art/${file}`)
})
