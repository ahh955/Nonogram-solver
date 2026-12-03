import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const BUDGET = 7000;
const DEBUG = process.env.NONO_DEBUG === '1';

// Scratch buffers (module-level, reused; the DP helpers are not reentrant).
const MAXN = 200;
const MAXK = 200;
const SW = MAXN + 1;
const TAB_A = new Uint8Array((MAXK + 1) * SW);
const TAB_B = new Uint8Array((MAXK + 1) * SW);
const FP = new Int32Array(SW);
const EP = new Int32Array(SW);
const DIFF = new Int32Array(SW);

// DP tables for one line. A[i][j] = blocks 0..i-1 can cover all filled cells in [0..j);
// B[i][j] = blocks i..k-1 can cover all filled cells in [j..n). Fills module scratch.
// Returns false when the line is contradictory. Exact (fuzz-verified against brute force).
function computeTables(known: Int8Array, blocks: number[]): boolean {
  const n = known.length;
  const k = blocks.length;
  const W = n + 1;
  FP[0] = 0;
  EP[0] = 0;
  for (let j = 0; j < n; j++) {
    FP[j + 1] = FP[j] + (known[j] === 1 ? 1 : 0);
    EP[j + 1] = EP[j] + (known[j] === 0 ? 1 : 0);
  }
  for (let j = 0; j <= n; j++) TAB_A[j] = FP[j] === 0 ? 1 : 0;
  for (let i = 1; i <= k; i++) {
    const len = blocks[i - 1]!;
    const base = i * W;
    const prev = (i - 1) * W;
    TAB_A[base] = 0;
    for (let j = 1; j <= n; j++) {
      let v = 0;
      if (known[j - 1] !== 1 && TAB_A[base + j - 1]) v = 1;
      else if (j - len >= 0 && EP[j] - EP[j - len] === 0) {
        if (j - len === 0) { if (i - 1 === 0) v = 1; }
        else if (known[j - len - 1] !== 1 && TAB_A[prev + j - len - 1]) v = 1;
      }
      TAB_A[base + j] = v;
    }
  }
  if (!TAB_A[k * W + n]) return false;
  for (let j = 0; j <= n; j++) TAB_B[k * W + j] = FP[n] - FP[j] === 0 ? 1 : 0;
  for (let i = k - 1; i >= 0; i--) {
    const len = blocks[i]!;
    const base = i * W;
    const next = (i + 1) * W;
    TAB_B[base + n] = 0;
    for (let j = n - 1; j >= 0; j--) {
      let v = 0;
      if (known[j] !== 1 && TAB_B[base + j + 1]) v = 1;
      else if (j + len <= n && EP[j + len] - EP[j] === 0) {
        if (j + len === n) { if (i + 1 === k) v = 1; }
        else if (known[j + len] !== 1 && TAB_B[next + j + len + 1]) v = 1;
      }
      TAB_B[base + j] = v;
    }
  }
  return true;
}

