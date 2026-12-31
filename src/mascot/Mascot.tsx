import { useEffect, useRef, type CSSProperties } from 'react'
import { Brain, type Expression, type EyeStyle } from './brain'
import { DEFAULTS } from './defaults'
import { renderer, type Bezel, type Density, type Glare, type Glow, type Pattern } from './renderer'
import { getShape, type ShapeId } from './shapes'

export type MascotProps = {
  shape?: ShapeId
  /** Screw holes in the casing, on shapes that have any. */
  holes?: boolean
  /** The glowing status light. */
  light?: boolean
  /** What surrounds the screen. */
  bezel?: Bezel
  /** What the glass reflects. `true` is 'strip', `false` is 'none'. */
  glare?: Glare | boolean
  /** LEDs that are off show faintly in the black. */
  unlit?: boolean
  /** LED shape. */
  pattern?: Pattern
  /** LED spacing. */
  density?: Density
  /** Casing colour, as hex. */
  color?: string
  eyes?: EyeStyle
  /** Eye colour, as hex, or a pair to blend from top to bottom. */
  glow?: Glow
  expression?: Expression
  /** CSS pixels. Leave out to fill the parent's width. */
  size?: number
  /** Eyes and head follow the pointer; the head can be dragged. */
  interactive?: boolean
  /** Hold one neutral pose with no motion. */
  still?: boolean
  /** Describes the mascot to screen readers; without it, it is treated as decoration. */
  label?: string
  className?: string
  style?: CSSProperties
}

export function Mascot({ shape = DEFAULTS.shape, holes = DEFAULTS.holes, light = DEFAULTS.light, bezel = DEFAULTS.bezel, glare: reflection = DEFAULTS.glare, unlit = DEFAULTS.unlit, pattern = DEFAULTS.pattern, density = DEFAULTS.density, eyes = DEFAULTS.eyes, color = DEFAULTS.color, glow = DEFAULTS.glow, expression = 'neutral', size, interactive = true, still = false, label, className, style }: MascotProps) {
  const glare = reflection === true ? 'strip' : reflection === false ? 'none' : reflection
  const ref = useRef<HTMLCanvasElement>(null)
  const look = useRef({ shape, holes, light, bezel, glare, unlit, pattern, density, color, glow })
  const brain = useRef<Brain>(null)
  brain.current ??= new Brain()
  const redraw = useRef(() => {})

  useEffect(() => {
    look.current = { shape, holes, light, bezel, glare, unlit, pattern, density, color, glow }
    brain.current!.expression = expression
    brain.current!.eyeStyle = eyes
    brain.current!.tallScreen = (getShape(shape).screenSize?.h ?? 0) > 150
    redraw.current()
  }, [shape, holes, light, bezel, glare, unlit, pattern, density, color, String(glow), eyes, expression])

  useEffect(() => {
    const canvas = ref.current!, mind = brain.current!
    const context = canvas.getContext('2d')!
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0, last = 0, visible = false

    const paint = (dt: number) => renderer().draw(context, { ...look.current, ...mind.step(dt) })
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      paint(last ? Math.min((now - last) / 1000, 0.1) : 0)
      last = now
    }
    const sync = () => {
      cancelAnimationFrame(raf)
      last = 0
      mind.still = still || calm.matches
      if (!visible) return
      // With no motion, jump straight to the settled pose.
      if (mind.still) paint(3)
      else raf = requestAnimationFrame(tick)
    }
    redraw.current = () => { if (mind.still) sync() }

    const resize = new ResizeObserver(() => {
      const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2)))
      if (canvas.width !== px) { canvas.width = canvas.height = px; if (visible) paint(0) }
    })
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() })
    resize.observe(canvas)
    seen.observe(canvas)
    calm.addEventListener('change', sync)

    const off = new AbortController()
    if (interactive && !still) {
      let from: { x: number; y: number; moved: boolean } | null = null
      let trail = { x: 0, y: 0, t: 0, vx: 0, vy: 0 }
      const turnTo = (dx: number, dy: number): [number, number] => {
        const scale = Math.PI / Math.max(canvas.clientWidth, 1)
        return [dx * scale, Math.max(-1, Math.min(1, dy * scale))]
      }
      addEventListener('pointermove', (e) => {
        if (from) {
          const [dx, dy] = [e.clientX - from.x, e.clientY - from.y]
          if (Math.hypot(dx, dy) > 4) from.moved = true
          const dt = Math.max(e.timeStamp - trail.t, 1) / 1000
          const [vx, vy] = turnTo(e.clientX - trail.x, e.clientY - trail.y)
          trail = { x: e.clientX, y: e.clientY, t: e.timeStamp, vx: vx / dt, vy: vy / dt }
          mind.drag = turnTo(dx, dy)
          return
        }
        if (e.pointerType === 'touch') return
        const box = canvas.getBoundingClientRect()
        const reach = Math.max(box.width, 280)
        const [dx, dy] = [(e.clientX - box.x - box.width / 2) / reach, (e.clientY - box.y - box.height / 2) / reach]
        const far = Math.hypot(dx, dy)
        mind.pointer = far > 3 ? null : [dx / Math.max(1, far), dy / Math.max(1, far)]
      }, { signal: off.signal })
      document.documentElement.addEventListener('pointerleave', () => { mind.pointer = null }, { signal: off.signal })
      canvas.addEventListener('pointerdown', (e) => {
        from = { x: e.clientX, y: e.clientY, moved: false }
        trail = { x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0 }
        canvas.setPointerCapture(e.pointerId)
        canvas.style.cursor = 'grabbing'
      }, { signal: off.signal })
      const drop = (e: PointerEvent) => {
        if (!from) return
        if (from.moved) mind.release(e.timeStamp - trail.t < 80 ? trail.vx : 0, e.timeStamp - trail.t < 80 ? trail.vy : 0)
        else { mind.drag = null; mind.wink() }
        from = null
        canvas.style.cursor = 'grab'
      }
      canvas.addEventListener('pointerup', drop, { signal: off.signal })
      canvas.addEventListener('pointercancel', drop, { signal: off.signal })
    }
    return () => {
      cancelAnimationFrame(raf)
      off.abort()
      resize.disconnect()
      seen.disconnect()
      calm.removeEventListener('change', sync)
      mind.pointer = mind.drag = null
    }
  }, [interactive, still])

  const grab = interactive && !still
  return (
    <canvas
      ref={ref}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ display: 'block', width: size ?? '100%', aspectRatio: 1, ...(grab && { cursor: 'grab', touchAction: 'none', userSelect: 'none' }), ...style }}
    />
  )
}
