import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Mascot, SHAPES, type Bezel, type Density, type Glare, type Glow, type Pattern, type Expression, type EyeStyle, type ShapeId } from './mascot'

// `?still=octagon&color=51514F` shows a single motionless mascot: what the export and comparison scripts photograph.
const q = new URLSearchParams(location.search)
const still = SHAPES.find((s) => s.id === q.get('still'))
createRoot(document.getElementById('root')!).render(
  still ? (
    <div style={{ width: '100vw' }}>
      <Mascot still unlit={q.get('unlit') !== '0'} pattern={(q.get('pattern') ?? 'classic') as Pattern} density={(q.get('density') ?? 'normal') as Density} light={q.get('light') !== '0'} bezel={(q.get('bezel') ?? 'recess') as Bezel} glare={(q.get('glare') ?? 'strip') as Glare} glow={(q.get('glow') ?? '4FC3FF').split('-').map((c) => `#${c}`).concat(`#${(q.get('glow') ?? '4FC3FF').split('-').at(-1)}`).slice(0, 2) as unknown as Glow} eyes={(q.get('eyes') ?? 'soft') as EyeStyle} shape={still.id as ShapeId} color={`#${q.get('color') ?? '51514F'}`} expression={(q.get('expression') ?? 'neutral') as Expression} />
      <style>{'html,body{margin:0;overflow:hidden;background:transparent!important}'}</style>
    </div>
  ) : <App />,
)
