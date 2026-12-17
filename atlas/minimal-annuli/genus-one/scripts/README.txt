Verification scripts for the genus-one proof tree
=================================================

These are the scripts that the proof cards cite ("check G3 of verify_gradient.py").  Each one runs by itself:

    pip install sympy mpmath numpy
    cd scripts
    python3 verify_gradient.py              (and so on; run from this folder, so that the imports in
                                             case2/ and case3/ find their helpers: cd into that folder)

A script prints one line per check and, at the end, a summary.  "Exact" checks are identities in computer
algebra (sympy); "computed" checks are floating point (mpmath, 25 to 50 digits) with no error bound, and are
marked so in the cards.  No step of a proof rests on a computed check alone.

Where a script mentions "the working note of Step n", it refers to the author's private working note from which
that Step's cards were written; the cards are the public text.

The scripts are released under the MIT licence (LICENSE in this folder).  SHA256SUMS in the folder above covers
every file.

Scripts, the Step of the tree they serve, and what they check:

  normal/verify_normal.py            Step 1   the normal form, the Bloch pair, the Floquet lemma, Theorem U (c), Proposition DICT
  normal/verify_finite.py            Step 1   finite type for annuli (Theorems INT, FIN)
  verify_edge_ring.py                Step 2   the edge ring and the edge relations (Lemma 0, Lemma 1')
  spot_edge_system.py                Step 2b  a computed count of the solutions of the edge system
  realq/verify_realq.py              Step 2a  Theorem Q: one edge makes the cubic real
  realq/jet_rank.py                  Step 2a  computed: the edge conditions as Taylor conditions
  realq/check_q_endtoend.py          Step 2a  the chain of Theorem Q on genus-one edges, end to end
  genus0/verify_genus0.py            Step 3   spectral genus zero: the critical catenoid
  verify_edge_uniformization.py      Step 4   the chart of pattern I and Theorem U (b)
  verify_gradient.py                 Step 4   Theorem G, Lemma B and the identities of Step 4
  check_gradient_mp.py               Step 4   computed: Theorem G against numerical differentiation
  verify_catenoid_end.py             Step R   Lemma N: the catenoid end of the inner band
  case2/c2.py                        Step 5   helper: the chart of pattern II (imported by check_grad2_mp.py)
  case2/verify_case2.py              Step 5   the chart of pattern II, Theorem G-II, Lemma B-II
  case2/verify_case2b.py             Step 5   Lemma I, the involution identities, Lemma A, Theorem T2
  case2/verify_case2_sym.py          Step 5   exact checks of Step 5 written independently of verify_case2.py; S4 is the diagonal
  case2/check_grad2_mp.py            Step 5   computed: Theorem G-II against numerical differentiation
  case3/c3lib.py                     Step 6   helper: the integrals of case III (imported by verify_case3.py)
  case3/verify_case3.py              Step 6   case III, one real root and a complex pair (side nodes)
  centre/verify_centre.py            Step 6   Lemmas S, D, M, V: the centre of the sphere of a line
  centre/verify_centre_sym.py        Step 6   exact checks of Lemma D written independently of verify_centre.py
  walls/verify_walls.py              Step 7   cubics with a multiple root
  walls/verify_w1.py                 Step 7   Theorem W1: the soliton strip
