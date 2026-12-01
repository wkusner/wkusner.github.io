---
layout: page
title: Atlas
permalink: /atlas/
---

Charts of three problems I work on: examples, data tables, and the results I claim, each claim with a technical report in [*Personal Communications*](/communications/). Reports give statements and sketches; full arguments are sealed by hash until they appear in print.

<div class="atlas-cards">
{% for c in site.data.atlas.categories %}
  <a class="atlas-card" href="{{ c.url }}">
    <img src="{{ c.image }}" alt="{{ c.alt }}">
    <span class="atlas-card-title">{{ c.title }}</span>
    <span class="atlas-card-blurb">{{ c.blurb }}</span>
  </a>
{% endfor %}
</div>
