import type { Color } from 'chess.js'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type {
  Action,
  ClockName,
  GameRow,
  Refusal,
} from '../../supabase/functions/game-action/protocol'
import { LOW_MS, press, timeLeft, type Clock } from '../core/clock'
import type { Game, Result } from '../core/game'
import type { Match } from '../core/match'
import { readMove, writeMove } from '../core/moveEvent'
import type { Stage } from '../core/stage'
import { readEmote, type Emote } from './emotes'
import { Refused, type Line, type Server } from './server'

const KEY = 'living-chess/online-game'
const VERSION = 1

// Live updates can be missed, so the app also looks for itself now and then
const LOOK_MS = 15_000
const RETRY_MS = 3_000
// Keeps your place while you wait for a stranger. The server forgets you after 25 seconds
const BEAT_MS = 10_000
// After a player's time is up, leave a last move this long to arrive
const GRACE_MS = 500

const SPEECH_MS = 3000 // how long an emote stays on the screen
const AWAY_MS = 5000 // a rival who is back sooner was never away
const SPAM_MS = 1500 // emotes that come faster than this are dropped

/** Why something the player asked for did not happen. */
export type Problem = Refusal | 'no-connection' | 'finish-first' | 'not-said'

export interface OnlineState {
  /** The game as the server last told it, or nothing when you don't play online. */
  row: GameRow | null
  /** Your side in it. */
  you: Color
  /** Both players' time, if this game has clocks. */
  clock: Clock | null
  /** The last try to reach the server worked. */
  connected: boolean
  /** Waiting for the server's answer to something the player asked for. */
  busy: boolean
  problem: Problem | null
  /** What each side has just said. */
  said: Record<Color, Emote | null>
  /** There is a rival on the line. Also for a while after the game, to say "Good game!". */
  canSay: boolean
  /** The rival was here, and has closed the game or lost the connection. */
  rivalAway: boolean
  /** You don't want to see the rival's emotes in this game. */
  muted: boolean
  /** Opens a room, and waits in it for a friend. */
  create(color: Color, clock?: ClockName): Promise<void>
  join(code: string): Promise<void>
  /** Looks for a stranger to play, and waits until there is one. */
  findRival(): Promise<void>
  /** Closes the room before anybody came, or ends a quick match before both have moved. */
  cancel(): Promise<void>
  resign(): Promise<void>
  offerDraw(): Promise<void>
  acceptDraw(): Promise<void>
  /** Shows an emote on both phones. */
  say(emote: Emote): Promise<void>
  mute(muted: boolean): void
  /** Leaves the game without telling the server, and brings back the game this phone had before. */
  leave(): void
  /** Comes back to the online game that was going on when the app was closed. */
  resume(): void
  /** Looks at the server's game now, such as when the player returns to the app. */
  refresh(): void
  /** Deletes everything the server knows about this player, and leaves the game. False if that failed. */
  deleteMe(): Promise<boolean>
  /** The game is on this phone's screen, or not. Tells the rival. */
  setHere(here: boolean): void
  forgetProblem(): void
}

export type Online = StoreApi<OnlineState>

interface Table {
  game: Game
  match: Match
  stage: Stage
  server: Server
  /** Brings back the friend or bot game saved on this phone. */
  reopen: () => void
}

/**
 * Plays the online rival's side, and sends yours to the server.
 *
 * Your own move shows at once. The server decides: if it refuses the move, the
 * board goes back to the server's game.
 */
