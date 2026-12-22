---
layout: atlas
title: Minimal surfaces with planar ends
permalink: /atlas/planar-ends/
atlas_key: planar_ends
refs: [Bry84, Kus87, Cos93, KS96, Sha05, BT14, Hel20, HKM24]
scope: "Complete minimal surfaces in ℝ³ whose ends are all embedded and flat, by the surface and the number of ends."
hero_caption: "The inversion of a minimal projective plane with six planar ends: a closed one-sided surface with six sheets through one point."
atlas_levels: true
atlas_tables: [main]
atlas_caption: "Which numbers of ends occur: the literature, and the projective planes computed here"
atlas_note: "Energy is the bending energy ∫H² of the closed surface obtained by inversion, 4π times the number of ends [Bry84]. The cited rows were taken from summaries of the papers named and have not yet been checked against the papers themselves; for [Cos93] and [Sha05] only the abstract was used. [Bry84] and [Kus87] are given as the other papers cite them. I know of no minimal torus with an odd number of planar ends, but I have not searched the reviewing databases. The rows marked pending and conjecture were computed here in December 2026 and are not written up."
atlas_columns:
  - [id, "id"]
  - [surface, "surface"]
  - [ends, "ends"]
  - [exists, "exists"]
  - [energy, "energy"]
  - [what, "what is known"]
  - [status, "status"]
  - [level, "level"]
  - [source, "source"]
---

A complete minimal surface with finite total curvature whose ends are all embedded and flat is a sum of planes:

$$X(z)=\operatorname{Re}\sum_k \frac{V_k}{z-p_k},$$

one null vector V<sub>k</sub> and one point p<sub>k</sub> of the underlying closed surface for each end, here written on the sphere. Inverted in a sphere, each flat end closes up to a smooth disk through the center, so the surface becomes a closed surface with as many sheets through one point as there were ends, and it is a critical point of the bending energy ∫H² with energy 4π for each end [Bry84]. The question in this category is which closed surfaces occur with which numbers of ends.

**What is claimed.** The rows marked cited are from the literature, with the source named in each row. The rows for projective planes with four, six, eight, ten and twelve ends are computed here and are pending: nothing about them is proved, and they may change or be withdrawn. Whether a minimal projective plane with an even number of embedded planar ends exists is stated as unknown in [HKM24]. [A model of seven projective planes](/atlas/planar-ends/projective-planes/) shows each surface, its inversion, and its ends as lines through a point.

**The ends as a set of lines.** On the sphere, a projective plane with n ends is a choice of n lines through the center for which a linear condition has a solution [KS96]. Computed here, not proved: the condition can be put as the vanishing of one real function R of the n lines. R was positive for every set of two or of four lines tried; for six lines it is negative only near the six diagonals of the icosahedron, where it has its least value, −176, and the surfaces with six ends are the sets of lines where it changes sign. At the vertices of the regular solids R takes integer values: −5 for the three diagonals of the octahedron, 28 for the four of the cube, −176 for the icosahedron, −34048 for the ten of the dodecahedron. The icosahedron is also the configuration of twelve points in [Tammes](/atlas/tammes/) and [Energies](/atlas/energies/).

**Symmetry.** An immersed projective plane has no half-turn symmetry, so its rotations have odd order, and a rotation of order q turns the surface by exactly one q-th of a turn about the point where the axis meets it. I have a proof, not yet checked by anyone else.

Related on the Atlas: the strips with planar ends among the [free boundary minimal surfaces](/atlas/minimal-annuli/), and the [minimal Möbius bands](/atlas/minimal-annuli/moebius-bands/), which led me to this question. They are listed in the table below and under free boundary minimal surfaces. A band of twist m/q can lie in a projective plane with the q-fold rotation only if m ≡ ±1 (mod q); among the ten bands these are the twists of Kusner's flowers.
