---
title: Area equations (square systems)
atlas: discrepancy
section: techniques
order: 40
status: proved
---
At a configuration with value $$D$$, an active cap $$C$$ with $$n_C$$ points has level

$$
t_C=1-\frac{2n_C}{N}+2D ,
$$

affine in the single unknown $$D$$. In Gram coordinates each active cap gives one polynomial equation:

$$
\det G_I=\Bigl(1-\frac{2n_C}N+2D\Bigr)^2\,\mathbf 1^\top\operatorname{adj}(G_I)\mathbf 1
\qquad\text{or}\qquad
\frac{1+G_{ij}}2=\Bigl(1-\frac{2n_C}N+2D\Bigr)^2 .
$$

With exactly $$2N-2$$ active caps this is a square system in $$2N-3$$ shape unknowns and $$D$$. The weights are found afterwards from the linear balance equations. Every root must be checked: squaring loses the sign of $$t_C$$, and the equations do not see which points lie in which caps.
