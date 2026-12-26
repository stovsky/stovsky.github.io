/* Figures for the Connect 4 proof article. */
(() => {
  "use strict";

  const SVG = "http://www.w3.org/2000/svg";
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fmt = (n) => n.toLocaleString("en-US");

  function el(tag, attrs = {}, parent = null) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === "text" ? (node.textContent = v) : node.setAttribute(k, v);
    if (parent) parent.append(node);
    return node;
  }
  function shape(tag, attrs, parent) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) k === "text" ? (node.textContent = v) : node.setAttribute(k, v);
    parent.append(node);
    return node;
  }

  /* ---------- The rules, written separately from the Lean version ---------- */

  // The four cells of a finished line for this player, or null. `cols` holds one array per column.
  function findLine(cols, w, h, who) {
    const at = (c, r) => c >= 0 && c < w && r >= 0 && r < h && cols[c][r] === who;
    for (let c = 0; c < w; c++)
      for (let r = 0; r < h; r++)
        for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
          const cells = [0, 1, 2, 3].map((k) => [c + k * dc, r + k * dr]);
          if (cells.every(([x, y]) => at(x, y))) return cells;
        }
    return null;
  }

  /* ---------- Figure 1's data: every answer the bot gives on 6 by 4 ---------- */

  // The file lists one digit per legal move, over all positions in breadth-first order. Replaying
  // it rebuilds every game. Boards are bit masks here because there are 100,000 of them.
  function replaySmallBoard(answers) {
    const w = 6, h = 4, up = h + 1;
    const column = (c) => ((1 << h) - 1) << (c * up);
    const landing = (all, c) => (all + (1 << (c * up))) & column(c);
    const won = (x) => [1, h, h + 1, h + 2].some((d) => { const m = x & (x >> d); return (m & (m >> (2 * d))) !== 0; });
    let full = 0;
    for (let c = 0; c < w; c++) full |= column(c);

    const size = answers.length + 1;
    const child = new Int32Array(size * w).fill(-1);
    const answer = new Int8Array(size * w).fill(-1);
    const parent = new Int32Array(size).fill(-1);
    const via = new Int8Array(size).fill(-1);
    const end = new Uint8Array(size);
    const mine = [0], all = [0], start = [0, 1];
    let used = 0, bad = 0, ends = 0, turns = 0, open = [0];

    while (open.length) {
      const seen = new Map(), next = [];
      turns += open.length;
      for (const id of open) {
        for (let c = 0; c < w; c++) {
          const you = landing(all[id], c);
          if (!you) continue;
          const yours = mine[id] | you, before = all[id] | you;
          const d = answers.charCodeAt(used++) - 48;
          const bot = d >= 0 && d < w ? landing(before, d) : 0;
          if (won(yours) || !bot) { bad++; continue; }
          const after = before | bot, key = yours + after;
          let node = seen.get(key);
          if (node === undefined) {
            node = mine.length;
            seen.set(key, node);
            mine.push(yours); all.push(after);
            parent[node] = id; via[node] = c;
            if (won(after ^ yours)) { end[node] = 1; ends++; }
            else if (after === full) bad++;
            else next.push(node);
          }
          child[id * w + c] = node;
          answer[id * w + c] = d;
        }
      }
      if (mine.length > start[start.length - 1]) start.push(mine.length);
      open = next;
    }
    if (used !== answers.length) bad++;

    return {
      w, h, opening: [], botFirst: false, start, count: mine.length, root: 0,
      replies: used, ends, turns, bad,
      nodeOf: (state) => state,
      isEnd: (node) => end[node] === 1,
      step(state, c) {
        const node = child[state * w + c];
        return node < 0 ? null : { kind: end[node] ? "win" : "book", reply: answer[state * w + c], state: node };
      },
      reach(state) {
        const mark = new Uint8Array(mine.length);
        mark[state] = 1;
        for (let id = state; id < mine.length; id++)
          if (mark[id]) for (let c = 0; c < w; c++) if (child[id * w + c] >= 0) mark[child[id * w + c]] = 1;
        return mark;
      },
      pathTo(node) {
        const path = [];
        for (let id = node; parent[id] >= 0; id = parent[id]) path.unshift(via[id]);
        return path;
      },
    };
  }

  /* ---------- Figure 5's data: the opening book on 7 by 6 ---------- */

  function buildBook(text) {
    const w = 7, h = 6;
    const order = [3, 2, 4, 1, 5, 0, 6]; // the bot looks at the center first
    const play = (cols, c, who) => cols.map((col, i) => (i === c ? [...col, who] : col));
    const mirror = (cols) => [...cols].reverse();
    const name = (cols) => cols.map((col) => col.join("")).join("|");

    const entries = text.split(" ").sort((a, b) => a.length - b.length);
    const boards = entries.map((game) =>
      [...game].reduce((cols, digit, i) => play(cols, +digit - 1, i % 2 ? 0 : 1), Array.from({ length: w }, () => [])));
    const find = new Map(boards.map((cols, i) => [name(cols), i]));

    // A state is a book entry, plus whether the game being played is its mirror image.
    const lookup = (cols) => {
      if (find.has(name(cols))) return find.get(name(cols)) * 2;
      const flipped = find.get(name(mirror(cols)));
      return flipped === undefined ? -1 : flipped * 2 + 1;
    };
    const steps = [];
    for (let state = 0; state < entries.length * 2; state++) {
      const cols = state % 2 ? mirror(boards[state >> 1]) : boards[state >> 1];
      steps.push(cols.map((col, c) => {
        if (col.length >= h) return null;
        const next = play(cols, c, 0);
        const free = order.filter((d) => next[d].length < h);
        const win = free.find((d) => findLine(play(next, d, 1), w, h, 1));
        if (win !== undefined) return { kind: "win", reply: win, state: -1 };
        const known = free.find((d) => lookup(play(next, d, 1)) >= 0);
        if (known !== undefined) return { kind: "book", reply: known, state: lookup(play(next, known, 1)) };
        return { kind: "solver", reply: -1, state: -1 };
      }));
    }

    const visit = (from, each) => {
      const seen = new Set([from]), queue = [from];
      for (const state of queue) steps[state].forEach((s, c) => {
        if (s && s.state >= 0 && !seen.has(s.state)) { seen.add(s.state); queue.push(s.state); each?.(s.state, state, c); }
      });
      return queue;
    };
    const cameFrom = new Map(), first = new Map([[0, 0]]);
    visit(0, (state, from, c) => {
      cameFrom.set(state, [from, c]);
      if (!first.has(state >> 1)) first.set(state >> 1, state);
    });

    const start = [0];
    entries.forEach((game, i) => { if (i && game.length !== entries[i - 1].length) start.push(i); });
    start.push(entries.length);

    return {
      w, h, opening: [3], botFirst: true, start, count: entries.length, root: 0,
      unreached: entries.length - first.size,
      nodeOf: (state) => state >> 1,
      isEnd: () => false,
      step: (state, c) => steps[state][c],
      reach(state) {
        const mark = new Uint8Array(entries.length);
        for (const s of visit(state)) mark[s >> 1] = 1;
        return mark;
      },
      pathTo(node) {
        const path = [];
        for (let s = first.get(node); cameFrom.has(s); s = cameFrom.get(s)[0]) path.unshift(cameFrom.get(s)[1]);
        return path;
      },
    };
  }

  /* ---------- The board ---------- */

  function makeBoard(root, w, h, onPlay) {
    const S = 56;
    const svg = shape("svg", { viewBox: `-1 -1 ${w * S + 2} ${h * S + 2}`, role: "img" }, root);
    const squares = new Map(), corner = new Map();
    for (let r = h - 1; r >= 0; r--)
      for (let c = 0; c < w; c++) {
        const x = c * S, y = (h - 1 - r) * S;
        squares.set(c + "," + r, shape("rect", { class: "sq", x, y, width: S, height: S }, svg));
        corner.set(c + "," + r, shape("text", { class: "num", x: x + 5, y: y + 14 }, svg));
      }
    const discs = shape("g", {}, svg);
    const ghost = shape("circle", { class: "ghost", r: 17, visibility: "hidden" }, svg);
    const place = (c, r) => ({ cx: c * S + 30, cy: (h - 1 - r) * S + 31 });

    let heights = Array(w).fill(0), playable = [];
    const bar = el("div", { class: "board-cols" }, root);
    const buttons = Array.from({ length: w }, (_, c) => {
      const b = el("button", { type: "button", "aria-label": `Drop a disc in column ${c + 1}` }, bar);
      const show = () => {
        if (!playable[c]) return;
        for (const [k, v] of Object.entries(place(c, heights[c]))) ghost.setAttribute(k, v);
        ghost.setAttribute("visibility", "visible");
      };
      const hide = () => ghost.setAttribute("visibility", "hidden");
      b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && show());
      b.addEventListener("pointerleave", hide);
      b.addEventListener("focus", () => b.matches(":focus-visible") && show());
      b.addEventListener("blur", hide);
      b.addEventListener("click", () => { hide(); if (playable[c]) onPlay(c); });
      return b;
    });

    // `moves` is a list of { col, bot }. The last `fresh` of them drop in from the top.
    return function draw(moves, can, fresh) {
      const cols = Array.from({ length: w }, () => []);
      discs.replaceChildren();
      corner.forEach((t) => (t.textContent = ""));
      moves.forEach(({ col, bot }, i) => {
        const r = cols[col].length, at = place(col, r);
        cols[col].push(bot ? 1 : 0);
        corner.get(col + "," + r).textContent = i + 1;
        const disc = shape("circle", { class: bot ? "bot" : "you", r: 18, ...at }, discs);
        const late = i - (moves.length - fresh);
        if (late >= 0 && !calm.matches) {
          disc.classList.add("drop");
          disc.style.setProperty("--from", `${-at.cy - 18}px`);
          disc.style.animationDelay = `${late * 260}ms`;
        }
      });
      const line = findLine(cols, w, h, 1);
      const won = new Set((line || []).map((p) => p.join(",")));
      squares.forEach((sq, key) => sq.classList.toggle("won", won.has(key)));
      heights = cols.map((col) => col.length);
      playable = can;
      // A disabled button would drop keyboard focus, so full columns only say that they're off.
      buttons.forEach((b, c) => b.setAttribute("aria-disabled", String(!can[c])));
      const list = (bot) => moves.filter((m) => m.bot === bot).map((m) => m.col + 1).join(", ") || "none";
      svg.setAttribute("aria-label", `Connect 4 board, ${w} wide and ${h} high. Your moves by column: ${list(false)}. The bot’s: ${list(true)}.${line ? " The bot has four in a row." : ""}`);
    };
  }

  /* ---------- The map ---------- */

  function makeMap(root, g, onPick, onPeek) {
    const canvas = el("canvas", { "aria-hidden": "true" }, root);
    const labels = el("div", { class: "map-labels", "aria-hidden": "true" }, root);
    const over = shape("svg", { class: "map-path", "aria-hidden": "true" }, root);
    const css = getComputedStyle(root); // each band of color sets its own
    const color = (name) => css.getPropertyValue(name).trim();
    const GUTTER = 58, GAP = 13;
    let bands = [], path = [], mark = null, peek = -1, width = 0;

    // Every band has the same left and right edges. Squares fill a band column by column, so each
    // move's games sit roughly below it, and any leftovers make a short last row.
    function layout() {
      const dpr = window.devicePixelRatio || 1;
      width = root.clientWidth;
      const tight = Math.min(14, Math.sqrt((720 * (width - GUTTER)) / g.count));
      const base = Math.max(3, Math.floor(tight * dpr)) / dpr;
      const most = Math.floor((width - GUTTER) / base), room = most * base;
      let y = 1;
      bands = g.start.slice(0, -1).map((from, k) => {
        const n = g.start[k + 1] - from;
        let across = Math.min(n, most), pitch = base;
        // Sparse bands get the largest squares that keep them short.
        for (let rows = 1; rows <= 4; rows++) {
          const fit = Math.ceil(n / rows), size = Math.min(14, room / fit);
          if (size >= Math.min(14, base * 1.8) && size > pitch && (rows === 1 || rows * size <= 24)) { across = fit; pitch = size; }
        }
        const deep = Math.ceil(n / across), full = n - (deep - 1) * across;
        const band = { from, n, across, deep, full, pitch, gapX: room / across, x: width - room, y };
        y += deep * pitch + GAP;
        return band;
      });
      const height = Math.ceil(y - GAP + 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.height = height + "px";
      over.setAttribute("viewBox", `0 0 ${width} ${height}`);
      labels.replaceChildren();
      bands.forEach((b, k) => {
        el("span", { text: k ? `Move ${k}` : "Start" }, labels).style.top = `${b.y + Math.min(b.deep * b.pitch, 14) / 2 - 6}px`;
      });
      paint();
    }

    // The first `full` columns of a band hold `deep` squares and the rest hold one less.
    function place(b, i) {
      const tall = b.full * b.deep;
      return i < tall ? [Math.floor(i / b.deep), i % b.deep] : [b.full + Math.floor((i - tall) / (b.deep - 1)), (i - tall) % (b.deep - 1)];
    }

    function spot(node) {
      const b = bands.find((band) => node < band.from + band.n), [col, row] = place(b, node - b.from);
      return [b.x + (col + 0.5) * b.gapX, b.y + (row + 0.5) * b.pitch, b.pitch];
    }

    function paint() {
      const ctx = canvas.getContext("2d"), dpr = window.devicePixelRatio || 1;
      const fills = [color("--map-off"), color("--map-off-end"), color("--map-open"), color("--map-end")];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      fills.forEach((fill, pass) => {
        ctx.fillStyle = fill;
        for (const b of bands) {
          const cell = Math.round(b.pitch * dpr), size = cell - Math.max(1, Math.round(cell * 0.16));
          for (let i = 0; i < b.n; i++) {
            const id = b.from + i;
            if ((mark[id] ? 2 : 0) + (g.isEnd(id) ? 1 : 0) !== pass) continue;
            const [col, row] = place(b, i), x = b.x + (col + 0.5) * b.gapX, y = b.y + row * b.pitch;
            ctx.fillRect(Math.round(x * dpr - cell / 2), Math.round(y * dpr), size, size);
          }
        }
      });
      trace();
    }

    function trace() {
      over.replaceChildren();
      const points = path.map(spot);
      if (points.length > 1) shape("polyline", { points: points.map((p) => p.slice(0, 2).join(",")).join(" ") }, over);
      const box = ([x, y, pitch], cls) => {
        const s = Math.max(9, pitch - 1);
        shape("rect", { class: cls, x: x - s / 2, y: y - s / 2, width: s, height: s }, over);
      };
      points.forEach((p, i) => box(p, g.isEnd(path[i]) ? "end" : ""));
      if (peek >= 0) box(spot(peek), "peek");
    }

    function hit(e) {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      for (const b of bands) {
        if (y < b.y - GAP / 2 || y >= b.y + b.deep * b.pitch + GAP / 2) continue;
        const col = Math.floor((x - b.x) / b.gapX);
        if (col < 0 || col >= b.across) return -1;
        const tall = col < b.full, before = tall ? col * b.deep : b.full * b.deep + (col - b.full) * (b.deep - 1);
        const row = Math.floor((y - b.y) / b.pitch), rows = tall ? b.deep : b.deep - 1;
        return b.from + before + Math.max(0, Math.min(rows - 1, row));
      }
      return -1;
    }
    const setPeek = (node) => { if (node !== peek) { peek = node; trace(); onPeek(node); } };
    canvas.addEventListener("pointermove", (e) => e.pointerType === "mouse" && setPeek(hit(e)));
    canvas.addEventListener("pointerleave", () => setPeek(-1));
    canvas.addEventListener("click", (e) => { const node = hit(e); if (node >= 0) { peek = -1; onPick(node); } });
    let last = 0;
    new ResizeObserver(() => { if (mark && root.clientWidth && root.clientWidth !== last) { last = root.clientWidth; layout(); } }).observe(root);

    return (newPath, newMark) => {
      path = newPath; mark = newMark;
      if (width) paint(); else { last = root.clientWidth; layout(); }
    };
  }

  /* ---------- A map and a board that move together ---------- */

  // Hidden copies of the longest messages, so the box never changes height (see .stack).
  function reserve(live, messages) {
    for (const html of messages) el("p", { class: "room", "aria-hidden": "true" }, live.parentNode).innerHTML = html;
  }

  const peekText = (end) => `<strong>${end ? "One way the game can end." : "One position you could face."}</strong> Select the square to jump here.`;

  function explorer(fig, g, say, messages) {
    const status = fig.querySelector("[data-status]"), replies = fig.querySelector("[data-replies]");
    const buttons = Object.fromEntries([...fig.querySelectorAll("[data-do]")].map((b) => [b.dataset.do, b]));
    const randomLabel = buttons.random.textContent;
    let line = [], timer = 0;
    reserve(status, [...messages, peekText(true), peekText(false)]);

    const state = () => (line.length ? line[line.length - 1].state : g.root);
    const legal = () => Array.from({ length: g.w }, (_, c) => state() >= 0 && !!g.step(state(), c));
    const follow = (path) => {
      const out = [];
      for (const col of path) out.push({ col, ...g.step(out.length ? out[out.length - 1].state : g.root, col) });
      return out;
    };
    const movesOf = (steps) => [
      ...g.opening.map((col) => ({ col, bot: true })),
      ...steps.flatMap((s) => [{ col: s.col, bot: false }, ...(s.reply >= 0 ? [{ col: s.reply, bot: true }] : [])]),
    ];

    const drawBoard = makeBoard(fig.querySelector("[data-board]"), g.w, g.h, (c) => { stop(); play(c); });
    const drawMap = makeMap(fig.querySelector("[data-map]"), g, (node) => {
      stop();
      line = follow(g.pathTo(node));
      render(0);
    }, (node) => {
      if (timer) return;
      if (node < 0) return render(0, false);
      drawBoard(movesOf(follow(g.pathTo(node))), [], 0);
      status.innerHTML = peekText(g.isEnd(node));
    });

    function render(fresh, map = true) {
      const steps = line.filter((s) => s.state >= 0);
      const mark = g.reach(steps.length ? steps[steps.length - 1].state : g.root);
      const can = legal();
      drawBoard(movesOf(line), can, fresh);
      if (map) drawMap([g.nodeOf(g.root), ...steps.map((s) => g.nodeOf(s.state))], mark);
      status.innerHTML = say(line, mark, can);
      if (replies) replies.replaceChildren(...can.map((ok, c) => {
        const kind = ok ? g.step(state(), c).kind : "";
        return el("span", { text: { win: "wins", book: "book", solver: "solver" }[kind] || "" });
      }));
      buttons.back.disabled = buttons.reset.disabled = !line.length;
    }
    function play(c) {
      const s = g.step(state(), c);
      line.push({ col: c, ...s });
      render(s.reply >= 0 ? 2 : 1);
    }
    function stop() {
      clearTimeout(timer);
      timer = 0;
      buttons.random.textContent = randomLabel;
      buttons.random.style.minWidth = "";
    }
    function wander() {
      const open = legal().flatMap((ok, c) => (ok ? [c] : []));
      if (!open.length) return stop();
      play(open[Math.floor(Math.random() * open.length)]);
      if (calm.matches) return wander();
      timer = setTimeout(wander, 950);
    }
    buttons.random.addEventListener("click", () => {
      if (timer) return stop();
      if (!legal().some(Boolean)) line = [];
      if (!calm.matches) {
        // "Stop" is shorter, and a narrower button would pull the others sideways.
        buttons.random.style.minWidth = buttons.random.getBoundingClientRect().width + "px";
        buttons.random.textContent = "Stop";
      }
      wander();
    });
    buttons.back.addEventListener("click", () => { stop(); line.pop(); render(0); });
    buttons.reset.addEventListener("click", () => { stop(); line = []; render(0); });
    buttons.random.disabled = false;
    render(0);
  }

  /* ---------- Figure 1 ---------- */

  async function figureOne() {
    const fig = document.getElementById("every-game"), check = fig.querySelector("[data-check]");
    let text;
    try {
      const res = await fetch("strategy-6x4.txt?v=1");
      if (!res.ok) throw new Error(res.status);
      text = (await res.text()).trim();
    } catch {
      fig.querySelector("[data-status]").textContent = "The positions didn’t load. Check your connection, then reload the page.";
      return;
    }
    const g = replaySmallBoard(text);
    const start = "<strong>Your move.</strong> Drop a disc in any column. The bot already has an answer.";
    const over = "<strong>The bot wins.</strong> Go back a move and try something else.";
    const middle = (you, bot, ends) => `<strong>You played ${you}, the bot answered ${bot}.</strong> ${ends === 1 ? "Only one ending is left, and the bot wins it." : `${fmt(ends)} endings are still possible. The bot wins all of them.`}`;
    explorer(fig, g, (line, mark) => {
      if (!line.length) return start;
      const { col, reply, state } = line[line.length - 1];
      if (g.isEnd(state)) return over;
      let ends = 0;
      for (let id = state; id < g.count; id++) if (mark[id] && g.isEnd(id)) ends++;
      return middle(col + 1, reply + 1, ends);
    }, [start, over, middle(4, 4, 1), middle(4, 4, 88888)]);
    if (g.bad) check.textContent = `Your browser replayed the bot’s answers and found ${fmt(g.bad)} that don’t lead to a bot win. That means this page’s data is damaged.`;
    else check.innerHTML = `<strong>Checked just now.</strong> Your browser replayed all ${fmt(g.replies)} moves you could make, from ${fmt(g.turns)} positions. The game can end in ${fmt(g.ends)} different positions, and the bot wins in every one.`;
  }

  /* ---------- Figure 5 ---------- */

  function figureFive() {
    const fig = document.getElementById("certificate"), g = buildBook(window.C4_BOOK);
    if (g.unreached) console.warn(`${g.unreached} book positions can't be reached`);
    const start = "<strong>The bot opens in the center.</strong> Drop a disc to see how that reply was settled.";
    const settled = {
      win: (col) => `<strong>The bot wins.</strong> It completes four in a row in column ${col}, so there’s nothing left to check.`,
      book: (col) => `<strong>Settled by the book.</strong> The bot answers ${col}, which leads to another position in the book.`,
      solver: () => "<strong>Settled by the solver.</strong> The book stops here. The solver searched the rest and confirmed that the bot wins. To play it out, <a href=\"#check\">run the download</a>.",
    };
    explorer(fig, g, (line) => {
      if (!line.length) return start;
      const { kind, reply } = line[line.length - 1];
      return settled[kind](reply + 1);
    }, [start, ...Object.values(settled).map((text) => text(4))]);
  }

  /* ---------- Figure 2: what rests on what ---------- */

  function figureTwo() {
    const root = document.querySelector("[data-proof]"), card = document.querySelector("[data-card]");
    const all = window.C4_PROOF, byId = new Map(all.map((t) => [t.id, t]));
    const walk = [...all].sort((a, b) => b.row - a.row || a.col - b.col); // bottom to top
    const svg = shape("svg", { "aria-hidden": "true" }, root);
    const buttons = new Map();
    for (const t of all) {
      const b = el("button", { type: "button", text: t.label, class: t.kind }, root);
      b.style.gridArea = `${t.row + 1} / ${t.col + 1}`;
      b.addEventListener("click", () => select(t.id));
      buttons.set(t.id, b);
    }
    const lines = all.flatMap((t) => t.rests.map((to) => ({ from: t.id, to, path: shape("path", {}, svg) })));

    function route() {
      const box = root.getBoundingClientRect();
      if (getComputedStyle(svg).display === "none") return;
      const rect = (id) => {
        const r = buttons.get(id).getBoundingClientRect();
        return { x: r.left - box.left + r.width / 2, top: r.top - box.top, bottom: r.bottom - box.top, right: r.right - box.left, left: r.left - box.left };
      };
      const gap = 34;
      for (const { from, to, path } of lines) {
        const a = rect(from), b = rect(to), bend = (x0, y0, x1, y1) => `C${x0} ${(y0 + y1) / 2} ${x1} ${(y0 + y1) / 2} ${x1} ${y1}`;
        let d = `M${a.x} ${a.bottom}`;
        if (from === "hopeless" && to === "best") {
          // The column below is taken, so this one runs down between the columns.
          const lane = a.left - 7;
          d += bend(a.x, a.bottom, lane, a.bottom + gap) + `V${b.top - gap}` + bend(lane, b.top - gap, b.x, b.top);
        } else d += `V${b.top - gap}` + bend(a.x, b.top - gap, b.x, b.top);
        path.setAttribute("d", d);
      }
    }

    // The buttons come first, so they stay put while the text below them changes length.
    const nav = el("div", { class: "fig-buttons" }, card);
    const prev = el("button", { type: "button", class: "btn-quiet", text: "Previous" }, nav);
    const next = el("button", { type: "button", class: "btn-quiet" }, nav);
    const live = el("div", { "aria-live": "polite" }, card);
    let at = 0;
    prev.addEventListener("click", () => {
      select(walk[at - 1].id);
      if (prev.disabled) next.focus({ preventScroll: true });
    });
    next.addEventListener("click", () => select(walk[(at + 1) % walk.length].id));

    function restsOn(id) {
      const under = new Set([id]);
      for (const x of under) byId.get(x).rests.forEach((y) => under.add(y));
      return under;
    }

    function describe(t, box) {
      box.replaceChildren();
      el("h3", { text: t.label }, box);
      el("p", { text: t.reading }, box);
      const code = el("pre", { class: "lean", tabindex: "0" }, box);
      el("b", { text: "theorem" }, code);
      code.append(t.statement.trim().replace(/^theorem/, "").replace(/\n    /g, "\n  "));
      const n = restsOn(t.id).size - 1;
      const how = t.kind === "run" ? "Lean compiled the solver, ran it and used the answer." : n ? `Rests on ${n} of the other results here.` : "Proved directly from the definitions.";
      const note = el("p", { class: "muted", text: how + " " }, box);
      el("a", { href: `https://github.com/stovsky/connect4-lean/blob/main/Connect4/${t.file}`, text: t.file }, note);
    }

    function select(id) {
      const t = byId.get(id), under = restsOn(id);
      buttons.forEach((b, key) => {
        b.setAttribute("aria-pressed", String(key === id));
        b.classList.toggle("on", under.has(key));
      });
      lines.forEach(({ from, path }) => path.classList.toggle("on", under.has(from)));

      describe(t, live);
      at = walk.indexOf(t);
      prev.disabled = at === 0;
      next.textContent = at === walk.length - 1 ? "Start from the bottom" : "Next";
    }
    new ResizeObserver(route).observe(root);
    document.fonts?.ready.then(route);
    select("seven");
  }

  /* ---------- Figure 3: two shifts ---------- */

  function figureThree() {
    const w = 7, h = 6, up = BigInt(h + 1), S = 40;
    const bit = (c, r) => 1n << BigInt(c * (h + 1) + r);
    const x = [[1, 0], [2, 0], [3, 0], [4, 0], [6, 0], [0, 1], [1, 1], [3, 1], [4, 2], [5, 1]].reduce((b, [c, r]) => b | bit(c, r), 0n);
    const m = x & (x >> up), last = m & (m >> (2n * up));
    const root = document.querySelector("[data-shifts]");
    const panel = (value, title, body, label, cls) => {
      const box = el("div", {}, root);
      const svg = shape("svg", { viewBox: `-1 -1 ${w * S + 2} ${(h + 1) * S + 2}`, role: "img", "aria-label": label }, box);
      for (let c = 0; c < w; c++) {
        shape("rect", { class: "wall", x: c * S + 3, y: 3, width: S - 6, height: S - 8 }, svg);
        for (let r = 0; r < h; r++)
          shape("rect", { class: "sq" + (value & bit(c, r) ? " " + cls : ""), x: c * S, y: (h - r) * S, width: S, height: S }, svg);
      }
      el("h4", { text: title }, box);
      el("p", {}, box).innerHTML = body;
    };
    panel(x, "One player’s discs", "<code>x</code> has a 1 for each disc.", "A board with four discs side by side in the bottom row, and a few others.", "on");
    panel(m, "Discs with one to their right", "<code>m = x &amp; (x &gt;&gt; 7)</code>", "The first three of the four discs, and two others that have a disc to their right.", "on");
    panel(last, "Pairs next to pairs", "<code>m &amp; (m &gt;&gt; 14)</code> isn’t zero, so there are four in a row.", "One square is left, at the start of the four.", "last");
  }

  figureTwo();
  figureThree();
  figureFive();
  figureOne();
})();
