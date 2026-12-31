import type { Eye, Frame } from './renderer'

export const EXPRESSIONS = ['neutral', 'happy', 'curious', 'surprised', 'focused', 'sad', 'sleepy', 'thinking', 'working', 'off'] as const
export type Expression = (typeof EXPRESSIONS)[number]

/** Size, distance from the middle and corner radius of a wide-open eye. `second` 0 leaves just one. */
export const EYES = {
  soft: { name: 'Soft', w: 85, h: 88, x: 45, r: 32.5, second: 1 },
  bar: { name: 'Bar', w: 34, h: 88, x: 40, r: 9, second: 1 },
  round: { name: 'Round', w: 84, h: 84, x: 46, r: 42, second: 1 },
  square: { name: 'Square', w: 74, h: 74, x: 45, r: 6, second: 1 },
  wide: { name: 'Wide', w: 92, h: 42, x: 52, r: 21, second: 1 },
  dots: { name: 'Dots', w: 50, h: 50, x: 39, r: 25, second: 1 },
  single: { name: 'Single', w: 98, h: 98, x: 0, r: 49, second: 0 },
} as const
export type EyeStyle = keyof typeof EYES
/** Bars on the taller screens, which would leave the usual ones looking lost. */
const TALL_BAR = { ...EYES.bar, w: 38, h: 110, x: 43 }

class Spring {
  v = 0
  constructor(public x: number, private stiffness = 210, private damping = 19) {}
  step(target: number, dt: number) {
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240)
      this.v += (this.stiffness * (target - this.x) - this.damping * this.v) * h
      this.x += this.v * h
    }
    return this.x
  }
}

const REST: Eye = { x: 45, y: 0, w: 85, h: 88, r: 32.5, lid: 0, slope: 0, cheek: 0 }
const KEYS = Object.keys(REST) as (keyof Eye)[]
// One eye's pose; the other mirrors x and slope unless `right` says otherwise.
const POSES: Partial<Record<Expression, Partial<Eye> & { right?: Partial<Eye> }>> = {
  happy: { h: 70, w: 84, cheek: 0.62 },
  curious: { h: 72, w: 76, right: { h: 98, w: 86 } },
  surprised: { w: 76, h: 100, r: 38, x: 48 },
  focused: { h: 74, lid: 0.16, slope: 0.26 },
  sad: { h: 74, lid: 0.14, slope: -0.3, y: 5 },
  sleepy: { h: 74, lid: 0.56, y: 6 },
  off: { h: 0 },
}
const BLINK = 0.2
const between = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v))

/** Everything that moves: pose, gaze, blinks, tilt. Knows nothing about drawing. */
export class Brain {
  expression: Expression = 'neutral'
  /** Where the pointer is, roughly -1..1 from the mascot's centre; null to look around idly. */
  pointer: [number, number] | null = null
  drag: [yaw: number, pitch: number] | null = null
  still = false
  eyeStyle: EyeStyle = 'soft'
  tallScreen = false
  private cut?: Record<'w' | 'h' | 'x' | 'r' | 'second', Spring>
  private time = 0
  private nextBlink = between(1.5, 4)
  private blinkAt = -1
  private winkAt = -1
  private nextGlance = 0.6
  private glance: [number, number] = [0, 0]
  private look = [new Spring(0, 260, 26), new Spring(0, 260, 26)]
  private turn = [new Spring(0, 95, 11), new Spring(0, 95, 11)]
  private power = new Spring(1, 120, 20)
  private sweep = new Spring(0, 120, 20)
  private eyes = [-1, 1, 0].map((side) => KEYS.map((k) => new Spring(k === 'x' ? side * REST.x : side === 0 && (k === 'w' || k === 'h') ? 0 : REST[k], 230, 21)))

  blink() { this.blinkAt = this.time }
  wink() { this.winkAt = this.time }
  /** Keep the momentum of a drag when it is let go. */
  release(yaw: number, pitch: number) { this.drag = null; this.turn[0].v = clamp(yaw, 14); this.turn[1].v = clamp(pitch, 14) }

  private target(i: number): Eye {
    const side = [-1, 1, 0][i], t = this.time
    if (this.expression === 'thinking') {
      const hop = this.still ? 0 : Math.max(0, Math.sin(t * 5.2 - [0, 2, 1][i] * 0.9))
      return { ...REST, x: side * 50, y: 6 - 20 * hop, w: 30, h: 30, r: 15 }
    }
    if (side === 0) return { ...REST, x: 0, w: 0, h: 0 }
    const { right, ...pose } = POSES[this.expression] ?? {}
    const e = { ...REST, ...pose, ...(side > 0 ? right : undefined) }
    if (this.expression === 'working') { e.h = 58 + (this.still ? 0 : 10 * Math.sin(t * 7 + side)); e.y = 4 }
    return { ...e, x: side * e.x, slope: side * e.slope }
  }

