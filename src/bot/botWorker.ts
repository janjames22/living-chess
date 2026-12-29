// Runs beside the app, so the board stays smooth while the bot thinks
import { chooseMove, type Question } from './chooseMove'

self.onmessage = ({ data }: MessageEvent<Question>) => {
  self.postMessage(chooseMove(data))
}
