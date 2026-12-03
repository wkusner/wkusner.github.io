---
title: "What was checked"
atlas: designs
section: results
order: 20
status: computed
refs: [HS96, HSD]
---
Records: 66 coordinate sets for 38 values of $$N$$ between 1 and 40 (one to two inequivalent sets each).

- **Moment test.** A separate script recomputes the largest residual over the monomials $$x^ay^bz^c$$, $$c\in\{0,1\}$$, $$a+b+c\le t$$, from the stored coordinates; the sphere means are exact rationals. All 66 pass at $$10^{-11}$$; the largest is $$2.4\cdot10^{-14}$$ (N = 38, group $$D_6$$). Unit length passes at $$10^{-12}$$ for all.
- **Legendre test.** A second, independently written test of $$\sum_{x,y}P_k(\langle x,y\rangle)/N^2$$ for $$k\le t$$ passes for all 66, largest $$2.1\cdot10^{-16}$$. The same sets fail at strength $$t+1$$ (smallest residual $$2.4\cdot10^{-3}$$), so the tests are not vacuous.
- **Refined records.** The 23 level 1 records (one for each N from 2 to 24) have a 40-digit residual recomputed at 60 digits from the stored decimal strings: all below $$10^{-30}$$, almost all near $$10^{-41}$$; the exception is N = 20 ($$2.7\cdot10^{-33}$$).
- **Strength against the table.** The strength found equals $$\tau(N)$$ of the table for every N in 1 to 40 except **N = 29 and N = 37**, where nothing was found (the search needs more generic orbits); no set of strength $$\tau(N)+1$$ was found anywhere. These are statements about this search only, not evidence about existence.
- **The table itself is not verified.** The source pages could not be re-read for this page. As a partial check, the table's $$\tau(N)$$ for N ≤ 40 agrees with the existence lists for $$t\le 8$$ that the authors state in [HS96], as recalled from memory, not re-read; treat that as a consistency check, not a verification.
- **Not done.** No set has been compared with the authors' coordinates (congruence is open). No exact coordinates, no interval proofs. $$N=9$$, $$t=3$$ was not found; its existence is open in the literature.