  /** Redraw a pose, which is written for soft eyes, in the current style. */
  private restyle(e: Eye, right: boolean, cut: Record<'w' | 'h' | 'x' | 'r' | 'second', number>) {
    // Loading dots are the same in every style; eyes ease between the two as they grow and shrink.
    const amount = Math.max(0, Math.min(1, (e.w - 30) / 42))
    const mix = (scale: number) => 1 + (scale - 1) * amount
    const shown = right ? mix(cut.second) : 1
    e.w *= mix(cut.w / REST.w) * shown
    e.h *= mix(cut.h / REST.h) * shown
    e.x *= mix(cut.x / REST.x)
    e.r += (cut.r - e.r) * amount
    // Too slim to be hollowed into a smile, so a bar bends into an arch: a negative cheek.
    if (this.eyeStyle === 'bar') e.cheek *= -1
  }

  step(dt: number): Omit<Frame, 'shape' | 'holes' | 'light' | 'bezel' | 'glare' | 'unlit' | 'pattern' | 'density' | 'color' | 'glow'> {
    this.time += dt
    const t = this.time, on = this.expression !== 'off', busy = this.expression === 'working' || this.expression === 'thinking'
    if (!this.still) {
      if (t > this.nextBlink) { this.blink(); this.nextBlink = t + (Math.random() < 0.2 ? 0.28 : between(3, 6)) }
      if (t > this.nextGlance) {
        this.glance = Math.random() < 0.4 ? [0, 0] : [between(-0.7, 0.7), between(-0.5, 0.5)]
        this.nextGlance = t + between(0.9, 2.4)
      }
    }
    const aim = !on || this.still ? [0, 0] : this.pointer ?? (this.expression === 'working' ? [Math.sin(t * 3) * 0.8, 0.25] : this.glance)
    const lx = this.look[0].step(aim[0], dt), ly = this.look[1].step(aim[1], dt)
    const lean = this.pointer && !this.still ? 1 : 0.35
    const yaw = this.turn[0].step(this.drag ? this.drag[0] : aim[0] * 0.3 * lean, dt)
    const pitch = this.turn[1].step(this.drag ? this.drag[1] : on ? aim[1] * 0.22 * lean : 0.12, dt)
    const shut = (at: number, length = BLINK) => { const p = (t - at) / length; return at >= 0 && p < 1 ? Math.sin(Math.PI * p) ** 0.7 : 0 }

    const style = this.eyeStyle === 'bar' && this.tallScreen ? TALL_BAR : EYES[this.eyeStyle]
    const cuts = (this.cut ??= { w: new Spring(style.w, 230, 24), h: new Spring(style.h, 230, 24), x: new Spring(style.x, 230, 24), r: new Spring(style.r, 230, 30), second: new Spring(style.second, 230, 30) })
    const cut = { w: cuts.w.step(style.w, dt), h: cuts.h.step(style.h, dt), x: cuts.x.step(style.x, dt), r: cuts.r.step(style.r, dt), second: cuts.second.step(style.second, dt) }
    const eyes = this.eyes.map((springs, i) => {
      const goal = this.target(i)
      const e = Object.fromEntries(KEYS.map((k, n) => [k, springs[n].step(goal[k], dt)])) as Eye
      this.restyle(e, i === 1, cut)
      if (this.expression !== 'thinking') {
        const close = Math.max(shut(this.blinkAt), i === 1 || !style.second ? shut(this.winkAt, 0.45) : 0)
        // The eye on the side it looks towards grows a touch.
        const grow = 1 + 0.07 * lx * [-1, 1, 0][i]
        e.x += lx * 17
        e.y += ly * 12
        e.h = e.h * grow * (1 - 0.92 * close)
        e.w = e.w * grow * (1 + 0.12 * close)
      }
      e.w = Math.max(0, e.w); e.h = Math.max(0, e.h)
      return e
    })
    const breath = this.still ? 1 : 0.94 + 0.06 * Math.sin(t * 1.8)
    const power = Math.max(0, this.power.step(on ? 1 : 0, dt))
    return {
      yaw, pitch, power, eyes, time: this.still ? 0 : t % 1000,
      led: { level: power * breath * (this.expression === 'sleepy' ? 0.45 : 1), sweep: Math.sin(t * 3.4) * 1.05, amount: this.sweep.step(busy && !this.still ? 1 : 0, dt) },
    }
  }
}
