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
    async closeRooms(player) {
      for (const row of games) {
        if (row.status !== 'waiting' || (row.white_id !== player && row.black_id !== player)) continue
        Object.assign(row, { status: 'finished', end_reason: 'cancelled' })
      }
    },
  }
  return { store, games }
}
