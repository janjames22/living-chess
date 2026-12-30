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
  /**
   * Calls `nudge` when the game may have changed, and after every reconnection,
   * and `hear` with whatever the rival's phone sends.
   */
  watch(id: string, nudge: () => void, hear: (message: unknown) => void): Line
}

/** The live connection between the two phones of a game. */
export interface Line {
  /** Sends something straight to the rival's phone. False if it did not get through. */
  say(message: object): Promise<boolean>
  stop(): void
}
