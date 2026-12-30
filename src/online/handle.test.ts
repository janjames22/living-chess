import { describe, expect, it } from 'vitest'
import { handle, type Store } from '../../supabase/functions/game-action/handle'
import { readCode, type GameRow } from '../../supabase/functions/game-action/protocol'
import { createMemoryStore } from './memoryStore'

async function setUp() {
  const { store, games } = createMemoryStore()
  const ask = (player: string, action: unknown, now?: () => number) =>
    handle(store, player, action, now)
  const room = await ask('ann', { type: 'create', color: 'w' })
  const { id, code } = room
  const start = () => ask('ben', { type: 'join', code })
  const play = async (moves: string) => {
    let row: GameRow | undefined
    for (const move of moves.split(' ')) {
      const ply = games[0].ply
      row = await ask(ply % 2 ? 'ben' : 'ann', { type: 'move', id, ply, move })
    }
    return row!
  }
  const refuses = (player: string, action: object, reason: string) =>
    expect(ask(player, { id, ...action })).rejects.toMatchObject({ reason })
  return { store, games, ask, room, id, code, start, play, refuses }
}

describe('a room', () => {
  it('starts when a friend joins with the code, however they type it', async () => {
    const { room, ask, code } = await setUp()
    expect(room).toMatchObject({ status: 'waiting', white_id: 'ann', black_id: null, ply: 0 })
    expect(readCode(code)).toBe(code)

    const typed = ` ${code.slice(0, 3).toLowerCase()}-${code.slice(3)}`
    const row = await ask('ben', { type: 'join', code: typed })
    expect(row).toMatchObject({ status: 'active', white_id: 'ann', black_id: 'ben' })
  })

  it('gives the friend White when its owner wants Black', async () => {
    const { ask } = await setUp()
    const { code } = await ask('cat', { type: 'create', color: 'b' })
    expect(await ask('ben', { type: 'join', code })).toMatchObject({ white_id: 'ben', black_id: 'cat' })
  })

  it('lets its two players back in, and nobody else', async () => {
    const { ask, start, code, refuses } = await setUp()
    expect((await ask('ann', { type: 'join', code })).status).toBe('waiting')
    await start()
    expect((await start()).status).toBe('active')
    await refuses('cat', { type: 'join', code }, 'full')
  })

  it('gives the last seat to only one of two friends who join together', async () => {
    const { ask, code } = await setUp()
    const both = await Promise.allSettled(['ben', 'cat'].map((p) => ask(p, { type: 'join', code })))
    expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
  })

  it('closes after a day, when it is cancelled, and when its owner opens another', async () => {
    const first = await setUp()
    const tomorrow = () => Date.now() + 24 * 60 * 60 * 1000 + 1000
    await expect(first.ask('ben', { type: 'join', code: first.code }, tomorrow)).rejects.toMatchObject({
      reason: 'not-found',
    })
    await first.ask('ann', { type: 'cancel', id: first.id })
    await first.refuses('ben', { type: 'join', code: first.code }, 'not-found')

    const second = await setUp()
    await second.ask('ann', { type: 'create', color: 'w' })
    await second.refuses('ben', { type: 'join', code: second.code }, 'not-found')
  })

  it('tries another code when one is taken', async () => {
    const { store } = await setUp()
    let tries = 0
    const crowded: Store = {
      ...store,
      insert: async (game) => (++tries < 3 ? null : store.insert(game)),
    }
    expect((await handle(crowded, 'cat', { type: 'create', color: 'w' })).status).toBe('waiting')
    expect(tries).toBe(3)
  })
})

