import type {
  Action,
  GameRow,
  Refusal,
} from '../../supabase/functions/game-action/protocol'

/** The server said no. Any other error means that it could not be reached. */
export class Refused extends Error {
  readonly reason: Refusal

  constructor(reason: Refusal) {
    super(reason)
    this.reason = reason
  }
}

/** What the app needs from the server. `supabaseServer.ts` is the real one. */
export interface Server {
  /** Signs in as a guest, or comes back as the same guest. Gives the guest's id. */
  enter(): Promise<string>
  send(action: Action): Promise<GameRow>
  read(id: string): Promise<GameRow | null>
  /** Calls `nudge` when the game may have changed, and after every reconnection. Gives a way to stop. */
  watch(id: string, nudge: () => void): () => void
}
