---
title: Spherical cap discrepancy
atlas: discrepancy
section: definitions
order: 20
refs: [Wey16, Sch69, HH25]
---
For $$X=\{x_1,\dots,x_N\}\subset\mathbb S^2$$ and a closed cap $$C$$, let $$f_C(X)=\dfrac{\#(X\cap C)}{N}-\sigma(C)$$. Then

$$
D(X)=\sup_{C}\ \Bigl|\frac{\#(X\cap C)}{N}-\sigma(C)\Bigr|=\sup_{C\ \text{closed}} f_C(X),
\qquad
D_N=\min_{X\subset\mathbb S^2,\ \#X=N} D(X).
$$

The second equality holds because a cap and its complement share their boundary points: $$f_C+f_{C'}=k/N$$, where $$k=\#(X\cap\partial C)$$. The minimum $$D_N$$ is attained [HH25].
