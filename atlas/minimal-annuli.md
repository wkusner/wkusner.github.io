---
layout: atlas
title: Minimal annuli
permalink: /atlas/minimal-annuli/
atlas_key: annuli
atlas_levels: true
scope: "Free boundary minimal annuli in the unit ball, starting from the critical catenoid."
hero_caption: "The critical catenoid in the unit ball."
atlas_caption: "Closed free boundary minimal annuli in the unit ball: the critical catenoid, its covers, the annuli of TR-2026-1 (inner band, outer band, genus two), and seventeen further closures computed here"
atlas_note: "rot = m/n: one θ-period of the strip is a rotation by 2π·rot about the vertical axis through the centre of the sphere, so the strip closes into an annulus after exactly n periods [TR-2026-1, Lemma 13; genus two: Prop. 43]. For rows from TR-2026-1, area (= half the edge length), Steklov count (eigenvalues below 1, counting 0), tested symmetry order and boundary self-crossings are from its Table 3 and, for genus two, its §6 (self-crossings not given there). All are computed, except the covers' Steklov count, which is proved. Seventeen rows are closures that TR-2026-1 names but does not tabulate: five of the outer band (row 3 and §1) and twelve on the genus-two branch (§6). Their values were computed here with the report's code (level 0); their truncated Krawczyk tests are sealed (S-2026-14 and S-2026-13). The eleven outer rows of Table 3 also have a sealed truncated test (S-2026-14). The genus-one parameters were re-solved for this page and agree with Table 3 (r₁ to 2·10⁻⁹). Only the critical catenoid is embedded: an embedded free boundary minimal annulus is the critical catenoid [CG26, PZ26, Sou26], and so is an immersed one with embedded boundary curves [Sou26]. The families are defined on the card 'The families' below."
atlas_chart:
  x: rot_dec
  y: area
  label: id
  title: id
  title_prefix: ""
  xlabel: "rot"
  ylabel: "area"
  alt: "area against rotation number for the closed annuli"
  caption: "Area against rot. Inner band (Fernández–Hauswirth–Mira): rot between 1/2 and 1/ν ≈ 0.6662 on the computed branch. Outer band: rot > 1 on the computed branch (rot → ∞ at the soliton end, proved). Critical catenoid and covers: rot = 1. Genus two: 1.60 < rot < 1.65 for the listed closures. Seventeen points are closures computed here that TR-2026-1 names but does not tabulate. Click a point to open its entry."
atlas_columns:
  - [id, "id"]
  - [family, "family"]
  - [rot, "rot"]
  - [periods, "n"]
  - [area, "area"]
  - [steklov_index, "Steklov index"]
  - [symmetry, "symmetry"]
  - [self_crossings, "edge self-crossings"]
  - [embedded, "embedded"]
  - [status, "status"]
  - [source, "source"]
refs: [TC24, BHR26]
atlas_tables: [main, strips, pending_annuli]
pending_annuli:
  caption: "Pending: results not yet in a report or sealed, mostly computed at level 0 (2, 3, 16 and 17 December 2026)"
  note: "Shown before any write-up: they may change or be withdrawn, and none of them is cited from TR-2026-1. At the catenoid end, the shift −2 arctan(1/κ*)/μ = −1.2606 of the catenoid soliton splits into a θ-shift and a rotation; the extrapolated θ-shift, about −1.166, is not yet accounted for. The rows added on 3 December are from internal reviews and are unrefereed; a status of report means argued in a note, not proved."
  columns:
    - [id, "id"]
    - [what, "what it is"]
    - [status, "status"]
    - [level, "level"]
    - [how, "how known"]
strips:
  caption: "Strips and exterior surfaces of TR-2026-1 that are not annuli in the ball (Table 1, rows 2, 9, 10 and 11)"
  note: "Each has its free boundary on one unit sphere, and none is an annulus in the ball: the strips do not close up, or leave the ball near their poles, and the exterior duals are closed but lie outside the closed ball, with planar ends. The soliton strip is the limit of the outer band as rot → ∞ [TR-2026-1, Theorem 17]. Every member of the multi-soliton family is covered by Theorem 25. The exterior duals have the parameters of the inner-band annuli with the same rot, from the (N6) table. All values are from TR-2026-1. Each entry has a 3D view computed here in double precision (level 0) from the report's formulas, with the surface cut off where it runs to infinity. Rows 10 and 11 are as corrected in TR-2026-1v2 (1 December 2026): the end point of row 10 is periodic in θ, and the mixed ν-train is not."
  columns:
    - [id, "id"]
    - [kind, "what it is"]
    - [closed, "closed"]
    - [ends, "ends"]
    - [poles, "poles"]
    - [in_ball, "in the ball"]
    - [status, "status"]
    - [level, "level"]
    - [how, "how known"]
    - [source, "source"]
---

The annuli of spectral genus at most one are classified in a proof tree, with a proof card for every step: [Free boundary minimal annuli of spectral genus at most one](/atlas/minimal-annuli/genus-one/).

Pending, computed and not proved: the genus-two annulus G2 18/11 lies in a one-parameter family of closed free boundary minimal annuli with the same rot and area. [An adjustable model of the family](/atlas/minimal-annuli/genus-two-family/).

Pending: closed minimal Möbius bands of spectral genus one whose single edge is a curve of constant curvature and an asymptotic line, one for each twist m/q with m and q odd and 1 < m/q < 2. That the bands exist on the whole strip between the pole lines has a written proof, read by a blind AI referee and by no person; the edge is computed. They are not free boundary: there is no free boundary minimal Möbius band in the ball [[TC24]](#ref-TC24). [A model of ten bands](/atlas/minimal-annuli/moebius-bands/).

The Möbius bands, and the strips whose ends are flat, are also listed under [minimal surfaces with planar ends](/atlas/planar-ends/), with an [adjustable model of minimal projective planes with planar ends](/atlas/planar-ends/projective-planes/).
