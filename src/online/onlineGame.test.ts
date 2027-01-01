import type { Color, Square } from 'chess.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handle, Refused as ServerRefused } from '../../supabase/functions/game-action/handle'
import type { ClockName, GameRow } from '../../supabase/functions/game-action/protocol'
import { createBoardSide } from '../core/boardSide'
import { timeLeft } from '../core/clock'
import { createGame } from '../core/game'
import { createMatch } from '../core/match'
import { keepGame } from '../core/savedGame'
import { createStage, type Speed } from '../core/stage'
import { createMemoryStore } from './memoryStore'
import { createOnline } from './onlineGame'
import { Refused, type Listener, type Server } from './server'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const SCENE_MS = 600

/** Lets everything that waits for the server finish, without time passing. */
const settle = () => vi.advanceTimersByTimeAsync(0)

/** The real rules of the server, with games in memory. */
function createWorld() {
  const listeners = new Set<Listener & { id: string; you: Color; here: boolean }>()
  const { store, games, deletePlayer } = createMemoryStore((row: GameRow) => {
    for (const { id, nudge } of listeners) if (id === row.id) nudge()
  })

  /** Tells everybody who is there now. */
  const gather = () => {
    for (const one of listeners) {
      one.meet([...listeners].some((other) => other.here && other.id === one.id && other.you !== one.you))
    }
  }

  /** One phone. Its storage outlives the app. An `old` app never says that it is there. */
  function createPhone(player: string, old = false) {
    const files = new Map<string, string>()
    const storage = {
      getItem: (key: string) => files.get(key) ?? null,
      setItem: (key: string, value: string) => void files.set(key, value),
      removeItem: (key: string) => void files.delete(key),
    } as unknown as Storage
    /** `deaf`: live updates don't arrive. `mute`: the server hears you, but its answer gets lost.
     * `slow`: how long it takes to delete you. */
    const net = { down: false, deaf: false, mute: false, ahead: 0, slow: 0 }
    /** `ahead`: how far the server's time is ahead of this phone's. */
    const shift = (row: GameRow): GameRow => {
      const later = (time: string) => new Date(Date.parse(time) + net.ahead).toISOString()
      const { server_now, updated_at, turn_started_at } = row
      return {
        ...row,
        server_now: later(server_now),
        updated_at: later(updated_at),
        turn_started_at: turn_started_at && later(turn_started_at),
      }
    }
    const sent: string[] = []
    let guest = player

    const server: Server = {
      async enter() {
        if (net.down) throw new Error('offline')
        return guest
      },
      async forget() {
        if (net.down) throw new Error('offline')
        if (net.slow) await new Promise((done) => setTimeout(done, net.slow))
        deletePlayer(guest)
        if (net.mute) throw new Error('lost')
        guest += '-again' // a new guest, who knows nothing of the old one
      },
      async send(action) {
        if (net.down) throw new Error('offline')
        sent.push(action.type)
        try {
          const row = await handle(store, guest, action)
          if (net.mute) throw new Error('lost')
          return shift(row)
        } catch (error) {
          throw error instanceof ServerRefused ? new Refused(error.reason) : error
        }
      },
      async read(id) {
        if (net.down) throw new Error('offline')
        const row = await store.byId(id)
        return row && shift(row)
      },
      watch(id, you, { nudge, hear, meet }) {
        const off = () => net.down || net.deaf
        const listener = {
          id,
          you,
          here: false,
          meet: (there: boolean) => void (off() || meet(there)),
          nudge: () => void (off() || nudge()),
          hear: (message: unknown) => void (off() || hear(message)),
        }
        listeners.add(listener)
        return {
          async say(message) {
            if (net.down) return false
            for (const other of listeners) if (other !== listener && other.id === id) other.hear(message)
            return true
          },
          show(here) {
            listener.here = here && !old
            gather()
          },
          stop() {
            listeners.delete(listener)
            gather()
          },
        }
      },
    }

    function open() {
      const game = createGame()
      const speeds: Speed[] = []
      const stage = createStage(game, (_event, speed) => {
        speeds.push(speed)
        return SCENE_MS
      })
      const match = createMatch(game)
      const side = createBoardSide(game, stage, match)
      const reopen = keepGame(game, side, match, () => storage)
      const online = createOnline({ game, match, stage, server, reopen }, () => storage)
      online.getState().resume()
      stage.getState().end()
      const play = (move: string) => {
        game.getState().tap(move.slice(0, 2) as Square)
        game.getState().tap(move.slice(2, 4) as Square)
      }
      const moves = () => game.getState().events.map(({ from, to }) => from + to)
      const skip = () => stage.getState().end()
      return { game, stage, match, side, online, play, moves, skip, speeds }
    }
    return { open, net, sent, storage }
  }
  return { createPhone, games, listeners }
}