// Line solver. known: Int8Array, -1 unknown, 0 empty, 1 filled.
// Returns Int8Array forced (-1 unknown, 0 forced empty, 1 forced filled), or null on contradiction.
function lineSolve(known: Int8Array, blocks: number[]): Int8Array | null {
  const n = known.length;
  const k = blocks.length;
  // Fast path: fully known line, verify by direct block comparison.
  let hasUnknown = false;
  for (let j = 0; j < n; j++) if (known[j] === -1) { hasUnknown = true; break; }
  if (!hasUnknown) {
    let bi = 0;
    let run = 0;
    for (let j = 0; j <= n; j++) {
      const filled = j < n && known[j] === 1;
      if (filled) run++;
      else if (run > 0) {
        if (bi >= k || blocks[bi] !== run) return null;
        bi++;
        run = 0;
      }
    }
    if (bi !== k) return null;
    return known;
  }
  const forced = new Int8Array(n).fill(-1);
  if (k === 0) {
    for (let j = 0; j < n; j++) if (known[j] === 1) return null;
    forced.fill(0);
    return forced;
  }
  if (!computeTables(known, blocks)) return null;
  const W = n + 1;
  // Forced-filled: unknown cell j is forced iff no split leaves it empty.
  for (let j = 0; j < n; j++) {
    if (known[j] !== -1) continue;
    let canEmpty = false;
    for (let i = 0; i <= k; i++) {
      if (TAB_A[i * W + j] && TAB_B[i * W + j + 1]) { canEmpty = true; break; }
    }
    if (!canEmpty) forced[j] = 1;
  }
  // Forced-empty: cells no block can cover in any valid placement.
  for (let j = 0; j <= n; j++) DIFF[j] = 0;
  for (let i = 0; i < k; i++) {
    const len = blocks[i]!;
    for (let s = 0; s + len <= n; s++) {
      let pre: boolean;
      if (s === 0) pre = i === 0;
      else pre = known[s - 1] !== 1 && TAB_A[i * W + s - 1] === 1;
      if (!pre) continue;
      let post: boolean;
      if (s + len >= n) post = i === k - 1;
      else post = known[s + len] !== 1 && TAB_B[(i + 1) * W + s + len + 1] === 1;
      if (!post) continue;
      if (EP[s + len] - EP[s] !== 0) continue;
      DIFF[s]++;
      DIFF[s + len]--;
    }
  }
  let cov = 0;
  for (let j = 0; j < n; j++) {
    cov += DIFF[j];
    if (known[j] === -1 && forced[j] !== 1 && cov === 0) forced[j] = 0;
  }
  for (let j = 0; j < n; j++) {
    if (known[j] !== -1 && forced[j] !== -1 && forced[j] !== known[j]) return null;
  }
  return forced;
}

// Constraint propagation to a fixed point, queue-driven. seedR/seedC are the line indices to
// (re)solve first. Returns the number of cells it forced, or -1 on contradiction.
function propagate(g: Int8Array, W: number, H: number, rows: number[][], cols: number[][], seedR: number[], seedC: number[]): number {
  const rowQ: number[] = seedR.slice();
  const colQ: number[] = seedC.slice();
  const inR = new Uint8Array(H);
  const inC = new Uint8Array(W);
  for (const r of rowQ) inR[r] = 1;
  for (const c of colQ) inC[c] = 1;
  const line = new Int8Array(W > H ? W : H);
  let forcedCount = 0;
  while (rowQ.length > 0 || colQ.length > 0) {
    while (rowQ.length > 0) {
      const r = rowQ.pop()!;
      inR[r] = 0;
      for (let c = 0; c < W; c++) line[c] = g[r * W + c]!;
      const f = lineSolve(line.subarray(0, W), rows[r]!);
      if (!f) return -1;
      for (let c = 0; c < W; c++) {
        if (f[c] !== -1 && g[r * W + c] === -1) {
          g[r * W + c] = f[c]!;
          forcedCount++;
          if (!inC[c]) { colQ.push(c); inC[c] = 1; }
        }
      }
    }
    while (colQ.length > 0) {
      const c = colQ.pop()!;
      inC[c] = 0;
      for (let r = 0; r < H; r++) line[r] = g[r * W + c]!;
      const f = lineSolve(line.subarray(0, H), cols[c]!);
      if (!f) return -1;
      for (let r = 0; r < H; r++) {
        if (f[r] !== -1 && g[r * W + c] === -1) {
          g[r * W + c] = f[r]!;
          forcedCount++;
          if (!inR[r]) { rowQ.push(r); inR[r] = 1; }
        }
      }
    }
  }
  return forcedCount;
}

let nodes = 0;

type Branch = { r: number; c: number };

