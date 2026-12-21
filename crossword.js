(() => {
  "use strict";

  // Free-form grid. "." is an empty space; the name row is pre-filled.
  const LAYOUT = [
    "..........C..",
    ".....MCP..L..",
    "P.U...H...U..",
    "Y.C.B.E.M.E.N",
    "TYLER.STOVSKY",
    "H.A.U.S.N...C",
    "O...I...G....",
    "NOLAN..LOGS..",
  ];
  const NAME_ROW = 4;

  const CLUES = {
    across: {
      MCP: "“USB-C for AI,” briefly",
      TYLER: "Hi, that’s me",
      STOVSKY: "Also me",
      NOLAN: "“Inception” director, and my usual pick for movie night",
      LOGS: "Firewood, or what a server keeps",
    },
    down: {
      CLUES: "Hints like this one",
      CHESS: "64-square game I’ll play anytime",
      PYTHON: "The language I reach for first",
      UCLA: "Westwood school where I studied computer science",
      BRUIN: "5-Down mascot",
      MONGO: "___DB, whose name comes from “humongous”",
      NYC: "Big Apple, briefly",
    },
  };

  const STORAGE_KEY = "stovsky-crossword-v2";
  const DIRS = ["across", "down"];
  const LABEL = { across: "Across", down: "Down" };

  const root = document.querySelector("[data-crossword]");
  if (!root) return;

  const gridEl = root.querySelector(".xw-grid");
  const currentNumEl = root.querySelector(".xw-current-num");
  const currentTextEl = root.querySelector(".xw-current-text");
  const progressEl = root.querySelector(".xw-progress");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ROWS = LAYOUT.length;
  const COLS = LAYOUT[0].length;
  const isLetter = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS && LAYOUT[r][c] !== ".";

  // ---------- Build the model ----------

  const grid = [];
  for (let r = 0; r < ROWS; r++) {
    grid.push([]);
    for (let c = 0; c < COLS; c++) {
      grid[r].push(
        isLetter(r, c)
          ? { r, c, answer: LAYOUT[r][c], given: r === NAME_ROW, value: "", revealed: false, words: {} }
          : null
      );
    }
  }

  const words = [];
  let number = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!isLetter(r, c)) continue;
      const starts = {
        across: !isLetter(r, c - 1) && isLetter(r, c + 1),
        down: !isLetter(r - 1, c) && isLetter(r + 1, c),
      };
      if (!starts.across && !starts.down) continue;
      number += 1;
      grid[r][c].num = number;
      for (const dir of DIRS) {
        if (!starts[dir]) continue;
        const cells = [];
        let rr = r, cc = c;
        while (isLetter(rr, cc)) {
          cells.push(grid[rr][cc]);
          if (dir === "across") cc++; else rr++;
        }
        const answer = cells.map((x) => x.answer).join("");
        const clue = CLUES[dir][answer];
        if (!clue) console.warn(`Crossword: no clue for ${number} ${dir} (${answer})`);
        const word = { dir, num: number, cells, answer, clue: clue || "", given: cells.every((x) => x.given) };
        cells.forEach((x) => { x.words[dir] = word; });
        words.push(word);
      }
    }
  }

  // Clue order: all across by number, then all down by number.
  words.sort((a, b) => (a.dir === b.dir ? a.num - b.num : a.dir === "across" ? -1 : 1));
  const playable = words.filter((w) => !w.given);

  grid.flat().forEach((cell) => { if (cell && cell.given) cell.value = cell.answer; });

  // ---------- Restore saved progress ----------

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && saved.v) {
      for (const [key, val] of Object.entries(saved.v)) {
        const [r, c] = key.split(",").map(Number);
        const cell = grid[r] && grid[r][c];
        if (cell && !cell.given && /^[A-Z]$/.test(val)) cell.value = val;
      }
      (saved.rv || []).forEach((key) => {
        const [r, c] = key.split(",").map(Number);
        const cell = grid[r] && grid[r][c];
        if (cell && !cell.given) cell.revealed = true;
      });
    }
  } catch (_) { /* storage unavailable: start fresh */ }

  function save() {
    try {
      const v = {};
      const rv = [];
      grid.flat().forEach((cell) => {
        if (!cell || cell.given) return;
        if (cell.value) v[`${cell.r},${cell.c}`] = cell.value;
        if (cell.revealed) rv.push(`${cell.r},${cell.c}`);
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ v, rv }));
    } catch (_) { /* ignore */ }
  }

  // ---------- Render ----------

  const describeCell = (cell) =>
    DIRS.filter((d) => cell.words[d])
      .map((d) => {
        const w = cell.words[d];
        return `${w.num} ${LABEL[d]}, letter ${w.cells.indexOf(cell) + 1} of ${w.cells.length}`;
      })
      .join("; ");

  const frag = document.createDocumentFragment();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = grid[r][c];
      const el = document.createElement("div");
      if (!cell) {
        el.className = "cell blank";
        el.setAttribute("aria-hidden", "true");
        frag.appendChild(el);
        continue;
      }
      el.className = "cell" + (cell.given ? " given" : "");
      if (cell.num) {
        const num = document.createElement("span");
        num.className = "num";
        num.textContent = cell.num;
        num.setAttribute("aria-hidden", "true");
        el.appendChild(num);
      }
      const input = document.createElement("input");
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("autocapitalize", "characters");
      input.setAttribute("autocorrect", "off");
      input.setAttribute("aria-label", describeCell(cell) + (cell.given ? ", given" : ""));
      input.tabIndex = -1;
      input.dataset.r = r;
      input.dataset.c = c;
      el.appendChild(input);
      cell.el = el;
      cell.input = input;
      frag.appendChild(el);
    }
  }
  gridEl.appendChild(frag);

  // Clue lists
  const listEls = {};
  for (const dir of DIRS) listEls[dir] = root.querySelector(`.xw-list[data-dir="${dir}"]`);
  for (const word of words) {
    const li = document.createElement("li");
    if (word.given) li.classList.add("given");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.innerHTML =
      `<span class="clue-num">${word.num}</span>` +
      `<span class="clue-body"><span class="clue-text"></span> <span class="clue-len">(${word.cells.length})</span></span>`;
    btn.querySelector(".clue-text").textContent = word.clue;
    btn.setAttribute("aria-label", `${word.num} ${LABEL[word.dir]}: ${word.clue}, ${word.cells.length} letters`);
    btn.addEventListener("click", () => {
      const target = word.cells.find((x) => !x.given && !x.value) || word.cells.find((x) => !x.given) || word.cells[0];
      select(target, word.dir, true);
    });
    li.appendChild(btn);
    word.li = li;
    listEls[word.dir].appendChild(li);
  }

  function paint(cell) {
    if (!cell.input) return;
    if (!cell.given || !introRunning) cell.input.value = cell.value;
    cell.el.classList.toggle("revealed", cell.revealed && cell.value === cell.answer);
  }

  // ---------- Solving state ----------

  const isSolved = (word) => word.cells.every((x) => x.value === x.answer);

  function refreshSolved(changedCells, animate) {
    const touched = new Set();
    changedCells.forEach((cell) => DIRS.forEach((d) => cell.words[d] && touched.add(cell.words[d])));

    touched.forEach((word) => {
      const solved = isSolved(word);
      const was = !!word.solved;
      word.solved = solved;
      word.li.classList.toggle("solved", solved);
      if (solved && !was && animate && !word.given && !reduceMotion) {
        word.cells.forEach((x, i) => {
          if (x.given) return;
          x.el.classList.remove("flash");
          void x.el.offsetWidth;
          x.el.style.animationDelay = `${i * 70}ms`;
          x.el.classList.add("flash");
        });
      }
    });

    grid.flat().forEach((cell) => {
      if (!cell) return;
      cell.el.classList.toggle("solved", DIRS.some((d) => cell.words[d] && cell.words[d].solved));
    });

    const count = playable.filter((w) => w.solved).length;
    const done = count === playable.length;
    const anyRevealed = grid.flat().some((x) => x && x.revealed);
    progressEl.textContent = done
      ? anyRevealed
        ? `All ${playable.length} answers filled in.`
        : `All ${playable.length} solved. Nicely done.`
      : `${count} of ${playable.length} answers solved`;
    progressEl.classList.toggle("done", done);
  }

  // ---------- Selection ----------

  let sel = null; // { cell, dir }

  function select(cell, dir, focus) {
    if (!cell) return;
    if (!cell.words[dir]) dir = cell.words.across ? "across" : "down";
    sel = { cell, dir };
    const word = cell.words[dir];

    grid.flat().forEach((x) => {
      if (!x) return;
      x.el.classList.toggle("in-word", word.cells.includes(x));
      x.el.classList.toggle("active", x === cell);
      x.input.tabIndex = x === cell ? 0 : -1;
    });

    words.forEach((w) => w.li.classList.toggle("current", w === word));
    currentNumEl.textContent = `${word.num} ${LABEL[word.dir]}`;
    currentTextEl.textContent = `${word.clue} (${word.cells.length})`;

    if (focus && document.activeElement !== cell.input) {
      cell.input.focus({ preventScroll: true });
    }
  }

  const currentWord = () => sel && sel.cell.words[sel.dir];

  function nextWord(from, step, unsolvedOnly) {
    const list = unsolvedOnly ? playable.filter((w) => !w.solved || w === from) : playable;
    if (!list.length) return null;
    const i = list.indexOf(from);
    if (i === -1) return list[0];
    const j = i + step;
    if (j < 0 || j >= list.length) return null;
    return list[j];
  }

  function enterLetter(letter) {
    const word = currentWord();
    if (!word) return;
    let target = sel.cell;
    let idx = word.cells.indexOf(target);
    if (target.given) {
      target = word.cells.slice(idx + 1).find((x) => !x.given);
      if (!target) return;
      idx = word.cells.indexOf(target);
    }
    target.value = letter;
    target.revealed = false;
    paint(target);
    refreshSolved([target], true);
    save();

    const after = word.cells.slice(idx + 1);
    const nextEmpty = after.find((x) => !x.given && !x.value);
    if (nextEmpty) return select(nextEmpty, word.dir, true);

    if (word.cells.every((x) => x.value)) {
      const nw = nextWord(word, 1, true) || playable.find((w) => !w.solved && w !== word);
      if (nw) {
        const t = nw.cells.find((x) => !x.given && !x.value) || nw.cells.find((x) => !x.given);
        return select(t, nw.dir, true);
      }
    }
    const nextEditable = after.find((x) => !x.given);
    select(nextEditable || target, word.dir, true);
  }

  function backspace() {
    const word = currentWord();
    if (!word) return;
    const cell = sel.cell;
    if (!cell.given && cell.value) {
      cell.value = "";
      cell.revealed = false;
      paint(cell);
      refreshSolved([cell], false);
      save();
      return;
    }
    const idx = word.cells.indexOf(cell);
    const prev = word.cells.slice(0, idx).reverse().find((x) => !x.given);
    if (!prev) return;
    prev.value = "";
    prev.revealed = false;
    paint(prev);
    refreshSolved([prev], false);
    save();
    select(prev, word.dir, true);
  }

  function moveArrow(dr, dc) {
    const want = dc !== 0 ? "across" : "down";
    if (sel.dir !== want && sel.cell.words[want]) return select(sel.cell, want, true);
    let r = sel.cell.r + dr;
    let c = sel.cell.c + dc;
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
      if (grid[r][c]) return select(grid[r][c], grid[r][c].words[want] ? want : sel.dir, true);
      r += dr;
      c += dc;
    }
  }

  // ---------- Events ----------

  const cellFromInput = (input) => grid[+input.dataset.r][+input.dataset.c];
  let pressedOnActive = false;

  gridEl.addEventListener("pointerdown", (e) => {
    const input = e.target.closest("input");
    pressedOnActive = !!(input && sel && sel.cell.input === input && document.activeElement === input);
  });

  gridEl.addEventListener("click", (e) => {
    const input = e.target.closest("input");
    if (!input) return;
    const cell = cellFromInput(input);
    if (pressedOnActive && cell.words.across && cell.words.down) {
      select(cell, sel.dir === "across" ? "down" : "across", true);
    }
    pressedOnActive = false;
  });

  gridEl.addEventListener("focusin", (e) => {
    const input = e.target.closest("input");
    if (!input) return;
    const cell = cellFromInput(input);
    if (sel && sel.cell === cell) return select(cell, sel.dir, false);
    // Keep the current direction when the new square has a word that way.
    const dir = sel && cell.words[sel.dir] ? sel.dir : cell.words.across && !cell.words.across.given ? "across" : cell.words.down ? "down" : "across";
    select(cell, dir, false);
  });

  gridEl.addEventListener("keydown", (e) => {
    if (!sel || e.metaKey || e.ctrlKey || e.altKey) return;
    const { key } = e;
    if (/^[a-z]$/i.test(key)) {
      e.preventDefault();
      enterLetter(key.toUpperCase());
    } else if (key === "Backspace") {
      e.preventDefault();
      backspace();
    } else if (key === "Delete") {
      e.preventDefault();
      if (!sel.cell.given) {
        sel.cell.value = "";
        paint(sel.cell);
        refreshSolved([sel.cell], false);
        save();
      }
    } else if (key === "ArrowLeft") { e.preventDefault(); moveArrow(0, -1); }
    else if (key === "ArrowRight") { e.preventDefault(); moveArrow(0, 1); }
    else if (key === "ArrowUp") { e.preventDefault(); moveArrow(-1, 0); }
    else if (key === "ArrowDown") { e.preventDefault(); moveArrow(1, 0); }
    else if (key === " ") {
      e.preventDefault();
      if (sel.cell.words.across && sel.cell.words.down) {
        select(sel.cell, sel.dir === "across" ? "down" : "across", true);
      }
    } else if (key === "Tab") {
      // Tab moves between answers; past the last one it leaves the puzzle.
      const nw = nextWord(currentWord(), e.shiftKey ? -1 : 1, false);
      if (!nw) return;
      e.preventDefault();
      const t = nw.cells.find((x) => !x.given && !x.value) || nw.cells.find((x) => !x.given);
      select(t, nw.dir, true);
    } else if (key === "Enter") {
      e.preventDefault();
    }
  });

  // On-screen keyboards often skip keydown details, so fall back to input events.
  gridEl.addEventListener("input", (e) => {
    const input = e.target.closest("input");
    if (!input) return;
    const cell = cellFromInput(input);
    if (!sel || sel.cell !== cell) select(cell, sel ? sel.dir : "across", false);
    if (e.inputType && e.inputType.startsWith("delete")) {
      cell.input.value = cell.value;
      // The browser already removed the visible letter; mirror that in state.
      if (!cell.given && cell.value) {
        cell.value = "";
        paint(cell);
        refreshSolved([cell], false);
        save();
      } else {
        backspace();
      }
      return;
    }
    const typed = (e.data || input.value || "").replace(/[^a-z]/gi, "").slice(-1).toUpperCase();
    paint(cell);
    if (typed) enterLetter(typed);
  });

  root.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action;
      let changed = [];
      if (action === "reveal-word") {
        const word = currentWord() || playable.find((w) => !w.solved);
        if (!word) return;
        if (!sel) select(word.cells.find((x) => !x.given), word.dir, false);
        changed = word.cells.filter((x) => !x.given && x.value !== x.answer);
      } else if (action === "reveal-all") {
        changed = grid.flat().filter((x) => x && !x.given && x.value !== x.answer);
      } else if (action === "clear") {
        grid.flat().forEach((x) => {
          if (!x || x.given) return;
          x.value = "";
          x.revealed = false;
          paint(x);
        });
        refreshSolved(grid.flat().filter(Boolean), false);
        save();
        return;
      }
      changed.forEach((x) => {
        x.value = x.answer;
        x.revealed = true;
        paint(x);
      });
      refreshSolved(changed, false);
      save();
    });
  });

  // ---------- Initial state and the one load moment ----------

  let introRunning = false;
  const nameCells = grid[NAME_ROW].filter(Boolean);

  grid.flat().forEach((cell) => cell && paint(cell));
  refreshSolved(grid.flat().filter(Boolean), false);

  const firstOpen = playable.find((w) => !w.solved) || playable[0];
  const firstCell = firstOpen.cells.find((x) => !x.given && !x.value) || firstOpen.cells.find((x) => !x.given);
  firstCell.input.tabIndex = 0;

  if (!reduceMotion) {
    introRunning = true;
    nameCells.forEach((cell) => { cell.input.value = ""; });
    nameCells.forEach((cell, i) => {
      window.setTimeout(() => {
        cell.input.value = cell.answer;
        cell.el.classList.add("typing");
        // Drop the animation once it ends so nothing stays attached to the grid.
        cell.input.addEventListener("animationend", () => cell.el.classList.remove("typing"), { once: true });
        if (i === nameCells.length - 1) introRunning = false;
      }, 350 + i * 85);
    });
  }
})();
