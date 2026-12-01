---
layout: page
title: "Atlas: levels, statuses and terms"
permalink: /atlas/terms/
---

Every level and status badge on the [Atlas](/atlas/) links here.

<h2 id="levels">Levels</h2>

A level says how a value is known. {{ site.data.atlas.terms.levels_note }}

<dl class="atlas-defs atlas-defs-page">
{% for l in site.data.atlas.terms.levels %}<dt id="level-{{ l.key | slugify }}">{% include atlas-level.html level=l.key %} {{ l.name }}</dt>
<dd>{{ l.text }}</dd>
{% endfor %}</dl>

<h2 id="statuses">Statuses</h2>

A status says what kind of claim an entry makes. Write-ups and seals are in [*personal communication*](/communications/).

<dl class="atlas-defs atlas-defs-page">
{% for t in site.data.atlas.terms.statuses %}<dt id="status-{{ t.key | slugify }}">{% include atlas-status.html st=t.key %}</dt>
<dd>{{ t.text }}</dd>
{% endfor %}</dl>

<h2 id="terms">Terms in the tables</h2>

<dl class="atlas-defs atlas-defs-page">
{% for t in site.data.atlas.terms.terms %}<dt id="term-{{ t.key | slugify }}">{{ t.key }}</dt>
<dd>{{ t.text }}</dd>
{% endfor %}</dl>
