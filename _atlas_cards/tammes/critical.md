---
title: Critical configurations
atlas: tammes
section: definitions
order: 20
refs: [BBK14, OS19, Cla83, Con82]
---
**Contact graph:** $$A(X)=\{ij:\ \langle x_i,x_j\rangle=c(X)\}$$.

$$r$$ is a min-type function [BBK14, OS19]. $$X$$ is **critical** (Clarke critical [Cla83]) if the contact graph carries a **balanced stress**: $$\sigma_{ij}\ge0$$ on $$A(X)$$, not all zero, with

$$
\sum_{j:\ ij\in A}\sigma_{ij}\,x_j=\mu_i\,x_i\qquad(i=1,\dots,N)
$$

for some scalars $$\mu_i$$; that is, $$0$$ is in the convex hull of the gradients of the active pair terms, modulo the normal directions. In rigidity language, a nonnegative self-stress [Con82].

- **Rattler:** a point with no stressed contact.
- **Co-index:** the number of directions, on the variety of equal contacts and modulo rotations, along which $$r$$ increases to second order. Local maxima of $$r$$ have co-index $$0$$.
