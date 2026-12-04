# Walleye on the site: summary

Walleye is a small stereo toolkit at `/walleye/`. It has no dependencies and
does not load anything from third-party hosts.

| page | URL | what it is |
|---|---|---|
| Landing | `/walleye/` | What Walleye is, four ways in, and a short "how to look" with a live example. |
| Viewer | `/walleye/view.html` | The one viewer: one item at a time with fused controls, parallel, cross-eyed or one picture. Opens every example; takes `?catalog=...` or `?scene=...`. |
| Library demo | `/walleye/viewer/` | One embedded view from `lib/walleye.js`, in mono, parallel, cross-eyed, anaglyph or wiggle: how the library looks inside another page. |
| Examples | `/walleye/examples/` | The gallery of examples, by category. |
| Setup | `/walleye/setup/` | Four steps: screen size (bank card), parallel or cross-eyed, a practice pair, and saving the settings in the browser. |
| How to | `/walleye/how-to/` | A guide to how depth works, free-viewing, photographing, aligning, rendering and drawing pairs, with a short history, a checklist and sources. |

Links to the Atlas (`/atlas/`) and the Wending House (`/palace/`) are in the
header of every page.

## Setup page

Measures the screen with a bank card, asks which viewing method the reader
uses and the eye separation (63 mm unless changed), offers a practice pair,
and saves the choice in the reader's browser (`walleye-settings`). Nothing is
sent anywhere.

## How-to page

Sections: how depth works; free-viewing; comfort; anaglyph, wiggle and no
stereo vision; stereo photographs; aligning and cropping; rendering; drawing
by hand; history; checklist; sources. Each section can be linked to directly
and the link lands with the section centred.

## Examples

39 examples, listed in `examples/manifest.json` and built by `tools/make_examples.py` (atlas entries by `tools/atlas_to_walleye.py`).

- **historical** (4): Frustum of a square pyramid (after Wheatstone, 1838); A cube in outline (after Wheatstone, 1838); Random-dot field with a hidden square (after Julesz); Public-domain stereographs: pairs to be added.
- **educational** (6): The five Platonic solids; A cube with its four space diagonals; Coordinate axes and the unit cube; A double helix (schematic); Simple, body-centred and face-centred cubic cells; The right-hand rule.
- **mathematics** (18): The catenoid; The helicoid; Enneper's surface; A torus; The trefoil knot as a tube; The (3,5) torus knot; Hopf fibres, stereographically projected; The Clifford torus, projected; A Klein bottle (figure-eight immersion); Steiner's Roman surface; Twelve points on a sphere (the Tammes problem, N=12); Tammes, N = 15; Tammes, N = 16; Tammes, N = 17; Critical catenoid, 2-fold cover; Critical catenoid, 3-fold cover; Critical catenoid, 4-fold cover; The critical catenoid.
- **science** (5): The Lorenz attractor; Methane, CH4; The sodium chloride lattice; Field lines of a magnetic dipole; Orbits of Mercury, Venus, Earth and Mars.
- **new** (2): A random walk in three dimensions; A fragment of the face-centred cubic packing.
- **seeds** (4): The tesseract (4D hypercube), seen from 4D; The 24-cell, projected; A tesseract at one angle of a 4D rotation; Geodesics in the Poincare ball.

## For the owner to check

- Licence: MIT for code, CC BY 4.0 for writing and examples (Woden, 2026-12-02).
- The how-to history gives dates only for events the author was sure of.
  Check them against the sources listed on the page before wide sharing.
