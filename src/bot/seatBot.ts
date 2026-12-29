import type { Game } from '../core/game'
import type { Match } from '../core/match'
import { writeMove } from '../core/moveEvent'
import type { Stage } from '../core/stage'
import type { Bot } from './bot'
import type { BotMove } from './chooseMove'

// The bot answers no sooner than this, so it seems to think
const SOONEST_MS = 400
const LATEST_MS = 900
/** Time to look at your own move after its scene, before the bot moves. */
const PAUSE_MS = 250

interface Table {
  game: Game
  match: Match
  stage: Stage
  bot: Bot
}

/**
 * Lets the bot play its side. It thinks while the board acts out your move, and
 * plays through the same `play()` as everyone else once that scene is over.
 */
export function seatBot({ game, match, stage, bot }: Table, random: () => number = Math.random): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let move: BotMove | null = null
  let notBefore = 0

  function wake(): void {
    clearTimeout(timer)
    bot.stop()
    move = null

    const { turn, result, events } = game.getState()
    const { rival, you, level } = match.getState()
    if (rival !== 'bot' || result || turn === you) return

    notBefore = Date.now() + SOONEST_MS + random() * (LATEST_MS - SOONEST_MS)
    // One undo can be two steps. Wait until all of them are done
    timer = setTimeout(() => {
      bot.ask({ moves: events.map(writeMove), level }, (answer) => {
        move = answer
        playWhenReady()
      })
    })
  }

  function playWhenReady(): void {
    if (!move || stage.getState().acting) return

    clearTimeout(timer)
    const wait = notBefore - Date.now()
    if (wait > 0) {
      timer = setTimeout(playWhenReady, wait)
      return
    }
    const { from, to, promotion } = move
    move = null
    game.getState().play(from, to, promotion)
  }

  game.subscribe((state, before) => {
    if (state.events !== before.events) wake()
  })
  match.subscribe(wake)
  stage.subscribe((state, before) => {
    if (!before.acting || state.acting) return
    notBefore = Math.max(notBefore, Date.now() + PAUSE_MS)
    playWhenReady()
  })
  wake() // a saved game may have ended on the bot's turn
}
