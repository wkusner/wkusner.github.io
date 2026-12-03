---
layout: atlas
title: Spherical designs
permalink: /atlas/spherical-designs/
atlas_key: designs
refs: [HS96, HSD, DGS77, BRV13, Wom18]
scope: "N points on the sphere S² that average every polynomial of degree at most t exactly."
hero_caption: "N = 24: a 7-design with octahedral symmetry, recomputed here (orthographic view; near points dark)."
atlas_levels: true
atlas_caption: "Largest strength t found for N = 1 to 40, next to the strength τ(N) in the Hardin–Sloane table"
atlas_note: "t is the strength of the stored set: the largest t for which every moment of degree 1 to t vanishes to the tolerance below. τ(N) is the largest strength listed for N points in the table of [HS96, HSD], which its authors conjecture to be the maximum; its transcription here is unverified. The coordinates are computed in this project, not copied. 'Group' is the largest rotation group this search found, not necessarily the full symmetry. 'Found' counts the inequivalent sets of that strength this search found. 'Residual' is the larger of two double-precision tests (monomial moments and Legendre sums), always below 10⁻¹¹; 'refined' is the 40-digit residual after Gauss–Newton refinement (N ≤ 24), where present; level 1 means such a refinement, which approximates a design and does not prove one exists. 'Table code' is the table's code for the existence claim: V1 algebraic proof, V3 numerical solution, M90, B93, R95 the first proof of some design with these parameters, McL63 McLaren."
atlas_chart:
  x: N
  y: t
  xint: true
  title: N
  title_prefix: "N = "
  xlabel: "N"
  ylabel: "strength t found"
  alt: "the largest strength of a spherical design found against the number of points N"
  caption: "Strength t found against N, coloured by level. Two N have no point: 29 and 37 (see the table)."
atlas_columns:
  - [N, "N"]
  - [t, "t found"]
  - [tau, "τ(N) in table"]
  - [group, "group"]
  - [n_found, "found"]
  - [min_angle, "least angle (°)"]
  - [resid, "residual"]
  - [hp_resid, "refined"]
  - [level, "level"]
  - [label, "how known"]
  - [table_code, "table code"]
  - [status, "status"]
---
Entries here are computed, not proved. Nothing is called verified or certified; the check rerun on 3 December 2026 is a recomputation of the stored coordinates, described on the card *What was checked*.