describe('a move', () => {
  it('is saved with the position after it', async () => {
    const { start, play } = await setUp()
    await start()
    const row = await play('e2e4 e7e5')
    expect(row).toMatchObject({ moves: ['e2e4', 'e7e5'], ply: 2, status: 'active' })
    expect(row.fen).toMatch(/ w KQkq /)
  })

  it('is refused when it is illegal, out of turn, repeated, or by a stranger', async () => {
    const { start, play, refuses, games } = await setUp()
    await refuses('ann', { type: 'move', ply: 0, move: 'e2e4' }, 'not-active')
    await start()
    await refuses('ann', { type: 'move', ply: 0, move: 'e2e5' }, 'illegal')
    await refuses('ben', { type: 'move', ply: 0, move: 'e7e5' }, 'not-your-turn')
    await refuses('ben', { type: 'move', ply: 0, move: 'e2e4' }, 'not-your-turn')
    await play('e2e4')
    await refuses('ann', { type: 'move', ply: 0, move: 'e2e4' }, 'stale')
    await refuses('ann', { type: 'move', ply: 1, move: 'd2d4' }, 'not-your-turn')
    await refuses('cat', { type: 'move', ply: 1, move: 'e7e5' }, 'not-found')
    expect(games[0]).toMatchObject({ moves: ['e2e4'], ply: 1 })
  })

  it('counts once when it is sent twice at the same moment', async () => {
    const { ask, start, id, games } = await setUp()
    await start()
    const action = { type: 'move', id, ply: 0, move: 'e2e4' }
    const both = await Promise.allSettled([ask('ann', action), ask('ann', action)])
    expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(games[0].ply).toBe(1)
  })

  it('needs the new piece when a pawn reaches the last row', async () => {
    const { start, play, refuses } = await setUp()
    await start()
    await play('a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2')
    await refuses('ann', { type: 'move', ply: 8, move: 'b7a8' }, 'illegal')
    expect((await play('b7a8n')).moves.at(-1)).toBe('b7a8n')
  })

  it.each([
    null, 'hello', {}, { type: 'win' }, { type: 'create', color: 'red' }, { type: 'resign', id: 'x' },
    { type: 'move', id: crypto.randomUUID(), ply: 0, move: 'e2e4 and more' },
    { type: 'move', id: crypto.randomUUID(), ply: '0', move: 'e2e4' },
  ])('is not taken from nonsense: %j', async (request) => {
    const { ask } = await setUp()
    await expect(ask('ann', request)).rejects.toMatchObject({ reason: 'bad-request' })
  })
})

describe('the end', () => {
  it('comes with checkmate', async () => {
    const { start, play, refuses } = await setUp()
    await start()
    const row = await play('f2f3 e7e5 g2g4 d8h4')
    expect(row).toMatchObject({ status: 'finished', result: 'b', end_reason: 'checkmate' })
    await refuses('ann', { type: 'move', ply: 4, move: 'a2a3' }, 'not-active')
  })

  it('comes with a position seen three times', async () => {
    const { start, play } = await setUp()
    await start()
    const row = await play('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
    expect(row).toMatchObject({ status: 'finished', result: 'draw', end_reason: 'repetition' })
  })

  it('comes when a player gives up, also out of turn', async () => {
    const { ask, start, id } = await setUp()
    await start()
    expect(await ask('ben', { type: 'resign', id })).toMatchObject({
      status: 'finished',
      result: 'w',
      end_reason: 'resignation',
    })
  })

  it('comes when a draw is offered and accepted, or offered by both', async () => {
    const first = await setUp()
    await first.start()
    await first.refuses('ben', { type: 'accept-draw' }, 'no-offer')
    await first.ask('ann', { type: 'offer-draw', id: first.id })
    await first.refuses('ann', { type: 'accept-draw' }, 'no-offer')
    const draw = { status: 'finished', result: 'draw', end_reason: 'agreement' }
    expect(await first.ask('ben', { type: 'accept-draw', id: first.id })).toMatchObject(draw)

    const second = await setUp()
    await second.start()
    await second.ask('ann', { type: 'offer-draw', id: second.id })
    expect(await second.ask('ben', { type: 'offer-draw', id: second.id })).toMatchObject(draw)
  })

  it('does not come when the rival answers a draw offer with a move', async () => {
    const { ask, start, play, id, games, refuses } = await setUp()
    await start()
    await ask('ann', { type: 'offer-draw', id })
    await play('e2e4')
    expect(games[0].draw_offered_by).toBe('w')
    await play('e7e5')
    expect(games[0].draw_offered_by).toBeNull()
    await refuses('ben', { type: 'accept-draw' }, 'no-offer')
  })
})
