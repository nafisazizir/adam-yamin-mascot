import type { EyeStyle } from './brain'
import type { Bezel, Density, Glare, Glow, Pattern } from './renderer'
import type { ShapeId } from './shapes'

/** The signature look: what `<Mascot />` shows when nothing is set. */
export const DEFAULTS: {
  shape: ShapeId; holes: boolean; light: boolean; bezel: Bezel; glare: Glare; unlit: boolean
  pattern: Pattern; density: Density; eyes: EyeStyle; color: string; glow: Glow
} = {
  shape: 'folder', holes: true, light: false, bezel: 'gasket', glare: 'rim', unlit: true,
  pattern: 'stripe', density: 'fine', eyes: 'bar', color: '#33363B', glow: '#FFFFFF',
}