/** Ann has White, Ben has Black. */
async function startGame(color: Color = 'w', clock?: ClockName) {
  const world = createWorld()
  const annsPhone = world.createPhone('ann')
  const bensPhone = world.createPhone('ben')
  const ann = annsPhone.open()
  const ben = bensPhone.open()
  await ann.online.getState().create(color, clock)
  await ben.online.getState().join(ann.online.getState().row!.code)
  await settle()
  return { ...world, annsPhone, bensPhone, ann, ben }
}

describe('an online game', () => {
  it('waits for the friend, then lets each one move only their own side', async () => {
    const { createPhone } = createWorld()
    const ann = createPhone('ann').open()
    await ann.online.getState().create('w')
    ann.play('e2e4')
    expect(ann.moves()).toEqual([])

    const ben = createPhone('ben').open()
    await ben.online.getState().join(ann.online.getState().row!.code)
    await settle()
    expect(ben.side.getState().bottom).toBe('b')
    ben.play('e2e4')
    expect(ben.moves()).toEqual([])

    ann.play('e2e4')
    expect(ann.moves()).toEqual(['e2e4']) // at once, before the server answers
    await settle()
    expect(ben.moves()).toEqual(['e2e4'])
    ben.skip()
    ben.play('e7e5')
    await settle()
    ann.skip()
    expect(ann.moves()).toEqual(['e2e4', 'e7e5'])
  })

  it("shows the rival's move after your own scene, in half the time", async () => {
    const { ann, ben } = await startGame()
    ann.play('e2e4')
    await settle()
    ben.skip()
    ben.play('e7e5')
    await settle()
    expect(ann.moves()).toEqual(['e2e4'])
    await vi.advanceTimersByTimeAsync(SCENE_MS)
    expect(ann.moves()).toEqual(['e2e4', 'e7e5'])
    expect(ann.speeds).toEqual(['full', 'quick'])
    expect(ann.stage.getState().speed).toBe('full')
  })

  it('ends the same way on both phones', async () => {
    const mate = await startGame()
    for (const [who, move] of [['ann', 'f2f3'], ['ben', 'e7e5'], ['ann', 'g2g4'], ['ben', 'd8h4']] as const) {
      mate[who].play(move)
      await settle()
      mate.ann.skip()
      mate.ben.skip()
    }
    const lost = { winner: 'b', reason: 'checkmate' }
    expect([mate.ann, mate.ben].map(({ game }) => game.getState().result)).toEqual([lost, lost])
    expect(mate.games[0].result).toBe('b')

    const gaveUp = await startGame()
    await gaveUp.ann.online.getState().resign()
    await settle()
    const resigned = { winner: 'b', reason: 'resignation' }
    expect([gaveUp.ann, gaveUp.ben].map(({ game }) => game.getState().result)).toEqual([resigned, resigned])
    expect(gaveUp.listeners.size).toBe(2) // still there for a last "Good game!"
    gaveUp.ann.online.getState().leave()
    gaveUp.ben.online.getState().leave()
    expect(gaveUp.listeners.size).toBe(0)

    const draw = await startGame()
    await draw.ann.online.getState().offerDraw()
    await settle()
    expect(draw.ben.online.getState().row!.draw_offered_by).toBe('w')
    await draw.ben.online.getState().acceptDraw()
    await settle()
    expect(draw.ann.game.getState().result).toEqual({ winner: null, reason: 'agreement' })
  })
})

