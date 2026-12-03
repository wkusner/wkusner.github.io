---
layout: page
title: "Atlas: renders"
permalink: /atlas/gallery/
---

Rendered views of the surfaces on the [minimal annuli](/atlas/minimal-annuli/) page: the free boundary minimal annuli and the strips, and the strips that lie outside the ball after inversion in the unit sphere. Each was rendered in Blender (Cycles) from the mesh on its entry page, with its free boundary curves in red. Each entry page links its stereo pair, a view from above and a turntable.

<div class="atlas-gallery">
{% for r in site.data.atlas.renders %}{% assign base = r | remove: "-inverted" %}{% capture eid %}annuli/{{ base }}{% endcapture %}{% assign ent = site.atlas_entities | where: "eid", eid | first %}
<figure><a href="{% if ent %}{{ ent.url }}{% else %}/assets/atlas/renders/{{ r }}-front.jpg{% endif %}"><img src="/assets/atlas/renders/{{ r }}-thumb.jpg" alt="{% if ent %}{{ ent.title }}{% else %}{{ r }}{% endif %}{% if r contains '-inverted' %}, inverted{% endif %}" width="400" height="400" loading="lazy"></a>
<figcaption>{% if ent %}{{ ent.title }}{% else %}{{ r }}{% endif %}{% if r contains "-inverted" %} (inverted){% endif %}</figcaption></figure>
{% endfor %}
</div>
