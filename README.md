# Nonogram Solver

Exact nonogram solver for make.fun's "Build the best nonogram solver, 2 December 2026" bounty ($150, free entry).

How it works: an exact DP per-line solver (forward/backward prefix tables, fuzz-verified against brute force) computes forced-filled and forced-empty cells, queue-driven propagation runs to a fixed point, and an iterative depth-first search on the most-constrained unknown cell (filled first) finishes puzzles that line solving alone cannot. The search is budgeted by node count (7,000), never by wall clock, so two runs write identical bytes.

Run: `node main.ts` (Node 22). It reads `/input/<id>/puzzle.txt` and writes `/output/<id>/solution.txt` (`#` filled, `.` empty, one line per row). `MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` override the defaults.

Practice score (kit grade-local, 10 puzzles): 500,000 — 5 of 10 solved (i001–i004, i006) in 15.7 s of the 60 s budget, deterministic.
