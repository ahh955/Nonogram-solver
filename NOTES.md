# Nonogram solver v5 — build and validation notes

Written from scratch on 4 December 2026 for nonogram-solver-01-run-20261202.
No earlier main.ts was opened or read. The kit rules, practice input clues, and
v3/v4 prose NOTES.md were the only earlier nonogram material consulted. No
practice reference solutions were read by the solver or used to construct it.

## Result

**600,000 on practice: six of ten solved, beating the live v2 score of 500,000.**
The additional solved puzzle is i005 (44 by 43). Keep this candidate available
for the coordinator; this session does not push, bundle, or submit it.

| Instance | Result | Checker points |
| --- | --- | ---: |
| i001 | solved | 1,000 |
| i002 | solved | 1,000 |
| i003 | solved | 1,000 |
| i004 | solved | 1,000 |
| i005 | solved | 1,000 |
| i006 | solved | 1,000 |
| i007 | unsolved, format-valid answer | 0 |
| i008 | unsolved, format-valid answer | 0 |
| i009 | unsolved, format-valid answer | 0 |
| i010 | unsolved, format-valid answer | 0 |

The kit scorer reports answered=10, passed=1, score=600000. Its per-instance
scores.json normalization prints 1000000 for a fully solved instance; the table
above uses the checker's 0–1000 scale.

## What was built and tried

1. **Exact block-placement DAG line DP.** Typed-array suffix counts and a
   forward pass produce exact feasible-cell supports plus fill probabilities.
   Separate Boolean support bookkeeping avoids deductions based on rounding a
   probability to zero or one. Lines are propagated through a dirty queue.
2. **Whole-line decisions and short nogoods (retained under --line).** Select
   the unknown line with the fewest arrangements, up to a cap of 4096. A DP
   suffix score orders the block/gap branches by their additive log marginal
   score. Weighted DFS order is cheap; it does not claim a globally sorted
   list of arrangements. Unranking creates one arrangement at a time, with
   no eager materialization of all arrangements. Saved phases, cached line
   results, Luby conflict restarts, and short decision nogoods are included.
   The default diagnostic version uses the requested touching approximation;
   --full-reasons uses conservative propagated dependency sets instead.
   A budget-counter gap in the initial diagnostic was fixed before the
   reported measurements: every line evaluation, including a cache hit,
   consumes deterministic work, and failing-branch loops check the budget.
3. **Fallback (a): deletion-minimal DP reasons, cell CDCL — the final default.**
   Each forced cell retains the line state that justified it. When conflict
   analysis actually needs that reason, set the cell to its opposite and
   greedily relax assigned antecedent cells while the Boolean DP still finds
   no arrangement. The remaining assignments form a sound deletion-minimal
   reason. This is lazy: unused reasons are never minimized. Two watched
   literals, first-UIP resolution, nonchronological backtracking, activity,
   saved phases and Luby restarts complete the solver.
4. **Fallback (b), min-flip annealing, was not attempted:** fallback (a) already
   solved i005 and achieved the requested score threshold. No earlier coarse
   annealer or earlier SAT implementation was copied.

## Measured i005 search results

- Whole-line, touching reasons, 100,000 work units: unsolved; 1,407 candidates,
  828 conflicts, mean stored nogood length 1.86, maximum depth 4, 1.9 s.
- Whole-line, conservative full dependencies, 1,200,000 work units: unsolved;
  21,878 candidates, 21,361 conflicts, 10,439 stored short nogoods, mean length
  3.30, maximum depth 4, 8.2 s. Short conflicts alone did not solve the search.
- Minimal-reason default, 250,000 work units: unsolved; 2,718 decisions and
  758 conflicts, 4.2 s.
- Minimal-reason default, larger diagnostic budget: **solved** after 679,046
  work units, 4,512 decisions, 1,402 conflicts and 9 restarts, 10.0 s.
  There were 25,990 lazily minimized explanations, averaging 3.77 antecedents,
  and 435,048 Boolean feasibility checks. Learned clauses still averaged
  63.67 literals (maximum 676); this is an observed solve, not a claim that
  all remaining searches now have short clauses or are easy.
