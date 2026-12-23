import { generate, hashString, rectStatus, isSolved, area, contains } from "./puzzle.js";

const SIZES = {
  small: { n: 7, maxArea: 9, label: "small" },
  medium: { n: 10, maxArea: 12, label: "medium" },
  large: { n: 13, maxArea: 16, label: "large" },
};
const COLORS = 5;

const root = document.querySelector("[data-shikaku]");
const gridEl = root.querySelector(".sk-grid");
const titleEl = root.querySelector(".sk-title-text");
const timerEl = root.querySelector(".sk-timer");
const statusEl = root.querySelector(".sk-status");
const doneEl = root.querySelector(".sk-done");
const doneText = root.querySelector(".sk-done-text");
const shareBtn = root.querySelector('[data-action="share"]');
const undoBtn = root.querySelector('[data-action="undo"]');
const clearBtn = root.querySelector('[data-action="clear"]');
const randomBtn = root.querySelector('[data-action="random"]');
const todayBtn = root.querySelector('[data-action="today"]');
const sizeBtns = [...root.querySelectorAll("[data-size]")];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let sizeKey = localStorage.getItem("shikaku-size") || "small";
if (!SIZES[sizeKey]) sizeKey = "small";
let mode = "daily"; // or "random"
let puzzle;
let puzzleId;
let rects = [];
let history = [];
let elapsed = 0;
let solved = false;
let draft = null;
let cursor = { r: 0, c: 0 };
let keyAnchor = null;
let justSolved = false;

// ---------- Dates and storage ----------

function today() {
  const d = new Date();
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const longDate = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });

function save() {
  try {
    localStorage.setItem(`shikaku:v2:${puzzleId}`, JSON.stringify({ rects, elapsed, solved }));
  } catch {}
}
function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(`shikaku:v2:${puzzleId}`));
    if (data) return data;
  } catch {}
  return { rects: [], elapsed: 0, solved: false };
}

// ---------- Loading a puzzle ----------

function load(nextMode = mode, seed) {
  mode = nextMode;
  const size = SIZES[sizeKey];
  const date = today();
  if (mode === "daily") {
    puzzleId = `${date}-${sizeKey}`;
    seed = hashString(`shikaku ${date} ${sizeKey}`);
  } else {
    seed = seed ?? Math.floor(Math.random() * 2 ** 31);
    puzzleId = `random-${sizeKey}-${seed}`;
  }
  puzzle = generate(size.n, size.n, { seed, maxArea: size.maxArea });
  const saved = mode === "daily" ? restore() : { rects: [], elapsed: 0, solved: false };
  rects = saved.rects;
  elapsed = saved.elapsed;
  solved = saved.solved;
  history = [];
  draft = null;
  keyAnchor = null;
  cursor = { r: 0, c: 0 };
  statusEl.textContent = "";

  titleEl.textContent =
    mode === "daily" ? `Today, ${longDate(date)}` : "Random puzzle";
  todayBtn.hidden = mode === "daily";
  sizeBtns.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.size === sizeKey)));

  buildGrid();
  render();
  tick();
}

// ---------- Drawing ----------

let cellEls = [];
let rectLayer;
let draftEl;

function buildGrid() {
  const { rows, cols, clues } = puzzle;
  gridEl.innerHTML = "";
  gridEl.style.setProperty("--rows", rows);
  gridEl.style.setProperty("--cols", cols);
  cellEls = [];
  for (let i = 0; i < rows * cols; i++) {
    const cell = document.createElement("div");
    cell.className = "sk-cell";
    cell.style.gridArea = `${Math.floor(i / cols) + 1} / ${(i % cols) + 1}`;
    gridEl.append(cell);
    cellEls.push(cell);
  }
  rectLayer = document.createElement("div");
  rectLayer.className = "sk-layer";
  gridEl.append(rectLayer);
  draftEl = document.createElement("div");
  draftEl.className = "sk-draft";
  draftEl.hidden = true;
  gridEl.append(draftEl);
  for (const k of clues) {
    const num = document.createElement("span");
    num.className = "sk-num";
    num.textContent = k.n;
    num.style.gridArea = `${k.r + 1} / ${k.c + 1}`;
    gridEl.append(num);
  }
  gridEl.setAttribute(
    "aria-label",
    `Puzzle grid, ${rows} by ${cols}, with ${clues.length} numbers`
  );
}

const place = (el, rect) => {
  el.style.gridArea = `${rect.r + 1} / ${rect.c + 1} / span ${rect.h} / span ${rect.w}`;
};

