# Contributing to Walleye

Walleye is small on purpose. This page says how to use it, extend it, and
keep it that way.

## Conventions

- **One fact, one place.** [design.md](design.md) is the contract. If code and
  design disagree, change design.md first, then the code. Other documents
  point to it rather than copy it.
- **The scene format is versioned.** A scene has `"version": 1`. A change that
  breaks old scenes needs a new version and a note in
  [scene-format.md](scene-format.md).
- **No dependencies.** No libraries, no build step, no third-party hosts,
  no fonts or scripts loaded from elsewhere (the viewer carries its own copy of three.js). Command-line tools are Python 3;
  numpy is allowed for the example scripts, and opencv for photographs.
- **Accessibility checklist** for every page and example:
  - a skip link and a visible focus ring;
  - everything works from the keyboard;
  - alt text for every scene;
  - `prefers-reduced-motion` and `prefers-contrast` honoured;
  - text contrast at least 4.5:1, controls at least 3:1;
  - the page works at 360 px wide with no horizontal scroll;
  - anaglyph or wiggle is available alongside free-viewing.
- **Credits and licences.** Every image and every example names its maker,
  its source and its licence. No image is added without a clear licence.
- **Reconstructions are labelled.** A figure redrawn from a published source
  says so, and cites the source. A public-domain image gives its catalogue
  record.
- **Plain voice.** Pages are published under the owner's name. Short
  sentences, no marketing words.

## Proposing an example

The steps are in the README ("Adding an example"). What makes a good one:

- One clear subject that fills the frame, with a front, a middle and a back. It must read at 230 px wide.
- Few, thick curves or a shaded surface with a light grid; colour to tell two or three parts apart.
- A `note` that says what it is and a `look` line that names something only depth shows.
- Alt text, a credit, two or three named views, and a slider only where movement explains the shape.
- Facts computed and asserted in the script, and a source you have opened.

## Smoke tests

The smoke tests are in `walleye/tests/`. Each is a plain Node script with no
test framework. From the site root, run one with:

```
node walleye/tests/<file>.js
```

A test prints what it checked and exits with a non-zero status on failure.
Run all of them before you send a change. Some tests may need a browser; the
file says so at the top.

## Running it locally

From the site root: `python3 -m http.server`, then open
`http://localhost:8000/walleye/`.
