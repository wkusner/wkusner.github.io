---
layout: atlas
title: Energies on the sphere
permalink: /atlas/energies/
atlas_key: energies
refs: [Tho04, ThW, CK07, Sch13, AFDLV25]
scope: "N points on the sphere S², measured by a pair energy: Riesz s, or logarithmic."
hero_caption: "N = 12: the vertices of a regular icosahedron, the minimum of every Riesz and logarithmic energy for this N [CK07]."
atlas_levels: true
atlas_tables: [main, energies_critical, energies_others]
atlas_caption: "Thomson problem (s = 1): least energy found, compared with the published table, N = 2 to 32"
atlas_note: "E = Σ_{i<j} 1/|x_i − x_j| on the unit sphere. The energy found is the least over random starts here; \"published\" is the value in [ThW]; \"difference\" is found − published (a difference below 10⁻⁸ is rounding of the published digits). Symmetry is copied from [ThW], not computed here. \"minima\" counts the distinct local minima this search reached, not all that exist. \"saddles\" gives index:count for critical points found for N ≤ 14 (Morse index = number of negative Hessian eigenvalues; each class is one configuration up to rotation and reflection and relabeling); for larger N only minima were searched for. Double precision, level 0."
energies_critical:
  caption: "Thomson problem: critical points found for small N, with Morse index"
  note: "Found by Newton iteration on the gradient from random and partly relaxed starts (see the method note below), so every class here is a critical point to about 10⁻⁸ in the gradient. \"Extra zero modes\" counts Hessian eigenvalues of size below 10⁻⁶ beyond the three from rotations; where it is positive the point is degenerate and its index is only a lower bound. \"hits\" is how many of the starts landed on that class. The list is not complete: classes of high index are reached rarely, and a missing index may only be missing from this search. The list has not been checked for completeness by a Morse-theoretic count, or compared with that of [AFDLV25], who classify stationary states for N ≤ 24."
  columns:
    - [N, "N"]
    - [index, "Morse index"]
    - [energy, "energy"]
    - [extra zero modes, "extra zero modes"]
    - [hits, "hits"]
energies_others:
  caption: "Logarithmic energy and Riesz s = 2: least energy found, N = 2 to 32"
  note: "log: E = −Σ_{i<j} log|x_i − x_j|; s = 2: E = Σ_{i<j} |x_i − x_j|⁻². Same search as above; no published table was compared here, so these values are computed, not checked. For N = 12 the minimum is the icosahedron for every s [CK07]; the same holds for N = 2, 3, 4, 6. For N = 7, log and s = 2, the search returned many distinct configurations with the same least energy to ten digits and two extra zero Hessian eigenvalues each (the pentagonal bipyramid is one of them): this looks like a two-parameter family of minimizers, not isolated minima. That is an observation here, not a proved statement, and the \"minima\" count is for isolated ones only."
  columns:
    - [N, "N"]
    - [log_min, "log energy"]
    - [log_minima, "log minima"]
    - [log_saddles, "log saddles"]
    - [s2_min, "s = 2 energy"]
    - [s2_minima, "s = 2 minima"]
    - [s2_saddles, "s = 2 saddles"]
atlas_columns:
  - [N, "N"]
  - [energy, "energy found"]
  - [published, "published"]
  - [difference, "difference"]
  - [symmetry, "symmetry"]
  - [minima, "minima"]
  - [saddles, "saddles (index:count)"]
  - [status, "status"]
  - [source, "source"]
---

For N points on S², the energy functionals studied here are

$$E_s(X)=\sum_{i<j}\frac1{|x_i-x_j|^{s}},\qquad E_{\log}(X)=-\sum_{i<j}\log|x_i-x_j|,$$

and s = 1 is Thomson's problem [Tho04]. A critical point is a configuration where the tangential
force on every point vanishes; its Morse index is the number of negative eigenvalues of the Hessian
on the product of spheres. Three zero eigenvalues are always present, from rotations. Most tables list
only minima; the ones here also list the saddles that were found.

**What is claimed.** The least energies for N = 2 to 32 agree with the published Thomson table [ThW]
to within the rounding of its digits. The universal optimality of N = 2, 3, 4, 6, 12 is cited
from [CK07], and the five-electron case from [Sch13]. Everything else is computed evidence at
level 0: the search is random starts and is not exhaustive, so a minimum may be missing, and the
saddle lists are incomplete.

**Method.** Random points are relaxed by L-BFGS (minima) or only partly relaxed (saddles), and
then a damped Newton iteration on the tangential gradient, using the pseudo-inverse of the
Riemannian Hessian, runs to a critical point. Classes are merged by energy and the sorted
distance spectrum. The code and raw output are in the [repository of this site](https://github.com/wkusner/wkusner.github.io) (`_scripts/`, `_data/atlas/energies_raw/`).
