import type { Square } from 'chess.js'
import Phaser from 'phaser'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import { stepBetween } from '../core/moveEvent'
import type { Stage } from '../core/stage'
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
import { drawPaintedBoard } from './paintedArt'
import { playSound } from './soundPlayer'

const BOARD_TEXTURE = 'board'
const RIM = 0.25 // squares. The canvas shows this much above and below the board, and a close-up on every side

// The plain squares, for when the painted ones do not load
const LIGHT_SQUARE = 0xeedcb3
const DARK_SQUARE = 0xa97a52
const LIGHT_INK = '#eedcb3'
const DARK_INK = '#7a5434'
const GOLD = 0xf6c945 // the picked-up piece and its legal squares
const GOLD_EDGE = 0x7a5434
const CAPTURE = 0xd9412b

const LABEL_STYLE = { fontFamily: 'system-ui, "Segoe UI", Roboto, sans-serif', fontStyle: 'bold' }

/** Emitted on game.events each time the board has been drawn. */
export const BOARD_DRAWN = 'board-drawn'

/** The board: squares, labels and pieces. It shows the session and passes taps to it. */
export class BoardScene extends Phaser.Scene {
  private readonly session: Game
  private readonly side: BoardSide
  private readonly stage: Stage
  private layout: BoardLayout = fitBoard(0, 0)
  private squares!: Phaser.GameObjects.Graphics
  private painted: Phaser.GameObjects.Image | null = null
  private markers!: Phaser.GameObjects.Graphics
  private fileLabels: Phaser.GameObjects.Text[] = []
  private rankLabels: Phaser.GameObjects.Text[] = []
  private pieces!: BoardPieces

  constructor(session: Game, side: BoardSide, stage: Stage) {
    super('Board')
    this.session = session
    this.side = side
    this.stage = stage
  }

  create(): void {
    this.squares = this.add.graphics()
    this.markers = this.add.graphics()

    this.fileLabels = FILES.map((name) => this.add.text(0, 0, name, LABEL_STYLE))
    this.rankLabels = RANKS.map((name) => this.add.text(0, 0, name, LABEL_STYLE))

    const { getState } = this.stage
    this.pieces = new BoardPieces(
      this,
      this.session.getState(),
      () => getState().speed,
      () => getState().closeUps,
    )
    this.drawBoard()

    this.listenForTaps()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.drawBoard, this)
    const stopWatching = this.watchSession()
    const stopTurning = this.side.subscribe((state, before) => {
      if (state.bottom !== before.bottom) this.turnAround()
    })

