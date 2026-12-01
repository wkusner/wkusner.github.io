---
title: Verified computation
atlas: discrepancy
section: techniques
order: 60
status: cited
refs: [Moo66, Kra69, Rum10, Joh17]
---
**Cell bound.** For a box of configurations with center $$X$$ and size $$E$$ (each point moves at most $$E$$), every $$Y$$ in the box has $$D(Y)\ge D(X)-E/2$$; the bound is computed from the axes of the caps of $$\mathcal C(X)$$.

**Interval arithmetic** [Moo66, Rum10]. Each real quantity is enclosed in an interval with floating-point endpoints, rounded outward; every formula evaluated this way encloses its exact value. Transcendental functions: Taylor polynomials with the Lagrange remainder. Ball arithmetic: Arb [Joh17].

**Krawczyk test** [Kra69]. For a box $$Z$$ with center $$z$$, a matrix $$M$$ and an interval enclosure $$\Phi'(Z)$$ of the Jacobian,

$$
K(Z)=z-M\,\Phi(z)+\bigl(I-M\,\Phi'(Z)\bigr)(Z-z);
$$

if $$K(Z)$$ lies in the interior of $$Z$$, then $$\Phi$$ has exactly one zero in $$Z$$. Applied to the square system of the active caps at the minimizer.

**Near the minimizer.** A first-order bound: for weights $$\lambda_C\ge0$$ summing to 1 (from a linear program, not trusted), $$D(Y)\ge\sum_C\lambda_Ca_C-\sum_j\lvert\sum_C\lambda_Cm_{Cj}\rvert h_j$$ on a cell with half-widths $$h$$. At the minimizer: orthant-by-orthant positive spanning of the active gradients.
