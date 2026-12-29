// `inline` packs the worker into the app, so a bot game never has to fetch it
import BotWorker from './botWorker?worker&inline'
// Always loaded. A file fetched later may be gone, because a new version of the app replaces them all
import { chooseMove, type BotMove, type Question } from './chooseMove'

export interface Bot {
  /** Calls `answer` with a move, unless `stop` or another question comes first. */
  ask(question: Question, answer: (move: BotMove) => void): void
  /** Forgets the question. */
  stop(): void
}

/** The bot in its worker. If the browser has no workers, it thinks in the app itself. */
export function createBot(open: () => Worker = () => new BotWorker({ name: 'bot' })): Bot {
  let worker: Worker | null = null
  let works = true
  let current = 0 // the question that waits for an answer, or 0

  let asked = 0
  function stop(): void {
    if (current && worker) {
      worker.terminate() // it can't hear anything while it thinks
      worker = null
    }
    current = 0
  }

  return {
    ask(question, answer) {
      stop()
      const mine = (current = ++asked)
      const reply = (move: BotMove) => {
        if (current !== mine) return
        current = 0
        answer(move)
      }
      const giveUp = () => {
        works = false
        worker?.terminate()
        worker = null
        // Thinking here holds up the screen, so let it show the last move first
        setTimeout(() => {
          if (current === mine) reply(chooseMove(question))
        })
      }

      if (!works) return giveUp()
      try {
        worker ??= open()
        worker.onmessage = ({ data }: MessageEvent<BotMove>) => reply(data)
        worker.onerror = giveUp
        worker.postMessage(question)
      } catch {
        giveUp()
      }
    },
    stop,
  }
}