export function createOnline(
  { game, match, stage, server, reopen }: Table,
  openStorage: () => Storage = () => window.localStorage,
): Online {
  let line: Line | undefined
  const speech: Partial<Record<Color, ReturnType<typeof setTimeout>>> = {}
  let here = true
  /** You have seen the rival in this game. One with an older app never shows up, but is not away. */
  let met = false
  /** The rival is on the line now. */
  let there = false
  let missing: ReturnType<typeof setTimeout> | undefined
  let beatAt = -Infinity
  let saying = false
  let heardAt = -Infinity
  let timer: ReturnType<typeof setTimeout> | undefined
  let working = false
  let again = false
  let mustRead = false
  /** The server is deleting this guest. Any other question now could make a new one. */
  let leaving = false
  let alarm: ReturnType<typeof setTimeout> | undefined
  /** How far the server's time is ahead of this phone's. */
  let ahead = 0
  /** When you made the move that the server has not seen yet. */
  let movedAt = 0

  const online = createStore<OnlineState>()((set, get) => {
    /** Something the player asked for: one at a time, with a reason if it fails. */
    async function ask(job: () => Promise<void>): Promise<void> {
      if (get().busy) return
      set({ busy: true, problem: null })
      try {
        await job()
      } catch (error) {
        const problem = error instanceof Refused ? error.reason : 'no-connection'
        // The rival was quicker: the game started or ended meanwhile. The board will show it
        if (problem !== 'not-active' && problem !== 'no-offer') set({ problem })
        if (get().row) void work(true)
      } finally {
        set({ busy: false })
      }
    }

    async function sit(action: Action): Promise<void> {
      const me = await server.enter()
      const row = await server.send(action)
      hear(row)
      if (row.quick) beatAt = Date.now()
      sitDown(row, row.white_id === me ? 'w' : 'b')
    }

    async function tell(type: 'resign' | 'offer-draw' | 'accept-draw'): Promise<void> {
      const { row } = get()
      if (row) await ask(async () => take(await server.send({ type, id: row.id })))
    }

    return {
      row: null,
      you: 'w',
      clock: null,
      connected: true,
      busy: false,
      problem: null,
      said: { w: null, b: null },
      canSay: false,
      rivalAway: false,
      muted: false,

      create: (color, clock) => ask(() => sit({ type: 'create', color, clock })),

      async join(code) {
        const { row } = get()
        if (row?.code === code) return
        if (row && row.status !== 'finished') return set({ problem: 'finish-first' })
        await ask(() => sit({ type: 'join', code }))
      },

      findRival: () => ask(() => sit({ type: 'quick' })),

      async cancel() {
        const { row } = get()
        if (!row) return
        await ask(async () => {
          const closed = await server.send({ type: 'cancel', id: row.id })
          if (row.status === 'waiting') get().leave()
          else take(closed)
        })
      },

      resign: () => tell('resign'),
      offerDraw: () => tell('offer-draw'),
      acceptDraw: () => tell('accept-draw'),

      async say(emote) {
        const { you, said, canSay } = get()
        const mine = line
        if (!mine || !canSay || saying || said[you]) return
        saying = true
        const arrived = await mine.say({ emote }).catch(() => false)
        saying = false
        if (line !== mine) return // you have left that game
        if (arrived) speak(you, emote)
        else set({ problem: 'not-said' })
      },

      mute(muted) {
        const { you, said } = get()
        set({ muted, said: { ...said, [you === 'w' ? 'b' : 'w']: null } })
        save()
      },

      leave() {
        if (!get().row) return
        stop()
        set({ row: null, problem: null, connected: true })
        wind()
        save()
        reopen()
        stage.getState().end()
      },

      resume() {
        const saved = readSaved(openStorage)
        if (saved) sitDown(saved.row, saved.you, saved)
      },

      refresh() {
        if (get().row) void work(true)
      },

      async deleteMe() {
        if (get().busy) return false
        set({ busy: true, problem: null })
        leaving = true
        try {
          await server.forget()
          get().leave()
          return true
        } catch {
          return false
        } finally {
          leaving = false
          set({ busy: false })
          get().refresh() // if it failed, the game goes on
        }
      },

      setHere(now) {
        here = now
        line?.show(now)
        if (now) get().refresh()
      },

      forgetProblem: () => set({ problem: null }),
    }
  })

  /** Puts a game on the board, and starts to follow it. */
  function sitDown(row: GameRow, you: Color, before = { met: false, muted: false }): void {
    stop()
    met = before.met
    online.setState({ row, you, problem: null, connected: true, muted: before.muted })
    match.getState().seat({ ...match.getState(), rival: 'online', you })
    game.getState().load(row.moves)
    save()
    show()
    wind()
    if (row.status === 'finished') return

    line = server.watch(row.id, you, {
      nudge: () => void work(true),
      hear: hearRival,
      meet: meetRival,
    })
    line.show(here)
    checkLine()
    void work(true)
  }

  function stop(): void {
    clearTimeout(timer)
    clearTimeout(alarm)
    line?.stop()
    line = undefined
    clearTimeout(missing)
    missing = undefined
    there = false
    for (const timer of Object.values(speech)) clearTimeout(timer)
    online.setState({ canSay: false, rivalAway: false, said: { w: null, b: null } })
  }

  function checkLine(): void {
    const { row, canSay } = online.getState()
    const open = line !== undefined && Boolean(row?.white_id && row.black_id)
    if (open !== canSay) online.setState({ canSay: open })
  }

  function speak(color: Color, emote: Emote): void {
    const say = (emote: Emote | null) =>
      online.setState(({ said }) => ({ said: { ...said, [color]: emote } }))
    clearTimeout(speech[color])
    say(emote)
    speech[color] = setTimeout(() => say(null), SPEECH_MS)
  }

  function meetRival(now: boolean): void {
    there = now
    if (there && !met) {
      met = true
      save()
    }
    checkRival()
  }

  /** Says that the rival is away, once they have been for a while. */
  function checkRival(): void {
    const { row, rivalAway } = online.getState()
    // A stranger has a new app for sure, so one who never shows up is away too
    const expected = Boolean(row?.white_id && row.black_id) && (met || row?.quick === true)
    if (there || !expected) {
      clearTimeout(missing)
      missing = undefined
      if (rivalAway) online.setState({ rivalAway: false })
    } else if (!missing && !rivalAway) {
      missing = setTimeout(() => {
        missing = undefined
        online.setState({ rivalAway: true })
      }, AWAY_MS)
    }
  }

  function hearRival(message: unknown): void {
    const emote = readEmote(message)
    const { you, canSay, muted } = online.getState()
    if (!emote || !canSay || muted || Date.now() - heardAt < SPAM_MS) return
    heardAt = Date.now()
    speak(you === 'w' ? 'b' : 'w', emote)
  }

  /** Learns what the server says, unless it is older than what is known already. */
  function take(row: GameRow): void {
    const known = online.getState().row
    if (known?.id !== row.id) return // you have left that game
    hear(row)
    if (row.ply < known.ply || Date.parse(row.updated_at) < Date.parse(known.updated_at)) return

    online.setState({ row })
    save()
    show()
    wind()
    checkLine()
    checkRival()
    // The line stays open until you leave, for a last "Good game!"
    if (row.status === 'finished') clearTimeout(timer)
  }

  /** Sets this phone right by the server's time. The way here takes a moment, so it is a little late. */
  function hear(row: GameRow): void {
    ahead = Date.parse(row.server_now) - Date.now()
  }

  /**
   * Sets the clocks on the screen, and looks again when a player gets short of
   * time or has none left. Only the server says that somebody has lost on time.
   */
  function wind(): void {
    clearTimeout(alarm)
    const { row, connected } = online.getState()
    let clock = row && readClock(row, ahead)
    // Your move stops your clock at once. But without a connection the server can't know of it,
    // and your time still runs
    if (clock && connected && unsent()) clock = press(clock, row?.increment_ms ?? 0, movedAt)

    const now = Date.now()
    const isLow = (color: Color) => clock !== null && timeLeft(clock, color, now) < LOW_MS
    online.setState({ clock })
    stage.setState({ closeUps: !isLow('w') && !isLow('b') })
    if (!clock?.runs) return

    const left = timeLeft(clock, clock.runs, now)
    alarm =
      left >= LOW_MS
        ? setTimeout(wind, left - LOW_MS + 1)
        : setTimeout(() => void work(true), left + GRACE_MS)
  }

  /** Asks the server to end the game if a player's time is up. */
  async function claimTime(id: string): Promise<void> {
    const { row } = online.getState()
    const clock = row && readClock(row, ahead)
    if (!clock?.runs || unsent() || timeLeft(clock, clock.runs, Date.now()) > 0) return
    try {
      take(await server.send({ type: 'claim-timeout', id }))
    } catch (error) {
      if (!(error instanceof Refused)) throw error
      await look(id) // the other phone was quicker
    }
  }

  /** Your move that the server has not seen yet. */
  function unsent(): string | null {
    const { row, you } = online.getState()
    const { events } = game.getState()
    if (row?.status !== 'active' || events.length !== row.moves.length + 1) return null
    const last = events[events.length - 1]
    return last.color === you && startsWith(events.map(writeMove), row.moves) ? writeMove(last) : null
  }

  /** Brings the board to the server's game. `late` means that the rival's move had to wait. */
  function show(late = false): void {
    const { row, you } = online.getState()
    if (!row) return

    if (!unsent()) {
      const mine = game.getState().events.map(writeMove)
      const behind = row.moves.length - mine.length
      if (behind === 1 && startsWith(row.moves, mine)) {
        // The rival has moved. Let your own scene end first
        if (stage.getState().acting) return
        play(row.moves[mine.length], late)
      } else if (behind !== 0 || !startsWith(row.moves, mine)) {
        game.getState().load(row.moves)
      }
    }

    const taps = row.status === 'active' ? you : 'nobody'
    if (game.getState().taps !== taps) game.getState().giveTaps(taps)
    const result = resultOf(row)
    if (result) game.getState().end(result)
  }

  function play(text: string, late: boolean): void {
    const { from, to, promotion } = readMove(text)
    const move = () => void game.getState().play(from, to, promotion)
    if (late) stage.getState().hurry(move)
    else move()
  }

  /**
   * Reads the server's game if asked to, and sends your move if it is still
   * unsent. Only one at a time: a call in between makes it go round once more.
   */
  async function work(read: boolean): Promise<void> {
    mustRead ||= read
    again = true
    if (working || leaving) return

    working = true
    clearTimeout(timer)
    const id = online.getState().row?.id
    const here = () => id !== undefined && !leaving && online.getState().row?.id === id
    try {
      while (again && here()) {
        again = false
        if (mustRead) {
          mustRead = false
          await look(id!)
        }
        if (here()) await beat()
        if (here()) await sendMove(id!)
        if (here()) await claimTime(id!)
      }
      if (here()) connect(true)
    } catch {
      mustRead = true
      if (here()) connect(false)
    } finally {
      working = false
    }

    if (!here()) {
      // Another game may have started meanwhile
      if (again && online.getState().row) void work(mustRead)
      return
    }
    const { row, connected } = online.getState()
    if (row?.status !== 'finished') {
      const wait = row && isSearching(row) ? BEAT_MS : LOOK_MS
      timer = setTimeout(() => void work(true), connected ? wait : RETRY_MS)
    }
  }

  function connect(connected: boolean): void {
    if (online.getState().connected === connected) return
    online.setState({ connected })
    wind()
  }

  async function look(id: string): Promise<void> {
    const row = await server.read(id)
    if (row) take(row)
  }

  /** Tells the server that you still look for a rival. It may have found you a seat in another game. */
  async function beat(): Promise<void> {
    const { row } = online.getState()
    if (!row || !isSearching(row) || !here || Date.now() - beatAt < BEAT_MS) return
    const me = await server.enter()
    const found = await server.send({ type: 'quick' })
    beatAt = Date.now()
    if (online.getState().row?.id !== row.id) return // you have stopped looking
    if (found.id === row.id) return take(found)
    hear(found)
    sitDown(found, found.white_id === me ? 'w' : 'b')
  }

  async function sendMove(id: string): Promise<void> {
    const move = unsent()
    if (!move) return

    const { ply } = online.getState().row!
    try {
      take(await server.send({ type: 'move', id, ply, move }))
    } catch (error) {
      if (!(error instanceof Refused)) throw error
      // The server knows better. Perhaps it has the move already, and only its answer got lost
      await look(id)
      if (unsent()) game.getState().load(online.getState().row!.moves)
    }
  }

  function save(): void {
    const { row, you, muted } = online.getState()
    try {
      if (row) openStorage().setItem(KEY, JSON.stringify({ version: VERSION, row, you, met, muted }))
      else openStorage().removeItem(KEY)
    } catch {
      // Storage is full or switched off. The game goes on, but closing the app loses it
    }
  }

  game.subscribe((state, before) => {
    if (state.events === before.events || !unsent()) return
    movedAt = Date.now()
    wind()
    void work(false)
  })
  stage.subscribe((state, before) => {
    if (before.acting && !state.acting) show(true)
  })

  return online
}

