---
layout: atlas
title: Tammes and critical configurations
permalink: /atlas/tammes/
atlas_key: tammes
scope: "N points on the sphere S², measured by their least distance."
hero_caption: "N = 12: caps of angular radius about 31.72° centred at the vertices of a regular icosahedron. The least angle between centres is arccos(1/√5) ≈ 63.43°."
atlas_levels: true
atlas_tables: [main, kissing_n12]
atlas_caption: "Solved cases: every N for which the Tammes problem is solved (N ≤ 14 and N = 24)"
atlas_note: "θ_N is the largest possible least angle between N points; r_max(N) = s/(1 − s) with s = sin(θ_N/2) is the largest radius of N equal spheres touching a unit sphere [KKLS18, Table 1]. Contacts are counted in the configuration shown. Each row opens its entry: the configuration with its caps, the contact graph with a positive stress, the exact values and the reference chain."
atlas_chart:
  x: N
  y: min_angle_deg
  xint: true
  title: N
  title_prefix: "N = "
  xlabel: "N"
  ylabel: "θ_N (degrees)"
  alt: "the optimal least angle θ_N against N for the solved cases"
  caption: "θ_N for the solved cases. Click a point to open its entry."
atlas_columns:
  - [N, "N"]
  - [min_angle_deg, "θ_N (degrees)"]
  - [kissing_radius, "r_max(N)"]
  - [contacts, "contacts"]
  - [configuration, "configuration"]
  - [status, "status"]
  - [source, "source"]
kissing_n12:
  caption: "Critical configurations of 12 points above r = 1, found so far"
  chart:
    x: coindex
    y: r
    yminus: 1
    logy: true
    xint: true
    label: label
    title: r
    title_prefix: "r = "
    xlabel: "co-index"
    ylabel: "r − 1 (log scale)"
    alt: "critical radii of 12 points above r = 1 against co-index"
    caption: "The twelve critical radii above r = 1 against co-index (local maxima at co-index 0, saddles above). Click a point to open its entry."
  note: "From kisscrit v0.1.0 (doi:10.5281/zenodo.23603269). Not a complete list. Radii in double precision; level 3 means c has a minimal polynomial (degree shown) verified in Q(c)."
  columns:
    - [r, "r"]
    - [label, "name"]
    - [contacts, "contacts"]
    - [coindex, "co-index"]
    - [symmetry, "symmetry order"]
    - [degree, "degree of c"]
    - [level, "level"]
---
