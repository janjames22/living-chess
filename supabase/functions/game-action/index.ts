import { withSupabase } from '@supabase/server'
import { handle, Refused, type Store } from './handle.ts'
import { COLUMNS, DELETE_ME, type GameRow } from './protocol.ts'

const TAKEN = '23505' // the database's word for "this code exists already"
const GONE = 'user_not_found'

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
      async ownQuick(id) {
        const { data, error } = await games()
          .select(COLUMNS)
          .eq('quick', true)
          .in('status', ['waiting', 'active'])
          .or(`white_id.eq.${id},black_id.eq.${id}`)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (error) throw error
        return data as GameRow | null
      },
      async waitingQuick(id, since, before) {
        // One seat is empty, so a plain "not this player" would never be true for it
        let query = games()
          .select(COLUMNS)
          .eq('quick', true)
          .eq('status', 'waiting')
          .gt('updated_at', since)
          .or(`white_id.is.null,white_id.neq.${id}`)
          .or(`black_id.is.null,black_id.neq.${id}`)
        if (before) {
          const { id, created_at } = before
          query = query.or(
            `created_at.lt."${created_at}",and(created_at.eq."${created_at}",id.lt.${id})`,
          )
        }
        const { data, error } = await query.order('created_at').order('id').limit(1).maybeSingle()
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
      if ((body as { type?: unknown } | null)?.type === DELETE_ME.type) {
        // Only ever the one who asks. The database then ends and clears their games by itself
        const { error } = await supabaseAdmin.auth.admin.deleteUser(player)
        if (error && error.code !== GONE) throw error
        return Response.json({ deleted: true })
      }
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
