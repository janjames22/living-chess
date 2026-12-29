import { expect, it, vi } from 'vitest'
import { createBot } from './bot'
import type { BotMove, Question } from './chooseMove'

const question: Question = { moves: ['e2e4'], level: 1 }
const move: BotMove = { from: 'e7', to: 'e5' }

function createWorkers() {
  const made: { answer: (move: BotMove) => void; fail: () => void; terminate: () => void }[] = []
  const open = () => {
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: null, onerror: null } as unknown as Worker
    made.push({
      answer: (data) => worker.onmessage?.({ data } as MessageEvent),
      fail: () => worker.onerror?.({} as ErrorEvent),
      terminate: worker.terminate,
    })
    return worker
  }
  return { made, open }
}

it('uses one worker for a whole game', () => {
  const { made, open } = createWorkers()
  const bot = createBot(open)
  const answer = vi.fn()
  for (let i = 0; i < 3; i++) {
    bot.ask(question, answer)
    made[0].answer(move)
  }
  bot.stop()
  expect(answer).toHaveBeenCalledTimes(3)
  expect(made).toHaveLength(1)
  expect(made[0].terminate).not.toHaveBeenCalled()
})

it('closes a worker that is still thinking when the question is gone', () => {
  const { made, open } = createWorkers()
  const bot = createBot(open)
  const [old, next] = [vi.fn(), vi.fn()]
  bot.ask(question, old)
  bot.ask(question, next)
  expect(made[0].terminate).toHaveBeenCalled()
  made[0].answer(move)
  made[1].answer(move)
  expect(old).not.toHaveBeenCalled()
  expect(next).toHaveBeenCalledWith(move)
})

it('thinks without a worker when it breaks, or when the browser has none', async () => {
  const { made, open } = createWorkers()
  const broken = createBot(open)
  const first = await new Promise<BotMove>((answer) => {
    broken.ask(question, answer)
    made[0].fail()
  })
  expect(made[0].terminate).toHaveBeenCalled()
  expect(first.from[1]).toMatch(/[78]/)

  const none = createBot(() => {
    throw new Error('no workers here')
  })
  const second = await new Promise<BotMove>((answer) => none.ask(question, answer))
  expect(second.from[1]).toMatch(/[78]/)
})
