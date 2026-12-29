import Phaser from 'phaser'

const DUST = 0xfff6e3
const DUST_EDGE = 0x7a5434
const LIGHT = { w: 0xffe27a, b: 0xb8fff1 }
const LIGHT_EDGE = { w: 0xf0941f, b: 0x1fa899 } // keeps light visible on cream squares

interface Point {
  x: number
  y: number
}

/** Dust, light and flashes. They are only for show, and each one removes itself. */
export class BoardEffects {
  private readonly scene: Phaser.Scene
  private readonly things: Phaser.GameObjects.Group

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.things = scene.add.group()
  }

  /** A little dust on both sides of a character's feet. */
  dust({ x, y }: Point, size: number, depth: number, ms: number): void {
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
    const star = this.scene.add
      .star(x, y, 7, size * 0.14, size * 0.36, 0xfffdf2)
      .setStrokeStyle(size * 0.035, 0xf08a24)
      .setDepth(depth)
      .setScale(0.4)
    this.things.add(star)
    this.vanish(star, ms, { scale: 1.15, angle: 25 })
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

  shake(ms: number): void {
    this.scene.cameras.main.shake(ms, 0.004)
  }

  /** Removes everything at once. */
  clear(): void {
    this.scene.cameras.main?.resetFX()
    this.scene.tweens.killTweensOf(this.things.getChildren())
    this.things.clear(true, true)
  }

  private cloud(x: number, y: number, radius: number, depth: number): Phaser.GameObjects.Arc {
    const cloud = this.scene.add
      .circle(x, y, radius, DUST)
      .setStrokeStyle(radius * 0.18, DUST_EDGE)
      .setDepth(depth)
    this.things.add(cloud)
    return cloud
  }

  private vanish(thing: Phaser.GameObjects.Shape, ms: number, to: Record<string, number>): void {
    this.scene.tweens.add({
      targets: thing,
      ...to,
      alpha: 0,
      duration: ms,
      ease: 'Quad.easeOut',
      onComplete: () => thing.destroy(),
    })
  }
}