// Pick the branching cell: the unknown cell minimizing (row unknowns + column unknowns),
// i.e. the most constrained cell. Tries filled first. Returns 'solved' when no unknowns remain.
function pickBranch(g: Int8Array, W: number, H: number): Branch | 'solved' {
  const ru = new Int32Array(H);
  const cu = new Int32Array(W);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      if (g[r * W + c] === -1) { ru[r]++; cu[c]++; }
    }
  }
  let br = -1;
  let bc = -1;
  let bs = 1e9;
  let any = false;
  for (let r = 0; r < H; r++) {
    if (ru[r] === 0) continue;
    for (let c = 0; c < W; c++) {
      if (g[r * W + c] === -1) {
        any = true;
        const s = ru[r]! + cu[c]!;
        if (s < bs) { bs = s; br = r; bc = c; }
      }
    }
  }
  if (!any) return 'solved';
  return { r: br, c: bc };
}

// Apply one branch choice to a grid copy and propagate. Returns the propagated grid, or null
// on contradiction.
function applyChoice(g: Int8Array, W: number, H: number, rows: number[][], cols: number[][], branch: Branch, choice: number): Int8Array | null {
  const g2 = g.slice();
  g2[branch.r * W + branch.c] = choice;
  return propagate(g2, W, H, rows, cols, [branch.r], [branch.c]) >= 0 ? g2 : null;
}

// Backtracking search on the most constrained unknown cell, filled first.
// Iterative with an explicit stack: the search can run thousands of levels deep, past the JS
// call-stack limit. Budget is a node count, never the clock.
function search(g: Int8Array, W: number, H: number, rows: number[][], cols: number[][]): Int8Array | null {
  type Frame = { g: Int8Array; branch: Branch | null; next: number };
  const stack: Frame[] = [{ g, branch: null, next: 0 }];
  while (stack.length > 0) {
    const frame = stack[stack.length - 1]!;
    if (frame.branch === null) {
      const b = pickBranch(frame.g, W, H);
      if (b === 'solved') return frame.g;
      frame.branch = b;
      frame.next = 0;
    }
    if (frame.next >= 2) { stack.pop(); continue; }
    if (nodes >= BUDGET) return null;
    nodes++;
    const child = applyChoice(frame.g, W, H, rows, cols, frame.branch, frame.next === 0 ? 1 : 0);
    frame.next++;
    if (child) stack.push({ g: child, branch: null, next: 0 });
  }
  return null;
}

function solvePuzzle(W: number, H: number, rows: number[][], cols: number[][]): Int8Array {
  const g = new Int8Array(W * H).fill(-1);
  const allR: number[] = [];
  const allC: number[] = [];
  for (let r = 0; r < H; r++) allR.push(r);
  for (let c = 0; c < W; c++) allC.push(c);
  if (propagate(g, W, H, rows, cols, allR, allC) < 0) return g;
  nodes = 0;
  const solved = search(g, W, H, rows, cols);
  if (DEBUG) {
    let unk = 0;
    for (const v of g) if (v === -1) unk++;
    console.error(`puzzle ${W}x${H}: nodes=${nodes} unkAfterProp=${unk} solved=${!!solved}`);
  }
  return solved ?? g;
}

for (const id of readdirSync(I).sort()) {
  const lines = readFileSync(join(I, id, 'puzzle.txt'), 'utf8').trim().split('\n');
  const [W, H] = lines[0]!.split(' ').map(Number);
  const rows: number[][] = [];
  for (let r = 0; r < H!; r++) {
    const t = lines[1 + r]!.trim();
    rows.push(t === '0' ? [] : t.split(' ').map(Number));
  }
  const cols: number[][] = [];
  for (let c = 0; c < W!; c++) {
    const t = lines[1 + H! + c]!.trim();
    cols.push(t === '0' ? [] : t.split(' ').map(Number));
  }
  const g = solvePuzzle(W!, H!, rows, cols);
  const out: string[] = [];
  for (let r = 0; r < H!; r++) {
    let s = '';
    for (let c = 0; c < W!; c++) s += g[r * W! + c] === 1 ? '#' : '.';
    out.push(s);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), out.join('\n') + '\n');
}
