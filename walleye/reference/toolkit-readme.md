# Walleye

Some shapes are hard to understand from a flat picture. Walleye shows them as
stereo pairs. It is a small toolkit, written in plain JavaScript with no
dependencies: a viewer, a setup tool, a guide to making stereo images, and a
library of examples. This repository is the source. The website
wkusner.github.io serves a copy at `/walleye/`, made with
`tools/sync_to_site.py`, so the pages work there whether or not this
repository is public.

The contract for every part is [docs/design.md](docs/design.md).

## The parts

| part | URL | file |
|---|---|---|
| Landing page | `/walleye/` | `index.html` |
| Viewer | `/walleye/view.html` | `view.html` (the one viewer; `?catalog=` or `?scene=`) |
| Library demo | `/walleye/viewer/` | `viewer/index.html` (one embedded view, for page authors) |
| Examples | `/walleye/examples/` | `examples/index.html` |
| Setup | `/walleye/setup/` | `setup/index.html` |
| How to make stereo images | `/walleye/how-to/` | `how-to/index.html` |
| Library | `/walleye/lib/walleye.js`, `walleye.css` | `lib/` |

Viewing modes: mono, parallel, cross-eyed, anaglyph, wiggle.

## Quick start

Embed a scene in any page with one script tag and one `div`:

```html
<script src="/walleye/lib/walleye.js"></script>
<div data-walleye data-src="/walleye/examples/scenes/tammes-12.json"></div>
```

A scene can also be written inline, in a child `script` element of type
`application/json`.

To mount from JavaScript:

```js
const viewer = Walleye.mount(document.getElementById('stage'), '/walleye/examples/scenes/tammes-12.json', { mode: 'parallel' });
viewer.setMode('cross');
viewer.home();
```

The full API is in [docs/api.md](docs/api.md) and the scene format is in
[docs/scene-format.md](docs/scene-format.md).

## Folder structure

```
walleye/
  index.html            landing page
  viewer/index.html     the viewer
  setup/index.html      the setup tool
  how-to/index.html     how to make and view stereo images
  examples/index.html   the gallery
  examples/manifest.json  list of examples
  examples/scenes/*.json  one scene per example
  examples/pairs/       image pairs (side-by-side JPEG/PNG), if any
  lib/walleye.js        the library
  lib/walleye.css       shared style for every page
  tools/                command-line helpers (Python 3, standard library only)
  docs/                 design.md, scene-format.md, api.md, contributing.md
  README.md             this file
```

## Adding an example

Either:

1. Edit `tools/make_examples.py` to add the scene, then run
   `python3 walleye/tools/make_examples.py` from the site root. It writes the
   scene JSON and updates the manifest.

or:

1. Put a scene JSON file in `examples/scenes/`.
2. Add an entry to `examples/manifest.json`:
   `{id, title, category, scene, blurb, credit, tags, level, seed?}`.

Every example needs alt text and a credit. See
[docs/contributing.md](docs/contributing.md).

## Viewing it locally

The pages use root-relative URLs (`/walleye/...`), so serve the folder that
contains this checkout, and keep the checkout's folder named `walleye`:

```
git clone https://github.com/wkusner/walleye
cd ..   # the folder that contains walleye/
```

then, from there:

```
python3 -m http.server
```

then open `http://localhost:8000/walleye/`. The pages use root-relative URLs,
so they must be served from the site root. Opening the files directly from
disk will not work.

## Browser support

Any current browser with canvas 2D, `fetch`, and CSS custom properties.
Nothing is loaded from a third-party host.

## Accessibility

- A skip link, a visible focus ring, text in `rem`.
- Every control works from the keyboard; `?` in the viewer lists the keys.
- `prefers-reduced-motion` is honoured: animation is off and wiggle falls back
  to a manual left and right toggle.
- `prefers-contrast` is honoured; light and dark themes are provided.
- Every scene has alt text. A live region announces view changes at most once
  a second.
- Anaglyph and wiggle are offered for readers who cannot free-view.
- Deep links centre their target.

## Publishing to the website

```
python3 tools/sync_to_site.py ../wkusner.github.io
```

copies this repository into the site's `walleye/` folder (skipping test
screenshots) and writes `walleye/VENDORED.md` with the commit it came from.
Commit that folder in the site. Edit here, never in the site's copy.

The atlas examples are rebuilt from a site checkout with
`python3 tools/atlas_to_walleye.py --site ../wkusner.github.io`.

## Licence

Code (`lib/`, `tools/`, `tests/` and page scripts): MIT, in [LICENSE](LICENSE).
Writing, guide, docs and example scenes and thumbnails: CC BY 4.0, in
[LICENSE-CONTENT.md](LICENSE-CONTENT.md). Credit: "Walleye, by Woden Kusner".

## Roadmap (seeds)

These are ideas, not promises.

- **4D**: tesseract, 24-cell, rotations in four dimensions, the Hopf fibration.
- **Hyperbolic and spherical spaces.**
- **Photographs from public-domain stereograph collections**, each with its
  catalogue record.
- **Atlas integration**: every atlas entity opens in Walleye; the atlas viewer
  may later be replaced by Walleye.
- **The Wending House**: a room or object that links to Walleye.
