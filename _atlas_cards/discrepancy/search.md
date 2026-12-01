---
title: Search, and the sticky area flow
atlas: discrepancy
section: techniques
order: 50
status: planned
refs: [BBK14, OS19]
---
**Search (used).** Sequential linear programming on the frozen max-function $$F_X$$: at each step the active caps are linearized and a small linear program finds the best move in a trust region. Many thousands of starts (random, electrostatic, symmetric rings, spirals, perturbations of the best found), grouped up to rotation, reflection and relabeling.

**Sticky area flow (planned).** The cap-discrepancy instance of the sticky flow of the [Tammes page](/atlas/tammes/#sticky-exploration): a cap that reaches the current maximum is held; held caps move together on the equal-value variety $$\{\tilde f_C=D,\ C\in H\}$$; a held cap is released by the sign of its balance weight, as a contact is released by the sign of its stress; events (a cap becoming active, a weight reaching zero) are polynomial conditions. For min-type and max-type functions see [BBK14, OS19].

The output of any search is computed (level 0) and never a proof.
