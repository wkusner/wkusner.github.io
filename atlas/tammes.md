---
layout: atlas
title: Tammes and critical configurations
permalink: /atlas/tammes/
atlas_key: tammes
scope: "N points on the sphere S², measured by their least distance."
hero_caption: "N = 12: caps of angular radius about 31.72° centred at the vertices of a regular icosahedron. The least angle between centres is arccos(1/√5) ≈ 63.43°."
atlas_levels: true
atlas_tables: [main, kissing_n12]
atlas_caption: "Solved cases (a selection)"
atlas_columns:
  - [N, "N"]
  - [min_angle_deg, "θ_N (degrees)"]
  - [kissing_radius, "r_max(N)"]
  - [configuration, "optimal configurations"]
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
