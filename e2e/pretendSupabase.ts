import type { BrowserContext, Route, WebSocketRoute } from '@playwright/test'
import { handle, Refused } from '../supabase/functions/game-action/handle'
import { DELETE_ME, type GameRow } from '../supabase/functions/game-action/protocol'
import { createMemoryStore } from '../src/online/memoryStore'

export const SUPABASE_URL = 'https://pretend.supabase.test'

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
// The only headers of this kind that the real function allows. A browser blocks a request with
// any other, but not when Playwright answers it, so `answer` checks
const ALLOWED = ['x-client-info', 'x-retry-count']

/**
 * Answers the app's requests as Supabase would, with the real rules of the
 * server function and the games in memory. Database rights are not part of it.
 */
export function createPretendSupabase() {
  /** For each topic, the name under which the phone shows itself, and whether it does. */
  type Seats = Map<string, { key: string; here: boolean }>
  const sockets = new Set<{ socket: WebSocketRoute; topics: Seats }>()
  const { store, games, deletePlayer } = createMemoryStore((row: GameRow) => {
    const topic = `realtime:game:${row.id}`
    for (const { socket, topics } of sockets) {
      if (!topics.has(topic)) continue
      const payload = { type: 'broadcast', event: 'UPDATE', payload: {} }
      socket.send(JSON.stringify([null, null, topic, 'broadcast', payload]))
    }
  })

  /** Tells everyone on a topic who is there. */
  function gather(topic: string): void {
    const there: Record<string, { metas: { phx_ref: string }[] }> = {}
    for (const { topics } of sockets) {
      const seat = topics.get(topic)
      if (seat?.here) there[seat.key] = { metas: [{ phx_ref: seat.key }] }
    }
    for (const { socket, topics } of sockets) {
      if (topics.has(topic)) socket.send(JSON.stringify([null, null, topic, 'presence_state', there]))
    }
  }

  /** Connects one phone. `down` cuts it off. */
  async function connect(phone: BrowserContext) {
    const net = { down: false }
    const guest = { player: crypto.randomUUID() as string }
    const mine = new Set<() => Promise<void>>()

    await phone.route(`${SUPABASE_URL}/**`, async (route) => {
      if (net.down) return route.abort('internetdisconnected')
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
      await answer(route, guest)
    })
    await phone.routeWebSocket(/pretend\.supabase\.test/, (socket) => {
      if (net.down) return void socket.close()
      const entry = { socket, topics: new Map() as Seats }
      sockets.add(entry)
      const drop = () => {
        sockets.delete(entry)
        mine.delete(cutOff)
        for (const topic of entry.topics.keys()) gather(topic)
      }
      const cutOff = async () => {
        drop()
        await socket.close()
      }
      mine.add(cutOff)
      socket.onClose(drop)
      socket.onMessage((message) => {
        if (typeof message !== 'string') {
          // What one phone says to the other
          const { joinRef, ref, topic, payload } = readSpoken(message)
          if (!entry.topics.has(topic)) return
          for (const other of sockets) {
            if (other === entry || !other.topics.has(topic)) continue
            other.socket.send(JSON.stringify([null, null, topic, 'broadcast', payload]))
          }
          socket.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: {} }]))
          return
        }
        const [joinRef, ref, topic, event, payload] = JSON.parse(message)
        const seat = entry.topics.get(topic)
        if (event === 'phx_join') {
          entry.topics.set(topic, { key: payload.config.presence.key, here: false })
        }
        if (event === 'phx_leave') entry.topics.delete(topic)
        if (event === 'presence' && seat) seat.here = payload.event === 'track'
        const reply = { status: 'ok', response: { postgres_changes: [] } }
        socket.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', reply]))
        if (['phx_join', 'phx_leave', 'presence'].includes(event)) gather(topic)
      })
    })
    return {
      guest,
      async cut() {
        net.down = true
        for (const cutOff of [...mine]) await cutOff()
      },
      restore() {
        net.down = false
      },
    }
  }

  async function answer(route: Route, guest: { player: string }): Promise<void> {
    const { player } = guest
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers: CORS, json: body })

    if (pathname === '/auth/v1/signup') return json(sessionOf(player))
    if (pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: CORS })
    if (pathname === '/rest/v1/games') {
      const row = await store.byId(searchParams.get('id')!.replace('eq.', ''))
      return json(row ? [row] : [])
    }
    if (pathname === '/functions/v1/game-action') {
      const extra = Object.keys(request.headers()).filter((name) => /^x-/.test(name))
      if (extra.some((name) => !ALLOWED.includes(name))) return route.abort('blockedbyclient')
      if (request.postDataJSON()?.type === DELETE_ME.type) {
        deletePlayer(player)
        guest.player = crypto.randomUUID()
        return json({ deleted: true })
      }
      try {
        return await json(await handle(store, player, request.postDataJSON()))
      } catch (error) {
        if (error instanceof Refused) return json({ error: error.reason }, 409)
        throw error
      }
    }
    return json({ message: `nothing at ${pathname}` }, 404)
  }

  return { connect, games }
}

/** The library sends broadcasts as bytes: a kind, five lengths, an encoding, and then the parts. */
function readSpoken(bytes: Buffer) {
  let at = 7
  const [joinRef, ref, topic, event] = [1, 2, 3, 4].map((i) => bytes.toString('utf8', at, (at += bytes[i])))
  const payload: unknown = JSON.parse(bytes.toString('utf8', at + bytes[5]))
  return { joinRef, ref, topic, payload: { type: 'broadcast', event, payload } }
}

/** What Supabase gives a new guest. The app never checks the signature. */
function sessionOf(player: string) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const claims = { sub: player, role: 'authenticated', exp: expires_at }
  return {
    access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part(claims)}.c2lnbmF0dXJl`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at,
    refresh_token: 'refresh',
    user: { id: player, aud: 'authenticated', role: 'authenticated', is_anonymous: true },
  }
}
