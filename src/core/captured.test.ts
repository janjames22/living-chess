import type { Square } from 'chess.js'
import { expect, it } from 'vitest'
import { capturedBy } from './captured'
import { createGame } from './game'

it('lists what each side has taken, strongest first', () => {
  const game = createGame()
  const { play, undo } = game.getState()
  const captured = (color: 'w' | 'b') => capturedBy(color, game.getState().events).join('')

  expect(captured('w') + captured('b')).toBe('')

  // White takes a pawn, a pawn and the queen. Black takes a pawn and a knight
  const moves = 'e2e4 d7d5 e4d5 d8d5 b1c3 a7a6 c3d5 a6a5 d5c7 e8d8 g1f3 d8c7'
  for (const move of moves.split(' ')) {
    expect(play(move.slice(0, 2) as Square, move.slice(2) as Square), move).toBe(true)
  }
  expect(captured('w')).toBe('qpp')
  expect(captured('b')).toBe('np')

  undo() // Black's king gives the knight back
  expect(captured('b')).toBe('p')
})
