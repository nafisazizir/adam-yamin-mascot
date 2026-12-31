import { FRAGMENT, VERTEX } from './shader'
import { FIELD_SIZE, getShape, outlineField, type ShapeId } from './shapes'

export type Eye = { x: number; y: number; w: number; h: number; r: number; lid: number; slope: number; cheek: number }
/** What surrounds the screen. The shader knows them by their order here. */
export const BEZELS = ['recess', 'slim', 'pillow', 'scoop', 'contrast', 'gasket'] as const
/** What the glass reflects. The shader knows them by their order here. */
export const GLARES = ['none', 'strip', 'rim', 'soft', 'sweep', 'arc', 'window', 'studio', 'ring'] as const
export type Glare = (typeof GLARES)[number]
/** One colour, or two to blend from the top of the eyes to the bottom. */
export type Glow = string | readonly [top: string, bottom: string]
/** LEDs: the marks inside the glow of an eye. 'classic' has fine dots. */
export const PATTERNS = ['classic', 'square', 'diamond', 'dash', 'hex', 'plus', 'stripe', 'tube', 'vhs'] as const
export type Pattern = (typeof PATTERNS)[number]
export const DENSITIES = { fine: 0.72, normal: 1, chunky: 1.55 } as const
export type Density = keyof typeof DENSITIES
export type Bezel = (typeof BEZELS)[number]

export type Frame = {
  shape: ShapeId
  holes: boolean
  light: boolean
  bezel: Bezel
  glare: Glare
  unlit: boolean
  pattern: Pattern
  density: Density
  color: string
  glow: Glow
  yaw: number
  pitch: number
  power: number
  time: number
  led: { level: number; sweep: number; amount: number }
  eyes: Eye[]
}

const linear = (hex: string) => {
  const n = parseInt(hex.slice(1).replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16)
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2)
}

/** Far enough off the plate to leave no trace: stands in for a missing light. */
const NOWHERE = { x: 9999, y: 9999, w: 2, h: 2, r: 1 }

/** One WebGL context for the whole page: browsers cap how many can be live, so each mascot gets a copy of the result. */
class Renderer {
  private canvas = document.createElement('canvas')
  private gl: WebGL2RenderingContext
  private uniforms = new Map<string, WebGLUniformLocation | null>()
  private fields = new Map<ShapeId, WebGLTexture>()
  private program!: WebGLProgram

