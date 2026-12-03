# Nonogram solver — build PAUSED (hold, 2 Dec ~21:00 WIB)

Iding switched priority: gardening game first (closes 3 Dec 05:00 WIB). Nonogram closes 4 Dec 19:00 WIB — resume after gardening is submitted.

## Where it got to
- **Nothing built yet.** No main.ts written, no tests run, no score.
- Codex (via Xingchi, gpt-6.1-sol) was started twice and killed both times before writing the solver:
  - Run 1 (PID 6388): killed ~1 min in, before any file, to add the golf instruction to the brief.
  - Run 2 (PID 6551): killed ~2 min in on the HOLD instruction. It had only done the write-proof (`.write-proof`, 6 bytes) — no main.ts, no verifier, no test run.
- Build dir holds only: LICENSE (copied from kit starter) + .write-proof. Log: ~/workspace/makefun-nonogram-20261202-codex.log (16,589 bytes, second run).

## What was read (kit)
- competition.yaml, starter/main.ts, rules/instance.yaml, RULES.txt (grade-local section).
- puzzle.txt format (from generate.mjs header): line 1 "<width> <height>", then height row-clue lines, then width column-clue lines; empty clue is "0".
- Practice sizes: i001 22x17, i002 23x20, i003 30x24, i004 26x21, i005 44x43, i006 49x40, i007 61x66, i008 60x67, i009 65x69, i010 65x68.
- Grade-local: `node cli/makefun.mjs grade-local --kit . --bot <repository> --driver process` (docker NOT installed on this VM; run from unsandboxed exec — Codex sandbox fails with EPERM).
- Did NOT read the kit baseline (baselines/line-guess/) or the scorer/checker.

## Design (in the brief, not yet implemented)
- DP per-line solver (forward + backward pass, no placement enumeration) + propagation to fixed point + backtracking search on the most constrained unknown cell, filled first. Budget by node count, NEVER wall clock. Deterministic, no clock reads.
- Priority on resume: (1) all 10 practice puzzles solved (1,000,000) within 60s, deterministic; (2) then golf main.ts small WITHOUT losing any solved puzzle. Never sacrifice a solved puzzle for bytes.

## Resume attempt — 3 Dec 2026 ~06:53–07:00 WIB (FAILED twice, same error)
- Gardening was submitted 3 Dec 01:41 WIB (claim AF-K5GYS-X5AVS-78H4W-54B76), so the resume was started as planned.
- Attempt 1 (driver PID 3768, Codex PID 3769, ~06:53 WIB) and attempt 2 (driver PID 3968, Codex PID 3971, ~06:58 WIB) both died in under a minute with Codex RC 1: `ERROR: Reconnecting... 1/5` through `5/5`, then `ERROR: stream disconnected before completion: error sending request` (twice). No main.ts written; build dir unchanged (LICENSE + NOTES.md + .write-proof only).
- Diagnosis, checked 3 Dec ~07:00 WIB: the relay is NOT dead — `curl https://api.xingchiapi.com/v1/models` returns HTTP 401 (auth expected, reachable, 0.48 s), and the helper `python3 xingchiapi.py models` with the vault credential returns the model list with `gpt-6.1-sol` present. So auth + model listing work; only Codex's streaming completion path fails. Do NOT blind-retry a third time — two identical fast failures point to a systematic problem on that path, not a transient blip.
- Next options (decision for main agent / Iding): (a) retry Codex later in the day in case the streaming path recovers; (b) switch the builder to AgentRouter gpt-6.2-sol (verified 1 Dec, slower ~118 s for a small test; CHECK key quota first — the 'muse-codex-build' $20 key was exhausted in tiny-spreadsheet round 7, and the 'muse-codex-test' key has a $1.00 quota); (c) GPT route as used for the gardening improvement round on 2 Dec — verify which path that used before relying on it. FreeModel Haiku 5.5 is chat-only so far, NOT a proven builder.

## Resume steps
1. Restart the Codex driver: `cd ~/workspace && python3 makefun-nonogram-20261202-driver.py` (brief at ~/workspace/makefun-nonogram-20261202-brief.md already includes the golf instruction).
2. When Codex reports, verify with kit grade-local --driver process from unsandboxed exec; check score per instance, total wall, determinism (2 identical runs).
3. No push/submit/bundle — parent handles those.
