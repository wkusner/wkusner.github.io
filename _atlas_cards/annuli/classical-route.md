---
title: A classical route
atlas: annuli
section: results
order: 20
status: report
refs: [N-2026-1, Joa46, Hop51, Fab23, Kra25, Spe73, Min03, FS16, KM24, PC-2020-1]
---
A proof of the uniqueness theorem by classical topology and convex geometry until the last step [N-2026-1]. Notation: $$\nu$$ the normal, $$A$$ the second fundamental form, $$u=x\cdot\nu$$, $$r=\lvert x\rvert$$, $$n=x/r$$, $$L$$ the total edge length.

0. **Edges.** Each edge is a line of curvature, of geodesic curvature $$1$$ in $$\Sigma$$ [Joa46].
1. **No umbilics.** The Hopf differential is holomorphic [Hop51]; doubling across the edges and Poincaré–Hopf on the torus leave no umbilics. So $$K_\Sigma<0$$ and $$A(\tau,\tau)\ne0$$ on the edges.
2. **Convex edges.** Each edge is strictly convex in $$\mathbb S^2$$ and lies in an open hemisphere (cf. [KM24, Cor. 4.2(ii)], [PC-2020-1]).
3. **The Gauss map is one-to-one**, by gluing caps along the polar curves of the edges. By Gauss–Bonnet, its image has area $$L<4\pi$$.
4. **The support function $$u$$ has one sign.** $$\Delta\tilde u+2\tilde u=0$$ on the Gauss image, $$\tilde u=0$$ on its boundary; a nodal domain has area $$\ge2\pi$$ by Faber–Krahn on the sphere [Fab23, Kra25, Spe73].
5. **The radial projection is one-to-one:** $$\Sigma$$ is an embedded radial graph.
6. **The torque body** $$K$$ exists (see Definitions).
7. **$$\sigma_1=1$$.** For $$f=r\,g\circ n$$, $$Q(f)=\int_\Sigma\lvert\nabla f\rvert^2-\int_{\partial\Sigma}f^2=-6\,V(K,K_g,K_g)$$, and Minkowski's quadratic inequality [Min03] makes $$Q$$ nonnegative on a hyperplane; so $$\sigma_1\ge1$$.
8. **The catenoid.** A free boundary minimal annulus whose coordinates are first Steklov eigenfunctions is the critical catenoid [FS16, Thm. 6.6].
{: start="0"}
