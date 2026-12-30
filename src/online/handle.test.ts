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

describe('the clocks', () => {
  const START = Date.parse('2027-01-01T12:00:00Z')
  const at = (ms: number) => new Date(START + ms).toISOString()

  /** Ann has White. Every request says at which moment it reaches the server. */
  async function setUpClock(clock: string | undefined = '5+3') {
    const { store, games } = createMemoryStore()
    const ask = (ms: number, player: string, action: object) =>
      handle(store, player, { id: games[0]?.id, ...action }, () => START + ms)
    await ask(0, 'ann', { type: 'create', color: 'w', clock })
    games[0].created_at = at(0)
    await ask(60_000, 'ben', { type: 'join', code: games[0].code })
    const move = (ms: number, text: string) => {
      const { ply } = games[0]
      return ask(ms, ply % 2 ? 'ben' : 'ann', { type: 'move', ply, move: text })
    }
    return { games, ask, move }
  }

  it('start when the friend joins, not while the room is empty', async () => {
    const { games } = await setUpClock()
    expect(games[0]).toMatchObject({ white_ms: 300_000, black_ms: 300_000, turn_started_at: at(60_000) })
  })

  it('take off the time used, and add the increment', async () => {
    const { games, move } = await setUpClock()
    await move(70_000, 'e2e4')
    expect(games[0]).toMatchObject({ white_ms: 293_000, black_ms: 300_000, turn_started_at: at(70_000) })
    await move(100_000, 'e7e5')
    expect(games[0]).toMatchObject({ white_ms: 293_000, black_ms: 273_000, turn_started_at: at(100_000) })
  })

  it('end the game once the time is up, and not a moment sooner', async () => {
    const { ask, games } = await setUpClock()
    expect(await ask(359_999, 'ben', { type: 'claim-timeout' })).toMatchObject({ status: 'active' })
    expect(games[0].turn_started_at).toBe(at(60_000))
    expect(await ask(360_000, 'ben', { type: 'claim-timeout' })).toMatchObject({
      ...{ status: 'finished', result: 'b', end_reason: 'timeout' },
      ...{ white_ms: 0, black_ms: 300_000, turn_started_at: null },
    })
    await expect(ask(360_001, 'ann', { type: 'claim-timeout' })).rejects.toMatchObject({ reason: 'not-active' })
  })

  it.each([{ type: 'move', ply: 0, move: 'e2e4' }, { type: 'offer-draw' }, { type: 'resign' }])(
    'do not let a player do anything after their time: %j',
    async (action) => {
      const { ask, games } = await setUpClock()
      await ask(360_000, 'ann', action)
      expect(games[0]).toMatchObject({ result: 'b', end_reason: 'timeout', moves: [], ply: 0 })
    },
  )

  it('stand still after the game, however it ended', async () => {
    const gaveUp = await setUpClock()
    await gaveUp.ask(70_000, 'ben', { type: 'resign' })
    const stopped = { white_ms: 290_000, black_ms: 300_000, turn_started_at: null }
    expect(gaveUp.games[0]).toMatchObject({ end_reason: 'resignation', ...stopped })

    const mate = await setUpClock()
    for (const text of ['f2f3', 'e7e5', 'g2g4']) await mate.move(60_000, text)
    await mate.move(65_000, 'd8h4')
    expect(mate.games[0]).toMatchObject({ end_reason: 'checkmate', black_ms: 298_000, turn_started_at: null })
  })

  it('give a draw when the rival has only a king left', async () => {
    const { ask, games } = await setUpClock()
    games[0].fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    expect(await ask(360_000, 'ben', { type: 'claim-timeout' })).toMatchObject({
      ...{ status: 'finished', result: 'draw', end_reason: 'timeout' },
    })
  })

  it('are not there unless they are asked for, and only the ones on offer', async () => {
    const { store, games } = createMemoryStore()
    const none = await handle(store, 'ann', { type: 'create', color: 'w' })
    await handle(store, 'ben', { type: 'join', code: none.code })
    const claim = { type: 'claim-timeout', id: none.id }
    const later = () => Date.now() + 1e10
    expect(await handle(store, 'ben', claim, later)).toMatchObject({ status: 'active', white_ms: null })
    expect(games).toHaveLength(1)
    for (const clock of ['1+0', 'toString', 5, null]) {
      const request = { type: 'create', color: 'w', clock }
      await expect(handle(store, 'ann', request)).rejects.toMatchObject({ reason: 'bad-request' })
    }
  })
})

