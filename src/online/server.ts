import type { Color } from 'chess.js'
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
  /** Deletes this phone's guest from the server, if there is one. */
  forget(): Promise<void>
  send(action: Action): Promise<GameRow>
  read(id: string): Promise<GameRow | null>
  /** Follows a game from the seat of `you`. */
  watch(id: string, you: Color, listener: Listener): Line
}

export interface Listener {
  /** The game may have changed. Also called after every reconnection. */
  nudge(): void
  /** Gets whatever the rival's phone sends. */
  hear(message: unknown): void
  /** The rival has the game open on their screen, or not any more. */
  meet(there: boolean): void
}

/** The live connection between the two phones of a game. */
export interface Line {
  /** Sends something straight to the rival's phone. False if it did not get through. */
  say(message: object): Promise<boolean>
  /** Tells the rival whether you have the game open on your screen. */
  show(here: boolean): void
  stop(): void
}
