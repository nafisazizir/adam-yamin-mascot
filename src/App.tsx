import { useState } from 'react'
import './app.css'
import { BEZELS, DEFAULTS, DENSITIES, EXPRESSIONS, GLARES, EYES, Mascot, PATTERNS, SHAPES, type Bezel, type Density, type Glare, type Glow, type Pattern, type Expression, type EyeStyle, type ShapeId } from './mascot'

const COLORS = [
  ['Pure black', '#000000'], ['Luxury black', '#0A0A0B'], ['Matte black', '#131315'], ['Charcoal', '#242528'], ['Gunmetal', '#33363B'],
  ['Orange', '#F06543'], ['Yellow', '#E8CC5A'], ['Green', '#6DB86F'], ['Forest', '#37695A'], ['Sky', '#76C5DA'], ['Blue', '#2F6BFA'],
  ['Lavender', '#8F8FE3'], ['Pink', '#D477DB'], ['Berry', '#B32372'], ['Brown', '#A05A3C'], ['Grey', '#A0A09D'], ['Graphite', '#51514F'],
] as const
const GLOWS = [['White', '#FFFFFF'], ['Silver', '#AEB2B8'], ['Ice', '#4FC3FF'], ['Mint', '#4DFFB0'], ['Amber', '#FFB03A'], ['Rose', '#FF6FA0'], ['Violet', '#A98BFF']] as const
/** Ready-made looks: folder, gasket and stripe throughout. */
const LOOKS: { name: string; color: string; glow: Glow; glare: Glare; eyes: EyeStyle; light: boolean; expression: Expression; density?: Density }[] = [
  { name: 'Signature', color: '#33363B', glow: '#FFFFFF', glare: 'rim', eyes: 'bar', light: false, expression: 'neutral', density: 'fine' },
  { name: 'Matte black', color: '#131315', glow: '#FFFFFF', glare: 'rim', eyes: 'soft', light: true, expression: 'neutral' },
  { name: 'Pure black', color: '#000000', glow: '#FFFFFF', glare: 'none', eyes: 'soft', light: false, expression: 'neutral' },
  { name: 'Luxury', color: '#0A0A0B', glow: '#FFFFFF', glare: 'soft', eyes: 'dots', light: false, expression: 'neutral' },
  { name: 'Gunmetal', color: '#33363B', glow: '#FFFFFF', glare: 'studio', eyes: 'soft', light: true, expression: 'neutral' },
  { name: 'Vigilante', color: '#0A0A0B', glow: '#FFFFFF', glare: 'rim', eyes: 'wide', light: false, expression: 'focused' },
  { name: 'Terminal', color: '#000000', glow: '#FFFFFF', glare: 'rim', eyes: 'bar', light: false, expression: 'neutral' },
  { name: 'Stealth', color: '#131315', glow: '#AEB2B8', glare: 'none', eyes: 'soft', light: false, expression: 'neutral' },
  { name: 'Graphite', color: '#242528', glow: '#FFFFFF', glare: 'arc', eyes: 'round', light: true, expression: 'neutral' },
]

