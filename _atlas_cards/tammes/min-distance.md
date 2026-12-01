---
title: The Tammes problem and the kissing radius
atlas: tammes
section: definitions
order: 10
refs: [Tam30, KKLS18]
---
For $$X=(x_1,\dots,x_N)\in(\mathbb S^2)^N$$,

$$
c(X)=\max_{i<j}\ \langle x_i,x_j\rangle,\qquad \theta(X)=\arccos c(X),\qquad \theta_N=\max_X\theta(X).
$$

**Tammes problem** [Tam30]: find $$\theta_N$$ and the configurations that attain it.

**Kissing radius.** With $$s=\sin\frac{\theta(X)}2$$,

$$
r(X)=\frac{s}{1-s}.
$$

Spheres of radius $$r$$ touching the unit sphere at $$x_1,\dots,x_N$$ have disjoint interiors if and only if $$r\le r(X)$$. So $$r_{\max}(N)=\max_X r(X)$$ is the Tammes problem in other coordinates [KKLS18]; $$r$$ increases exactly when $$c$$ decreases.