describe('a bad connection', () => {
  it('sends your move once it is back', async () => {
    const { ann, ben, annsPhone } = await startGame()
    annsPhone.net.down = true
    ann.play('e2e4')
    await settle()
    expect(ann.online.getState().connected).toBe(false)
    expect(ann.moves()).toEqual(['e2e4'])

    annsPhone.net.down = false
    await vi.advanceTimersByTimeAsync(3000)
    expect(ann.online.getState().connected).toBe(true)
    expect(ben.moves()).toEqual(['e2e4'])
  })

  it('does not play a move twice when only the answer got lost', async () => {
    const { ann, annsPhone, games } = await startGame()
    annsPhone.net.mute = true
    annsPhone.net.deaf = true
    ann.play('e2e4')
    await settle()
    expect(ann.online.getState().connected).toBe(false)
    annsPhone.net.mute = false
    await vi.advanceTimersByTimeAsync(3000)
    expect(games[0].moves).toEqual(['e2e4'])
    expect(ann.moves()).toEqual(['e2e4'])
    expect(ann.online.getState().connected).toBe(true)
    expect(annsPhone.sent.filter((type) => type === 'move')).toHaveLength(1)
  })

  it('catches up when live updates are missed', async () => {
    const { ann, ben, bensPhone } = await startGame()
    bensPhone.net.deaf = true
    ann.play('e2e4')
    await settle()
    expect(ben.moves()).toEqual([])
    await vi.advanceTimersByTimeAsync(15_000)
    expect(ben.moves()).toEqual(['e2e4'])
  })

  it("goes back to the server's game when it refuses a move", async () => {
    const { ann, games } = await startGame()
    // Ann's other open tab has moved already
    Object.assign(games[0], { moves: ['d2d4'], ply: 1, updated_at: new Date(Date.now() + 1).toISOString() })
    ann.play('e2e4')
    await settle()
    expect(ann.moves()).toEqual(['d2d4'])
    ann.play('d7d5')
    expect(ann.moves()).toEqual(['d2d4'])
  })

  it('says so when a room cannot be reached, and when there is none', async () => {
    const { createPhone } = createWorld()
    const phone = createPhone('ann')
    const { online } = phone.open()
    await online.getState().join('ABCDEF')
    expect(online.getState()).toMatchObject({ problem: 'not-found', row: null, busy: false })
    phone.net.down = true
    await online.getState().create('w')
    expect(online.getState()).toMatchObject({ problem: 'no-connection', row: null })
  })
})

describe('closing the app', () => {
  it('returns to the online game, with the moves made meanwhile', async () => {
    const { ann, ben, annsPhone } = await startGame()
    ann.play('e2e4')
    await settle()
    annsPhone.net.deaf = true // that app is closed
    ben.skip()
    ben.play('e7e5')
    await settle()

    annsPhone.net.deaf = false
    const again = annsPhone.open()
    expect(again.moves()).toEqual(['e2e4']) // at once, from the phone
    expect(again.match.getState().rival).toBe('online')
    await settle()
    expect(again.moves()).toEqual(['e2e4', 'e7e5'])
    again.skip()
    again.play('g1f3')
    await settle()
    ben.skip()
    expect(ben.moves()).toHaveLength(3)
  })

  it('keeps the friend or bot game that was going on before', async () => {
    const { createPhone } = createWorld()
    const phone = createPhone('ann')
    const first = phone.open()
    first.match.getState().start({ rival: 'bot', level: 4, you: 'b' })
    first.game.getState().play('e2', 'e4')
    await first.online.getState().create('w')
    expect(first.moves()).toEqual([])

    const second = phone.open()
    expect(second.online.getState().row?.status).toBe('waiting')
    await settle()
    await second.online.getState().cancel()
    expect(second.online.getState()).toMatchObject({ row: null, problem: null })

    for (const app of [second, phone.open()]) {
      expect(app.moves()).toEqual(['e2e4'])
      expect(app.match.getState()).toMatchObject({ rival: 'bot', level: 4, you: 'b' })
      expect(app.online.getState().row).toBeNull()
    }
  })

  it('asks nothing of the server in a friend game', async () => {
    const { createPhone } = createWorld()
    const phone = createPhone('ann')
    phone.net.down = true
    const app = phone.open()
    app.play('e2e4')
    app.online.getState().refresh()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(app.online.getState().connected).toBe(true)
  })

  it('does not take a link to another room during a game', async () => {
    const { ann } = await startGame()
    const { code } = ann.online.getState().row!
    await ann.online.getState().join('ABCDEF')
    expect(ann.online.getState().problem).toBe('finish-first')
    ann.online.getState().forgetProblem()
    await ann.online.getState().join(code)
    expect(ann.online.getState().problem).toBeNull()
  })
})

