# Nonogram solver — v2 rebuild (4 Dec 2026, ~15:00 WIB)

Rebuilt main.ts from scratch (never read the v1 file). Same score, far smaller.

## What changed
- One exact DP per line (forward table + reversed table for the backward
  direction) gives forced-filled and forced-empty cells. No placement
  enumeration. Propagation runs full passes (rows, transpose, columns,
  transpose) until the grid is stable. If stuck, backtrack on the first
  unknown cell ('#' then '.') on a copy; contradiction throws, caught at
  the guess branch. Work is node-counted (refine calls), never wall clock,
  so runs are deterministic. Work limit 30,000 per puzzle.
- main.ts: 9,970 -> 2,222 bytes. Entry total (main.ts + README + NOTES):
  14,945 -> 5,079 bytes.

## Results (kit grade-local --worktree, --driver process)
- Score 500,000 (5/10): i001, i002, i003, i004, i006 solved (1,000,000
  each); i005, i007, i008, i009, i010 score 0. Same 5 as v1.
- Wall: 19.4 s and 23.6 s (two executions) of the 60 s budget. L1 regrade
  reproduced byte for byte (deterministic).
- i006 needs 14,304 work; limit 30,000 gives 2x headroom.

## What still fails
- i005 (44x43) and i007-i010 (60-65 wide): propagation fixes almost
  nothing (fill ratio ~0.51, near the 0.5 ambiguity line) and the search
  burns the work budget. Tried: marginal-guided branching, probing,
  row-by-row DFS, greedy rows, 10M-work search, flipped guess order —
  none cracked i005. These need a stronger line/order heuristic, not
  more work.
- Failing instances write an all-'.' grid (valid format, 0 points).

## Edge cases (own tests, all pass)
- Empty clue ("0"), full line, 1x1, 1x5, 5x1, CRLF line endings,
  trailing spaces on clue lines.

## Answers to the two kit questions
- (a) Time limit is 60 s for the WHOLE SET (10 puzzles), not per puzzle.
- (b) The judge does NOT force a type-check (Node strips types natively),
  so main.ts has no type annotations.
