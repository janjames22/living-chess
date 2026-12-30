/** Everything that players can say to each other. There is no typing, so nobody has to check messages. */
export const EMOTES = {
  hello: { face: '👋', text: 'Hello!' },
  nice: { face: '👍', text: 'Nice move!' },
  wow: { face: '😮', text: 'Wow!' },
  hmm: { face: '🤔', text: 'Hmm…' },
  oops: { face: '😅', text: 'Oops!' },
  'good-game': { face: '🤝', text: 'Good game!' },
} as const

export type Emote = keyof typeof EMOTES
export const EMOTE_NAMES = Object.keys(EMOTES) as Emote[]

/** Trusts nothing: a changed app can send anything. */
export function readEmote(message: unknown): Emote | null {
  const { emote } = (message ?? {}) as { emote?: unknown }
  return typeof emote === 'string' && Object.hasOwn(EMOTES, emote) ? (emote as Emote) : null
}
