# Nonogram Solver v7

From-scratch deterministic solver using weighted line belief propagation, exact support propagation, and bounded search on the remaining uncertain cells.

Run `node main.ts` in the contest sandbox, `node main.ts --selftest` for exhaustive DP checks, or `node main.ts --experiment` for reproducible planted-puzzle tests. See NOTES.md for design and measured results.