describe('the clocks', () => {
  type App = Awaited<ReturnType<typeof startGame>>['ann']
  const left = ({ online }: App) => {
    const { clock } = online.getState()
    return clock && (['w', 'b'] as const).map((color) => timeLeft(clock, color, Date.now()))
  }
  const running = ({ online }: App) => online.getState().clock?.runs
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

  it('show the same on both phones, and change sides with a move', async () => {
    const { ann, ben } = await startGame('w', '5+3')
    await wait(10_000)
    expect([left(ann), left(ben)]).toEqual([[290_000, 300_000], [290_000, 300_000]])
    ann.play('e2e4')
    expect(running(ann)).toBe('b') // at once, before the server answers
    expect(left(ann)).toEqual([293_000, 300_000])
    await wait(5000)
    expect([left(ann), left(ben)]).toEqual([[293_000, 295_000], [293_000, 295_000]])
  })

  it('end the game on both phones when a player walks away', async () => {
    const { ann, ben, annsPhone, games } = await startGame('w', '5+3')
    annsPhone.net.down = true // Ann is gone
    await wait(299_000)
    expect(ben.game.getState().result).toBeNull()
    await wait(2000)
    const lost = { winner: 'b', reason: 'timeout' }
    expect(games[0]).toMatchObject({ status: 'finished', result: 'b', end_reason: 'timeout' })
    expect(ben.game.getState().result).toEqual(lost)
    expect(ann.game.getState().result).toBeNull() // only the server decides

    annsPhone.net.down = false
    await wait(3000)
    expect(ann.game.getState().result).toEqual(lost)
    expect([left(ann), left(ben)]).toEqual([[0, 300_000], [0, 300_000]])
  })

  it('end the game when both players come back too late', async () => {
    const { ann, ben, annsPhone, bensPhone, games } = await startGame('w', '5+3')
    annsPhone.net.down = bensPhone.net.down = true
    await wait(1_000_000)
    expect(games[0].status).toBe('active')
    annsPhone.net.down = bensPhone.net.down = false
    await wait(3000)
    for (const { game } of [ann, ben]) {
      expect(game.getState().result).toEqual({ winner: 'b', reason: 'timeout' })
    }
    for (const { online } of [ann, ben]) expect(online.getState().problem).toBeNull()
  })

  it('go on for a player whose move cannot reach the server', async () => {
    const { ann, annsPhone } = await startGame('w', '5+3')
    annsPhone.net.down = true
    ann.play('e2e4')
    await wait(10_000)
    expect(running(ann)).toBe('w')
    annsPhone.net.down = false
    await wait(3000)
    expect(running(ann)).toBe('b')
  })

  it('take back a move that comes too late', async () => {
    const { ann, annsPhone } = await startGame('w', '5+3')
    annsPhone.net.down = true
    await wait(299_900)
    ann.play('e2e4')
    await wait(200)
    annsPhone.net.down = false
    await wait(3000)
    expect(ann.moves()).toEqual([])
    expect(ann.game.getState().result).toEqual({ winner: 'b', reason: 'timeout' })
  })

  it("follow the server's time when the phone's own is wrong", async () => {
    // To Ann's phone, the server seems to be an hour ahead
    const { ann, annsPhone } = await startGame('w', '5+3')
    annsPhone.net.ahead = 3_600_000
    ann.online.getState().refresh()
    await wait(10_000)
    expect(left(ann)).toEqual([290_000, 300_000])
    expect(ann.game.getState().result).toBeNull()
  })

  it('keep the camera still when a player is short of time', async () => {
    const { ann, ben } = await startGame('w', '5+3')
    await wait(279_000)
    expect(ann.stage.getState().closeUps).toBe(true)
    await wait(1100)
    expect([ann, ben].map(({ stage }) => stage.getState().closeUps)).toEqual([false, false])
    await ann.online.getState().resign()
    ann.online.getState().leave()
    expect(ann.stage.getState().closeUps).toBe(true)
    expect(left(ann)).toBeNull()
  })

  it('are right after the app was closed', async () => {
    const { annsPhone, bensPhone } = await startGame('w', '5+3')
    await wait(20_000)
    const again = annsPhone.open()
    expect(left(again)).toEqual([280_000, 300_000])
    await settle()
    expect(left(again)).toEqual([280_000, 300_000])
    // A game saved before there were clocks
    const key = 'living-chess/online-game'
    const saved = JSON.parse(bensPhone.storage.getItem(key)!)
    for (const name of ['white_ms', 'black_ms', 'turn_started_at', 'server_now']) delete saved.row[name]
    bensPhone.storage.setItem(key, JSON.stringify(saved))
    bensPhone.net.down = true
    expect(left(bensPhone.open())).toBeNull()
  })
})

