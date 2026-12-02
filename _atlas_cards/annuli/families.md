---
title: The families
atlas: annuli
section: definitions
order: 5
status: report
refs: [TR-2026-1, FHM23, KMc22, CG26, PZ26, Sou26]
---
Every surface in the table is a strip $$\lvert t\rvert\le S$$ in the coordinate $$\zeta=t+i\theta$$, built from a Hill equation $$f''=Tf$$ with $$f_1f_2'-f_1'f_2=1$$ and $$X=\operatorname{Re}\int\Phi\,d\zeta$$, $$\Phi=\tfrac12(f_2^2-f_1^2,\,i(f_1^2+f_2^2),\,2f_1f_2)$$, whose edges $$t=\pm S$$ meet the unit sphere orthogonally [TR-2026-1, §1]. One $$\theta$$-period is a rotation by $$2\pi\cdot\mathrm{rot}$$ about the vertical axis through the centre of the sphere, so the strip closes into an annulus after exactly $$n$$ periods when $$\mathrm{rot}=m/n$$ [TR-2026-1, Lemma 13]. The statements below are about the members listed; none says that every member of a family has been found.

**Critical catenoid and its covers** (rot = 1). $$T\equiv\mu^2$$, $$\mu^2=0.5429057\ldots$$; the $$k$$-fold cover runs around the critical catenoid $$k$$ times ($$n=k$$). The critical catenoid ($$k=1$$) is the only embedded free boundary minimal annulus, and the only immersed one with embedded boundary curves [Sou26]. The $$k$$-fold cover has $$2k-1$$ Steklov eigenvalues below 1 (proved, [TR-2026-1]).

**Genus-one strips.** The potential is elliptic, $$T'^2=2(T-r_1)(T^2-S_2T+P_2)$$ with $$T(0)=r_1$$ the largest root, and the pair is symmetric, $$f_1(-\zeta)=f_2(\zeta)$$; the strip is free boundary on one sphere exactly when the edge equations $$\Psi(S;r_1,S_2,P_2)=0$$ hold. With $$T^*=r_1+S_2$$ they split into three cases [TR-2026-1, §1]:
- *inner band* (case I, $$r_3<T^*<r_2<r_1$$): the family of Fernández, Hauswirth and Mira [FHM23]. It branches from the line of catenoids with rot near $$1/\nu\approx0.6662$$, and the traced branch runs down to rot near $$1/2$$. Members known: 3/5, 4/7, 5/8 and 7/12, proved (computer-assisted, level 2) [TR-2026-1, (N6)]; 3/5 also in [FHM23, proof of Thm 1.1], with one numerically evaluated sign condition, and 4/7, 5/8, 5/9 there "similarly"; an annulus for each rational period on their curve [FHM23, proof of Thm 1.1]; and every $$m/n$$ in $$(1/2,1/2+\eta_0)$$ for some $$\eta_0>0$$ that is not explicit [TR-2026-1, Theorem 19]. Listed: eight closures, computed (level 0), four of them proved.
- *outer band* (case II, $$T^*>r_1>r_2>r_3$$): starts at the soliton strip (rot = ∞) as a real-analytic curve and was continued numerically down to rot near 1. Members known: every rational $$m/n>R_0$$, with $$R_0$$ not explicit [TR-2026-1, Theorem 17]. Whether $$R_0$$ lies below the listed closures is not known. Listed: eleven closures with $$9/8\le\mathrm{rot}\le3$$, computed in [TR-2026-1], and five more that the report names, computed here (level 0); all sixteen pass a Krawczyk test for a Galerkin truncation (level 2, truncated) <span class="sealed">[sealed S-2026-14]</span>.
- *rhombic case* (case III, one real root): no closed annulus was found (computed, not exhaustive). None is listed.

**Genus-two strips.** The potential is a genus-two finite-gap potential in theta-function (Its–Matveev) form on $$y^2=\prod_1^5(\lambda-\lambda_i)$$ [TR-2026-1, §6]. The branch $$x_3=2$$ bifurcates from the outer band at rot* ≈ 1.6440138 (computed). Members known: 18/11, 23/14, 41/25, proved (computer-assisted, Krawczyk test in ball arithmetic) relative to standard finite-gap theory [TR-2026-1, Theorem 7]. Listed: those three, and twelve more of the closures the report finds on this branch, computed here with their invariants (level 0); their truncated Krawczyk tests are <span class="sealed">[sealed S-2026-13]</span>.

The far end of the inner band is related to the annuli of Kapouleas and McGrath [KMc22]: that relation is proved relative to results of [KMc22] whose proofs are deferred to later work, and is noted as such on the entries.

**Pending (level 0, 2 December 2026; not in TR-2026-1).** Each member of the inner band computed so far carries a pole-free soliton of κ* type, giving a free boundary minimal strip in the ball that is not periodic; the outer band carries none. The genus-two branches leaving the outer band at $$x_3=N$$ are trains of these solitons, one every $$N$$ inner-band periods, so genus two joins the two bands. See the Pending table on the [minimal annuli page](/atlas/minimal-annuli/).
