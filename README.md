# Mascots

<img src="exports/signature.png" width="320" alt="Dark grey folder with a black screen and two white bar eyes">

Six animated 3D robot heads, drawn by one WebGL2 shader. No 3D library and no image files.

    npm install
    npm run dev                            # workshop: pick shape, colours, expression; copy the code
    npm run export                         # transparent 1024px PNGs in exports/
    npm run export -- 2048 F06543 orange   # size, casing colour, folder

## Use it in another React app

Copy `src/mascot/` across; it only needs React. With nothing set you get the signature look; `defaults.ts` holds it.

```tsx
import { Mascot } from './mascot'

<Mascot expression="happy" size={240} label="Happy robot" />
```

| Prop | Values |
| --- | --- |
| `shape` | `octagon` `wide-hexagon` `trapezoid` `cassette` `folder` (default) `full-header` |
| `holes` | screw holes in the casing (default `true`); `folder` and `full-header` have none |
| `light` | the glowing status light (default `false`) |
| `bezel` | around the screen: `recess` `slim` `pillow` `scoop` `contrast` `gasket` (default) |
| `glare` | what the glass reflects: `none` `strip` `rim` (default) `soft` `sweep` `arc` `window` `studio` `ring` |
| `unlit` | LEDs that are off show faintly in the black (default `true`) |
| `pattern` | LED shape: `classic` `square` `diamond` `dash` `hex` `plus` `stripe` (default) `tube` `vhs` |
| `density` | LED spacing: `fine` (default) `normal` `chunky` |
| `eyes` | `soft` `bar` (default) `round` `square` `wide` `dots` `single` |
| `color`, `glow` | hex colour of the casing (default `#33363B`) and of the eyes (default `#FFFFFF`); `glow` also takes a pair, `['#FFC23D', '#FF4F8B']`, to blend from top to bottom |
| `expression` | `neutral` `happy` `curious` `surprised` `focused` `sad` `sleepy` `thinking` `working` `off` |
| `size` | CSS pixels; fills its parent when left out |
| `interactive` | follows the pointer, can be dragged, winks when clicked (default `true`) |
| `still` | one motionless neutral-gaze pose |

Animation pauses off screen and is replaced by a still pose when the system asks for reduced motion.

## Where things are

- `shapes.ts`: corner points, holes, screen and LED positions. Add an entry here to make a new shape.
- `brain.ts`: expressions, blinking, gaze, springs.
- `shader.ts`: geometry and materials.
- `renderer.ts`: one shared WebGL context, copied into each mascot's canvas.