describe('emotes', () => {
  const said = ({ online }: { online: Awaited<ReturnType<typeof startGame>>['ann']['online'] }) =>
    online.getState().said

  it('show on both phones for a moment', async () => {
    const { ann, ben } = await startGame()
    await ann.online.getState().say('hello')
    expect([said(ann), said(ben)]).toEqual([{ w: 'hello', b: null }, { w: 'hello', b: null }])
    await ann.online.getState().say('wow') // one at a time
    expect(said(ben).w).toBe('hello')
    await ben.online.getState().say('nice')
    expect(said(ann)).toEqual({ w: 'hello', b: 'nice' })
    await vi.advanceTimersByTimeAsync(3000)
    expect([said(ann), said(ben)]).toEqual([{ w: null, b: null }, { w: null, b: null }])
  })

  it('need a rival, and still work after the game until you leave', async () => {
    const { createPhone } = createWorld()
    const alone = createPhone('ann').open()
    await alone.online.getState().create('w')
    expect(alone.online.getState().canSay).toBe(false)

    const { ann, ben } = await startGame()
    await ann.online.getState().resign()
    await settle()
    await ben.online.getState().say('good-game')
    expect(said(ann).b).toBe('good-game')
    ann.online.getState().leave()
    expect(ann.online.getState()).toMatchObject({ canSay: false, said: { w: null, b: null } })
  })

  it('say so when they do not arrive', async () => {
    const { ann, ben, annsPhone } = await startGame()
    annsPhone.net.down = true
    await ann.online.getState().say('hello')
    expect(ann.online.getState().problem).toBe('not-said')
    expect([said(ann).w, said(ben).w]).toEqual([null, null])
  })

  it('ignore nonsense, and a rival who sends too many', async () => {
    const { ben, listeners } = await startGame()
    const send = (message: unknown) => [...listeners][1].hear(message)
    for (const message of [null, 'hello', {}, { emote: 'toString' }, { emote: 5 }, { emote: 'you lose' }]) {
      send(message)
    }
    expect(said(ben).w).toBeNull()
    send({ emote: 'wow' })
    send({ emote: 'oops' })
    expect(said(ben).w).toBe('wow')
  })
})

