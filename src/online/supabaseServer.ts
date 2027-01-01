import {
  createClient,
  FunctionsHttpError,
  isAuthRetryableFetchError,
  type SupabaseClient,
} from '@supabase/supabase-js'
import {
  COLUMNS,
  DELETE_ME,
  type GameRow,
  type Refusal,
} from '../../supabase/functions/game-action/protocol'
import { Refused, type Server } from './server'

const SAY = 'SAY'
const SAY_MS = 4000 // the server says nothing at all when it refuses a message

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

  /** The id of this phone's guest, or null if there is none. */
  async function guest(): Promise<string | null> {
    const { data, error } = await supabase().auth.getSession()
    // There is one, but the sign-in could not be renewed just now. A new guest would lose the game
    if (isAuthRetryableFetchError(error)) throw error
    return data.session?.user.id ?? null
  }

  return {
    async enter() {
      const known = await guest()
      if (known) return known

      const { data, error } = await supabase().auth.signInAnonymously()
      if (error) throw error
      return data.user!.id
    },

    async forget() {
      if (!(await guest())) return
      const { error } = await supabase().functions.invoke(functionName, { body: DELETE_ME })
      if (error) throw error
      await supabase().auth.signOut({ scope: 'local' }) // the server has signed out the rest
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

    watch(id, you, { nudge, hear, meet }) {
      const rival = you === 'w' ? 'b' : 'w'
      let stopped = false
      let joined = false
      let here = true
      const channel = supabase()
        .channel(`game:${id}`, {
          config: { private: true, broadcast: { ack: true }, presence: { key: you } },
        })
        .on('broadcast', { event: 'UPDATE' }, nudge)
        .on('broadcast', { event: SAY }, ({ payload }) => hear(payload))
        .on('presence', { event: 'sync' }, () => meet(rival in channel.presenceState()))
      const appear = () => void (here ? channel.track({}) : channel.untrack()).catch(() => undefined)
      void supabase()
        .realtime.setAuth()
        .catch(() => undefined) // no connection yet. The channel keeps trying
        .then(() => {
          if (stopped) return
          channel.subscribe((status) => {
            joined = status === 'SUBSCRIBED'
            if (!joined) return
            appear()
            nudge() // something may have been missed
          })
        })

      return {
        async say(payload) {
          if (!joined) return false
          const message = { type: 'broadcast', event: SAY, payload } as const
          return (await channel.send(message, { timeout: SAY_MS })) === 'ok'
        },
        show(now) {
          if (now === here) return
          here = now
          if (joined) appear()
        },
        stop() {
          stopped = true
          void supabase().removeChannel(channel)
        },
      }
    },
  }
}
