---
title: The square KKT system
atlas: tammes
section: techniques
order: 10
refs: [kisscrit]
---
For a fixed contact graph $$A$$, the critical configurations on $$\mathbb S^{d-1}$$ solve

$$
\lvert x_i\rvert^2=1,\qquad \langle x_i,x_j\rangle=c\ \ (ij\in A),\qquad \sum_j\sigma_{ij}x_j=\mu_i x_i,\qquad \sum\sigma_{ij}=1,
$$

with $$\sigma>0$$ and every non-contact cosine strictly below $$c$$. Unknowns: $$Nd+1+\lvert A\rvert+N$$. The system is square after removing the $$d(d-1)/2$$ torque identities and fixing the $$\mathrm O(d)$$ gauge.

**Other max–min problems.** On a variety $$V=\{h_k=0\}$$ with pair functions $$g_e$$ and $$F=\min_e g_e$$, the Clarke critical points with active set $$A$$ solve

$$
g_e(x)=t\ (e\in A),\quad h_k(x)=0,\quad \sum_{e\in A}\sigma_e\nabla g_e=\sum_k\mu_k\nabla h_k,\quad \sum\sigma_e=1:
$$

$$\lvert A\rvert+m+n+1$$ equations in as many unknowns, for every $$A$$. Active walls add one equation and one multiplier each. Instances: spherical codes in $$\mathbb{RP}^{d-1}$$, points in a box, equal balls in a ball, flat tori, Grassmannian packings.
