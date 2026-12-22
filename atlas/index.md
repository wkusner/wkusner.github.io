---
layout: page
title: Atlas
permalink: /atlas/
---

A database of critical configurations of points on the sphere and of minimal surfaces. Each entry gives its data and says how the values are known: from the literature, proved, or only computed. Where I have written something up, the report is in [*personal communication*](/communications/).

Cite as: W. Kusner, *Atlas*, wkusner.github.io/atlas/, 2026.

<div class="atlas-cards">
{% for c in site.data.atlas.categories %}
  <a class="atlas-card" href="{{ c.url }}">
    <img src="{{ c.image }}" alt="{{ c.alt }}">
    <span class="atlas-card-title">{{ c.title }}</span>
    <span class="atlas-card-blurb">{{ c.blurb }}</span>
  </a>
{% endfor %}
</div>
