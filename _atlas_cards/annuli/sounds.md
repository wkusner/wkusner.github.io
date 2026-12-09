---
title: What the annuli sound like
atlas: annuli
section: results
order: 90
status: computed
refs: [FS11, TR-2026-1v2]
---
A tensioned membrane whose mass sits on its rims rings by the Steklov problem: the interior is light, so the displacement is harmonic at every instant, and the heavy rims feel only the membrane's pull, $$\tau\,\partial_\eta u=\rho\,\ddot u$$. A mode with eigenvalue $$\sigma$$ rings at $$\omega^2=\tau\sigma L/M$$, where $$M$$ is the total rim mass and $$L$$ the boundary length of the surface in the unit ball. So every free boundary minimal surface is a bell, and its partials are $$\sqrt{\sigma_k/\sigma_1}$$.

**It can be built flat.** Harmonic functions do not see a conformal change, so the spectrum depends only on the conformal structure and on the length element of the boundary. Every annulus here is conformally a flat round annulus; its bell is that flat annulus with beads on the rims whose mass per length follows the conformal stretch of the surface's boundary. Self-intersections disappear, and inversion in the sphere gives the same instrument again.

**Two exact cases.** The flat disk has $$\sigma=0,1,1,2,2,\dots$$: a perfect string in the tuning pitch $$\propto\sigma$$. The critical catenoid is conformal to the cylinder $$[-h,h]\times S^1$$ with $$h\tanh h=1$$, and its spectrum is

$$
\sigma\in\{0,\,1\}\cup\{\,nh\tanh(nh),\ nh\coth(nh)\ \text{(each twice)}:\ n\ge1\},
$$

so its flat bell has radius ratio $$e^{2h}=11.016\ldots$$ and equal bead mass on the two rims. As a bell its second partial is $$h=1.1997\ldots$$, within half a cent of a minor third.

**Computed.** Steklov and drum spectra (32 and 16 tones) of 23 surfaces: the disk, the critical catenoid, FHM 3/5, 5/8, 7/12, outer bands 2/1, 3/2, 5/3, 11/10, genus two 18/11, 23/14, 41/25, four exterior duals, and seven strips from [TR-2026-1v2], by linear finite elements on grids of about 24 000 points (strips and duals on their flat models, which have no holes at the poles). The coordinates come out as eigenfunctions with $$\sigma=1$$ to residuals $$2\cdot10^{-5}$$ to $$6\cdot10^{-2}$$; on the soliton strip two independent discretizations agree to $$0.2\%$$. The solitons trap tones: on the soliton strip three modes keep 75% to 99% of their rim energy in the middle third of the window. The genus-two closures and their Steklov counts are <span class="sealed">[sealed S-2026-13]</span>, outer band 11/10 <span class="sealed">[sealed S-2026-14]</span>.

**As Chladni plates.** A stiff free plate cut to each flat model rings by bending, not tension (Kirchhoff, $$\nu=0.3$$; Morley elements, which agree with Leissa's free square plate to $$0.2\%$$ and with the free circular plate to $$0.5\%$$). A bare ring plate knows only its radius ratio: thin rings all sound alike, with tones near $$1,\,2.77,\,5.28$$. Loaded with the surface's rim beads (as heavy as the plate), each annulus gets its own figures again.

Play them, see their nodal domains and sand figures, and read off bead weights and a circuit (an inductor lattice with rim capacitors) in [The Steklov Bells](/steklov-bells/).
