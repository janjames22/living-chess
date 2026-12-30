import { withSupabase } from '@supabase/server'
import { handle, Refused, type Store } from './handle.ts'
import type { GameRow } from './protocol.ts'

const COLUMNS =
  'id, code, white_id, black_id, status, result, end_reason, moves, fen, ply, draw_offered_by, created_at, updated_at'
const TAKEN = '23505' // the database's word for "this code exists already"

export default {
  fetch: withSupabase({ auth: 'user' }, async (request, { supabaseAdmin, userClaims }) => {
    const player = userClaims?.id
    if (!player) return Response.json({ error: 'bad-request' }, { status: 401 })

    const games = () => supabaseAdmin.from('games')
    const store: Store = {
      async byId(id) {
        const { data, error } = await games().select(COLUMNS).eq('id', id).maybeSingle()
        if (error) throw error
        return data as GameRow | null
      },
      async byCode(code) {
        const { data, error } = await games().select(COLUMNS).eq('code', code).maybeSingle()
        if (error) throw error
        return data as GameRow | null
      },
      async insert(game) {
        const { data, error } = await games().insert(game).select(COLUMNS).single()
        if (error?.code === TAKEN) return null
        if (error) throw error
        return data as GameRow
      },
      async update(seen, patch) {
        const { data, error } = await games()
          .update(patch)
          .eq('id', seen.id)
          .eq('ply', seen.ply)
          .eq('status', seen.status)
          .select(COLUMNS)
          .maybeSingle()
        if (error) throw error
        return data as GameRow | null
      },
      async closeRooms(id) {
        const { error } = await games()
          .update({ status: 'finished', end_reason: 'cancelled' })
          .eq('status', 'waiting')
          .or(`white_id.eq.${id},black_id.eq.${id}`)
        if (error) throw error
      },
    }

    try {
      const body: unknown = await request.json().catch(() => null)
      return Response.json(await handle(store, player, body))
    } catch (error) {
      if (error instanceof Refused) {
        return Response.json({ error: error.reason }, { status: 409 })
      }
      console.error(error)
      return Response.json({ error: 'server' }, { status: 500 })
    }
  }),
}
