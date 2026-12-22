---
layout: atlas
title: Tammes and critical configurations
permalink: /atlas/tammes/
atlas_key: tammes
refs: [HSS, Kot91, TR-2026-3, Zen26]
scope: "N points on the sphere S², measured by their least distance."
hero_caption: "N = 12: caps of angular radius about 31.72° centered at the vertices of a regular icosahedron. The least angle between centers is arccos(1/√5) ≈ 63.43°."
atlas_levels: true
atlas_tables: [main, tammes_best, tammes_critical, kissing_n12]
atlas_caption: "Solved cases from the literature (N ≤ 14 and N = 24)"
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
  - [min_angle_deg, "θ<sub>N</sub> (degrees)"]
  - [kissing_radius, "r<sub>max</sub>(N)"]
  - [contacts, "contacts"]
  - [configuration, "configuration"]
  - [status, "status"]
  - [source, "source"]
tammes_best:
  caption: "Best known configurations, N = 15 to 32 (conjectured optimal)"
  note: "Unsolved cases. Each configuration was found here by local maximization from random starts (with basin hopping where needed) and agrees with the published table of putatively optimal packings [HSS] to 5·10⁻⁷ degrees; the entries for N = 21 and 27 there are due to Kottwitz [Kot91]. No optimality is claimed. An unrefereed 2026 preprint claims a computer-assisted solution of N = 15 [Zen26]; it is not verified here."
  chart:
    x: N
    y: min_angle_deg
    xint: true
    title: N
    title_prefix: "N = "
    xlabel: "N"
    ylabel: "θ (degrees)"
    alt: "best known least angle against N, N = 15 to 32"
    caption: "Best known θ against N. Click a point to open its entry."
  columns:
    - [N, "N"]
    - [min_angle_deg, "θ (degrees)"]
    - [table_deg, "table [HSS]"]
    - [kissing_radius, "r"]
    - [contacts, "contacts"]
    - [rattlers, "rattlers"]
    - [symmetry, "symmetry order"]
    - [status, "status"]
tammes_critical:
  caption: "Critical configurations for small N: local maxima and saddles found so far"
  note: "Balanced configurations of the least distance (min-type Morse theory [BBK14, OS19]): local maxima (co-index 0) and saddles (co-index ≥ 1), found by sticky growth from random starts and by descending release from each maximum, then checked again here. Double precision (level 0); not complete, and a saddle of positive descending index is found only by accident. For N = 5 the optimum is not isolated: the census meets the two-dimensional set of optimal configurations [KKLS18, §4.4] at three points, listed as \"max set\". For N = 13 the census did not reach the optimum, which is added from the solved case. For N = 12 see the next table."
  chart:
    x: N
    y: r
    logy: true
    xint: true
    label: type
    title: r
    title_prefix: "r = "
    xlabel: "N"
    ylabel: "r (log scale)"
    alt: "radii of the critical configurations found, against N"
    caption: "Radii of the critical configurations found, against N. Click a point to open its entry."
  columns:
    - [N, "N"]
    - [r, "r"]
    - [min_angle_deg, "θ (degrees)"]
    - [type, "type"]
    - [coindex, "co-index"]
    - [contacts, "contacts"]
    - [rattlers, "rattlers"]
    - [symmetry, "symmetry order"]
    - [optimal, "optimal"]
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
    caption: "The twelve critical radii above r = 1 found so far, against co-index (local maxima at co-index 0, saddles above). Click a point to open its entry."
  note: "From kisscrit v0.1.0 (doi:10.5281/zenodo.23603269); statements and sketches in [TR-2026-3]. Not a complete list. Radii in double precision; level 3 means c has a minimal polynomial (degree shown) verified in Q(c)."
  columns:
    - [r, "r"]
    - [label, "name"]
    - [contacts, "contacts"]
    - [coindex, "co-index"]
    - [symmetry, "symmetry order"]
    - [degree, "degree of c"]
    - [level, "level"]
---