function render() {
  rectLayer.innerHTML = "";
  rects.forEach((rect, idx) => {
    const el = document.createElement("div");
    const status = rectStatus(puzzle, rect);
    el.className = `sk-rect ${status === "good" ? `is-good tint-${rect.color}` : "is-wrong"}`;
    place(el, rect);
    if (justSolved && !reduceMotion.matches) {
      el.classList.add("is-pop");
      el.style.animationDelay = `${idx * 28}ms`;
    }
    rectLayer.append(el);
  });
  justSolved = false;

  if (draft) {
    draftEl.hidden = false;
    place(draftEl, draft);
    draftEl.dataset.label = `${draft.w} × ${draft.h} = ${draft.h * draft.w}`;
    draftEl.classList.toggle("label-below", draft.r === 0);
  } else draftEl.hidden = true;

  cellEls.forEach((el, i) => el.classList.toggle("is-cursor", i === cursor.r * puzzle.cols + cursor.c));

  gridEl.classList.toggle("is-solved", solved);
  undoBtn.disabled = solved || history.length === 0;
  clearBtn.disabled = solved || rects.length === 0;
  doneEl.hidden = !solved;
  if (solved) {
    doneText.textContent =
      mode === "daily"
        ? `You solved today’s ${SIZES[sizeKey].label} puzzle in ${clock(elapsed)}.`
        : `Solved in ${clock(elapsed)}.`;
    shareBtn.hidden = mode !== "daily";
  }
  timerEl.textContent = clock(elapsed);
}

// ---------- Editing ----------

const overlaps = (a, b) => a.r < b.r + b.h && b.r < a.r + a.h && a.c < b.c + b.w && b.c < a.c + a.w;
const touches = (a, b) =>
  a.r <= b.r + b.h && b.r <= a.r + a.h && a.c <= b.c + b.w && b.c <= a.c + a.w && !overlaps(a, b);
const bbox = (p, q) => ({
  r: Math.min(p.r, q.r),
  c: Math.min(p.c, q.c),
  h: Math.abs(p.r - q.r) + 1,
  w: Math.abs(p.c - q.c) + 1,
});

function commit(next) {
  history.push(rects);
  if (history.length > 200) history.shift();
  rects = next;
  if (isSolved(puzzle, rects)) {
    solved = true;
    justSolved = true;
    statusEl.textContent = "";
  }
  save();
  render();
}

// Tell GoatCounter that someone started a puzzle. Does nothing offline or if it's blocked.
const countPlay = () =>
  window.goatcounter?.count?.({ path: "play-shikaku", title: "Started Shikaku", event: true });

function addRect(rect) {
  const numbers = puzzle.clues.filter((k) => contains(rect, k.r, k.c)).length;
  if (numbers === 0) {
    statusEl.textContent = "A rectangle needs a number inside it.";
    render();
    return;
  }
  const kept = rects.filter((r) => !overlaps(r, rect));
  // A color none of its neighbors use.
  const nearby = new Set(kept.filter((r) => touches(r, rect)).map((r) => r.color));
  let color = 0;
  while (nearby.has(color) && color < COLORS - 1) color++;
  const added = { ...rect, color };
  statusEl.textContent = explain(added);
  const first = !rects.length && !history.length;
  commit([...kept, added]);
  if (first) countPlay();
}

function removeAt(r, c) {
  const hit = rects.find((rect) => contains(rect, r, c));
  if (!hit) return false;
  statusEl.textContent = "";
  commit(rects.filter((rect) => rect !== hit));
  return true;
}

function explain(rect) {
  const status = rectStatus(puzzle, rect);
  const inside = puzzle.clues.filter((k) => contains(rect, k.r, k.c));
  const a = area(rect);
  if (status === "crowded") return `That rectangle holds ${inside.length} numbers. Each one should hold just one.`;
  if (status === "small") return `That rectangle covers ${a} ${a === 1 ? "square" : "squares"}, but its number is ${inside[0].n}.`;
  if (status === "big") return `That rectangle covers ${a} squares, but its number is ${inside[0].n}.`;
  return "";
}

// ---------- Pointer ----------

let pointer = null; // { id, anchor, moved }

function cellFromEvent(e) {
  const box = gridEl.getBoundingClientRect();
  const c = Math.floor(((e.clientX - box.left) / box.width) * puzzle.cols);
  const r = Math.floor(((e.clientY - box.top) / box.height) * puzzle.rows);
  return {
    r: Math.min(puzzle.rows - 1, Math.max(0, r)),
    c: Math.min(puzzle.cols - 1, Math.max(0, c)),
  };
}

gridEl.addEventListener("pointerdown", (e) => {
  if (solved || e.button !== 0 || pointer) return;
  e.preventDefault();
  gridEl.setPointerCapture(e.pointerId);
  const at = cellFromEvent(e);
  pointer = { id: e.pointerId, anchor: at, moved: false };
  keyAnchor = null;
  cursor = at;
  // On an empty square, show the one-square start of a rectangle. On a
  // rectangle, show nothing until a drag starts: a tap there removes it.
  draft = rects.some((rect) => contains(rect, at.r, at.c)) ? null : bbox(at, at);
  render();
});