    // Phaser sends SHUTDOWN when a scene stops, but only DESTROY when the whole game goes
    const cleanUp = () => {
      stopWatching()
      stopTurning()
      this.scale.off(Phaser.Scale.Events.RESIZE, this.drawBoard, this)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanUp)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanUp)
  }

  update(time: number): void {
    this.pieces.breathe(time)
  }

  /** Follows the session. It has already changed by now; the board only catches up. */
  private watchSession(): () => void {
    return this.session.subscribe((state, before) => {
      if (state.selected !== before.selected) {
        this.showHand()
        if (state.selected) playSound('lift')
      }
      if (state.events === before.events) {
        // Somebody gave up, ran out of time or agreed to a draw
        if (state.result && !before.result) playSound(state.result.winner ? 'end' : 'draw')
        return
      }

      const step = stepBetween(before.events, state.events)
      if (step === 1) {
        this.pieces.act(state.events[state.events.length - 1], state)
      } else if (step === -1) {
        this.pieces.takeBack(before.events[before.events.length - 1], state)
      } else {
        this.pieces.show(state)
      }
    })
  }

  /**
   * A tap is a press and a release in one place. A swipe across the board does nothing.
   *
   * A tap during a scene skips to its end, and still counts as a tap on the
   * square under the finger. So a scene never costs a fast player a tap.
   */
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
      if (isTap && this.pieces.skip()) this.stage.getState().end()
      if (isTap && pressed) this.session.getState().tap(pressed)
      pressed = null
    })
  }

  /** Draws everything at the size of the screen. Runs at the start and on every resize. */
  private drawBoard(): void {
    this.layout = this.fit()
    this.paintBoard()
    this.drawSquares()
    this.pieces.resize(this.layout)
    this.showHand()
    this.game.events.emit(BOARD_DRAWN)
  }

  /** Puts the other side at the bottom. Taps count for the new squares at once. */
  private turnAround(): void {
    this.layout = this.fit()
    this.drawSquares()
    this.pieces.turn(this.layout)
    this.showHand()
  }

  private fit(): BoardLayout {
    const { width, height } = this.scale.gameSize
    return fitBoard(width, height, this.side.getState().bottom)
  }

  /** Raises the picked-up piece, colours its square and lights up its legal squares. */
  private showHand(): void {
    const { selected, targets } = this.session.getState()
    const { markers } = this
    const size = this.layout.square

    this.pieces.lift(selected)
    markers.clear()
    if (!selected) return

    const cornerOf = (square: Square) => {
      const { file, rank } = fileAndRank(square)
      return squareCorner(this.layout, file, rank)
    }

    const home = cornerOf(selected)
    markers.fillStyle(GOLD, 0.75).fillRect(home.x, home.y, size, size)

    for (const { square, captures } of targets) {
      const { x, y } = cornerOf(square)
      if (captures) {
        // A frame as well as a colour, for players who can't tell red from brown
        const line = Math.round(size * 0.09)
        markers.fillStyle(CAPTURE, 0.6).fillRect(x, y, size, size)
        markers.lineStyle(line, GOLD, 1)
        markers.strokeRect(x + line / 2, y + line / 2, size - line, size - line)
      } else {
        const middle = [x + size / 2, y + size / 2] as const
        markers.fillStyle(GOLD_EDGE, 1).fillCircle(...middle, size * 0.19)
        markers.fillStyle(GOLD, 1).fillCircle(...middle, size * 0.15)
      }
    }
  }

  /** The painted tiles and rim, at the size they are shown. Both players see the same tiles, so turning changes nothing. */
  private paintBoard(): void {
    const { square, left, top } = this.layout
    this.painted?.destroy()
    this.painted = null
    if (this.textures.exists(BOARD_TEXTURE)) this.textures.remove(BOARD_TEXTURE)
    if (square === 0) return

    const rim = Math.ceil(square * RIM)
    const side = square * 8 + rim * 2
    const texture = this.textures.createCanvas(BOARD_TEXTURE, side, side)
    if (!texture || !drawPaintedBoard(texture.context, square, rim)) return
    texture.refresh()
    this.painted = this.add.image(left - rim, top - rim, BOARD_TEXTURE).setOrigin(0).setDepth(-1)
  }

  private drawSquares(): void {
    const { squares, layout } = this
    const { square } = layout

    squares.clear()
    for (let rank = 0; rank < 8 && !this.painted; rank++) {
      for (let file = 0; file < 8; file++) {
        const corner = squareCorner(layout, file, rank)
        squares.fillStyle(isLightSquare(file, rank) ? LIGHT_SQUARE : DARK_SQUARE, 1)
        squares.fillRect(corner.x, corner.y, square, square)
      }
    }

    // File letters along the bottom of the screen, rank numbers down the left
    const nearRank = layout.bottom === 'w' ? 0 : 7
    const leftFile = layout.bottom === 'w' ? 0 : 7
    const fontSize = Math.max(8, Math.round(square * 0.2))
    const inset = Math.round(square * 0.04)

    this.fileLabels.forEach((label, file) => {
      label.setFontSize(fontSize).setColor(inkOn(file, nearRank))
      const corner = squareCorner(layout, file, nearRank)
      label.setPosition(
        Math.round(corner.x + square - inset - label.width),
        Math.round(corner.y + square - inset - label.height),
      )
    })
    this.rankLabels.forEach((label, rank) => {
      label.setFontSize(fontSize).setColor(inkOn(leftFile, rank))
      const corner = squareCorner(layout, leftFile, rank)
      label.setPosition(corner.x + inset, corner.y + inset)
    })
  }
}

/** A label takes the colour of the squares it does not sit on. */
function inkOn(file: number, rank: number): string {
  return isLightSquare(file, rank) ? DARK_INK : LIGHT_INK
}
