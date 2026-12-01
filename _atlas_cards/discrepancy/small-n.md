---
title: "One, two and three points"
atlas: discrepancy
section: results
order: 30
status: proved
refs: [TR-2026-2]
---
$$D_1=1$$ and $$D_2=D_3=\frac12$$. For $$N=2$$ the optimal configurations are the antipodal pairs. For $$N=3$$ they are the triples on a great circle whose three consecutive arcs are all at least

$$
g^*=2\arccos\tfrac23\approx96.38^\circ .
$$

Proved by hand [TR-2026-2, Thm. 2].

<details markdown="1"><summary>Proof</summary>

$$N=1$$: the point itself is a cap with $$f=1$$.

$$N=2$$: apply the pairing identity to a great circle through both points: $$D\ge\frac12(f_C+f_{C'})=\frac12$$. If the points are not antipodal they lie in an open hemisphere $$\{\langle y,u\rangle>0\}$$, and a closed cap $$\{\langle y,-u\rangle\ge-\delta\}$$, slightly larger than the opposite hemisphere, contains neither point and has area $$>\frac12$$; its complementary cap $$C$$ then has $$f_C>\frac12$$. For antipodal points, a closed cap containing both has $$t\le0$$, so area at least $$\frac12$$ and $$f\le\frac12$$; a cap containing one point has $$f\le\frac12$$. So $$D=\frac12$$.

$$N=3$$: the pairing bound gives $$D\ge\frac12$$. Equality forces the circle through the three points to bound two caps with $$f_C=f_{C'}=\frac12$$; both contain all three points, so $$\sigma(C)=\sigma(C')=\frac12$$ and the circle is a great circle. For two consecutive points at angular distance $$\theta$$, the smallest cap through them has area $$\frac12(1-\cos\frac\theta2)$$ and contains these two points, so $$D\ge\frac23-\frac12(1-\cos\frac\theta2)$$, which is $$\le\frac12$$ exactly when $$\cos\frac\theta2\le\frac23$$. Conversely, if all three arcs are at least $$g^*$$, the caps of $$\mathcal C(X)$$ are the two hemispheres, with $$f=\frac12$$, and the three smallest pair caps, each containing only its two points, with $$f\le\frac12$$. So $$D=\frac12$$.
</details>