gridEl.addEventListener("pointermove", (e) => {
  if (!pointer || e.pointerId !== pointer.id) return;
  const at = cellFromEvent(e);
  if (at.r !== pointer.anchor.r || at.c !== pointer.anchor.c) pointer.moved = true;
  if (!pointer.moved && !draft) return;
  const next = bbox(pointer.anchor, at);
  if (draft && next.r === draft.r && next.c === draft.c && next.h === draft.h && next.w === draft.w) return;
  draft = next;
  cursor = at;
  render();
});

function endPointer(e, cancelled) {
  if (!pointer || e.pointerId !== pointer.id) return;
  const { anchor, moved } = pointer;
  const shape = draft;
  pointer = null;
  draft = null;
  if (cancelled) { render(); return; }
  if (!moved) {
    // A tap removes the rectangle under it.
    if (!removeAt(anchor.r, anchor.c)) render();
    return;
  }
  addRect(shape);
}
gridEl.addEventListener("pointerup", (e) => endPointer(e, false));
gridEl.addEventListener("pointercancel", (e) => endPointer(e, true));

// ---------- Keyboard ----------

gridEl.addEventListener("keydown", (e) => {
  if (solved) return;
  const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (e.key in moves) {
    e.preventDefault();
    const [dr, dc] = moves[e.key];
    cursor = {
      r: Math.min(puzzle.rows - 1, Math.max(0, cursor.r + dr)),
      c: Math.min(puzzle.cols - 1, Math.max(0, cursor.c + dc)),
    };
    if (keyAnchor) draft = bbox(keyAnchor, cursor);
    render();
  } else if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    if (!keyAnchor) {
      keyAnchor = { ...cursor };
      draft = bbox(cursor, cursor);
      statusEl.textContent = "Move with the arrow keys, then press Enter to place the rectangle.";
      render();
    } else {
      const shape = draft;
      keyAnchor = null;
      draft = null;
      addRect(shape);
    }
  } else if (e.key === "Escape") {
    keyAnchor = null;
    draft = null;
    statusEl.textContent = "";
    render();
  } else if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    removeAt(cursor.r, cursor.c);
  }
});

// ---------- Timer ----------

function clock(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

let last = performance.now();
let lastSaved = 0;
function tick() {
  last = performance.now();
}
setInterval(() => {
  const now = performance.now();
  if (!solved && document.visibilityState === "visible") {
    elapsed += now - last;
    timerEl.textContent = clock(elapsed);
    if (now - lastSaved > 5000) { save(); lastSaved = now; }
  }
  last = now;
}, 250);
document.addEventListener("visibilitychange", () => {
  last = performance.now();
  if (document.visibilityState === "hidden") save();
});

// ---------- Buttons ----------

undoBtn.addEventListener("click", () => {
  if (!history.length || solved) return;
  rects = history.pop();
  statusEl.textContent = "";
  save();
  render();
});
clearBtn.addEventListener("click", () => {
  if (!rects.length || solved) return;
  statusEl.textContent = "";
  commit([]);
});
randomBtn.addEventListener("click", () => load("random"));
todayBtn.addEventListener("click", () => load("daily"));
sizeBtns.forEach((b) =>
  b.addEventListener("click", () => {
    // Sizes always open that size's daily puzzle; only the Random button makes a random one.
    sizeKey = b.dataset.size;
    localStorage.setItem("shikaku-size", sizeKey);
    load("daily");
  })
);
// Phones get the share sheet when the browser offers one; everything else copies.
const canShare = typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;
shareBtn.textContent = canShare ? "Share result" : "Copy result";

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  // Older method, for browsers or pages where the clipboard API isn't allowed.
  return new Promise((resolve, reject) => {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    document.body.append(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    area.remove();
    ok ? resolve() : reject(new Error("copy failed"));
  });
}

shareBtn.addEventListener("click", async () => {
  const text = `I solved today’s ${SIZES[sizeKey].label} shikaku (${longDate(today())}) in ${clock(elapsed)}.`;
  const url = "https://stovsky.com/games/shikaku/";
  const label = shareBtn.textContent;
  if (canShare) {
    try {
      await navigator.share({ text, url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return; // they closed the share sheet
    }
  }
  try {
    await copyText(`${text}\n${url}`);
    shareBtn.textContent = "Copied";
  } catch {
    shareBtn.textContent = "Couldn’t copy";
  }
  setTimeout(() => { shareBtn.textContent = label; }, 2000);
});

load("daily");

// Save the game for offline play (see sw.js). Needs https or localhost.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
