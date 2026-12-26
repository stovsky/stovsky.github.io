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
  const currentEl = root.querySelector(".xw-current");
  const currentNumEl = root.querySelector(".xw-current-num");
  const currentTextEl = root.querySelector(".xw-current-text");
  const progressEl = root.querySelector(".xw-progress");
  const startText = currentTextEl.textContent;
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
    // Going back to this page, Safari resets every autocomplete="off" box to its default
    // value. Keeping the default in step with the letter means nothing gets wiped.
    cell.input.defaultValue = cell.value;
    if (!cell.given || !introRunning) cell.input.value = cell.value;
    cell.el.classList.toggle("revealed", cell.revealed && cell.value === cell.answer);
  }

  // ---------- Solving state ----------

  let sel = null; // { cell, dir }
  // Phones use the letter keys below instead of the phone's own keyboard.
  const onPhone = window.matchMedia("(max-width: 600px) and (pointer: coarse)");
  // After a click on the grid or a clue, Tab goes around the answers and stays in the
  // puzzle. Anyone who tabbed here from the page can still tab past the last answer.
  let clickedIn = false;
  // The letter just typed. Backspace takes it back even if typing has since jumped to
  // another square; choosing a square yourself forgets it.
  let lastTyped = null;

  const isSolved = (word) => word.cells.every((x) => x.value === x.answer);

  // The "that's right" moment: a square pops bright green, then settles into sage.
  function pop(cell, delay) {
    cell.el.classList.remove("flash");
    void cell.el.offsetWidth;
    cell.el.style.animationDelay = `${delay}ms`;
    cell.el.classList.add("flash");
  }

  // Returns true when this change is the one that finishes the puzzle.
  function refreshSolved(changedCells, animate) {
    const touched = new Set();
    const justSolved = [];
    changedCells.forEach((cell) => DIRS.forEach((d) => cell.words[d] && touched.add(cell.words[d])));

    touched.forEach((word) => {
      const solved = isSolved(word);
      const was = !!word.solved;
      word.solved = solved;
      word.li.classList.toggle("solved", solved);
      if (solved && !was && !word.given) justSolved.push(word);
    });

    grid.flat().forEach((cell) => {
      if (!cell) return;
      cell.el.classList.toggle("solved", DIRS.some((d) => cell.words[d] && cell.words[d].solved));
    });

    const count = playable.filter((w) => w.solved).length;
    const done = count === playable.length;
    const finished = done && !progressEl.classList.contains("done");
    progressEl.textContent = `${count} of ${playable.length} answers solved`;
    progressEl.classList.toggle("done", done);

    // The last answer sets off the whole grid instead (see finish).
    if (animate && !finished && !reduceMotion) {
      justSolved.forEach((word) => word.cells.forEach((x, i) => pop(x, i * 70)));
    }
    return finished;
  }

  // The puzzle is done: let go of the selection so every square shows its solved
  // color, say so above the grid, and send a ripple out from the last square typed.
  function finish(from) {
    closePad();
    if (sel && document.activeElement === sel.cell.input) sel.cell.input.blur();
    sel = null;
    grid.flat().forEach((x) => x && x.el.classList.remove("in-word", "active"));
    words.forEach((w) => w.li.classList.remove("current"));
    clickedIn = false;
    const anyRevealed = grid.flat().some((x) => x && x.revealed);
    currentNumEl.textContent = "";
    currentTextEl.textContent = anyRevealed
      ? `All ${playable.length} answers filled in.`
      : `All ${playable.length} solved. Nicely done.`;
    currentEl.classList.add("done");
    if (from && !reduceMotion) {
      grid.flat().forEach((x) => x && pop(x, Math.hypot(x.r - from.r, x.c - from.c) * 85));
    }
  }

  // ---------- Selection ----------

  function select(cell, dir, focus) {
    if (!cell) return;
    if (!cell.words[dir]) dir = cell.words.across ? "across" : "down";
    sel = { cell, dir };
    lastTyped = null;
    const word = cell.words[dir];

    grid.flat().forEach((x) => {
      if (!x) return;
      x.el.classList.toggle("in-word", word.cells.includes(x));
      x.el.classList.toggle("active", x === cell);
      x.input.tabIndex = x === cell ? 0 : -1;
    });

    words.forEach((w) => w.li.classList.toggle("current", w === word));
    currentEl.classList.remove("done");
    currentNumEl.textContent = `${word.num} ${LABEL[word.dir]}`;
    currentTextEl.textContent = `${word.clue} (${word.cells.length})`;

    if (!focus) return;
    if (onPhone.matches) openPad();
    else if (document.activeElement !== cell.input) cell.input.focus({ preventScroll: true });
  }

  const currentWord = () => sel && sel.cell.words[sel.dir];

  function nextWord(from, step, unsolvedOnly, wrap) {
    const list = unsolvedOnly ? playable.filter((w) => !w.solved || w === from) : playable;
    if (!list.length) return null;
    const i = list.indexOf(from);
    if (i === -1) return list[0];
    const j = i + step;
    if (wrap) return list[(j + list.length) % list.length];
    return list[j] || null;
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
    const finished = refreshSolved([target], true);
    save();
    if (finished) return finish(target);

    const after = word.cells.slice(idx + 1);
    const nextEmpty = after.find((x) => !x.given && !x.value);
    const jump = (cell, dir) => {
      select(cell, dir, true);
      if (!word.solved) lastTyped = { cell: target, dir: word.dir };
    };
    if (nextEmpty) return jump(nextEmpty, word.dir);
    // Started partway through the word? Go back for the squares that were skipped.
    const skipped = word.cells.find((x) => !x.given && !x.value);
    if (skipped) return jump(skipped, word.dir);

    if (word.cells.every((x) => x.value)) {
      const nw = nextWord(word, 1, true) || playable.find((w) => !w.solved && w !== word);
      if (nw) {
        const t = nw.cells.find((x) => !x.given && !x.value) || nw.cells.find((x) => !x.given);
        return jump(t, nw.dir);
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
    const prev = lastTyped ? lastTyped.cell : word.cells.slice(0, idx).reverse().find((x) => !x.given);
    const dir = lastTyped ? lastTyped.dir : word.dir;
    if (!prev) return;
    prev.value = "";
    prev.revealed = false;
    paint(prev);
    refreshSolved([prev], false);
    save();
    select(prev, dir, true);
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

  document.addEventListener("pointerdown", (e) => {
    clickedIn = !!(e.target.closest && e.target.closest("[data-crossword] :is(.xw-grid, .xw-list)"));
  });

  gridEl.addEventListener("pointerdown", (e) => {
    const input = e.target.closest("input");
    pressedOnActive = !!(input && sel && sel.cell.input === input && document.activeElement === input);
  });

  gridEl.addEventListener("click", (e) => {
    if (onPhone.matches) return tapNear(e.clientX, e.clientY);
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

  function onKey(e) {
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
      // Tab moves between answers.
      const nw = nextWord(currentWord(), e.shiftKey ? -1 : 1, false, clickedIn);
      if (!nw) return;
      e.preventDefault();
      const t = nw.cells.find((x) => !x.given && !x.value) || nw.cells.find((x) => !x.given);
      select(t, nw.dir, true);
    } else if (key === "Escape") {
      // Leaves the puzzle: the next Tab carries on down the page.
      clickedIn = false;
      sel.cell.input.blur();
      closePad();
    } else if (key === "Enter") {
      e.preventDefault();
    }
  }
  gridEl.addEventListener("keydown", onKey);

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

  // ---------- Letter keys on phones ----------

  // The phone's own keyboard covers half the page and pushes the puzzle around, so on
  // phones the puzzle brings its own keys and never puts the cursor in a square.
  const headerEl = document.querySelector(".site-header");
  const boardEl = root.querySelector(".xw-board");
  const pad = document.createElement("div");
  pad.className = "pad on-green";
  pad.setAttribute("role", "group");
  pad.setAttribute("aria-label", "Letter keys");
  pad.inert = true;
  const ICONS = {
    Escape: ["Close the keys", '<path d="M4 9l8 7 8-7"/>'],
    Tab: ["Next clue", '<path d="M5 5l7 7-7 7M18 5v14"/>'],
    Backspace: ["Delete letter", '<path d="M8.5 5H21v14H8.5L2.5 12zM12 9.5l5 5M17 9.5l-5 5"/>'],
  };
  for (const key of ["Escape", ..."QWERTYUIOP", ..."ASDFGHJKL", "Tab", ..."ZXCVBNM", "Backspace"]) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.tabIndex = -1;
    btn.dataset.key = key;
    if (ICONS[key]) {
      btn.className = key === "Escape" ? "hide" : "wide";
      btn.setAttribute("aria-label", ICONS[key][0]);
      btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[key][1]}</svg>`;
    } else {
      btn.textContent = key;
      if (key === "A") btn.className = "indent";
    }
    pad.appendChild(btn);
  }
  document.body.appendChild(pad);

  function press(key) {
    if (key === "Escape") return closePad();
    if (!sel) return;
    if (key === "Backspace") return backspace();
    if (key !== "Tab") return enterLetter(key);
    const w = nextWord(currentWord(), 1, true, true) || currentWord();
    select(w.cells.find((x) => !x.given && !x.value) || w.cells.find((x) => !x.given), w.dir, true);
  }

  // Letters land when a finger touches the key, not when it lifts, so quick typing keeps up.
  let lastDown = 0;
  pad.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    lastDown = e.timeStamp;
    btn.classList.add("down");
    window.setTimeout(() => btn.classList.remove("down"), 110);
    press(btn.dataset.key);
  });
  // No click after a touch: the last letter puts the keys away, and the click would
  // land on whatever was behind them.
  pad.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  // VoiceOver and Switch Control only send the click.
  pad.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (btn && e.timeStamp - lastDown > 1000) press(btn.dataset.key);
  });

  let scrolling = 0;
  function openPad() {
    if (pad.classList.contains("open")) return;
    pad.classList.add("open");
    pad.inert = false;
    // Make room once, when the keys come up: clue, grid and buttons above them if they
    // fit, and never further than the clue sitting just under the header.
    const top = boardEl.getBoundingClientRect().top - headerEl.getBoundingClientRect().bottom - 10;
    const bottom = boardEl.getBoundingClientRect().bottom - (window.innerHeight - pad.offsetHeight) + 12;
    const by = top < 0 ? top : Math.min(top, Math.max(0, bottom));
    if (Math.abs(by) < 1) return;
    scrolling = Date.now() + 1000;
    window.scrollBy({ top: by });
  }
  function closePad() {
    pad.classList.remove("open");
    pad.inert = true;
  }

  // The squares are small on a phone, so a tap counts for the nearest one.
  function tapNear(x, y) {
    const box = gridEl.getBoundingClientRect();
    const size = box.width / COLS;
    let best = null;
    let bestAway = 1.1;
    grid.flat().forEach((cell) => {
      if (!cell) return;
      const away = Math.hypot((x - box.left) / size - cell.c - 0.5, (y - box.top) / size - cell.r - 0.5);
      if (away < bestAway) { best = cell; bestAway = away; }
    });
    if (!best) return closePad();
    const open = (d) => best.words[d] && !best.words[d].given;
    const again = sel && sel.cell === best && pad.classList.contains("open");
    const keep = sel ? sel.dir : "across";
    const other = keep === "across" ? "down" : "across";
    const dir = again ? (open(other) ? other : keep) : open(keep) ? keep : open(other) ? other : keep;
    select(best, dir, true);
  }

  // Tapping elsewhere, or scrolling the puzzle away, puts the keys away.
  document.addEventListener("pointerdown", (e) => {
    if (!pad.contains(e.target) && !root.contains(e.target)) closePad();
  });
  window.addEventListener("scroll", () => {
    if (!pad.classList.contains("open") || Date.now() < scrolling) return;
    const box = gridEl.getBoundingClientRect();
    if (box.bottom < headerEl.offsetHeight + 40 || box.top > window.innerHeight - pad.offsetHeight - 40) closePad();
  }, { passive: true });
  window.addEventListener("pagehide", closePad);
  // A keyboard connected to the phone still works.
  document.addEventListener("keydown", (e) => {
    if (pad.classList.contains("open") && !gridEl.contains(e.target)) onKey(e);
  });

  function setPhone() {
    root.classList.toggle("by-touch", onPhone.matches);
    grid.flat().forEach((cell) => { if (cell) cell.input.readOnly = onPhone.matches; });
    closePad();
  }
  onPhone.addEventListener("change", setPhone);
  setPhone();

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
        if (!sel) {
          currentEl.classList.remove("done");
          currentTextEl.textContent = startText;
        }
        save();
        return;
      }
      changed.forEach((x) => {
        x.value = x.answer;
        x.revealed = true;
        paint(x);
      });
      if (refreshSolved(changed, false)) finish();
      save();
    });
  });

  // ---------- Initial state and the one load moment ----------

  let introRunning = false;
  const nameCells = grid[NAME_ROW].filter(Boolean);

  grid.flat().forEach((cell) => cell && paint(cell));
  if (refreshSolved(grid.flat().filter(Boolean), false)) finish();

  const firstOpen = playable.find((w) => !w.solved) || playable[0];
  const firstCell = firstOpen.cells.find((x) => !x.given && !x.value) || firstOpen.cells.find((x) => !x.given);
  firstCell.input.tabIndex = 0;

  if (!reduceMotion) {
    introRunning = true;
    nameCells.forEach((cell) => { cell.input.value = ""; });
    const timers = nameCells.map((cell, i) =>
      window.setTimeout(() => {
        cell.input.value = cell.answer;
        cell.el.classList.add("typing");
        // Drop the animation once it ends so nothing stays attached to the grid.
        cell.input.addEventListener("animationend", () => cell.el.classList.remove("typing"), { once: true });
        if (i === nameCells.length - 1) introRunning = false;
      }, 350 + i * 85)
    );
    // Leaving partway through: finish now, so the whole name is there on the way back.
    window.addEventListener("pagehide", () => {
      timers.forEach(clearTimeout);
      introRunning = false;
      nameCells.forEach((cell) => {
        cell.el.classList.remove("typing");
        paint(cell);
      });
    }, { once: true });
  }
})();
