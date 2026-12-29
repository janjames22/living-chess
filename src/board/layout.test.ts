import { describe, expect, it } from 'vitest'
import {
  FILES,
  RANKS,
  feetOf,
  feetWhileTurning,
  fileAndRank,
  fitBoard,
  isLightSquare,
  squareAt,
  squareCorner,
} from './layout'

describe('fitBoard', () => {
  it('makes 45 px squares on a 360 px wide phone', () => {
    // The area left for the board on a 360 x 640 phone, under the title
    expect(fitBoard(360, 590)).toMatchObject({ square: 45, size: 360, left: 0, top: 115 })
  })

  it('makes the same squares on a sharper screen, counted in device pixels', () => {
    // The same phone with 3 device pixels for every CSS pixel: 45 x 3 = 135
    expect(fitBoard(1080, 1770).square).toBe(135)
  })

  it('uses whole-pixel squares and centres the board', () => {
    expect(fitBoard(1001, 700)).toMatchObject({ square: 87, size: 696, left: 152, top: 2 })
  })

  it('never gives a negative size', () => {
    expect(fitBoard(0, 0)).toMatchObject({ square: 0, size: 0, left: 0, top: 0 })
  })
})

describe('squares', () => {
  it('puts a1 at the bottom left and h8 at the top right', () => {
    const layout = fitBoard(360, 360)

    expect(squareCorner(layout, 0, 0)).toEqual({ x: 0, y: 315 }) // a1
    expect(squareCorner(layout, 7, 7)).toEqual({ x: 315, y: 0 }) // h8
  })

  it('finds the square under a finger, anywhere inside it', () => {
    const layout = fitBoard(1080, 1770)

    for (const [file, fileName] of FILES.entries()) {
      for (const [rank, rankName] of RANKS.entries()) {
        const { x, y } = squareCorner(layout, file, rank)
        const last = layout.square - 1

        expect(squareAt(layout, x, y)).toBe(fileName + rankName)
        expect(squareAt(layout, x + last, y + last)).toBe(fileName + rankName)
        expect(fileAndRank(`${fileName}${rankName}`)).toEqual({ file, rank })
      }
    }
  })

  it('finds no square off the board', () => {
    const layout = fitBoard(360, 590) // the board starts 115 px down

    expect(squareAt(layout, 10, 114)).toBeNull()
    expect(squareAt(layout, 10, 475)).toBeNull()
    expect(squareAt(layout, -1, 200)).toBeNull()
    expect(squareAt(layout, 360, 200)).toBeNull()
    expect(squareAt(fitBoard(0, 0), 0, 0)).toBeNull()
  })

  it("puts a piece's feet in the middle of the square's bottom edge", () => {
    const layout = fitBoard(400, 420) // 50 px squares, with 10 px above and below the board

    expect(feetOf(layout, 'a1', false)).toEqual({ x: 25, y: 410 })
    expect(feetOf(layout, 'h8', false)).toEqual({ x: 375, y: 60 })
  })

  it("raises a picked-up piece, but never so far that the top row's heads are cut off", () => {
    const withRoom = fitBoard(400, 420)
    expect(feetOf(withRoom, 'e2', true).y).toBe(feetOf(withRoom, 'e2', false).y - 6)
    expect(feetOf(withRoom, 'e8', true).y).toBe(feetOf(withRoom, 'e8', false).y - 6)

    const withoutRoom = fitBoard(400, 400)
    expect(feetOf(withoutRoom, 'e2', true).y).toBe(feetOf(withoutRoom, 'e2', false).y - 6)
    expect(feetOf(withoutRoom, 'e8', true).y).toBe(50) // a piece is one square high, so its head is at 0
  })

  it('colours the squares like a real board', () => {
    expect(isLightSquare(0, 0)).toBe(false) // a1 is dark
    expect(isLightSquare(7, 0)).toBe(true) // h1 is light
    expect(isLightSquare(3, 0)).toBe(true) // d1: the White queen starts on a light square
    expect(isLightSquare(3, 7)).toBe(false) // d8: the Black queen starts on a dark square
  })
})

describe('a board turned around for Black', () => {
  const layout = fitBoard(400, 420, 'b')
  const squares = FILES.flatMap((file) => RANKS.map((rank) => `${file}${rank}` as const))

  it('has h8 at the bottom left and a1 at the top right', () => {
    expect(squareAt(layout, 5, 405)).toBe('h8')
    expect(squareAt(layout, 395, 15)).toBe('a1')
  })

  it('finds every square where it draws it', () => {
    for (const square of squares) {
      const { file, rank } = fileAndRank(square)
      const { x, y } = squareCorner(layout, file, rank)
      expect(squareAt(layout, x + 25, y + 25)).toBe(square)
    }
  })

  it('is reached by walking there from the other side, without leaving the board', () => {
    const before = fitBoard(400, 420, 'w')
    for (const square of squares) {
      const at = (progress: number) => feetWhileTurning(layout, square, progress)
      const start = feetOf(before, square, false)
      const end = feetOf(layout, square, false)
      expect(at(0).x).toBeCloseTo(start.x)
      expect(at(0).y).toBeCloseTo(start.y)
      expect(at(1).x).toBeCloseTo(end.x)
      expect(at(1).y).toBeCloseTo(end.y)
      for (const { x, y } of [at(0.2), at(0.5), at(0.8)]) {
        expect(x).toBeGreaterThanOrEqual(25)
        expect(x).toBeLessThanOrEqual(375)
        expect(y).toBeGreaterThanOrEqual(60)
        expect(y).toBeLessThanOrEqual(410)
      }
    }
  })
})
