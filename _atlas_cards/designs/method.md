---
title: "How the sets were found"
atlas: designs
section: techniques
order: 10
status: computed
refs: [HS96, Wom18]
---
For a rotation group $$G$$ (cyclic, dihedral, tetrahedral, octahedral or icosahedral), a choice of special orbits on the axes and some generic orbits with $$|G|g+\dots=N$$ points, the moment residuals are minimized by random-start least squares, groups from the largest down. Sets are deduplicated by the sorted Gram entries. For $$N\le24$$ one set per $$N$$ is refined by Gauss–Newton at 40 digits. Code and records: the Discrepancy repository (`capdisc/designs/`, branch `capdisc`); the page data is built by `_scripts/designs_import.py`. The search covered a limited choice of orbit types, with 12 starts and a time limit, so finding nothing (N = 29, 37, and every $$\tau+1$$) does not mean that nothing exists.