- The same default solver solves i006 after 14,320 work units, 60 decisions
  and 27 conflicts (0.7 s in its individual diagnostic).

The times above are separate diagnostic wall measurements and vary with host
load. The successful whole-set grade timings below are the relevant budget
measurements. No timing measurement enters solver decisions.

## Final runtime policy

The default solver is the minimal-reason solver, not the approximate touching
nogood diagnostic. A puzzle with at most 2500 cells gets 850000 deterministic
work units; larger puzzles get 120000. These thresholds depend on puzzle size,
not instance IDs or practice answers. Work counts both line propagation and
reason-minimization feasibility calls. Propagation can finish its current
batch slightly beyond a work boundary. Restarts depend only on conflicts.

Every purported solution is checked against all row and column clues. On
budget exhaustion a correctly sized fallback grid is still written. The
entry reads no clock and has no random search variation. The harness's
MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR supply path stand-ins for the local
process driver; the normal container paths remain /input and /output.

## Verification

- Exact DP: 10,000 random lines of length 1–11 compared against exhaustive
  enumeration; arrangement counts, each forced/unknown cell, fill marginals,
  and Boolean feasibility all agree. Lazy unranking additionally checked
  against exhaustive feasible-arrangement sets on the first 1000 cases.
- Seven explicit edge cases passed: empty and filled 1x1; a full 5x1 line;
  1x5; separated blocks in 5x1; all-empty CRLF input with trailing clue
  whitespace; and a full square. Contradictory 1x1 is not marked solved.
- 200 further deterministic random planted puzzles up to 7x7 all solved and
  passed the independent clue validation.
- Direct practice execution: i001–i006 solved; i007–i010 unsolved; 22.751 s
  on that diagnostic run.
- Kit grade-local, process driver, two executions: **600000**, answered 10,
  passed 1, **14.7 s and 15.6 s**. The kit reports **L1 regrade reproduced
  byte for byte**. Slowest execution is 26% of the 60-second wall budget.

The successful kit invocation used --worktree before committing, so it tested
this session's main.ts rather than the initial commit, which had no entrypoint.
Kit commands were run without changing any kit files. This host uses Node
24.22.1; the competition entry image uses Node 22.23.4. main.ts is 19,185 bytes. The entry itself uses
plain JavaScript-compatible TypeScript and built-in Node modules only.

### Host-only local-grader compatibility workaround

The ordinary kit command was tried first. On this host Node's spawnSync
reports error=EPERM alongside status=0 and successful subprocess output,
including for git --version and git init. Asynchronous spawn works normally.
For the successful local grade a preloader in /tmp/nonov5-node-compat.mjs
cleared only that spurious error when code=EPERM AND status=0, and synchronized
Node's built-in ESM exports. All nonzero exits and failures without a completed
successful exit retain their errors. This preloader is tooling only: it is
not part of the entry, is not imported by main.ts, and is not needed by the
entry. The kit still verified all 46 files and the practice dataset digest.

Reproduce in an ordinary environment, from the kit directory:

    node cli/makefun.mjs grade-local --kit . --bot /home/hatch/workspace/makefun-nonogram-20261202-v5 --driver process

On this particular host, add --import /tmp/nonov5-node-compat.mjs after node.
The final committed candidate is also regraded after committing; its output
and timing are recorded in the handoff message.

Local checks require no installed packages:

    node main.ts --selftest
    node main.ts --one /path/to/puzzle.txt --budget 850000
    node main.ts /path/to/input /tmp/nonogram-output

## Remaining limits and handoff

The four 60–70-cell-wide puzzles i007–i010 remain unsolved under the final
budgets. There is no evidence here that larger budgets would solve them within
the set's wall budget. Practice success does not guarantee the hidden set's
score or runtime. No Docker/Node-22 container measurement was available.

README.md was left untouched. .write-proof is deliberately left in place for
the coordinator and is not committed. The original workspace mounts .git read-only, so git config/add/commit cannot
write its metadata here. A local clone at /tmp/nonov5-final-commit contains
the final commit, main.ts and these notes. The root workspace still contains
the same authored files; its initial branch could not be advanced. The
coordinator can fetch the commit from that local clone in its own environment.
No push, bundle or submission was made.
