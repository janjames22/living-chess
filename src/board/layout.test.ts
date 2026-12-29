import { describe, expect, it } from 'vitest'
import { fitBoard, isLightSquare, squareCorner } from './layout'

describe('fitBoard', () => {
  it('makes 45 px squares on a 360 px wide phone', () => {
    // The area left for the board on a 360 x 640 phone, under the title
    expect(fitBoard(360, 590)).toEqual({ square: 45, size: 360, left: 0, top: 115 })
  })

  it('makes the same squares on a sharper screen, counted in device pixels', () => {
    // The same phone with 3 device pixels for every CSS pixel: 45 x 3 = 135
    expect(fitBoard(1080, 1770).square).toBe(135)
  })

  it('uses whole-pixel squares and centres the board', () => {
    expect(fitBoard(1001, 700)).toEqual({ square: 87, size: 696, left: 152, top: 2 })
  })

  it('never gives a negative size', () => {
    expect(fitBoard(0, 0)).toEqual({ square: 0, size: 0, left: 0, top: 0 })
  })
})

describe('squares', () => {
  it('puts a1 at the bottom left and h8 at the top right', () => {
    const layout = fitBoard(360, 360)

    expect(squareCorner(layout, 0, 0)).toEqual({ x: 0, y: 315 }) // a1
    expect(squareCorner(layout, 7, 7)).toEqual({ x: 315, y: 0 }) // h8
  })

  it('colours the squares like a real board', () => {
    expect(isLightSquare(0, 0)).toBe(false) // a1 is dark
    expect(isLightSquare(7, 0)).toBe(true) // h1 is light
    expect(isLightSquare(3, 0)).toBe(true) // d1: the White queen starts on a light square
    expect(isLightSquare(3, 7)).toBe(false) // d8: the Black queen starts on a dark square
  })
})
