---
layout: page
title: Atlas
permalink: /atlas/
---

Charts of three problems I work on: examples, data tables, and the results I claim, each claim with a technical report in [*personal communication*](/communications/). Reports give statements, proofs or sketches, and data; where a statement is marked <span class="sealed">[sealed]</span>, its full argument is sealed by hash until it appears in print. Cite as: W. Kusner, *Atlas* (Tammes, Discrepancy, Minimal annuli), wkusner.github.io/atlas/, 2026; DOI to be assigned.

<div class="atlas-cards">
{% for c in site.data.atlas.categories %}
  <a class="atlas-card" href="{{ c.url }}">
    <img src="{{ c.image }}" alt="{{ c.alt }}">
    <span class="atlas-card-title">{{ c.title }}</span>
    <span class="atlas-card-blurb">{{ c.blurb }}</span>
  </a>
{% endfor %}
</div>
