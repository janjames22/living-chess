import Phaser from 'phaser'
import { EFFECTS_TEXTURE, type EffectPicture } from './paintedArt'

const DUST = 0xfff6e3
const DUST_EDGE = 0x7a5434
const LIGHT = { w: 0xffe27a, b: 0xb8fff1 }
const LIGHT_EDGE = { w: 0xf0941f, b: 0x1fa899 } // keeps light visible on cream squares

interface Point {
  x: number
  y: number
}

/**
 * Dust, light and flashes. They are only for show, and each one removes itself.
 * They are painted pictures, or simple shapes if their art did not load.
 */
export class BoardEffects {
  private readonly scene: Phaser.Scene
  private readonly things: Phaser.GameObjects.Group

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.things = scene.add.group()
  }

  /** A little dust on both sides of a character's feet. */
  dust({ x, y }: Point, size: number, depth: number, ms: number): void {
    if (this.painted) {
      for (const side of [-1, 1]) {
        const cloud = this.picture('dust', x + side * size * 0.3, y - size * 0.08, depth).setFlipX(side < 0)
        this.vanish(cloud.setScale(0.7), ms, { x: x + side * size * 0.52, y: y - size * 0.14, scale: 1 })
      }
      return
    }
    for (const side of [-1, -0.6, 0.6, 1]) {
      const cloud = this.cloud(x + side * size * 0.28, y - size * 0.06, size * 0.07, depth)
      this.vanish(cloud, ms, {
        x: x + side * size * 0.5,
        y: y - size * (Math.abs(side) === 1 ? 0.08 : 0.18),
        scale: 0.4,
      })
    }
  }

  /** The cloud a captured character vanishes in. */
  puff({ x, y }: Point, size: number, depth: number, ms: number): void {
    if (this.painted) {
      const middle = y - size * 0.4
      // Small clouds fly off in front of the big one
      const ball = this.picture('puff', x, middle, depth).setScale(0.45)
      this.vanish(ball, ms, { scale: 1, angle: 20 }, 'Quad.easeIn')
      for (const [right, down] of [[-0.6, -0.25], [0.6, -0.3], [-0.5, 0.3], [0.5, 0.28]]) {
        const cloud = this.picture('dust', x + right * size * 0.4, middle + down * size * 0.4, depth)
        this.vanish(cloud, ms, { x: x + right * size, y: middle + down * size, scale: 0.5 })
      }
      return
    }
    const clouds = 7
    for (let i = 0; i < clouds; i++) {
      const angle = (i / clouds) * Math.PI * 2
      const [right, down] = [Math.cos(angle) * size, Math.sin(angle) * size]
      const middle = y - size * 0.4
      const cloud = this.cloud(x + right * 0.2, middle + down * 0.2, size * 0.17, depth)
      this.vanish(cloud, ms, { x: x + right * 0.5, y: middle + down * 0.4, scale: 0.3 })
    }
  }

  /** A star where a blow lands. */
  hit({ x, y }: Point, size: number, depth: number, ms: number): void {
    if (this.painted) {
      this.vanish(this.picture('spark', x, y, depth).setScale(0.35), ms, { scale: 1, angle: 25 }, 'Quad.easeIn')
      return
    }
    const star = this.scene.add
      .star(x, y, 7, size * 0.14, size * 0.36, 0xfffdf2)
      .setStrokeStyle(size * 0.035, 0xf08a24)
      .setDepth(depth)
      .setScale(0.4)
    this.things.add(star)
    this.vanish(star, ms, { scale: 1.15, angle: 25 })
  }

  /** The streak of Vesna's blade, which bulges to the right or to the left. Only with painted art. */
  slash({ x, y }: Point, size: number, toRight: boolean, depth: number, ms: number): void {
    if (!this.painted) return
    const side = toRight ? 1 : -1
    const streak = this.picture('slash', x - side * size * 0.2, y, depth).setFlipX(!toRight)
    streak.setScale(0.75).setAngle(side * -35)
    this.vanish(streak, ms, { x: x + side * size * 0.12, scale: 1, angle: side * 25 }, 'Quad.easeIn')
  }

  /** A dot of light that stays behind and fades. */
  light({ x, y }: Point, size: number, color: 'w' | 'b', depth: number, ms: number): void {
    const dot = this.scene.add
      .circle(x, y, size * 0.11, LIGHT[color])
      .setStrokeStyle(size * 0.05, LIGHT_EDGE[color], 0.8)
      .setDepth(depth)
    this.things.add(dot)
    this.vanish(dot, ms, { scale: 0.4 })
  }

  /** A ball of light that flies from one point to another. */
  bolt(from: Point, to: Point, size: number, color: 'w' | 'b', depth: number, ms: number): void {
    if (this.painted) {
      const ball = this.picture(`bolt-${color}`, from.x, from.y, depth)
      ball.setRotation(Math.atan2(to.y - from.y, to.x - from.x))
      this.scene.tweens.add({
        targets: ball,
        x: to.x,
        y: to.y,
        duration: ms,
        ease: 'Quad.easeIn',
        onComplete: () => ball.destroy(),
      })
      return
    }

    const tail = [1, 0.7, 0.45]
    tail.forEach((scale, i) => {
      const ball = this.scene.add
        .circle(from.x, from.y, size * 0.13 * scale, i === 0 ? 0xffffff : LIGHT[color])
        .setStrokeStyle(size * 0.06 * scale, LIGHT_EDGE[color])
        .setDepth(depth - i * 0.001)
      this.things.add(ball)
      this.scene.tweens.add({
        targets: ball,
        x: to.x,
        y: to.y,
        delay: i * 18,
        duration: ms,
        ease: 'Quad.easeIn',
        onComplete: () => ball.destroy(),
      })
    })
  }

  /** Rays of light around a pawn that becomes another piece. */
  burst({ x, y }: Point, size: number, color: 'w' | 'b', depth: number, ms: number): void {
    const rays = 10
    for (let i = 0; i < rays; i++) {
      const angle = (i / rays) * Math.PI * 2
      const [right, down] = [Math.cos(angle) * size, Math.sin(angle) * size]
      const ray = this.scene.add
        .ellipse(x + right * 0.35, y + down * 0.35, size * 0.42, size * 0.1, LIGHT[color])
        .setStrokeStyle(size * 0.03, LIGHT_EDGE[color])
        .setRotation(angle)
        .setDepth(depth)
      this.things.add(ray)
      this.vanish(ray, ms, { x: x + right * 0.95, y: y + down * 0.95, scale: 0.4 })
    }
    const flash = this.scene.add.circle(x, y, size * 0.5, 0xffffff, 0.95).setDepth(depth)
    this.things.add(flash)
    this.vanish(flash, ms, { scale: 1.3 })
  }

  /** Removes everything at once. */
  clear(): void {
    this.scene.tweens.killTweensOf(this.things.getChildren())
    this.things.clear(true, true)
  }

  private get painted(): boolean {
    return this.scene.textures.exists(EFFECTS_TEXTURE)
  }

  private picture(name: EffectPicture, x: number, y: number, depth: number): Phaser.GameObjects.Image {
    const image = this.scene.add.image(x, y, EFFECTS_TEXTURE, name).setDepth(depth)
    this.things.add(image)
    return image
  }

  private cloud(x: number, y: number, radius: number, depth: number): Phaser.GameObjects.Arc {
    const cloud = this.scene.add
      .circle(x, y, radius, DUST)
      .setStrokeStyle(radius * 0.18, DUST_EDGE)
      .setDepth(depth)
    this.things.add(cloud)
    return cloud
  }

  /** Moves and grows a thing to its end. `fade` says how: pictures stay clear at first, or they are gone too soon. */
  private vanish(
    thing: Phaser.GameObjects.Shape | Phaser.GameObjects.Image,
    ms: number,
    to: Record<string, number>,
    fade = 'Quad.easeOut',
  ): void {
    this.scene.tweens.add({
      targets: thing,
      ...to,
      alpha: { value: 0, ease: fade },
      duration: ms,
      ease: 'Quad.easeOut',
      onComplete: () => thing.destroy(),
    })
  }
}