describe('a quick match', () => {
  /** Time passes only when a test says so, also for the rooms' own dates. */
  function setUpQueue() {
    const { store, games } = createMemoryStore()
    let time = Date.parse('2027-01-01T12:00:00Z')
    const stamped: Store = {
      ...store,
      insert: (game) => {
        const now = new Date(time).toISOString()
        return store.insert({ created_at: now, updated_at: now, ...game })
      },
    }
    const ask = (player: string, action: object) => handle(stamped, player, action, () => time)
    const quick = (player: string) => ask(player, { type: 'quick' })
    const wait = (ms: number) => void (time += ms)
    const active = () => games.filter(({ status }) => status === 'active')
    return { store: stamped, games, ask, quick, wait, active, now: () => time }
  }

  it('pairs two strangers, with clocks', async () => {
    const { quick, active, wait } = setUpQueue()
    const waiting = await quick('ann')
    expect(waiting).toMatchObject({ status: 'waiting', quick: true, initial_ms: 600_000 })
    wait(5000)
    const game = await quick('ben')
    expect(game).toMatchObject({ id: waiting.id, status: 'active', white_ms: 600_000, black_ms: 600_000 })
    expect([game.white_id, game.black_id].sort()).toEqual(['ann', 'ben'])
    expect((await quick('ann')).id).toBe(game.id) // asks again before she has heard of it
    expect(active()).toHaveLength(1)
  })

  it('gives both colours to the one who waits', async () => {
    const colors = new Set<string>()
    for (let i = 0; i < 60; i++) colors.add((await setUpQueue().quick('ann')).white_id ? 'w' : 'b')
    expect([...colors].sort()).toEqual(['b', 'w'])
  })

  it('never pairs a player with themselves, or with one who has stopped asking', async () => {
    const { quick, wait, games } = setUpQueue()
    const first = await quick('ann')
    wait(10_000)
    expect((await quick('ann')).id).toBe(first.id)
    expect(games).toHaveLength(1)
    wait(26_000) // Ann has closed the app
    expect(await quick('ben')).toMatchObject({ status: 'waiting' })
    expect(games).toHaveLength(2)
  })

  it('brings two together who wait in rooms of their own', async () => {
    const { quick, wait, games, active } = setUpQueue()
    const ann = await quick('ann')
    wait(30_000)
    const ben = await quick('ben')
    expect(ben.id).not.toBe(ann.id)
    wait(1000)
    // Ann is back. She was first, so she stays, and Ben comes to her
    expect(await quick('ann')).toMatchObject({ id: ann.id, status: 'waiting' })
    expect(await quick('ben')).toMatchObject({ id: ann.id, status: 'active' })
    expect(active()).toHaveLength(1)
    expect(games[1]).toMatchObject({ status: 'finished', end_reason: 'cancelled' })
  })

  it('leaves nobody in two games when many ask at once', async () => {
    const { quick, wait, active, games } = setUpQueue()
    const players = Array.from({ length: 9 }, (_, i) => `player ${i}`)
    for (let round = 0; round < 12; round++) {
      await Promise.allSettled(players.map((player) => quick(player)))
      wait(10_000)
      for (const player of players) {
        const seats = games.filter(
          (game) => game.status !== 'finished' && [game.white_id, game.black_id].includes(player),
        )
        // Two empty rooms can't both start: a player leaves one before sitting down elsewhere
        expect(seats.filter(({ status }) => status === 'active').length).toBeLessThanOrEqual(1)
      }
    }
    expect(active()).toHaveLength(4) // and one is left over
  })

  it('can be cancelled until both have moved', async () => {
    const { ask, quick } = setUpQueue()
    await quick('ann')
    const { id, white_id } = await quick('ben')
    const [white, black] = white_id === 'ann' ? ['ann', 'ben'] : ['ben', 'ann']
    await ask(white, { type: 'move', id, ply: 0, move: 'e2e4' })
    const cancelled = { status: 'finished', result: null, end_reason: 'cancelled', turn_started_at: null }
    expect(await ask(white, { type: 'cancel', id })).toMatchObject(cancelled)

    await quick('ann')
    const next = await quick('ben')
    const [w, b] = next.white_id === 'ann' ? ['ann', 'ben'] : ['ben', 'ann']
    await ask(w, { type: 'move', id: next.id, ply: 0, move: 'e2e4' })
    await ask(b, { type: 'move', id: next.id, ply: 1, move: 'e7e5' })
    await expect(ask(w, { type: 'cancel', id: next.id })).rejects.toMatchObject({ reason: 'not-active' })
    expect(black).not.toBe(white)
  })

  it('does not let friends cancel a game that has started', async () => {
    const { start, refuses } = await setUp()
    await start()
    await refuses('ann', { type: 'cancel' }, 'not-active')
  })

  it('brings you back to your game, but not to one whose time is up', async () => {
    const { quick, wait, games } = setUpQueue()
    await quick('ann')
    const game = await quick('ben')
    expect((await quick('ben')).id).toBe(game.id)
    wait(601_000)
    expect(await quick('ben')).toMatchObject({ status: 'waiting' })
    expect(games[0]).toMatchObject({ status: 'finished', end_reason: 'timeout' })
  })
})
