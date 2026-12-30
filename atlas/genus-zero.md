---
layout: atlas
title: Genus zero, many boundary curves
permalink: /atlas/genus-zero/
atlas_key: genus_zero
refs: [CO26, KOO21, FS16, GL21, KS24, CG26, KM24]
scope: "Free boundary minimal surfaces of genus zero in the unit ball, by the number of boundary curves."
hero_caption: "A free boundary minimal surface of genus zero with eleven boundary curves, computed here (configuration 4)."
atlas_levels: true
atlas_tables: [main, genus_zero_zoo]
atlas_caption: "Eleven boundary curves: the eight surfaces of the zoo [CO26] and twenty-nine further configurations computed here"
atlas_note: "Length is the total length of the boundary curves; the area is half of it. For the rows from [CO26], length is their σ̄₁ = σ₁L, and symmetry, index and names are theirs, copied from the catalogue of their data repository (CC BY 4.0) as it stood on 22 December 2026. The index is the Morse index of the surface as a critical point of σ₁L: 0 is a local maximum. For the rows computed here: values are at level 0 and pending; the method is not published and nothing is sealed; the symmetry order is the order of the symmetry group found by a numerical test; the index was computed for seventeen configurations and is left blank otherwise; σ₁ = 1 is computed, by checking that the torque body is convex (see the card below), for the configurations that have a 3D view. Four configurations (11 to 14) have no 3D view yet. Some configurations computed here may be the same surface: pairs with equal length to seven digits have not been compared. No row computed here has been checked by anyone else."
atlas_columns:
  - [name, "name"]
  - [length, "boundary length"]
  - [symmetry, "symmetry"]
  - [index, "index"]
  - [sigma1, "σ₁"]
  - [view, "3D view"]
  - [status, "status"]
  - [level, "level"]
  - [source, "source"]
genus_zero_zoo:
  caption: "The spectral zoo of Chen and Osting [CO26]: 268 surfaces with 2 to 2252 boundary curves"
  note: "Copied from the catalogue of the data repository of [CO26] (braxtonosting/genus0-fbms-zoo, CC BY 4.0) as it stood on 22 December 2026: names, symmetry, σ̄₁ = σ₁L (the boundary length) and Morse index are theirs; the index is blank where they give none. Each row opens the surface in their viewer. Nothing in this table was computed here."
  columns:
    - [name, "name"]
    - [b, "boundary curves"]
    - [length, "boundary length"]
    - [symmetry, "symmetry"]
    - [index, "index"]
    - [family, "family"]
    - [status, "status"]
    - [source, "source"]
---

A free boundary minimal surface of genus zero in the unit ball with b boundary curves is a sphere with b holes, meeting the unit sphere at a right angle along each boundary curve. Its coordinates are Steklov eigenfunctions with eigenvalue 1, and when the surface is embedded this is the first eigenvalue [[CG26]](#ref-CG26). So each such surface is a critical point of the length-normalised first Steklov eigenvalue σ₁L, and its boundary length is the critical value [[FS16]](#ref-FS16).

**The zoo.** Chen and Osting computed 268 such critical points, with 2 to 2252 boundary curves, each with a numerical certificate, and published them with their data [[CO26]](#ref-CO26); earlier maximisers are in [[KOO21]](#ref-KOO21). The second table below lists their catalogue, and each row opens their viewer. As the number of boundary curves grows, the largest value of σ₁L tends to 8π and the maximisers tend to the whole sphere [[GL21]](#ref-GL21), [[KS24]](#ref-KS24).

**Eleven boundary curves.** The first table lists the eight surfaces of the zoo with eleven boundary curves together with twenty-nine further configurations computed here, none of which is in their catalogue: the nearest pair differs in length by 3.5·10⁻⁵ and in symmetry. These are pending: computed at level 0, not proved, not sealed, and not checked by anyone else. [A model of the surfaces with eleven boundary curves](/atlas/genus-zero/b11/).

Related on the Atlas: the case of two boundary curves is the critical catenoid, on [Minimal annuli](/atlas/minimal-annuli/); where the boundary curves sit is close to the questions on [Energies on the sphere](/atlas/energies/) and [Tammes and critical configurations](/atlas/tammes/).
