# v8

Authored from scratch after write-proof, using the brief, kit rules, practice clues and v7 prose notes. No earlier main.ts, baseline source, or reference grid was read. LICENSE is unchanged from the kit starter.

One stride-based function handles both axes with an unfolded separator/block automaton, normalized forward tables, two backward vectors and extrinsic log odds. Damping is 0.5; probability floor 1e-9. Reinforcement is e/2000 times combined belief. After 400 sweeps, validate clues. If invalid, reset and run 600 sweeps with additional prior 3*sin(123*j)*max(0,1-e/200). This deterministic bias vanishes after 200 sweeps. Always write the last grid. No DFS, propagation, randomness, clock, network or dependencies. Unseen convergence is not guaranteed.

The requested unchecked single pass failed. Validation/retry is the retained exception; work per attempt stays fixed. The final framework was built directly, without first implementing DFS or propagation.

| Experiment | Bytes | Score | Wall s |
|---|---:|---:|---:|
| Single pass 1000 | 1649 | 900000 | 41.580 |
| Biased pass 600 | 1694 | 600000 | 30.802* |
| Backward vectors, unbiased 600 | 1598 | 900000 | 20.348 |
| Retry 600+600 | 1869 | 1000000 | 25.623 |
| 400+400, reverted | 1868 | 900000 | 16.567 |
| 400+600 | 1885 | 1000000 | 17.651 |

*Shared CPU during some tuning. Other schedule/floor/clamp/bias diagnostics tested only i008. Final algebraic golf removes redundant clearing and an inactive cap: 1858 bytes.

Kit process grading of final code: score 1000000, answered 10, passed 1; executions 18.7/17.5 s; L1 reproduced byte for byte. Documentation was subsequently shortened. Two final grade logs/hashes are /tmp/v8-grade-final-a.log and /tmp/v8-grade-final-b.log.

| Instance | Points | Status |
|---|---:|---|
| i001 | 1000 | solved |
| i002 | 1000 | solved |
| i003 | 1000 | solved |
| i004 | 1000 | solved |
| i005 | 1000 | solved |
| i006 | 1000 | solved |
| i007 | 1000 | solved |
| i008 | 1000 | retry solved |
| i009 | 1000 | solved |
| i010 | 1000 | solved |

External tooling passed 423 exhaustive weighted line cases (length <=8) and seven integration cases: blank/zero empty clues, empty/full 1x1, full row/column, CRLF with trailing spaces. No --selftest mode is shipped. Tools: /tmp/{linecheck-v8,check-v8,edge-v8}.mjs.

Grade from kit: `node --import /tmp/v8-node-compat.mjs cli/makefun.mjs grade-local --kit . --bot /home/hatch/workspace/makefun-nonogram-20261202-v8 --driver process --worktree`. The tooling-only preloader clears spurious spawnSync EPERM only for status 0; main never imports it. Host Node 24, entry targets Node 22 with stable node:fs and plain JS.

No commit, push, bundle or submission. v7 untouched. Leave .write-proof for coordinator removal before commit.
