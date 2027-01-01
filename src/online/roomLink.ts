import { readCode } from '../../supabase/functions/game-action/protocol'

// After the #, so the code never reaches the web server that hosts the app
const START = '#join='

/** Where the game is for everyone. The Android app's own pages exist only inside that phone. */
const webAddress = () => import.meta.env.VITE_WEB_ADDRESS || window.location.href

/** A link that opens the game and joins this room. */
export function roomLink(code: string, page: string = webAddress()): string {
  const url = new URL(page)
  url.search = ''
  url.hash = START + code
  return url.href
}

export function codeInLink(hash: string): string | null {
  return hash.startsWith(START) ? readCode(hash.slice(START.length)) : null
}

/** Joins the room in the address, now and when another link opens in the same tab. */
export function followLinks(join: (code: string) => void): void {
  const follow = () => {
    const code = codeInLink(window.location.hash)
    if (!code) return
    // Otherwise the next visit would join again
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    join(code)
  }
  window.addEventListener('hashchange', follow)
  follow()
}
