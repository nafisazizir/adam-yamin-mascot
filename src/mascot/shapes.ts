// Geometry on a 480-unit square, origin at the centre, y pointing down.
type Pt = [x: number, y: number]
type Rect = { x: number; y: number; w: number; h: number }

export type Shape = {
  id: string
  name: string
  /** Outline corners, each rounded by `radius`. */
  points: Pt[]
  radius: number
  holes: Pt[]
  screen: Pt
  /** 256 x 128 with 48-unit corners when left out. */
  screenSize?: { w: number; h: number; r: number }
  /** Leave out for no light. */
  led?: Rect
  /** Up to three separate lights, each in a small socket of its own. */
  lights?: Rect[]
  /** Up to two areas pressed into the front, or just their outline with `groove`. `taper` widens them downwards. */
  panels?: (Rect & { r: number; depth: number; taper?: number; groove?: boolean; shaded?: boolean })[]
  /** Raised-edge pocket around the LED; it merges with the one around the screen. */
  pocket?: Rect & { r: number }
}

const across = (y: number): Pick<Shape, 'led' | 'pocket'> => ({
  led: { x: 0, y, w: 112, h: 15.2 },
  pocket: { x: 0, y: y + 10, w: 144, h: 60, r: 16 },
})
const corners = (x: number, top: number, bottom = -top): Pt[] => [[-x, top], [x, top], [-x, bottom], [x, bottom]]

export const SHAPES = [
  {
    id: 'octagon', name: 'Octagon', radius: 12,
    points: [[-107.7, -143.6], [107.7, -143.6], [175.6, -75.7], [175.6, 59.2], [107.7, 127.1], [-107.7, 127.1], [-175.6, 59.2], [-175.6, -75.7]],
    holes: corners(103.8, -120, 103.4), screen: [0, 0], ...across(-84),
  },
  {
    id: 'wide-hexagon', name: 'Wide hexagon', radius: 16,
    points: [[-120, -120], [120, -120], [176, 0], [120, 120], [-120, 120], [-176, 0]],
    holes: corners(100, -96), screen: [0, 0], ...across(-84),
  },
  {
    id: 'trapezoid', name: 'Trapezoid', radius: 16,
    points: [[-88, -136], [88, -136], [192, 48], [144, 128], [-144, 128], [-192, 48]],
    holes: [[-160, 48], [160, 48], [0, -104]], screen: [0, 32], ...across(-52),
  },
  {
    id: 'cassette', name: 'Cassette', radius: 14,
    points: [[-186, -124], [186, -124], [186, 124], [-186, 124]],
    holes: [...corners(166, -104), [-74, 103], [74, 103]], screen: [0, -16],
    lights: [{ x: 0, y: 101, w: 84, h: 14 }],
    panels: [{ x: 0, y: 101, w: 216, h: 50, r: 3, depth: 3, taper: 0.35, groove: true }],
  },
  {
    id: 'folder', name: 'Folder', radius: 14,
    points: [[-176, -154], [-46, -154], [-12, -120], [176, -120], [176, 154], [-176, 154]],
    holes: [], screen: [0, 32], screenSize: { w: 286, h: 178, r: 22 },
    lights: [{ x: -102, y: -122, w: 82, h: 19 }],
    // Everything above the front flap sits further back.
    panels: [{ x: 0, y: -142, w: 420, h: 100, r: 1, depth: 6, shaded: true }],
  },
  {
    id: 'full-header', name: 'Full header', radius: 14,
    points: [[-176, -154], [176, -154], [176, 154], [-176, 154]],
    holes: [], screen: [0, 32], screenSize: { w: 286, h: 178, r: 22 },
    lights: [{ x: -102, y: -122, w: 82, h: 19 }],
    // Like the folder, but the back sheet runs the full width.
    panels: [{ x: 0, y: -142, w: 420, h: 100, r: 1, depth: 6, shaded: true }],
  },
] as const satisfies readonly Shape[]

export type ShapeId = (typeof SHAPES)[number]['id']
export const getShape = (id: ShapeId): Shape => SHAPES.find((s) => s.id === id) ?? SHAPES[0]

/** Replace each corner with a tangent arc, as short straight segments. */
function roundCorners(points: Pt[], radius: number): Pt[] {
  return points.flatMap((p, i) => {
    const a = points[(i + points.length - 1) % points.length]
    const b = points[(i + 1) % points.length]
    const unit = (q: Pt): Pt => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1])
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]
    }
    const u = unit(a), v = unit(b)
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / 2
    const bis: Pt = [u[0] + v[0], u[1] + v[1]]
    const l = Math.hypot(...bis)
    const c: Pt = [p[0] + (bis[0] / l) * (radius / Math.sin(half)), p[1] + (bis[1] / l) * (radius / Math.sin(half))]
    const t = radius / Math.tan(half)
    const from = Math.atan2(p[1] + u[1] * t - c[1], p[0] + u[0] * t - c[0])
    let sweep = Math.atan2(p[1] + v[1] * t - c[1], p[0] + v[0] * t - c[0]) - from
    sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep))
    return Array.from({ length: 25 }, (_, k): Pt => [c[0] + radius * Math.cos(from + (sweep * k) / 24), c[1] + radius * Math.sin(from + (sweep * k) / 24)])
  })
}

export const FIELD_SIZE = 384
/** Signed distance to the outline (negative inside), sampled over the square, bottom row first with y up. */
export function outlineField(shape: Shape): Float32Array {
  const poly = roundCorners(shape.points, shape.radius)
  const out = new Float32Array(FIELD_SIZE * FIELD_SIZE)
  for (let j = 0; j < FIELD_SIZE; j++) for (let i = 0; i < FIELD_SIZE; i++) {
    const x = ((i + 0.5) / FIELD_SIZE - 0.5) * 480
    const y = -((j + 0.5) / FIELD_SIZE - 0.5) * 480
    let best = Infinity, inside = false
    for (let k = 0, n = poly.length - 1; k < poly.length; n = k++) {
      const [ax, ay] = poly[n], [bx, by] = poly[k]
      const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)))
      best = Math.min(best, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
      if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) inside = !inside
    }
    out[j * FIELD_SIZE + i] = Math.sqrt(best) * (inside ? -1 : 1)
  }
  return out
}
