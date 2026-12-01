---
layout: page
title: personal communication
permalink: /communications/
description: "A citable record of contributions to the generation and dissemination of mathematical knowledge outside the usual papers: ideas and results credited in other authors' work as personal communications or acknowledgments, notes and technical reports, the data behind them, and sealed notes dated by their hash."
---

<div class="pc-masthead">
<p>A citable record of contributions to the generation and dissemination of mathematical knowledge outside the usual papers: ideas and results credited in other authors' work as personal communications or acknowledgments, notes and technical reports, the data behind them, and sealed notes dated by their hash.</p>
<p>Wöden Kusner · Lawrence University</p>
<p>2026 · <a href="https://doi.org/10.5281/zenodo.24173109">doi:10.5281/zenodo.24173109</a> · CC BY 4.0</p>
</div>

**Contents.** [I. Credits](#credits) · [II. Notes and reports](#notes) · [III. Sealed](#sealed) · [About this record](#editorial)

**Cite as.**
- A credit: W. Kusner, *personal communication*, PC-YYYY-N, Zenodo, [doi:10.5281/zenodo.24173109](https://doi.org/10.5281/zenodo.24173109)
- A note or report: W. Kusner, *Title*, note N-YYYY-N (or technical report TR-YYYY-N) in *personal communication*, Zenodo, [doi:10.5281/zenodo.24173109](https://doi.org/10.5281/zenodo.24173109)
- A sealed note, by its hash: W. Kusner, *personal communication*, S-YYYY-N, sealed YYYY-MM-DD, SHA-256 `<the 64 hex digits below>`

---

## I. Credits {#credits}

Contributions credited in other authors' work, as personal communications or acknowledgments. Each entry gives the source and the statement or credit line as published.

### PC-2015-1 {#pc-2015-1}

**Source.** S. Akiyama and J. Caalim, *Invariant measure of rotational beta expansion and Tarski's plank problem*, [arXiv:1509.04785](https://arxiv.org/abs/1509.04785), Acknowledgments.

**As published.** Thanks to Peter Grabner and Wöden Kusner, "who informed us of the result of Bang," which gave Theorem 1.1 its present form.

**Contribution.** Bang's solution of Tarski's plank problem: if a convex body is covered by planks, the sum of their widths is at least the minimal width of the body (T. Bang, Proc. Amer. Math. Soc. 2 (1951), 990–993).

---

### PC-2020-1 {#pc-2020-1}

**Source.** R. Kusner and P. McGrath, *On Steklov eigenspaces for free boundary minimal surfaces in the unit ball*, Amer. J. Math. 146 (2024), 1275–1293, [arXiv:2011.06884](https://arxiv.org/abs/2011.06884), Corollary 4.2(ii); reference "W. Kusner. Personal communication, 2020."

**As published.** "We are grateful to W. Kusner for pointing out [12] that (i) implies (ii)" (arXiv); Acknowledgments (AJM): "Wöden Kusner for pointing out how Corollary 4.2(i) implies 4.2(ii)."

**Contribution (Corollary 4.2(ii)).** For an embedded free boundary minimal surface Σ ⊂ B³ of genus zero, each component of ∂Σ is a convex curve in S².

---

## II. Notes and reports {#notes}

Notes (N-YYYY-N) and technical reports (TR-YYYY-N) are self-contained write-ups deposited here so that they can be cited; each comes with its TeX source.

### N-2026-1 {#n-2026-1}

**The critical catenoid and its torque body: classically to Fraser–Schoen.** 30 November 2026, 4 pp. [PDF](https://github.com/wkusner/personal-communication/blob/main/notes/N-2026-1/N-2026-1-critical-catenoid.pdf) · [TeX](https://github.com/wkusner/personal-communication/blob/main/notes/N-2026-1/N-2026-1-critical-catenoid.tex)

**Abstract.** An exercise in using AI as a research and expository assistant: the author's 2020 notes on a synthetic, convex-geometric approach to the critical catenoid problem, expanded into a complete classical proof of a theorem since proved by other means. An immersed free boundary minimal annulus in the unit ball with simple edges is the critical catenoid (Chodosh–Gianocca; Parise–Zhu; Souam); in particular so is every embedded one, as conjectured by Fraser and Li. Until the last step the route uses only classical topology and convex geometry. The Hopf differential and Poincaré–Hopf rule out umbilics, so the edges are strictly convex curves on the sphere. Gluing arguments show that the Gauss map and the radial projection are one-to-one, and Faber–Krahn on the sphere shows that the support function has one sign. The torque form integrates to the boundary of a convex body, the torque body, and Minkowski's quadratic inequality for this body gives σ₁ = 1; Fraser–Schoen's characterization then identifies the critical catenoid. The proof occupies one page; an appendix gives the torque body in full.

**Use of AI.** Text drafted with the AI system Claude (Anthropic) from the author's notes, at the author's direction. Unrefereed.

{% include report-hash.html id="N-2026-1" %}

**Cite as.** W. Kusner, *The critical catenoid and its torque body: classically to Fraser–Schoen*, note N-2026-1 in *personal communication*, Zenodo (2026), [doi:10.5281/zenodo.24173109](https://doi.org/10.5281/zenodo.24173109)

---

### TR-2026-1 {#tr-2026-1}

**Explicit free boundary minimal strips and annuli in the unit ball: a catalogue.** Version 2 (TR-2026-1v2), 1 December 2026, 32 pp. [PDF](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-1v2/TR-2026-1-fb-catalogue.pdf) · [TeX](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-1v2/TR-2026-1-fb-catalogue.tex) · [computations.zip](https://github.com/wkusner/personal-communication/raw/main/reports/TR-2026-1v2/computations.zip) (code and data for the computer-assisted and computer-algebra steps) · [annuli.csv](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-1v2/annuli.csv) (the 26 annuli of the report, one row each)

**Versions.** Version 2 corrects two entries of Table 1: in row 10 the end point is periodic in θ, with one pole per period; in row 11 the mixed ν-train is not periodic in θ (it is the κ*-soliton on the train of the seed cosh νμζ), and its poles and phase shift are given. Nothing else changed. Version 1, 30 November 2026, 31 pp., is kept unchanged: [PDF](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-1/TR-2026-1-fb-catalogue.pdf) · [TeX](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-1/TR-2026-1-fb-catalogue.tex).

**Abstract.** A table of free boundary minimal strips and annuli in the unit ball of ℝ³ given by a Hill equation f″ = Tf with explicit potential, and of related surfaces with planar ends: potentials, Weierstrass data, parameters, closing conditions, relations to the critical catenoid, to the families of Fernández–Hauswirth–Mira and Kapouleas–McGrath and to the outer band (annuli for every rational rotation number above a bound, proved in Appendix A), and the status and verification level of each statement. The families are defined once, in Section 1; statements are about the members listed. Rows: catenoid covers; one bifurcation diagram with two genus-one branches and their far ends; pole branches; exterior duals; exact multi-soliton strips; two-gap strips and annuli in theta-function form. Propositions: ν is irrational; the potential is a congruence invariant. Theorem: every immersed free boundary minimal annulus in 𝔹³ is of finite type: its potential solves a stationary equation of the KdV hierarchy and so is algebro-geometric; the Jacobi fields generated by the Lenard gradients satisfy the linearised free boundary condition; and the Burchnall–Chaundy curve so obtained is real when it is nonsingular.

**Cite as.** W. Kusner, *Explicit free boundary minimal strips and annuli in the unit ball: a catalogue*, technical report TR-2026-1v2 in *personal communication*, Zenodo (2026), [doi:10.5281/zenodo.24173109](https://doi.org/10.5281/zenodo.24173109)

**Use of AI.** Derivations, computations and text drafted by the AI system Claude (Anthropic) at the author's direction. All arguments are unrefereed; the proofs were checked by separate AI instances acting as referees.

{% include report-hash.html id="TR-2026-1v2" %}
{% include report-hash.html id="TR-2026-1" label="Hash of version 1." %}

---

### TR-2026-2 {#tr-2026-2}

**Minimal spherical cap discrepancy of N points for N ≤ 12: results, sketches and data.** 30 November 2026, 7 pp. [PDF](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-2/TR-2026-2.pdf) · [TeX](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-2/TR-2026-2.tex) · [BibTeX](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-2/TR-2026-2.bib)

**Abstract.** For N points on the unit sphere, the spherical cap discrepancy D is the largest deviation, over all closed caps, of the fraction of the points in a cap from its normalized area. This report states what is known about the minimum D_N for N ≤ 12: the exact values and all optimal configurations for N ≤ 4 (proved by hand), the exact values for N = 5, 6 as roots of explicit irreducible polynomials of degree 12, with uniqueness of the optimal configurations (a computer-assisted proof with proved error bounds, repeated by a second, separately written implementation; for N = 6 the re-run of the first implementation after a code audit is pending), and the best configurations found for 7 ≤ N ≤ 12. It also states the two principles behind these results, capture and balance, with the Lipschitz bound, a sharpness criterion and the algebraicity of D_N, and gives the data. Proofs are sketched; the full arguments are in a manuscript in preparation and a companion paper, whose texts are sealed together.

**Cite as.** W. Kusner, *Minimal spherical cap discrepancy of N points for N ≤ 12: results, sketches and data*, technical report TR-2026-2 in *personal communication*, Zenodo (2026), [doi:10.5281/zenodo.24173109](https://doi.org/10.5281/zenodo.24173109)

**Use of AI.** Search and verification code, computations, literature search and the text of this report drafted with the AI system Claude (Anthropic) at the author's direction. The computer-assisted results rest on verification records that anyone can check by rerunning the published code. Unrefereed.

{% include report-hash.html id="TR-2026-2" %}

---

### TR-2026-3 {#tr-2026-3}

**Critical configurations of twelve spheres touching a sphere, for r > 1: results, sketches and data.** 30 November 2026, 10 pp. [PDF](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-3/TR-2026-3.pdf) · [TeX](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-3/TR-2026-3.tex) · [BibTeX](https://github.com/wkusner/personal-communication/blob/main/reports/TR-2026-3/TR-2026-3.bib)

**Abstract.** For N spheres of radius r touching a unit sphere, the configuration space changes topology only at critical radii, the radii of balanced configurations in the sense of Kusner, Kusner, Lagarias and Shlosman. This report states that for every N ≥ 3 there are finitely many critical radii and that each is algebraic, with the polynomial systems that make this effective. It then reports what has been found for twelve spheres with r > 1: twelve critical configurations, eight of them verified exactly in the number field of their contact cosine; among them a strict local maximum M at r ≈ 1.0010121 that is not icosahedral, which proves a conjecture of KKLS. It also states the structure of the stressed contact graphs, a claimed isolation at the two kissing configurations of r = 1, and what the census would say about the components of the configuration space if it were complete, its co-indices correct and the computed joins of the saddles of co-index one correct. Completeness is conjectured, not established; the report says how far the computation meant to prove it has come. Every computational statement carries its verification level. Proofs are sketched; the full arguments are in a manuscript in preparation, whose text is sealed.

**Cite as.** W. Kusner, *Critical configurations of twelve spheres touching a sphere, for r > 1: results, sketches and data*, technical report TR-2026-3 in *personal communication*, Zenodo (2026), [doi:10.5281/zenodo.24173109](https://doi.org/10.5281/zenodo.24173109)

**Use of AI.** Search, refinement and verification code, computations, literature search and the text of this report drafted with the AI system Claude (Anthropic) at the author's direction. Every computational statement carries its verification level; the exact and interval checks can be rerun from the public code. Unrefereed.

{% include report-hash.html id="TR-2026-3" %}

---

## III. Sealed {#sealed}

SHA-256 hashes of private, dated notes, each with an OpenTimestamps proof. A sealed note is cited by its hash. It is revealed unchanged if and when its idea appears in print, and anyone can then check it: `shasum -a 256 S-YYYY-N.md` must match the hash below, and `ots verify S-YYYY-N.sha256.ots` confirms the date. Source: [sealed/LEDGER.md](https://github.com/wkusner/personal-communication/blob/main/sealed/LEDGER.md).

<div class="pc-sealed-wrap">
<table class="atlas-table pc-sealed">
<thead><tr><th>ID</th><th>Sealed</th><th>SHA-256</th><th>OpenTimestamps</th></tr></thead>
<tbody>
{% for s in site.data.ledger %}<tr id="{{ s.anchor }}"><td>{{ s.id }}</td><td>{{ s.sealed }}</td><td><code class="pc-hash">{{ s.sha256 }}</code></td><td>{% if s.ots == "pending" %}pending{% else %}<a href="https://github.com/wkusner/personal-communication/blob/main/sealed/{{ s.ots }}">proof</a>{% endif %}</td></tr>
{% endfor %}</tbody>
</table>
</div>

---

## About this record {#editorial}

A self-published record; nothing in it is refereed unless an entry says so. Each release of the [source repository](https://github.com/wkusner/personal-communication) has its own version DOI under the concept DOI above. Notes and reports say how AI was used and whether anything was refereed. Corrections are issued as new entries, never by editing an old one.

*CC BY 4.0*
