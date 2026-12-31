import { createRoot } from 'react-dom/client'
import { App } from './App'
import { DEFAULTS, Mascot, SHAPES, type Bezel, type Density, type Glare, type Pattern, type Expression, type EyeStyle, type ShapeId } from './mascot'

// `?still=octagon&color=51514F` shows a single motionless mascot: what the export and comparison scripts photograph.
const q = new URLSearchParams(location.search)
const flag = (name: 'light' | 'unlit') => (q.has(name) ? q.get(name) !== '0' : DEFAULTS[name])
const hex = (name: string) => (q.has(name) ? `#${q.get(name)}` : undefined)
const still = SHAPES.find((s) => s.id === q.get('still'))
createRoot(document.getElementById('root')!).render(
  still ? (
    <div style={{ width: '100vw' }}>
      <Mascot still unlit={flag('unlit')} pattern={(q.get('pattern') ?? DEFAULTS.pattern) as Pattern} density={(q.get('density') ?? DEFAULTS.density) as Density} light={flag('light')} bezel={(q.get('bezel') ?? DEFAULTS.bezel) as Bezel} glare={(q.get('glare') ?? DEFAULTS.glare) as Glare} glow={hex('glow') ?? DEFAULTS.glow} eyes={(q.get('eyes') ?? DEFAULTS.eyes) as EyeStyle} shape={still.id as ShapeId} color={hex('color') ?? DEFAULTS.color} expression={(q.get('expression') ?? 'neutral') as Expression} />
      <style>{'html,body{margin:0;overflow:hidden;background:transparent!important}'}</style>
    </div>
  ) : <App />,
)
