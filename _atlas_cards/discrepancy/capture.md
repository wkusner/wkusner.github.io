---
title: Capture, and the exact algorithm
atlas: discrepancy
section: techniques
order: 10
status: proved
refs: [Nie72, DE93, HH21, TR-2026-2]
---
**Capture lemma.** For $$N\ge2$$ distinct points,

$$
D(X)=\max\Bigl\{\tfrac1N,\ \max_{C\in\mathcal C(X)} f_C(X)\Bigr\}.
$$

A cap with $$f_C>0$$ can be shrunk, without losing points and without increasing its area, until two or three points of $$X$$ pin its boundary.

**Algorithm.** Evaluate $$f_C$$ on every cap of $$\mathcal C(X)$$: $$O(N^4)$$ operations on $$\mathbb S^2$$, $$O(N^{d+2})$$ on $$\mathbb S^d$$ (caps through $$d+1$$ points). All caps and counts are entries of matrix products (Gram coordinates), so the computation is embarrassingly parallel.

**History.** Capture for the star and isotropic discrepancy: Niederreiter [Nie72]. For halfspaces, with exact algorithms: Dobkin and Eppstein [DE93]; a cap is a halfspace intersected with the sphere. The author applied it to spherical caps in September 2014, in a Mathematica implementation whose notes state the algorithm on $$\mathbb S^d$$, then in a matrix-based prototype written with L. Theran, and a C implementation by A. Walker followed in 2015; the algorithm (at most $$d+1$$ points capture a cap on $$\mathbb S^d$$) was presented in talks in 2015 and 2016 [TR-2026-2]. An enumerative formula with a complete proof was published later by Heitsch and Henrion [HH21].

<details markdown="1"><summary>Proof of the lemma</summary>

Let $$C$$ be a closed cap with $$f_C>0$$, $$S=X\cap C$$. (1) Shrink $$C$$ concentrically until its boundary reaches the farthest point $$x$$ of $$S$$. (2) Shrink through the nested caps whose boundary passes through $$x$$, until a second point $$y$$ of $$S$$ reaches the boundary; if none does, $$f_C\le\frac1N$$. (3) Move the center along the great circle equidistant from $$x$$ and $$y$$ toward the midpoint of the shorter arc $$xy$$; the radius decreases until a third point reaches the boundary or the cap is the smallest through $$x$$ and $$y$$. (If $$y=-x$$, rotate the hemisphere about the axis $$xy$$ instead.) No step increases the area or loses a point of $$S$$, so $$f_C$$ does not decrease.
</details>
