/**
 * A tiny spring, parameterised the way Apple's UIKit springs are:
 *   damping  – 1 = critically damped (no overshoot), < 1 bounces
 *   response – roughly how long (s) it takes to get there; not a fixed duration
 *
 * Springs are interruptible by construction: calling `to()` mid-flight keeps the current
 * on-screen value and velocity and just moves the target, so there is no jump and no
 * velocity "brick wall" when the user reverses an action.
 */

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export type SpringOpts = { damping?: number; response?: number; /** settle threshold in value units */ precision?: number }

export class Spring {
  value: number
  velocity = 0
  private target: number
  private raf = 0
  private last = 0
  private k: number
  private c: number
  private eps: number

  constructor(
    initial: number,
    /** called with every new value; may be replaced */
    public onUpdate: (v: number) => void,
    { damping = 1, response = 0.35, precision = 0.01 }: SpringOpts = {},
  ) {
    this.value = this.target = initial
    // mass 1: stiffness from the period, damping coefficient from the ratio
    this.k = (2 * Math.PI / response) ** 2
    this.c = (4 * Math.PI * damping) / response
    this.eps = precision
  }

  get moving() {
    return this.raf !== 0
  }

  /** Animate towards `target`. Resolves when it settles (or immediately when motion is reduced). */
  to(target: number, onDone?: () => void) {
    this.target = target
    this.done = onDone
    if (reduceMotion()) {
      this.jump(target)
      onDone?.()
      return
    }
    if (!this.raf) {
      this.last = performance.now()
      this.raf = requestAnimationFrame(this.tick)
    }
  }

  /** Set without animating (first layout, resizes). */
  jump(v: number) {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.value = this.target = v
    this.velocity = 0
    this.onUpdate(v)
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  private done?: () => void

  private tick = (now: number) => {
    // Integrate in small fixed steps so a dropped frame doesn't destabilise the spring.
    let dt = Math.min((now - this.last) / 1000, 1 / 15)
    this.last = now
    const h = 1 / 240
    while (dt > 0) {
      const s = Math.min(h, dt)
      const a = -this.k * (this.value - this.target) - this.c * this.velocity
      this.velocity += a * s
      this.value += this.velocity * s
      dt -= s
    }
    const settled = Math.abs(this.value - this.target) < this.eps && Math.abs(this.velocity) < this.eps * 5
    if (settled) {
      this.value = this.target
      this.velocity = 0
      this.raf = 0
      this.onUpdate(this.value)
      const d = this.done
      this.done = undefined
      d?.()
      return
    }
    this.onUpdate(this.value)
    this.raf = requestAnimationFrame(this.tick)
  }
}
