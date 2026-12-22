---
title: Verification
atlas: tammes
section: techniques
order: 50
status: cited
refs: [Kra69, Rum10, kisscrit]
---
- **Krawczyk boxes** [Kra69, Rum10]: for a nondegenerate critical configuration, existence and uniqueness of a zero of the square KKT system in a box, the exact contact graph and a positive stress, in interval arithmetic.
- **Exact verification:** every identity and inequality checked in $$K=\mathbb Q(c)$$, with $$c$$ given by its minimal polynomial; signs are decided on a rational interval containing exactly one root (Sturm). Floating point decides nothing.

For $$N=12$$ above $$r=1$$: a Krawczyk test of the KKT system was run for the ten saddles, with a script that has not been checked, (existence, contact graph and positive stress in interval arithmetic); their co-index is read by a floating-point eigensolver with an assumed bound. Eight of the twelve types, six saddles among them, are exact (level 3), co-index included; the other four saddles are at level 1 [kisscrit, TR-2026-3].
