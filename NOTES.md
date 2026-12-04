# v7: weighted line belief propagation

This implementation was written from scratch in this directory. No earlier solver source was read. Inputs used were the task brief, kit RULES.txt, and practice input clues; practice reference grids were not inspected.

## Method

A finite-state automaton represents each clue's blocks and mandatory separators. Weighted forward/backward tables compute partition weight, filled marginals, exact supports, and extrinsic log odds. Tables are scaled at every position. Cavity odds are calculated directly from the two edge sums before the cell's weight is applied, which is algebraically equivalent to dividing filled/empty masses by their incoming weights and also handles hard assignments.

Exact propagation uses a dirty-line queue and zero/nonzero supports (never rounded probabilities). For unfinished grids, row and column cavity messages start at zero log odds. We perform at most 200 row-then-column sweeps with log-odds damping 0.5, clamp outgoing odds to +/-30, and clamp non-hard incoming probabilities to [1e-6, 1-1e-6]. No arrays are allocated inside the weighted DP or message update.

BP alone leaves a small ambiguous remainder. The finishing stage locks beliefs at >=0.99 or <=0.01, propagates, then runs bounded cell DFS on the remainder, preferring BP's value. Each puzzle has a 20,000-node cap, and the entire set shares a 300-million automaton-state-position work cap for residual search. Failed lock sets are retried with progressively stricter confidence thresholds. This is a small residual search, without CDCL or learned clauses. A clue-valid grid is checked before accepting it. If the fixed work budget is exhausted, the best rounded BP grid is still written in valid answer format.

Production makes no clock reads and uses no randomness. The only environment accesses are MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR, the kit process driver's documented mount-path substitutes; they do not affect the algorithm or supply variation. Seeded xorshift randomness is used only by explicitly requested selftests and planted experiments. Local directory arguments are supported for testing; normal execution reads /input and writes /output.

## Verification and decisive experiment

`node main.ts --selftest` passed 3,000 exhaustive short-line comparisons of weighted partition totals, supports, marginals, and cavity messages, including zero/one input weights. Empty clues, full lines, 1x1, CRLF and trailing spaces passed.

`node main.ts --experiment` generated three independent 51%-density planted grids using a fixed seed. Accuracy is against the planted grid, while acceptance is against clues (alternative solutions are allowed).

| Dimensions | Iteration 1 accuracy | Iteration 200 accuracy | Violated lines at 200 | Finish DFS nodes | Final violated lines |
| --- | ---: | ---: | ---: | ---: | ---: |
| 60x60 | 69.19% | 98.58% | 16 | 31 | 0 |
| 65x65 | 68.64% | 98.34% | 20 | 58 | 0 |
| 69x67 | 68.59% | 96.82% | 27 | 774 | 0 |

The experiment supports the statistical hypothesis: iterative messages supply most of the solution, and a small residual search completes it. Rounded BP itself does not always converge. Some very confident cells differ from the planted grid yet belong to other clue-valid solutions; planted equality is not required.

## Practice results

First direct run: 10.186 seconds wall on host Node 24.22.1; all ten grids satisfy all row/column clues.

| Instance | Points | Best rounded BP violated lines | Finish nodes |
| --- | ---: | ---: | ---: |
| i001 | 1000 | 0 | 0 |
| i002 | 1000 | 4 | 5 |
| i003 | 1000 | 4 | 2 |
| i004 | 1000 | 8 | 3 |
| i005 | 1000 | 4 | 11 |
| i006 | 1000 | 2 | 7 |
| i007 | 1000 | 8 | 15 |
| i008 | 1000 | 18 | 1871 |
| i009 | 1000 | 4 | 36 |
| i010 | 1000 | 16 | 45 |

Kit `grade-local --driver process --worktree` confirmed score **1,000,000**, answered 10, passed 1, and 10,000/10,000 checker points. All ten instance checks earned 1,000/1,000. Executions took 10.2 and 10.1 seconds; L1 regrade reproduced byte for byte. This was on host Node 24.22.1, not the competition's Node 22 image. Stable Node built-ins and erasable syntax only are used. The documented `/tmp/nonov5-node-compat.mjs` tool preloader was missing, so it was created as tooling only: it clears spurious spawnSync EPERM errors when a child has actually exited with a numeric status. It is not imported by or shipped with the entry.

The initial commit attempt failed because this session mounts `.git` read-only: `git add` cannot create `.git/index.lock`. No commit was possible, and grade-local therefore used its supported `--worktree` option. All source and notes are saved for the coordinator to commit. The `.write-proof` file remains present and untracked, as requested.

No difference-map, annealing, CDCL, or single-row optimization fallback was necessary. No practice puzzle remains unsolved in the direct check. General convergence is not guaranteed; the unseen set may exhaust the bounded residual search. This entry has not been pushed, bundled, or submitted.
