---
layout: page
title: Atlas
permalink: /atlas/
---

A database of critical configurations on the sphere and in the ball, with data, verification levels, and a report in [*personal communication*](/communications/) for each claim.

[Renders](/atlas/gallery/) of the minimal annuli and strips.

Cite as: W. Kusner, *Atlas* (Tammes, Discrepancy, Minimal annuli), wkusner.github.io/atlas/, 2026; DOI to be assigned.

<div class="atlas-cards">
{% for c in site.data.atlas.categories %}
  <a class="atlas-card" href="{{ c.url }}">
    <img src="{{ c.image }}" alt="{{ c.alt }}">
    <span class="atlas-card-title">{{ c.title }}</span>
    <span class="atlas-card-blurb">{{ c.blurb }}</span>
  </a>
{% endfor %}
</div>
