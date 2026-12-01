---
title: Sticky exploration
atlas: tammes
section: techniques
order: 40
status: computed
refs: [BBK14, OS19]
---
A search for critical configurations of the min-type function $$r$$ [BBK14, OS19].

- **Held set** $$H$$: the contacts made so far, kept at a common cosine $$c$$ on the equal-contact variety $$E_H$$.
- **Sticky growth** moves on $$E_H$$, modulo rotations, along the steepest decrease of $$c$$ (so $$r$$ increases); **sticky shrink** is the reverse. New contacts join $$H$$ when they reach $$c$$.
- **Lagrange point:** the indicator $$\lambda=\lvert Pe_c\rvert^2$$ vanishes ($$P$$ the projector onto the kernel of the constraints), exactly when some self-stress of $$H$$ has nonzero sum. There a Newton step solves the square KKT system, and a linear program tests for a balanced stress; if one exists, the run stops at a candidate critical configuration.
- **Release rule:** otherwise the held contact with the most negative entry of the canonical stress is released, and kept released only if it opens on the next piece.
- **Descending and ascending release:** start from a known critical configuration, drop contacts and shrink, or leave a saddle along an ascending direction and grow. The end points give edges of the Morse complex.

$$r$$ is monotone along a run, up to $$10^{-12}$$ at events. Every output is double precision (level 0): a candidate, never a verification. None of the modes is complete.
