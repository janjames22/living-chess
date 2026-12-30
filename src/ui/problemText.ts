import type { Problem } from '../online/onlineGame'

export function problemText(problem: Problem): string {
  switch (problem) {
    case 'not-found':
      return "There is no open room with this code. Codes stop working after a day."
    case 'full':
      return 'Two people are already playing in this room.'
    case 'finish-first':
      return 'Finish your online game before you join another one.'
    case 'no-connection':
      return "Can't reach the server. Check your internet and try again."
    default:
      return 'That did not work. Try again.'
  }
}
