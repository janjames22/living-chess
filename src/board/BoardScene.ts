import type { Square } from 'chess.js'
import Phaser from 'phaser'
import type { Game } from '../core/game'
import { BoardPieces } from './BoardPieces'
import {
  FILES,
  RANKS,
  fileAndRank,
  fitBoard,
  isLightSquare,
  squareAt,
  squareCorner,
  type BoardLayout,
} from './layout'

// Placeholder colours until the painted squares arrive in milestone 5
const LIGHT_SQUARE = 0xeedcb3
const DARK_SQUARE = 0xa97a52
const LIGHT_INK = '#eedcb3'
const DARK_INK = '#7a5434'
const SELECTED = 0xf6c945

/** Emitted on game.events each time the board has been drawn. */
export const BOARD_DRAWN = 'board-drawn'

/** The board: squares, labels and pieces. It shows the session and passes taps to it. */
export class BoardScene extends Phaser.Scene {
  private readonly session: Game
  private layout: BoardLayout = fitBoard(0, 0)
  private squares!: Phaser.GameObjects.Graphics
  private marker!: Phaser.GameObjects.Rectangle
  private fileLabels: Phaser.GameObjects.Text[] = []
  private rankLabels: Phaser.GameObjects.Text[] = []
  private pieces!: BoardPieces

  constructor(session: Game) {
    super('Board')
    this.session = session
  }

  create(): void {
    this.squares = this.add.graphics()
    this.marker = this.add.rectangle(0, 0, 0, 0, SELECTED, 0.75).setOrigin(0)

    // Each label sits on a square of one colour, so it takes the other colour's ink
    this.fileLabels = FILES.map((name, file) =>
      this.add.text(0, 0, name, labelStyle(isLightSquare(file, 0))),
    )
    this.rankLabels = RANKS.map((name, rank) =>
      this.add.text(0, 0, name, labelStyle(isLightSquare(0, rank))),
    )

    this.pieces = new BoardPieces(this, this.session.getState().pieces)
    this.drawBoard()

    this.listenForTaps()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.drawBoard, this)
    const stopWatching = this.watchSession()

    // Phaser sends SHUTDOWN when a scene stops, but only DESTROY when the whole game goes
    const cleanUp = () => {
      stopWatching()
      this.scale.off(Phaser.Scale.Events.RESIZE, this.drawBoard, this)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanUp)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanUp)
  }

  /** Follows the session. It has already changed by now; the board only catches up. */
  private watchSession(): () => void {
    return this.session.subscribe((state, before) => {
      if (state.selected !== before.selected) this.showSelected()
      for (const event of state.events.slice(before.events.length)) {
        this.pieces.act(event, state.pieces)
      }
    })
  }

  /** A tap is a press and a release in one place. A swipe across the board does nothing. */
  private listenForTaps(): void {
    let pressed: Square | null = null

    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
      pressed = squareAt(this.layout, x, y)
    })
    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      // Fingers slip a little, so half a square is still a tap. The phone cancels
      // a touch that turns into one of its own gestures, such as "back"
      const isTap = !pointer.wasCanceled && pointer.getDistance() < this.layout.square / 2
      if (pressed && isTap) this.session.getState().tap(pressed)
      pressed = null
    })
  }

  /** Draws everything at the size of the screen. Runs at the start and on every resize. */
  private drawBoard(): void {
    this.layout = fitBoard(this.scale.gameSize.width, this.scale.gameSize.height)
    this.drawSquares()
    this.pieces.resize(this.layout)
    this.showSelected()
    this.game.events.emit(BOARD_DRAWN)
  }

  /** Raises the picked-up piece and colours its square. */
  private showSelected(): void {
    const { selected } = this.session.getState()
    this.pieces.lift(selected)
    this.marker.setVisible(selected !== null)
    if (selected) {
      const { file, rank } = fileAndRank(selected)
      const { x, y } = squareCorner(this.layout, file, rank)
      this.marker.setPosition(x, y).setSize(this.layout.square, this.layout.square)
    }
  }

  private drawSquares(): void {
    const { squares, layout } = this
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
    const fontSize = Math.max(8, Math.round(square * 0.2))
    const inset = Math.round(square * 0.04)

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
  }
}

function labelStyle(onLightSquare: boolean): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: 'system-ui, "Segoe UI", Roboto, sans-serif',
    fontStyle: 'bold',
    color: onLightSquare ? DARK_INK : LIGHT_INK,
  }
}
