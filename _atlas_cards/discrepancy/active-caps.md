---
title: Active caps, frozen values, forces
atlas: discrepancy
section: definitions
order: 50
---
For $$C\in\mathcal C(X)$$ with defining points $$\{x_l\}_{l\in I_C}$$ ($$\lvert I_C\rvert=2$$ or $$3$$), count $$n_C=\#(X\cap C)$$, center $$w_C$$ and level $$t_C$$:

- **Active set:** $$A(X)=\{C\in\mathcal C(X):\ f_C(X)=D(X)\}$$.
- **Frozen value:** $$\tilde f_C(Y)=\dfrac{n_C}{N}-\sigma\bigl(C(Y)\bigr)$$, where $$C(Y)$$ is the cap of the same kind through the corresponding points of a nearby $$Y$$.
- **Barycentric weights:** $$t_Cw_C=\sum_{l\in I_C}\beta_{C,l}\,x_l$$ with $$\sum_l\beta_{C,l}=1$$. For a pair, $$\beta=(\tfrac12,\tfrac12)$$; for a triple, $$\beta_l\propto\sin 2A_l$$, where $$A_l$$ is the angle of the triangle at $$x_l$$.
- **Force:** $$\nabla_{x_l}\tilde f_C=\tfrac12\,\beta_{C,l}\,\Pi_l w_C$$, where $$\Pi_l$$ is the orthogonal projection onto $$T_{x_l}\mathbb S^2$$; it is zero for $$l\notin I_C$$.
