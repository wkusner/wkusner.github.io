# Walleye on the site: summary

Walleye is a small stereo toolkit at `/walleye/`. It has no dependencies and
does not load anything from third-party hosts.

| page | URL | what it is |
|---|---|---|
| Home | `/walleye/` | A pair to try straight away, a few examples, and how to look. |
| Viewer | `/walleye/view.html` | The one viewer: parallel, cross-eyed, red-cyan, wiggle or one picture. Opens every item; takes `?catalog=...` or `?scene=...`. |
| Library demo | `/walleye/viewer/` | One embedded view from `lib/walleye.js`, in mono, parallel, cross-eyed, anaglyph or wiggle: how the library looks inside another page. |
| Library | `/walleye/examples/` | 160 items in 13 groups; every card is a small stereo pair. |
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

## Library

Listed in `catalog.json`, which `tools/build_library.py` writes.

## For the owner to check

- Licence: MIT for code, CC BY 4.0 for writing and examples (Woden, 2026-12-02).
- The how-to history gives dates only for events the author was sure of.
  Check them against the sources listed on the page before wide sharing.