describe('a rival who is away', () => {
  const away = ({ online }: { online: Awaited<ReturnType<typeof startGame>>['ann']['online'] }) =>
    online.getState().rivalAway
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

  it('shows after a few seconds, until they are back', async () => {
    const { ann, ben } = await startGame()
    expect(away(ann)).toBe(false)
    ben.online.getState().setHere(false) // another app is on Ben's screen
    await wait(4000)
    expect(away(ann)).toBe(false)
    await wait(1000)
    expect(away(ann)).toBe(true)
    expect(away(ben)).toBe(false)
    ben.online.getState().setHere(true)
    expect(away(ann)).toBe(false)
  })

  it('does not show for a moment without a connection', async () => {
    const { ann, ben } = await startGame()
    ben.online.getState().setHere(false)
    await wait(3000)
    ben.online.getState().setHere(true)
    await wait(10_000)
    expect(away(ann)).toBe(false)
  })

  it('shows when you come back and they have gone meanwhile', async () => {
    const { ann, ben, annsPhone } = await startGame()
    ann.online.getState().setHere(false)
    ben.online.getState().leave()
    const again = annsPhone.open()
    await wait(5000)
    expect(away(again)).toBe(true)
    again.online.getState().leave()
    expect(away(again)).toBe(false)
  })

  it('is not shown for one who was never seen: their app may be an older one', async () => {
    const { createPhone } = createWorld()
    const ann = createPhone('ann').open()
    const ben = createPhone('ben', true).open()
    await ann.online.getState().create('w')
    await ben.online.getState().join(ann.online.getState().row!.code)
    await wait(20_000)
    expect(ann.online.getState().canSay).toBe(true)
    expect(away(ann)).toBe(false)
  })
})

describe('a quick match', () => {
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

  async function startQuick() {
    const world = createWorld()
    const annsPhone = world.createPhone('ann')
    const ann = annsPhone.open()
    await ann.online.getState().findRival()
    await wait(100)
    const ben = world.createPhone('ben').open()
    return { ...world, annsPhone, ann, ben }
  }

  it('waits as long as it takes, and starts on both phones', async () => {
    const { ann, ben, games } = await startQuick()
    await wait(120_000)
    expect(ann.online.getState().row).toMatchObject({ status: 'waiting', quick: true })
    expect(games).toHaveLength(1)
    expect(ann.online.getState().rivalAway).toBe(false)
    await ben.online.getState().findRival()
    await settle()
    const [a, b] = [ann, ben].map(({ online }) => online.getState())
    expect([a.row!.status, b.row!.status]).toEqual(['active', 'active'])
    expect(a.you).not.toBe(b.you)
    await wait(6000)
    expect([ann, ben].map(({ online }) => online.getState().rivalAway)).toEqual([false, false])
  })

  it('does not hold the place of a phone that shows another app', async () => {
    const { ann, ben } = await startQuick()
    ann.online.getState().setHere(false)
    await wait(30_000)
    await ben.online.getState().findRival()
    expect(ben.online.getState().row!.status).toBe('waiting')
    // Ann comes back, and Ben is moved to her game: she was first
    ann.online.getState().setHere(true)
    await wait(11_000)
    expect(ben.online.getState().row).toMatchObject({ status: 'active', id: ann.online.getState().row!.id })
    expect(ann.online.getState().row!.status).toBe('active')
    expect(ann.online.getState().you).not.toBe(ben.online.getState().you)
    const [white, black] = ann.online.getState().you === 'w' ? [ann, ben] : [ben, ann]
    white.play('e2e4')
    await settle()
    expect(black.moves()).toEqual(['e2e4'])
  })

  it('stops when the player stops looking', async () => {
    const { ann, ben } = await startQuick()
    await ann.online.getState().cancel()
    expect(ann.online.getState().row).toBeNull()
    await ben.online.getState().findRival()
    await wait(20_000)
    expect(ben.online.getState().row!.status).toBe('waiting')
    expect(ann.online.getState().row).toBeNull()
  })

  it('can be cancelled at the start, also when the rival never shows up', async () => {
    const { ann, ben, annsPhone } = await startQuick()
    await ben.online.getState().findRival()
    annsPhone.net.down = true
    ann.online.getState().leave()
    await wait(6000)
    expect(ben.online.getState().rivalAway).toBe(true)
    await ben.online.getState().cancel()
    expect(ben.game.getState().result).toEqual({ winner: null, reason: 'cancelled' })
  })

  it('hides the emotes of a muted rival, also after the app was closed', async () => {
    const { ann, ben, annsPhone } = await startQuick()
    await ben.online.getState().findRival()
    await settle()
    const rival = ben.online.getState().you
    await ben.online.getState().say('hello')
    expect(ann.online.getState().said[rival]).toBe('hello')
    ann.online.getState().mute(true)
    expect(ann.online.getState().said[rival]).toBeNull()
    await wait(4000)
    const again = annsPhone.open()
    await ben.online.getState().say('wow')
    expect(again.online.getState()).toMatchObject({ muted: true })
    expect(again.online.getState().said[rival]).toBeNull()
  })
})