  constructor() {
    // A new canvas is 300 x 150; start square so that growing it is the only case to handle.
    this.canvas.width = this.canvas.height = 1
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false })
    if (!gl) throw new Error('WebGL2 is not available')
    this.gl = gl
    this.setup()
    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
    this.canvas.addEventListener('webglcontextrestored', () => this.setup())
  }

  private setup() {
    const { gl } = this
    this.uniforms.clear()
    this.fields.clear()
    this.program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(this.program, shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader error')
    }
    gl.linkProgram(this.program)
    gl.useProgram(this.program)
    gl.bindVertexArray(gl.createVertexArray())
  }

  private at(name: string) {
    if (!this.uniforms.has(name)) this.uniforms.set(name, this.gl.getUniformLocation(this.program, name))
    return this.uniforms.get(name)!
  }

  private field(id: ShapeId) {
    const { gl } = this
    let texture = this.fields.get(id)
    if (texture) return texture
    texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, FIELD_SIZE, FIELD_SIZE, 0, gl.RED, gl.FLOAT, outlineField(getShape(id)))
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR)
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)
    this.fields.set(id, texture)
    return texture
  }

  draw(target: CanvasRenderingContext2D, frame: Frame) {
    const { gl } = this
    if (gl.isContextLost()) return
    const size = target.canvas.width
    if (this.canvas.width < size) this.canvas.width = this.canvas.height = size
    const shape = getShape(frame.shape)
    gl.bindTexture(gl.TEXTURE_2D, this.field(frame.shape))
    gl.viewport(0, 0, size, size)
    gl.uniform1f(this.at('uPixels'), size)
    const [cy, sy, cp, sp] = [Math.cos(frame.yaw), Math.sin(frame.yaw), Math.cos(frame.pitch), Math.sin(frame.pitch)]
    gl.uniformMatrix3fv(this.at('uTurn'), false, [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy])
    if (shape.holes.length) gl.uniform2fv(this.at('uHoles'), shape.holes.flatMap(([x, y]) => [x, -y]))
    gl.uniform1i(this.at('uHoleCount'), frame.holes ? shape.holes.length : 0)
    gl.uniform2f(this.at('uScreen'), shape.screen[0], -shape.screen[1])
    const recessed = frame.bezel === 'recess'
    // The LED's pocket opens into the recess. Without one, the LED moves clear of the bezel and gets its own socket.
    const led = shape.led && { ...shape.led, y: shape.led.y - (recessed ? 0 : 9) }
    const leds = (frame.light && (shape.lights ?? (led && [led]))) || [NOWHERE]
    const { panels = [] } = shape
    gl.uniform1i(this.at('uPanelCount'), panels.length)
    if (panels.length) {
      gl.uniform4fv(this.at('uPanels'), panels.flatMap((p) => [p.x, -p.y, p.w / 2, p.h / 2]))
      gl.uniform4fv(this.at('uPanelInfo'), panels.flatMap((p) => [p.r, p.depth, p.taper ?? 0, p.groove ? 1 : 0]))
      gl.uniform1fv(this.at('uPanelShade'), panels.map((p) => (p.shaded ? 1 : 0)))
    }
    const { screenSize = { w: 256, h: 128, r: 48 } } = shape
    const pocket = (frame.light && recessed && shape.pocket) || NOWHERE
    gl.uniform1i(this.at('uBezel'), BEZELS.indexOf(frame.bezel))
    gl.uniform1i(this.at('uPattern'), PATTERNS.indexOf(frame.pattern))
    gl.uniform1f(this.at('uTime'), frame.time)
    gl.uniform1f(this.at('uPitch'), DENSITIES[frame.density])
    gl.uniform1f(this.at('uRoom'), shape.led ? 13 : 20)
    gl.uniform1f(this.at('uUnlit'), frame.unlit ? 1 : 0)
    gl.uniform1i(this.at('uGlare'), GLARES.indexOf(frame.glare))
    // The slim bezel lets the glass grow into the space the others use.
    const grow = frame.bezel !== 'slim' ? 0 : shape.led ? 10 : 20
    gl.uniform3f(this.at('uScreenSize'), screenSize.w / 2 + grow, screenSize.h / 2 + grow, screenSize.r + grow * 0.4)
    gl.uniform4fv(this.at('uLeds'), leds.flatMap((l) => [l.x, -l.y, l.w / 2, l.h / 2]))
    gl.uniform1i(this.at('uLedCount'), leds.length)
    gl.uniform1f(this.at('uSocketed'), frame.light && (shape.lights || !recessed) ? 1 : 0)
    gl.uniform4f(this.at('uPocket'), pocket.x, -pocket.y, pocket.w / 2, pocket.h / 2)
    gl.uniform1f(this.at('uPocketRadius'), pocket.r)
    gl.uniform3f(this.at('uLedState'), frame.led.level, frame.led.sweep, frame.led.amount)
    gl.uniform3fv(this.at('uColor'), linear(frame.color))
    const [top, bottom] = typeof frame.glow === 'string' ? [frame.glow, frame.glow] : frame.glow
    gl.uniform3fv(this.at('uGlow'), linear(top))
    gl.uniform3fv(this.at('uGlowEnd'), linear(bottom))
    gl.uniform1f(this.at('uPower'), frame.power)
    gl.uniform4fv(this.at('uEye'), frame.eyes.flatMap((e) => [e.x, -e.y, e.w / 2, e.h / 2]))
    gl.uniform4fv(this.at('uLid'), frame.eyes.flatMap((e) => [e.r, e.lid, e.slope, e.cheek]))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    target.clearRect(0, 0, size, size)
    target.drawImage(this.canvas, 0, this.canvas.height - size, size, size, 0, 0, size, size)
  }
}

let shared: Renderer | undefined
export const renderer = () => (shared ??= new Renderer())
