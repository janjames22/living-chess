import { createClient, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js'
import type { GameRow, Refusal } from '../../supabase/functions/game-action/protocol'
import { Refused, type Server } from './server'

const COLUMNS =
  'id, code, white_id, black_id, status, result, end_reason, moves, fen, ply, draw_offered_by, created_at, updated_at'

/**
 * Talks to Supabase. The connection is made at the first call, so a friend or
 * bot game never makes a network request.
 *
 * `region` is where the database is. The function asks it several things per move, so it
 * is much faster there than near the player.
 */
export function createSupabaseServer(url: string, publishableKey: string, region?: string): Server {
  // In the address, because the library's own `region` option also sends a header that the server
  // does not allow from a browser
  const functionName = region ? `game-action?forceFunctionRegion=${region}` : 'game-action'
  let client: SupabaseClient | undefined
  const supabase = () =>
    (client ??= createClient(url, publishableKey, {
      auth: { storageKey: 'living-chess/guest', detectSessionInUrl: false },
    }))

  return {
    async enter() {
      const { auth } = supabase()
      const { data } = await auth.getSession()
      if (data.session) return data.session.user.id

      const { data: guest, error } = await auth.signInAnonymously()
      if (error) throw error
      return guest.user!.id
    },

    async send(action) {
      const { data, error } = await supabase().functions.invoke<GameRow>(functionName, {
        body: action,
      })
      if (error instanceof FunctionsHttpError && (error.context as Response).status === 409) {
        const { error: reason } = (await (error.context as Response).json()) as { error: Refusal }
        throw new Refused(reason)
      }
      if (error) throw error
      return data!
    },

    async read(id) {
      const { data, error } = await supabase()
        .from('games')
        .select(COLUMNS)
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      return data as GameRow | null
    },

    watch(id, nudge) {
      let stopped = false
      const channel = supabase()
        .channel(`game:${id}`, { config: { private: true } })
        .on('broadcast', { event: 'UPDATE' }, nudge)
      void supabase()
        .realtime.setAuth()
        .catch(() => undefined) // no connection yet. The channel keeps trying
        .then(() => {
          if (stopped) return
          channel.subscribe((status) => {
            if (status === 'SUBSCRIBED') nudge() // something may have been missed
          })
        })

      return () => {
        stopped = true
        void supabase().removeChannel(channel)
      }
    },
  }
}