/** Waiting for a stranger. */
export function isSearching({ quick, status }: GameRow): boolean {
  return quick && status === 'waiting'
}

function startsWith(moves: string[], start: string[]): boolean {
  return start.every((move, i) => move === moves[i])
}

/** An ending that chess.js can't see on the board. */
function resultOf(row: GameRow): Result | null {
  if (row.end_reason === 'agreement') return { winner: null, reason: 'agreement' }
  // An empty room that was closed is not a game: its clocks were never set. Only a quick match, which
  // always has clocks, can be cancelled later. An empty seat says nothing: a player may be deleted
  if (row.end_reason === 'cancelled' && row.white_ms != null) {
    return { winner: null, reason: 'cancelled' }
  }
  if (row.end_reason === 'timeout' && row.result === 'draw') return { winner: null, reason: 'timeout' }
  if (row.result !== 'w' && row.result !== 'b') return null
  if (row.end_reason !== 'resignation' && row.end_reason !== 'timeout') return null
  return { winner: row.result, reason: row.end_reason }
}

/** The clocks in the server's row, in this phone's time. A game saved by an older app has none. */
function readClock(row: GameRow, ahead: number): Clock | null {
  if (row.white_ms == null || row.black_ms == null) return null
  const started = row.status === 'active' ? row.turn_started_at : null
  return {
    ms: { w: row.white_ms, b: row.black_ms },
    runs: started ? (row.ply % 2 === 0 ? 'w' : 'b') : null,
    since: started ? Date.parse(started) - ahead : 0,
  }
}

function readSaved(
  openStorage: () => Storage,
): { row: GameRow; you: Color; met: boolean; muted: boolean } | null {
  try {
    const saved = JSON.parse(openStorage().getItem(KEY) ?? 'null')
    if (saved?.version !== VERSION || !Array.isArray(saved.row?.moves)) return null
    const { row, you, met, muted } = saved
    return { row, you: you === 'b' ? 'b' : 'w', met: met === true, muted: muted === true }
  } catch {
    return null
  }
}
