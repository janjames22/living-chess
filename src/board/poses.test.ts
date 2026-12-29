import type { PieceSymbol } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { moveMs, travelMs } from '../core/moveTime'
import { CHARACTERS } from './pieceArt'
import { REST, actionPose, travelPose, wayCovered, type Pose } from './poses'

const PIECES: PieceSymbol[] = ['p', 'n', 'b', 'r', 'q', 'k']
const MOMENTS = Array.from({ length: 41 }, (_, i) => i / 40)
const ACTIONS = ['attack', 'hurt', 'special'] as const

function expectRest(pose: Pose): void {
  for (const key of ['hop', 'lean', 'shift', 'width', 'height', 'alpha'] as const) {
    expect(pose[key], key).toBeCloseTo(REST[key])
  }
  for (const [name, { turn = 0, x = 0, y = 0 } = {}] of Object.entries(pose.parts)) {
    for (const value of [turn, x, y]) expect(value, name).toBeCloseTo(0)
  }
}

describe.each(PIECES)('the character for %s', (piece) => {
  it('sets off from rest, only goes forwards and arrives at rest', () => {
    expect(wayCovered(piece, 0)).toBe(0)
    expect(wayCovered(piece, 1)).toBeCloseTo(1)
    const way = MOMENTS.map((t) => wayCovered(piece, t))
    expect(way).toEqual([...way].sort((a, b) => a - b))

    for (const squares of [1, 1.41, 2, 2.24, 7, 9.9]) {
      expectRest(travelPose(piece, 0, squares))
      expectRest(travelPose(piece, 1, squares))
    }
  })

  it('starts and ends every action at rest', () => {
    for (const action of ACTIONS) {
      expectRest(actionPose(piece, action, 0))
      expectRest(actionPose(piece, action, 1))
    }
  })

  it('is gone at the end of its defeat', () => {
    expect(actionPose(piece, 'defeat', 1).alpha).toBe(0)
  })

  it('only moves parts it has, and never below the ground', () => {
    const names = CHARACTERS[piece].map(({ name }) => name)
    const poses = MOMENTS.flatMap((t) => [
      travelPose(piece, t, 3),
      ...ACTIONS.map((action) => actionPose(piece, action, t)),
    ])
    for (const pose of poses) {
      expect(pose.hop).toBeGreaterThanOrEqual(-0.001)
      for (const name of Object.keys(pose.parts)) expect(names).toContain(name)
    }
  })
})

it('gives each piece its own way of moving', () => {
  const ways = PIECES.map((piece) =>
    JSON.stringify(MOMENTS.map((t) => ({ ...travelPose(piece, t, 3), parts: {} }))),
  )
  expect(new Set(ways).size).toBe(PIECES.length)
})

it('leaps over other characters with the knight only', () => {
  const highest = (piece: PieceSymbol) => Math.max(...MOMENTS.map((t) => travelPose(piece, t, 3).hop))
  expect(highest('n')).toBeGreaterThan(100)
  for (const piece of PIECES.filter((p) => p !== 'n')) expect(highest(piece)).toBeLessThan(15)
})

it('takes 350 to 900 ms to cross the board, and never more than 1.8 seconds for a capture', () => {
  for (const piece of PIECES) {
    for (const to of ['a2', 'b2', 'a8', 'h8', 'c1'] as const) {
      const ms = travelMs(piece, 'a1', to)
      expect(ms).toBeGreaterThanOrEqual(350)
      expect(ms).toBeLessThanOrEqual(900)

      const captured = { piece: 'p', square: to } as const
      const event = { san: '', color: 'w', piece, from: 'a1', to, bigPawn: false, outcome: 'none' } as const
      expect(moveMs({ ...event, captured })).toBeLessThan(1800)
    }
  }
})
