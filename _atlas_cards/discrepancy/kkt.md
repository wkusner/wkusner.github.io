---
title: The KKT representation (balance)
atlas: discrepancy
section: techniques
order: 30
status: proved
refs: [Dan67, Cla83, HH25, Con82, CG22]
---
**Frozen counts.** Near $$X$$, $$D(Y)\le F_X(Y):=\max\bigl(\frac1N,\max_{C\in\mathcal C(X)}\tilde f_C(Y)\bigr)$$, with equality at $$Y=X$$.

**Balance theorem.** If $$X$$ has no antipodal pairs, is a local minimizer of $$D$$, and $$D(X)>\frac1N$$, then $$X$$ is balanced. (Gordan's alternative applied to the active gradients of $$F_X$$.) This is the first-order condition for a minimum of a maximum [Dan67, Cla83]: Clarke stationarity, and the KKT condition of

$$
\min\ D\quad\text{subject to}\quad \tilde f_C\le D\ \ (C\in\mathcal C(X)).
$$

No genericity is assumed; [HH25] derive necessary conditions for generic configurations.

**Sharp minima.** If no point lies on an active cap's boundary other than its defining points, the weights can be chosen positive, and the active gradients span the $$(2N-3)$$-dimensional space modulo rotations, then $$X$$ is a sharp local minimizer. A sharp minimizer has at least $$2N-2$$ active caps.

**Gram form (no square roots).** With $$a_C=\operatorname{adj}(G_{I_C})\mathbf 1$$, $$s_C=\mathbf 1^\top a_C$$, $$d_C=\det G_{I_C}$$, so that $$\beta_C=a_C/s_C$$ and $$t_C^2=d_C/s_C$$, balance is an equilibrium stress:

$$
\Omega\,G=0,\qquad \Omega=\sum_{C}\nu_C\bigl(a_Ca_C^{\top}-d_C\operatorname{diag}(a_C)\bigr),\qquad \lambda_C=\nu_C\,s_C^2\,t_C\ge0,
$$

with $$a_C$$ placed on the indices $$I_C$$ ($$t_C\neq0$$). In rigidity language, the active caps carry a nonnegative self-stress [Con82, CG22].