export function App() {
  const [shape, setShape] = useState<ShapeId>(DEFAULTS.shape)
  const [color, setColor] = useState<string>(DEFAULTS.color)
  const [glow, setGlow] = useState<Glow>(DEFAULTS.glow)
  const [expression, setExpression] = useState<Expression>('neutral')
  const [holes, setHoles] = useState(DEFAULTS.holes)
  const [light, setLight] = useState(DEFAULTS.light)
  const [eyes, setEyes] = useState<EyeStyle>(DEFAULTS.eyes)
  const [bezel, setBezel] = useState<Bezel>(DEFAULTS.bezel)
  const [glare, setGlare] = useState<Glare>(DEFAULTS.glare)
  const [pattern, setPattern] = useState<Pattern>(DEFAULTS.pattern)
  const [density, setDensity] = useState<Density>(DEFAULTS.density)
  const [unlit, setUnlit] = useState(DEFAULTS.unlit)
  const [copied, setCopied] = useState(false)
  const drilled = SHAPES.find((s) => s.id === shape)!.holes.length > 0
  // Only what differs from the defaults needs writing out.
  const chosen = { shape, light, bezel, glare, unlit, pattern, density, eyes, color, glow, ...(drilled && { holes }) }
  const props = Object.entries(chosen).filter(([k, v]) => v !== DEFAULTS[k as keyof typeof DEFAULTS]).map(([k, v]) => (typeof v === 'string' ? ` ${k}="${v}"` : v === true ? ` ${k}` : ` ${k}={${JSON.stringify(v)}}`))
  const code = `<Mascot${props.join('')}${expression === 'neutral' ? '' : ` expression="${expression}"`} />`

  const copy = async () => {
    try { await navigator.clipboard.writeText(code) } catch { return }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const swatches = (legend: string, list: readonly (readonly [string, string])[], value: Glow, pick: (value: string) => void) => (
    <fieldset>
      <legend>{legend}</legend>
      <div className="swatches">
        {list.map(([name, hex]) => (
          <button key={name} type="button" title={name} aria-label={name} aria-pressed={value === hex} style={{ background: hex }} onClick={() => pick(hex)} />
        ))}
        <label title="Custom colour"><input type="color" aria-label={`Custom ${legend.toLowerCase()}`} value={typeof value === 'string' ? value : value[0]} onChange={(e) => pick(e.target.value.toUpperCase())} /></label>
      </div>
    </fieldset>
  )

  return (
    <main>
      <section className="stage">
        <Mascot shape={shape} pattern={pattern} density={density} bezel={bezel} glare={glare} unlit={unlit} eyes={eyes} holes={holes} light={light} color={color} glow={glow} expression={expression} label={`${shape} mascot, ${expression}`} />
        <p>Drag to spin it. Click for a wink.</p>
      </section>
      <section className="controls">
        <h1>Mascot workshop</h1>
        <fieldset>
          <legend>Looks</legend>
          <div className="bezels looks">
            {LOOKS.map((l) => (
              <button key={l.name} type="button" aria-label={`${l.name} look`} aria-pressed={shape === 'folder' && bezel === 'gasket' && pattern === 'stripe' && color === l.color && String(glow) === String(l.glow) && glare === l.glare && eyes === l.eyes && light === l.light && density === (l.density ?? 'normal')}
                onClick={() => { setShape('folder'); setBezel('gasket'); setPattern('stripe'); setDensity(l.density ?? 'normal'); setColor(l.color); setGlow(l.glow); setGlare(l.glare); setEyes(l.eyes); setLight(l.light); setExpression(l.expression) }}>
                <span><Mascot still shape="folder" bezel="gasket" pattern="stripe" density={l.density ?? 'normal'} color={l.color} glow={l.glow} glare={l.glare} eyes={l.eyes} light={l.light} expression={l.expression} /></span>
                {l.name}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Shape</legend>
          <div className="shapes">
            {SHAPES.map((s) => (
              <button key={s.id} type="button" aria-label={s.name} title={s.name} aria-pressed={shape === s.id} onClick={() => setShape(s.id)}>
                <Mascot shape={s.id} pattern={pattern} density={density} bezel={bezel} glare={glare} unlit={unlit} eyes={eyes} holes={holes} light={light} color={color} glow={glow} interactive={false} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Bezel</legend>
          <div className="bezels">
            {BEZELS.map((id) => (
              <button key={id} type="button" aria-pressed={bezel === id} onClick={() => setBezel(id)}>
                <span><Mascot still shape={shape} bezel={id} glare={glare} unlit={unlit} pattern={pattern} density={density} eyes={eyes} holes={holes} light={light} color={color} glow={glow} /></span>
                {id}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Glass reflection</legend>
          <div className="bezels">
            {GLARES.map((id) => (
              <button key={id} type="button" aria-label={`${id} reflection`} aria-pressed={glare === id} onClick={() => setGlare(id)}>
                <span><Mascot still shape={shape} bezel={bezel} glare={id} unlit={unlit} pattern={pattern} density={density} eyes={eyes} holes={holes} light={light} color={color} glow={glow} /></span>
                {id}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>LED shape</legend>
          <div className="chips">
            {PATTERNS.map((id) => <button key={id} type="button" aria-pressed={pattern === id} onClick={() => setPattern(id)}>{id}</button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>LED density</legend>
          <div className="chips">
            {(Object.keys(DENSITIES) as Density[]).map((id) => <button key={id} type="button" aria-pressed={density === id} onClick={() => setDensity(id)}>{id}</button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>Eyes</legend>
          <div className="eyes">
            {(Object.keys(EYES) as EyeStyle[]).map((id) => {
              const { name, w, h, x, r, second } = EYES[id]
              return (
                <button key={id} type="button" aria-pressed={eyes === id} onClick={() => setEyes(id)}>
                  <svg viewBox="-110 -62 220 124" aria-hidden="true">
                    {(second ? [-x, x] : [0]).map((cx) => <rect key={cx} x={cx - w / 2} y={-h / 2} width={w} height={h} rx={r} fill={typeof glow === 'string' ? glow : glow[0]} />)}
                  </svg>
                  {name}
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="pair">
          <fieldset>
            <legend>Status light</legend>
            <div className="chips">
              <button type="button" aria-pressed={light} onClick={() => setLight(true)}>Show</button>
              <button type="button" aria-pressed={!light} onClick={() => setLight(false)}>Hide</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Unlit LEDs</legend>
            <div className="chips">
              <button type="button" aria-pressed={unlit} onClick={() => setUnlit(true)}>Show</button>
              <button type="button" aria-pressed={!unlit} onClick={() => setUnlit(false)}>Hide</button>
            </div>
          </fieldset>
          {drilled && (
            <fieldset>
              <legend>Screw holes</legend>
              <div className="chips">
                <button type="button" aria-pressed={holes} onClick={() => setHoles(true)}>Show</button>
                <button type="button" aria-pressed={!holes} onClick={() => setHoles(false)}>Hide</button>
              </div>
            </fieldset>
          )}
        </div>
        {swatches('Casing', COLORS, color, setColor)}
        {swatches('Eye colour', GLOWS, glow, setGlow)}
        <fieldset>
          <legend>Expression</legend>
          <div className="chips">
            {EXPRESSIONS.map((e) => <button key={e} type="button" aria-pressed={expression === e} onClick={() => setExpression(e)}>{e}</button>)}
          </div>
        </fieldset>
        <div className="code"><code>{code}</code><button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button></div>
      </section>
    </main>
  )
}
