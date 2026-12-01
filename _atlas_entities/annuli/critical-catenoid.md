---
layout: atlas-entity
atlas: annuli
eid: annuli/critical-catenoid
title: The critical catenoid
permalink: /atlas/minimal-annuli/critical-catenoid/
level: 3
value_name: "σ₁"
value: "1"
values:
  - {level: 3, label: "exact (defining equations)", text: "h tanh h = 1, λ = (cosh²h + h²)^(−1/2)"}
  - {level: 0, label: "double precision", text: "h = 1.1996786402577337, λ = 0.460485088250134"}
  - {level: 0, label: "double precision", text: "edges: circles of radius λ cosh h = 0.8335565596 at heights ±λh = ±0.5524341245"}
  - {level: 0, label: "double precision", text: "total edge length L = 4πλ cosh h = 10.474780656"}
properties:
  - {name: "genus / edges", value: "0 / 2", level: 3, label: "exact"}
  - {name: "embedded", value: "yes", level: 3, label: "exact"}
  - {name: "first Steklov eigenvalue σ₁", value: "1", level: 3, label: "proved [FS11, FS16]"}
  - {name: "symmetry", value: "rotations about the axis, and reflections in planes through the axis and in the equatorial plane", level: 3, label: "exact"}
  - {name: "meets the sphere", value: "orthogonally: η = x on the edges", level: 3, label: "exact"}
parametrization: |
  $$
  x(t,\varphi)=\lambda\,(\cosh t\cos\varphi,\ \cosh t\sin\varphi,\ t),\qquad \lvert t\rvert\le h,\ \varphi\in\mathbb R,
  $$

  with $$h\tanh h=1$$ and $$\lambda=(\cosh^2h+h^2)^{-1/2}$$. At $$t=\pm h$$ the profile $$(\cosh t,t)$$ is tangent to the position vector, so the surface meets $$\mathbb S^2$$ orthogonally; $$\lambda$$ scales the boundary onto the unit sphere.
scene:
  sphere: true
  surface: {type: catenoid, h: 1.1996786402577337, lambda: 0.460485088250134}
  alt: "the critical catenoid inside the unit sphere; drag to rotate"
scene_note: "the two edges are drawn in red"
provenance: {source: "closed form", text: "Closed form; constants computed in double precision."}
next: "/atlas/minimal-annuli/cover2/"
---
