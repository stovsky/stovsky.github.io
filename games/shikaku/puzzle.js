// Shikaku puzzles: generate, solve and check.
// Rules: split the grid into rectangles. Each rectangle holds exactly one
// number, and that number is its area.
// No DOM code here, so the page and test scripts can share it.

// Small seeded random generator, so a date always gives the same puzzle.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// A rectangle is { r, c, h, w } (top row, left column, height, width).
export const area = (rect) => rect.h * rect.w;
export const contains = (rect, r, c) => r >= rect.r && r < rect.r + rect.h && c >= rect.c && c < rect.c + rect.w;

// ---------- Generator ----------

// Cut the grid into rectangles, filling from the top-left.
function partition(rows, cols, maxArea, rand) {
  const used = new Uint8Array(rows * cols);
  const rects = [];
  for (let start = 0; start < rows * cols; start++) {
    if (used[start]) continue;
    const r = Math.floor(start / cols);
    const c = start % cols;
    // Every rectangle with its top-left here that fits in the empty space.
    const options = [];
    let maxW = cols - c;
    for (let h = 1; r + h <= rows; h++) {
      let rowW = 0;
      while (rowW < maxW && !used[(r + h - 1) * cols + c + rowW]) rowW++;
      maxW = rowW;
      if (maxW === 0) break;
      for (let w = 1; w <= maxW; w++) {
        const a = h * w;
        if (a > maxArea) break;
        if (h > w * 4 || w > h * 4) continue; // no very thin slivers
        if (a === 1) continue; // no single squares
        // Prefer middling sizes.
        const weight = a === 2 ? 0.6 : a <= maxArea * 0.7 ? 1.4 : 0.8;
        options.push({ r, c, h, w, weight });
      }
    }
    if (options.length === 0) return null; // a lone square got boxed in
    const total = options.reduce((s, o) => s + o.weight, 0);
    let x = rand() * total;
    let pick = options[options.length - 1];
    for (const o of options) { x -= o.weight; if (x <= 0) { pick = o; break; } }
    for (let i = 0; i < pick.h; i++) for (let j = 0; j < pick.w; j++) used[(pick.r + i) * cols + pick.c + j] = 1;
    rects.push({ r: pick.r, c: pick.c, h: pick.h, w: pick.w });
  }
  return rects;
}

// Make a puzzle with exactly one solution.
export function generate(rows, cols, { seed = Date.now(), maxArea = 12 } = {}) {
  const rand = rng(seed);
  for (let attempt = 0; attempt < 2000; attempt++) {
    const rects = partition(rows, cols, maxArea, rand);
    if (!rects) continue;
    const clues = rects.map((rect) => ({
      r: rect.r + Math.floor(rand() * rect.h),
      c: rect.c + Math.floor(rand() * rect.w),
      n: area(rect),
    }));
    // A few tries at moving numbers around inside their rectangles.
    for (let shuffle = 0; shuffle < 6; shuffle++) {
      const count = countSolutions({ rows, cols, clues }, 2);
      if (count === 1) return { rows, cols, clues, solution: rects, attempts: attempt + 1 };
      // Move a random clue within its own rectangle and try again.
      const k = Math.floor(rand() * clues.length);
      const rect = rects[k];
      clues[k] = { r: rect.r + Math.floor(rand() * rect.h), c: rect.c + Math.floor(rand() * rect.w), n: clues[k].n };
    }
  }
  throw new Error("Could not make a puzzle");
}

// ---------- Solver ----------

// Every rectangle a clue could be: right area, covers the clue, no other clue.
function candidates(puzzle) {
  const { rows, cols, clues } = puzzle;
  const clueAt = new Int32Array(rows * cols).fill(-1);
  clues.forEach((k, i) => { clueAt[k.r * cols + k.c] = i; });
  return clues.map((k, i) => {
    const out = [];
    for (let h = 1; h <= k.n; h++) {
      if (k.n % h) continue;
      const w = k.n / h;
      if (h > rows || w > cols) continue;
      for (let r = Math.max(0, k.r - h + 1); r <= Math.min(k.r, rows - h); r++) {
        for (let c = Math.max(0, k.c - w + 1); c <= Math.min(k.c, cols - w); c++) {
          const cells = [];
          let ok = true;
          for (let a = 0; a < h && ok; a++) {
            for (let b = 0; b < w; b++) {
              const idx = (r + a) * cols + c + b;
              if (clueAt[idx] >= 0 && clueAt[idx] !== i) { ok = false; break; }
              cells.push(idx);
            }
          }
          if (ok) out.push({ r, c, h, w, cells });
        }
      }
    }
    return out;
  });
}

// Count solutions, stopping at `limit`.
export function countSolutions(puzzle, limit = 2) {
  const { rows, cols, clues } = puzzle;
  const n = rows * cols;
  if (clues.reduce((s, k) => s + k.n, 0) !== n) return 0;
  const cands = candidates(puzzle);
  if (cands.some((list) => list.length === 0)) return 0;

  // Which (clue, candidate) pairs cover each cell.
  const cover = Array.from({ length: n }, () => []);
  cands.forEach((list, i) => list.forEach((cand, j) => cand.cells.forEach((cell) => cover[cell].push(i * 4096 + j))));

  const used = new Uint8Array(n);
  const placed = new Uint8Array(clues.length);
  const fits = (cand) => cand.cells.every((cell) => !used[cell]);
  let found = 0;

  function search(remaining) {
    if (remaining === 0) { found++; return; }
    // Branch on whatever has the fewest options: a clue, or an empty cell.
    let best = null;
    let bestCount = Infinity;
    for (let i = 0; i < clues.length; i++) {
      if (placed[i]) continue;
      let count = 0;
      for (const cand of cands[i]) if (fits(cand)) count++;
      if (count === 0) return;
      if (count < bestCount) { bestCount = count; best = { clue: i }; if (count === 1) break; }
    }
    if (bestCount > 1) {
      for (let cell = 0; cell < n; cell++) {
        if (used[cell]) continue;
        let count = 0;
        for (const code of cover[cell]) {
          const i = code >> 12;
          if (!placed[i] && fits(cands[i][code & 4095])) count++;
        }
        if (count === 0) return;
        if (count < bestCount) { bestCount = count; best = { cell }; if (count === 1) break; }
      }
    }
    const options = [];
    if (best.clue !== undefined) {
      for (const cand of cands[best.clue]) if (fits(cand)) options.push([best.clue, cand]);
    } else {
      for (const code of cover[best.cell]) {
        const i = code >> 12;
        const cand = cands[i][code & 4095];
        if (!placed[i] && fits(cand)) options.push([i, cand]);
      }
    }
    for (const [i, cand] of options) {
      placed[i] = 1;
      for (const cell of cand.cells) used[cell] = 1;
      search(remaining - 1);
      for (const cell of cand.cells) used[cell] = 0;
      placed[i] = 0;
      if (found >= limit) return;
    }
  }
  search(clues.length);
  return found;
}

// ---------- Checking a player's grid ----------

// Is this rectangle correct on its own: exactly one number, equal to its area?
export function rectStatus(puzzle, rect) {
  const inside = puzzle.clues.filter((k) => contains(rect, k.r, k.c));
  if (inside.length !== 1) return inside.length === 0 ? "empty" : "crowded";
  return inside[0].n === area(rect) ? "good" : inside[0].n > area(rect) ? "small" : "big";
}

export function isSolved(puzzle, rects) {
  const covered = rects.reduce((s, r) => s + area(r), 0);
  return covered === puzzle.rows * puzzle.cols && rects.every((r) => rectStatus(puzzle, r) === "good");
}
