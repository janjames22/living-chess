import type { PieceSymbol, Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { createGame } from '../core/game'
import type { MoveEvent } from '../core/moveEvent'
import { choreograph, lengthOf, sceneFor, sceneMs, slideScene, travelMs, type Cue } from './choreographer'

/** Plays moves like "e2e4" or "b7a8q" and gives the scene of the last one. */
function sceneOf(moves: string, startFen?: string) {
  const game = createGame(startFen)
  for (const move of moves.split(' ')) {
    const [from, to] = [move.slice(0, 2) as Square, move.slice(2, 4) as Square]
    expect(game.getState().play(from, to, move[4] as PieceSymbol | undefined), move).toBe(true)
  }
  const { events, pieces, turn } = game.getState()
  const event = events[events.length - 1]
  const king = pieces.find((piece) => piece.type === 'k' && piece.color === turn)!.square
  return { event, king, cues: choreograph(event, king) }
}

const doing = <D extends Cue['do']>(cues: Cue[], what: D) =>
  cues.filter((cue): cue is Extract<Cue, { do: D }> => cue.do === what)
const playing = (cues: Cue[], action: string) => doing(cues, 'play').filter((cue) => cue.action === action)
const sounds = (cues: Cue[]) => doing(cues, 'sound').map(({ sound }) => sound)
const effects = (cues: Cue[], effect: string) => doing(cues, 'effect').filter((cue) => cue.effect === effect)

describe('a move', () => {
  it('crosses to the square, then lands', () => {
    const { cues } = sceneOf('e2e4')
    const [walk] = doing(cues, 'travel')
    expect(walk).toMatchObject({ who: 'mover', to: 'e4', short: 0, at: 0, ms: 430 })
    expect(playing(cues, 'land')[0].at).toBe(walk.ms)
    expect(playing(cues, 'attack')).toEqual([])
  })

  it('has a touch of its own for the rook, bishop and queen', () => {
    const rook = sceneOf('a2a4 h7h5 a1a3').cues
    expect(effects(rook, 'shake')).toHaveLength(2) // one for each stomp
    const bishop = sceneOf('e2e4 e7e5 f1a6').cues
    expect(effects(bishop, 'light').length).toBeGreaterThan(8)
    const queen = sceneOf('e2e4 e7e5 d1h5').cues
    expect(effects(queen, 'afterimage')).toHaveLength(5)
  })

  it('takes 350 to 900 ms to cross the board', () => {
    for (const piece of ['p', 'n', 'b', 'r', 'q', 'k'] as const) {
      for (const squares of [0.3, 1, 2, 7, 9.9]) {
        expect(travelMs(piece, squares)).toBeGreaterThanOrEqual(350)
        expect(travelMs(piece, squares)).toBeLessThanOrEqual(900)
      }
    }
  })
})

describe('a capture', () => {
  it('stops short, strikes, and steps in when the rival is falling', () => {
    const { cues } = sceneOf('e2e4 d7d5 e4d5')
    const [walk, stepIn] = doing(cues, 'travel')
    const [attack] = playing(cues, 'attack')
    const [defeat] = playing(cues, 'defeat')
    expect(walk.short).toBeGreaterThan(0.5)
    expect(attack.at).toBe(walk.at + walk.ms)
    expect(defeat).toMatchObject({ who: 'rival' })
    expect(defeat.at).toBeGreaterThan(attack.at)
    expect(stepIn).toMatchObject({ to: 'd5', short: 0, at: attack.at + attack.ms })
  })

  it('needs no blow from a knight, who lands on his rival', () => {
    const { cues } = sceneOf('g1f3 e7e5 f3e5')
    const [leap] = doing(cues, 'travel')
    expect(playing(cues, 'attack')).toEqual([])
    expect(playing(cues, 'defeat')[0].at).toBeCloseTo(leap.ms, -2)
  })

  it('lets a bishop throw a bolt from one square away, also when they are neighbours', () => {
    const far = sceneOf('e2e4 a7a6 f1a6').cues
    expect(doing(far, 'bolt')).toHaveLength(1)
    expect(doing(far, 'travel')[0].short).toBeCloseTo(Math.SQRT2)

    const near = sceneOf('e2e4 e7e5 f1a6 b7a6 d2d3 a6a5 c1d2 a5a4 d2a5 d8g5 a5b6 g5g4 b6a7').cues
    expect(playing(near, 'attack')[0].at).toBe(0) // no need to walk first
  })

  it('strikes sideways first in en passant, then walks past', () => {
    const { cues } = sceneOf('e2e4 a7a6 e4e5 d7d5 e5d6')
    const [attack] = playing(cues, 'attack')
    expect(attack.at).toBe(0)
    expect(doing(cues, 'face')).toContainEqual(expect.objectContaining({ who: 'mover', toward: 'd5' }))
    expect(doing(cues, 'travel')).toEqual([
      expect.objectContaining({ to: 'd6', short: 0, at: attack.ms }),
    ])
  })
})

describe('the speed', () => {
  const fight = () => sceneOf('e2e4 d7d5 e4d5')

  it('shows the streak of the blade only when the queen strikes, as the blow lands', () => {
    expect(effects(fight().cues, 'slash')).toHaveLength(0)
    const { cues } = sceneOf('e2e4 d7d5 e4d5 d8d5')
    const [slash] = effects(cues, 'slash')
    const [hit] = effects(cues, 'hit')
    expect(slash.at).toBeLessThan(hit.at)
    expect(slash.at + slash.ms).toBeGreaterThan(hit.at)
  })

  it('Quick is the same scene in half the time, without the close-up', () => {
    const { event, king, cues } = fight()
    const quick = sceneFor(event, king, 'quick')
    expect(doing(quick, 'zoom')).toEqual([])
    expect(quick).toHaveLength(cues.length - 2)
    expect(playing(quick, 'defeat')[0].at).toBe(playing(cues, 'defeat')[0].at / 2)
    expect(sceneMs(event, 'quick')).toBeLessThanOrEqual(sceneMs(event, 'full') / 2)
  })

  it('Off only slides', () => {
    const { event, king } = fight()
    const cues = sceneFor(event, king, 'off')
    expect(cues.filter((cue) => cue.do !== 'sound').map((cue) => cue.do)).toEqual(['slide'])
    expect(sounds(cues)).toEqual(['place', 'puff'])
    expect(sceneMs(event, 'off')).toBe(250)
  })

  it.each(['full', 'quick', 'off'] as const)('taking back is always a slide: %s', (speed) => {
    const { event, king } = fight()
    expect(sceneFor(event, king, speed, true)).toEqual([
      expect.objectContaining({ do: 'slide', to: 'e4' }),
      expect.objectContaining({ do: 'sound', sound: 'place' }), // nobody is taken, so no puff
    ])
    expect(sceneMs(event, speed, true)).toBe(250)
  })
})

describe('special moments', () => {
  it.each([
    ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1', 'g1', 'f1'],
    ['d2d4 d7d5 b1c3 b8c6 c1f4 c8f5 d1d2 d8d7 e1c1', 'c1', 'd1'],
    ['e2e4 e7e5 g1f3 g8f6 f1c4 f8c5 a2a3 e8g8', 'g8', 'f8'],
    ['d2d4 d7d5 b1c3 b8c6 c1f4 c8f5 d1d2 d8d7 a2a3 e8c8', 'c8', 'd8'],
  ])('castling moves both characters: %s', (moves, kingTo, rookTo) => {
    const { cues } = sceneOf(moves)
    const [king] = doing(cues, 'travel').filter(({ who }) => who === 'mover')
    const [rook] = doing(cues, 'travel').filter(({ who }) => who === 'rook')
    expect(king).toMatchObject({ to: kingTo, around: false })
    expect(rook).toMatchObject({ to: rookTo, around: true })
    expect(playing(cues, 'special')).toEqual([
      expect.objectContaining({ who: 'rook', at: rook.at + rook.ms }), // plants his shield
    ])
  })

  it('has the fight first, then the promotion, then the check', () => {
    const { cues } = sceneOf('a7b8q', '1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1')
    const [defeat] = playing(cues, 'defeat')
    const [change] = doing(cues, 'become')
    const [king] = doing(cues, 'play').filter(({ who }) => who === 'king')
    expect(change.type).toBe('q')
    expect(change.at).toBeGreaterThanOrEqual(defeat.at + defeat.ms)
    expect(king.action).toBe('special')
    expect(king.at).toBeGreaterThan(change.at)
    // The new queen points her blade
    expect(playing(cues, 'special')).toContainEqual(expect.objectContaining({ who: 'mover', at: king.at }))
  })

  it('only the queen points at the king, and a mated king yields', () => {
    const byBishop = sceneOf('e2e4 d7d5 f1b5').cues
    expect(playing(byBishop, 'special').map(({ who }) => who)).toEqual(['king'])
    const mate = sceneOf('f2f3 e7e5 g2g4 d8h4').cues
    expect(playing(mate, 'yield')).toEqual([expect.objectContaining({ who: 'king' })])
  })
})

describe('the sounds', () => {
  it('give every character steps of its own', () => {
    expect(sounds(sceneOf('e2e4').cues)).toEqual(['step', 'step', 'step', 'step'])
    expect(sounds(sceneOf('g1f3').cues)).toEqual(['hoof', 'hoof', 'hoof', 'leap', 'gallopEnd'])
    expect(sounds(sceneOf('e2e4 e7e5 f1a6').cues)).toEqual(['glide'])
    expect(sounds(sceneOf('a2a4 h7h5 a1a3').cues)).toEqual(['stomp', 'stomp'])
    expect(sounds(sceneOf('e2e4 e7e5 d1h5').cues)).toEqual(['dash', 'step'])
    expect(sounds(sceneOf('e2e4 e7e5 e1e2').cues)).toEqual(['tread'])
  })

  it('fall together with what is on the screen', () => {
    const { cues } = sceneOf('e2e4 d7d5 e4d5')
    const at = (sound: string) => doing(cues, 'sound').find((cue) => cue.sound === sound)!.at
    expect(at('jab')).toBe(effects(cues, 'hit')[0].at)
    expect(at('puff')).toBe(effects(cues, 'puff')[0].at)
  })

  it.each([
    ['e2e4 d7d5 f1b5', 'check'],
    ['f2f3 e7e5 g2g4 d8h4', 'end'],
  ])('say how it stands after %s', (moves, sound) => {
    const { event, king, cues } = sceneOf(moves)
    expect(sounds(cues).at(-1)).toBe(sound)
    expect(sounds(sceneFor(event, king, 'off'))).toEqual(['place', sound])
  })

  it('say that nobody won, before the scene is over', () => {
    const { event, cues } = sceneOf('b6c7', 'k7/8/1Q6/8/8/8/8/4K3 w - - 0 1')
    expect(event.outcome).toBe('stalemate')
    expect(doing(cues, 'sound').at(-1)).toMatchObject({ sound: 'draw' })
    expect(doing(cues, 'sound').at(-1)!.at).toBeLessThan(lengthOf(cues))
  })
})

// Working out the legal moves of thousands of positions takes a few seconds
it('gives every move in 40 random games a scene that adds up', { timeout: 30_000 }, () => {
  let seed = 7
  const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below
  const seen = { captures: 0, castles: 0, promotions: 0, checks: 0 }

  for (let n = 0; n < 40; n++) {
    const game = createGame()
    for (let move = 0; move < 160 && !game.getState().result; move++) {
      const { pieces, turn } = game.getState()
      const own = pieces.filter(({ color }) => color === turn)
      let targets = game.getState().targets
      while (targets.length === 0) {
        game.getState().putDown()
        game.getState().tap(own[random(own.length)].square)
        targets = game.getState().targets
      }
      const { selected } = game.getState()
      const { square, promotes } = targets[random(targets.length)]
      game.getState().play(selected!, square, promotes ? (['q', 'n'] as const)[random(2)] : undefined)

      const after = game.getState()
      const event = after.events[after.events.length - 1]
      const king = after.pieces.find((p) => p.type === 'k' && p.color === after.turn)!.square
      check(event, choreograph(event, king))
      if (event.captured) seen.captures++
      if (event.castle) seen.castles++
      if (event.promotion) seen.promotions++
      if (event.outcome === 'check') seen.checks++
    }
  }
  for (const [name, count] of Object.entries(seen)) expect(count, name).toBeGreaterThan(0)
})

function check(event: MoveEvent, cues: Cue[]): void {
  // In order, at sensible times, and as long as the rest of the app thinks
  expect(cues.map(({ at }) => at)).toEqual(cues.map(({ at }) => at).sort((a, b) => a - b))
  expect(cues.filter(({ at, ms }) => !(at >= 0 && ms >= 0 && Number.isFinite(at + ms)))).toEqual([])
  expect(lengthOf(cues)).toBe(sceneMs(event, 'full'))

  // Everyone who travels ends where chess.js put them
  const last = (who: string) => doing(cues, 'travel').filter((cue) => cue.who === who).at(-1)
  expect(last('mover')).toMatchObject({ to: event.to, short: 0 })
  expect(last('rook')?.to).toBe(event.castle?.rookTo)

  expect(playing(cues, 'defeat')).toHaveLength(event.captured ? 1 : 0)
  const landed = playing(cues, 'land')[0]
  if (event.captured) expect(landed.at + landed.ms, event.san).toBeLessThan(1800)

  // The camera moves in for a fight only, and is out again before anything else happens
  const zooms = doing(cues, 'zoom')
  expect(zooms.map(({ on }) => on)).toEqual(event.captured ? [event.captured.square, null] : [])
  if (event.captured) {
    const [near, away] = zooms
    expect(near.at).toBeGreaterThanOrEqual(0)
    expect(near.at + near.ms).toBeLessThanOrEqual(away.at)
    expect(away.at + away.ms, event.san).toBeLessThan(1800)
  }

  // Nobody starts something new before the last thing has ended
  for (const who of ['mover', 'rook', 'rival', 'king']) {
    const deeds = cues.filter((cue) => (cue.do === 'travel' || cue.do === 'play') && cue.who === who)
    deeds.slice(1).forEach((cue, i) => {
      expect(cue.at, `${event.san}: ${who}`).toBeGreaterThanOrEqual(deeds[i].at + deeds[i].ms - 0.001)
    })
  }

  const back = slideScene(event, true)
  expect(back[0]).toMatchObject({ who: 'mover', to: event.from })
}
