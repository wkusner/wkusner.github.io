---
title: Four points
atlas: discrepancy
section: results
order: 40
status: proved
refs: [EHM05]
---
An isosceles tetrahedron inscribed in $$\mathbb S^2$$ is, up to rotation,

$$
(p,q,r),\ (p,-q,-r),\ (-p,q,-r),\ (-p,-q,r),\qquad p,q,r>0,\ p^2+q^2+r^2=1 .
$$

**Theorem.** Every configuration of four points has $$D(X)\ge\frac38$$, with equality exactly for the isosceles tetrahedra with

$$
\frac1{p^2}+\frac1{q^2}+\frac1{r^2}=16\qquad\text{and}\qquad\max(p,q,r)\le\frac34 .
$$

Up to permutation the optimal tetrahedra form one arc; all their faces lie at distance $$\frac14$$ from the center. The regular tetrahedron has $$D=\frac5{12}$$. Proved by hand, 2015; one endpoint of the arc appeared in talks from 2015 on.

**Lemma** [EHM05, Thm. 2.1]. A tetrahedron that contains the center of its circumscribed sphere in its interior, with its four face planes at equal distance from that center, is isosceles.

<details markdown="1"><summary>Proof of the lemma</summary>

Let $$O$$ be the center, $$R$$ the circumradius and $$h$$ the common distance to the faces. The foot of the perpendicular from $$O$$ to a face plane is equidistant from the three vertices of that face, so it is the face's circumcenter; it is also where the sphere of radius $$h$$ about $$O$$ touches the face, so it lies inside the face. Every face has circumradius $$\rho=\sqrt{R^2-h^2}$$ and contains its circumcenter. An edge of length $$\ell$$ subtends at the circumcenter of either adjacent face the angle $$\theta$$ with $$\ell=2\rho\sin\frac\theta2$$, $$0<\theta<\pi$$, so $$\theta=\theta_e$$ depends only on the edge. In each face the three angles add up to $$2\pi$$. With opposite edges $$a,a'$$, $$b,b'$$, $$c,c'$$:

$$
\theta_{a'}+\theta_{b'}+\theta_{c'}=\theta_{a'}+\theta_b+\theta_c=\theta_a+\theta_{b'}+\theta_c=\theta_a+\theta_b+\theta_{c'}=2\pi .
$$

Subtracting gives $$\theta_{b'}+\theta_{c'}=\theta_b+\theta_c$$ and $$\theta_{b'}-\theta_{c'}=\theta_b-\theta_c$$, so $$\theta_b=\theta_{b'}$$, $$\theta_c=\theta_{c'}$$, and similarly $$\theta_a=\theta_{a'}$$. Opposite edges have equal lengths.
</details>

<details markdown="1"><summary>Proof of the theorem</summary>

*Lower bound.* The pairing bound with $$N=4$$.

*Equality forces equal faces at distance $$\frac14$$.* Suppose $$D(X)=\frac38$$. By the equality clause, no four points are concyclic, and each circle through three of them bounds two caps with $$f=\frac38$$. For the face opposite $$x_k$$, let $$C_k$$ be the cap of its circle not containing $$x_k$$. Then $$f_{C_k}=\frac34-\sigma(C_k)$$ and $$f_{C_k'}=\sigma(C_k)$$; both equal $$\frac38$$, so $$\sigma(C_k)=\frac38$$ and the face plane is at distance $$\frac14$$ from $$O$$, with $$x_k$$ and $$O$$ on the same side. So $$O$$ is inside the tetrahedron, at distance $$\frac14$$ from all four faces, and by the lemma the tetrahedron is isosceles.

*The face condition.* Every face plane of the isosceles tetrahedron has the form $$\pm x/p\pm y/q\pm z/r=-1$$, at distance $$t=(p^{-2}+q^{-2}+r^{-2})^{-1/2}$$ from $$O$$; $$t=\frac14$$ is the first condition.

*The remaining caps.* By capture it remains to check the six smallest pair caps. For the edge from $$(p,q,r)$$ to $$(p,-q,-r)$$ the smallest cap has boundary plane $$x=p$$, contains two points and has area $$\frac{1-p}2$$, so $$f=\frac p2$$; the other edges give $$\frac q2,\frac r2$$. Hence

$$
D(X)=\max\Bigl(\tfrac38,\ \tfrac p2,\ \tfrac q2,\ \tfrac r2\Bigr),
$$

which equals $$\frac38$$ if and only if $$\max(p,q,r)\le\frac34$$.
</details>
