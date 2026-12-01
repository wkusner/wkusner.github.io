---
title: Gram coordinates
atlas: discrepancy
section: definitions
order: 40
---
$$G=(\langle x_i,x_j\rangle)_{i,j}$$: positive semidefinite, rank at most 3, ones on the diagonal. Every such matrix is the Gram matrix of a configuration, unique up to $$\mathrm O(3)$$.

For $$I=\{i,j,k\}$$ with $$\det G_I>0$$, the plane through $$x_i,x_j,x_k$$ is at distance $$t$$ from the center, and $$x_m$$ lies beyond it (in the cap not containing $$0$$) if and only if the second condition holds:

$$
t^2=\frac{\det G_I}{\mathbf 1^{\top}\operatorname{adj}(G_I)\,\mathbf 1},
\qquad
G_{mI}\,\operatorname{adj}(G_I)\,\mathbf 1\ \ge\ \det G_I .
$$

For a pair, the smallest cap with $$x_i,x_j$$ on its boundary has $$t^2=\tfrac12(1+G_{ij})$$.
