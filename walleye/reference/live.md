# Demos, tools and games

An item of the catalog with `"kind": "live"` and a `src` such as `live/four.js` is a module that draws its scene as it goes. The viewer does the looking (two pictures, turning, zoom, modes, full screen); the module holds the state and says what to draw.

```js
import { plain, h } from './kit.js';
export default host => {
  let size = 1;
  return {
    view: { yaw: 30, pitch: 20 },
    knobs: [{ label: 'Size', min: 0.2, max: 1, step: 0.01, play: true, get: () => size, set: v => (size = v) }],
    line: () => `Size ${size.toFixed(2)}`,
    scene: () => plain([{ at: [0, 0, 0], radius: 60 * size, color: 'accent' }], [], [], 1),
    panel(el) { el.append(h('p', {}, 'Words for the panel at the side.')); },
  };
};
```

## What the module gives

| name | what it is |
|---|---|
| `scene()` | a scene, as in [scene-format.md](scene-format.md). Give it `bounds: { center, radius }`, so that the frame does not jump as the shape changes. |
| `photo()` | instead of `scene`: `{ L, R, shift, dy, aspect }`, where L and R are `{ im, x, y, w, h }` and `im` is a canvas or an image |
| `view`, `views`, `distance`, `baseline`, `alt` | as in a scene |
| `knobs` | up to two sliders, drawn under both pictures: `{ label, min, max, step, unit, get, set, text, play, seconds, loop }`. The first with `play` gets a play button. `seconds` (once through) may be a function. `hide()` returns true while a slider has nothing to do; keep the number of sliders shown the same, so that the pictures stay where they are. `loop` is `'wrap'` (round and round) or `'once'`; otherwise it goes to and fro. |
| `line()` | the caption, drawn under both pictures. Keep it under 90 letters. |
| `step(d)`, `count()` | the arrows beside the caption: d is -1 or 1; `count` gives `[at, of]` and turns an arrow off at the ends |
| `buttons()` | words for those two buttons instead of arrows, such as `['No', 'Yes']`; `null` hides one |
| `panel(el)` | fills the panel at the side; called again after `host.panel()` |
| `press(ray, pointer)` | a click or tap; return true if it was used, or the controls open |
| `hover(ray)` | the mouse moves; return true to draw again |
| `grab(ray)`, `drag(ray)`, `drop(moved)` | return true from `grab` to take the drag away from turning, or `'only'` to take the tap too |
| `key(k)` | return true if the key was used |
| `save()`, `load(state)` | what goes into a copied link, as a small object, and back. Expect anything in `load`. |
| `ready` | a promise to wait for before the first picture, when something has to be loaded |
| `enter()`, `pause()`, `leave()` | the item is shown; something else is on top; the item is left. Undo listeners and timers in `leave`. |

`ray` is `{ o, d, back, right, up, u, v, eye }`: the line of sight through the pointer in the units of the scene, from the eye whose picture the pointer is in, and the directions of the view. For a `photo` only `u` and `v` (0 to 1 across the picture) and `eye`.

## What it gets

`host.refresh()` draw again (once a frame, however often it is called) · `panel()` fill the panel again · `steps()` renew the caption · `say(text)` a short message in both pictures · `ease(view)` turn there smoothly · `play(on)`, `spin(on)` · `view()`, `mode()`, `size()` (of a picture, in px), `mm()` (px in a millimetre) · `colour(name)` a scene color as it is now · `still()` whether the reader asked for less motion · `open(item)` show a file of the reader's own as an item for this visit.

`live/kit.js` has vectors, circles, boxes, rods, arrows, cutting of solids, hits on balls and planes, and `h()` for the panel. In a mesh, `flat: true` leaves out light, shade and haze.

## Rules

- What is needed while looking goes into or right under both pictures, never only into the panel. Reading elsewhere makes the eyes let go.
- Claims are worked out by the module, or checked in `tests/live.js`, not typed in.
- A finger covers what it points at: aim with the first tap, act with the second.
- Nothing typed is run as code, and no file leaves the device.
