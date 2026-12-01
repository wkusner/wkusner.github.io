---
layout: atlas
title: Discrepancy
permalink: /atlas/discrepancy/
atlas_key: discrepancy
scope: "N points on the sphere S², measured against closed spherical caps."
hero_caption: "Spherical Fibonacci points, N = 400: a standard low-discrepancy construction, shown for illustration."
atlas_levels: true
atlas_proofs: discrepancy_proofs
atlas_caption: "Least spherical cap discrepancy found, N = 1 to 27"
atlas_chart:
  x: N
  y: decimal
  logy: true
  xint: true
  curve: pairing
  title: value
  title_prefix: "D = "
  xlabel: "N"
  ylabel: "least D found (log scale)"
  alt: "least spherical cap discrepancy found against N, with the lower bound 3/(2N)"
  caption: "Least D found against N, coloured by level; the curve is the lower bound D ≥ 3/(2N) for N ≥ 3. Click a point to open its entry."
atlas_note: "The level says how the value at the stored configuration is known. The last column says which rows are proved to be the minimum, and where."
atlas_columns:
  - [N, "N"]
  - [value, "least D found"]
  - [exact, "exact form"]
  - [level, "level"]
  - [label, "how known"]
  - [entities, "critical configurations"]
  - [strata, "families"]
  - [proof, "minimum proved"]
---
