import type { Store } from '../../supabase/functions/game-action/handle'
import type { GameRow } from '../../supabase/functions/game-action/protocol'

/** The table `games` in memory, for tests. The server's own rules run on top of it. */
export function createMemoryStore(onUpdate: (row: GameRow) => void = () => undefined) {
  const games: GameRow[] = []
  const copy = (row: GameRow | undefined) =>
    row ? { ...structuredClone(row), server_now: new Date().toISOString() } : null

  const store: Store = {
    byId: async (id) => copy(games.find((game) => game.id === id)),
    byCode: async (code) => copy(games.find((game) => game.code === code)),
    async insert(game) {
      if (games.some(({ code }) => code === game.code)) return null
      const now = new Date().toISOString()
      const row: GameRow = {
        id: crypto.randomUUID(),
        code: '',
        quick: false,
        white_id: null,
        black_id: null,
        status: 'waiting',
        result: null,
        end_reason: null,
        moves: [],
        fen: '',
        ply: 0,
        draw_offered_by: null,
        initial_ms: null,
        increment_ms: null,
        white_ms: null,
        black_ms: null,
        turn_started_at: null,
        created_at: now,
        updated_at: now,
        server_now: now,
        ...game,
      }
      games.push(row)
      return copy(row)
    },
    async update(seen, patch) {
      const row = games.find(({ id }) => id === seen.id)
      if (!row || row.ply !== seen.ply || row.status !== seen.status) return null
      Object.assign(row, structuredClone(patch))
      onUpdate(structuredClone(row))
      return copy(row)
    },
    async ownQuick(player) {
      const own = games.filter(
        (game) => game.quick && game.status !== 'finished' && [game.white_id, game.black_id].includes(player),
      )
      return copy(own.at(-1))
    },
    async waitingQuick(player, since, before) {
      const age = (game: GameRow) => game.created_at + game.id
      return copy(
        games.toSorted((a, b) => (age(a) < age(b) ? -1 : 1)).find(
          (game) =>
            game.quick &&
            game.status === 'waiting' &&
            ![game.white_id, game.black_id].includes(player) &&
            game.updated_at > since &&
            (!before || age(game) < age(before)),
        ),
      )
    },
    async closeRooms(player) {
      for (const row of games) {
        if (row.status !== 'waiting' || (row.white_id !== player && row.black_id !== player)) continue
        Object.assign(row, { status: 'finished', end_reason: 'cancelled' })
      }
    },
  }

  /** What the database does when a guest is deleted: 20270101000000_delete_player.sql. */
  function deletePlayer(player: string): void {
    for (const row of games.filter((game) => [game.white_id, game.black_id].includes(player))) {
      const seat = row.white_id === player ? 'white_id' : 'black_id'
      row[seat] = null
      if (row.status === 'active') {
        Object.assign(row, {
          status: 'finished',
          result: seat === 'white_id' ? 'b' : 'w',
          end_reason: 'resignation',
          draw_offered_by: null,
          turn_started_at: null,
          updated_at: new Date().toISOString(),
        })
      }
      if (!row.white_id && !row.black_id) games.splice(games.indexOf(row), 1)
      onUpdate(structuredClone(row))
    }
  }
  return { store, games, deletePlayer }
}