describe('deleting your data', () => {
  it('leaves nothing of you on the server, and the rival wins', async () => {
    const { ann, ben, annsPhone, games } = await startGame('w', '10+5')
    ann.play('e2e4')
    await settle()
    expect(await ann.online.getState().deleteMe()).toBe(true)
    await settle()
    ben.skip()

    expect(JSON.stringify(games)).not.toContain('ann')
    expect(ben.game.getState().result).toEqual({ winner: 'b', reason: 'resignation' })
    expect(ben.online.getState()).toMatchObject({ canSay: false, clock: { runs: null } })
    expect(ann.online.getState()).toMatchObject({ row: null, busy: false })
    expect(annsPhone.open().online.getState().row).toBeNull()
  })

  it('closes your room, and keeps the game with a friend on this phone', async () => {
    const { createPhone, games } = createWorld()
    const phone = createPhone('ann')
    const ann = phone.open()
    ann.play('d2d4')
    await ann.online.getState().create('w')
    expect(games).toHaveLength(1)
    expect(await ann.online.getState().deleteMe()).toBe(true)
    expect(games).toEqual([])
    expect(ann.moves()).toEqual(['d2d4'])
  })

  it('goes on with the game when the server cannot be reached', async () => {
    const { ann, ben, annsPhone, games } = await startGame()
    annsPhone.net.down = true
    expect(await ann.online.getState().deleteMe()).toBe(false)
    expect(ann.online.getState()).toMatchObject({ busy: false, row: { status: 'active' } })
    expect(games[0].white_id).toBe('ann')

    annsPhone.net.down = false
    await vi.advanceTimersByTimeAsync(5000)
    ann.play('e2e4')
    await settle()
    expect(ben.moves()).toEqual(['e2e4'])
  })

  it('can be tried again when the server did it, but its answer got lost', async () => {
    const { ann, annsPhone, games } = await startGame()
    annsPhone.net.mute = true
    expect(await ann.online.getState().deleteMe()).toBe(false)
    expect(JSON.stringify(games)).not.toContain('ann')
    annsPhone.net.mute = false
    expect(await ann.online.getState().deleteMe()).toBe(true)
    expect(ann.online.getState().row).toBeNull()
  })

  it('does not look for a stranger meanwhile, which would make a new guest', async () => {
    const { createPhone, games } = createWorld()
    const phone = createPhone('ann')
    const ann = phone.open()
    await ann.online.getState().findRival()
    await settle()
    const before = phone.sent.length
    phone.net.slow = 60_000
    const gone = ann.online.getState().deleteMe()
    await vi.advanceTimersByTimeAsync(59_000)
    ann.online.getState().refresh()
    await vi.advanceTimersByTimeAsync(2_000)
    expect(await gone).toBe(true)
    expect(phone.sent).toHaveLength(before)
    expect(games).toEqual([])
  })

  it('lets the rival still see that a game was cancelled', async () => {
    const { createPhone } = createWorld()
    const ann = createPhone('ann').open()
    const bensPhone = createPhone('ben')
    const ben = bensPhone.open()
    await ann.online.getState().findRival()
    await ben.online.getState().findRival()
    await settle()
    await vi.advanceTimersByTimeAsync(11_000)
    await ann.online.getState().cancel()
    await settle()
    await ann.online.getState().deleteMe()
    await settle()
    expect(ben.online.getState().row).toMatchObject({ end_reason: 'cancelled' })
    expect(bensPhone.open().game.getState().result).toEqual({ winner: null, reason: 'cancelled' })
  })
})
