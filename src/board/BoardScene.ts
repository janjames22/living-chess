import Phaser from 'phaser'
import { FILES, RANKS, fitBoard, isLightSquare, squareCorner } from './layout'

// Placeholder colours until the painted squares arrive in milestone 5
const LIGHT_SQUARE = 0xeedcb3
const DARK_SQUARE = 0xa97a52
const LIGHT_INK = '#eedcb3'
const DARK_INK = '#7a5434'

/** Emitted on game.events each time the board has been drawn. */
export const BOARD_DRAWN = 'board-drawn'

/** The empty board: 64 squares, with file letters and rank numbers on the edges. */
export class BoardScene extends Phaser.Scene {
  private squares?: Phaser.GameObjects.Graphics
  private fileLabels: Phaser.GameObjects.Text[] = []
  private rankLabels: Phaser.GameObjects.Text[] = []

  constructor() {
    super('Board')
  }

  create(): void {
    this.squares = this.add.graphics()

    // Each label sits on a square of one colour, so it takes the other colour's ink
    this.fileLabels = FILES.map((name, file) =>
      this.add.text(0, 0, name, labelStyle(isLightSquare(file, 0))),
    )
    this.rankLabels = RANKS.map((name, rank) =>
      this.add.text(0, 0, name, labelStyle(isLightSquare(0, rank))),
    )

    this.drawBoard()

    this.scale.on(Phaser.Scale.Events.RESIZE, this.drawBoard, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.drawBoard, this)
    })
  }

  private drawBoard(): void {
    const squares = this.squares
    if (!squares) return

    const { width, height } = this.scale.gameSize
    const layout = fitBoard(width, height)
    const { square } = layout

    squares.clear()
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const corner = squareCorner(layout, file, rank)
        squares.fillStyle(isLightSquare(file, rank) ? LIGHT_SQUARE : DARK_SQUARE, 1)
        squares.fillRect(corner.x, corner.y, square, square)
      }
    }

    // File letters in the bottom-right corner of rank 1, rank numbers in the top-left corner of file a
    const fontSize = Math.max(8, Math.round(square * 0.24))
    const inset = Math.round(square * 0.06)

    this.fileLabels.forEach((label, file) => {
      label.setFontSize(fontSize)
      const corner = squareCorner(layout, file, 0)
      label.setPosition(
        Math.round(corner.x + square - inset - label.width),
        Math.round(corner.y + square - inset - label.height),
      )
    })
    this.rankLabels.forEach((label, rank) => {
      label.setFontSize(fontSize)
      const corner = squareCorner(layout, 0, rank)
      label.setPosition(corner.x + inset, corner.y + inset)
    })

    this.game.events.emit(BOARD_DRAWN, layout)
  }
}

function labelStyle(onLightSquare: boolean): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: 'system-ui, "Segoe UI", Roboto, sans-serif',
    fontStyle: 'bold',
    color: onLightSquare ? DARK_INK : LIGHT_INK,
  }
}
