---
title: Five and six points
atlas: discrepancy
section: results
order: 50
status: report
seal: S-2026-8
refs: [TR-2026-2, Kus26, Disc]
---
$$D_5=u_5/5$$ and $$D_6=u_6/6$$, where

$$
\begin{aligned}
u_5&\in[1.616628254990254,\ 1.616628254990268],\\
u_6&\in[1.672072891057447,\ 1.672072891057457]
\end{aligned}
$$

are roots of the irreducible polynomials

$$
\begin{aligned}
P_5(u)={}&64u^{12}-640u^{11}-352u^{10}+15344u^{9}-23004u^{8}-23384u^{7}-120504u^{6}\\
&+243968u^{5}+562963u^{4}-698538u^{3}-670529u^{2}+545392u+173504,\\
P_6(u)={}&25u^{12}-496u^{11}+3524u^{10}-9120u^{9}-5298u^{8}+69920u^{7}-102348u^{6}\\
&-58272u^{5}+278817u^{4}-207344u^{3}-29312u^{2}+43520u+25600 .
\end{aligned}
$$

The optimal configurations are unique up to rotations, reflections and relabelings: for $$N=5$$, two perpendicular mirror planes and $$8=2N-2$$ worst caps; for $$N=6$$, a twisted triangular antiprism with dihedral symmetry of order 6 and 11 worst caps.

Computer-assisted, with proved error bounds (level 2; exact data level 3), repeated by a second, separately written implementation. Both implementations were written by the same author and implement the same lemmas, so the repetition guards against errors of arithmetic and coding, not against a misapplied lemma. After a code audit (4 November 2026) the proof chain for N = 5 was re-run with the revised core; for N = 6 that re-run is pending. The full proof is not published: it is <span class="sealed">[sealed]</span> as S-2026-8 [Kus26]; the code and data are public [Disc].
