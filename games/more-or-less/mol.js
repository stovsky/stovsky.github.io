import DATA from "./data.js";

// A run: one category at a time, a few rounds each. The card you guessed
// becomes the known card, and a new one appears. One wrong answer ends it.
const ROUNDS_PER_TOPIC = 5;
const SEEN_KEY = "mol:seen";
const BEST_KEY = "mol:best";

const root = document.querySelector("[data-mol]");
const questionEl = root.querySelector(".mol-question");
const noteEl = root.querySelector(".mol-note");
const knownEl = root.querySelector(".mol-known");
const guessEl = root.querySelector(".mol-guess");
const streakEl = root.querySelector(".mol-streak");
const bestEl = root.querySelector(".mol-best");
const overEl = root.querySelector(".mol-over");
const againBtn = root.querySelector('[data-action="again"]');
const shareBtn = root.querySelector('[data-action="share"]');
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const topics = DATA.categories;
let seen = loadSeen();
let best = Number(localStorage.getItem(BEST_KEY)) || 0;
let streak = 0;
let topic; // the current category
let roundsInTopic = 0;
let recentTopics = [];
let known; // item index with its value shown
let guess; // item index to guess
let busy = false; // between an answer and the next round
let over = false;

// ---------- Remembering what you've seen ----------

function loadSeen() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY)) || []);
  } catch {
    return new Set();
  }
}
function markSeen(t, i) {
  seen.add(`${t.id}:${i}`);
  // Keep the list from growing forever; the oldest entries drop off first.
  const list = [...seen];
  if (list.length > 6000) seen = new Set(list.slice(-6000));
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch {}
}
function unseen(t) {
  const out = [];
  for (let i = 0; i < t.items.length; i++) if (!seen.has(`${t.id}:${i}`)) out.push(i);
  // Once you've seen nearly all of a category, start it over.
  if (out.length < 12) {
    for (let i = 0; i < t.items.length; i++) seen.delete(`${t.id}:${i}`);
    return t.items.map((_, i) => i);
  }
  return out;
}

// ---------- Picking items ----------

const valueOf = (t, i) => t.items[i][2];
const yearOf = (v) => Math.floor(v / 10000);
const isDate = (t) => t.format === "year";

// How far apart two values are, on one scale for every category:
// 1 means "very different", near 0 means "close call".
function gap(t, a, b) {
  if (isDate(t)) return Math.abs(yearOf(a) - yearOf(b)) / 40;
  return Math.abs(Math.log(a / b)) / 1.6;
}
// Close values are unfair when sources disagree a little, so they're never paired.
function fair(t, a, b) {
  if (isDate(t)) return yearOf(a) !== yearOf(b);
  return Math.max(a, b) / Math.min(a, b) >= 1.08;
}

const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// Items are stored most famous first. Early in a run, picks come from the
// best-known part of each list; the longer the streak, the deeper it reaches.
function famous(t, pool) {
  const cap = t.items.length * Math.min(1, 0.3 + streak * 0.04);
  const known = pool.filter((i) => i < cap);
  return known.length >= 12 ? known : pool;
}

function pickPartner(t, anchor) {
  const a = valueOf(t, anchor);
  const pool = shuffle(famous(t, unseen(t)).filter((i) => i !== anchor)).slice(0, 60);
  const ok = pool.filter((i) => fair(t, a, valueOf(t, i)));
  if (!ok.length) return null;
  // Easy pairs early in a run, closer calls the longer it goes.
  const target = Math.max(0.12, 0.9 - streak * 0.05);
  ok.sort((x, y) => Math.abs(gap(t, a, valueOf(t, x)) - target) - Math.abs(gap(t, a, valueOf(t, y)) - target));
  return ok[Math.floor(Math.random() * Math.min(4, ok.length))];
}

// Categories come in groups (the twelve months of Wikipedia views are one group),
// so each kind of question turns up about as often as any other.
const groups = [...new Set(topics.map((t) => t.group))];

function newTopic() {
  const options = groups.filter((g) => !recentTopics.includes(g));
  const group = options[Math.floor(Math.random() * options.length)];
  const inGroup = topics.filter((t) => t.group === group);
  topic = inGroup[Math.floor(Math.random() * inGroup.length)];
  recentTopics = [...recentTopics, group].slice(-Math.min(5, groups.length - 1));
  roundsInTopic = 0;
  for (let tries = 0; tries < 20; tries++) {
    const pool = famous(topic, unseen(topic));
    known = pool[Math.floor(Math.random() * pool.length)];
    guess = pickPartner(topic, known);
    if (guess != null) break;
  }
  markSeen(topic, known);
  markSeen(topic, guess);
}

// ---------- Showing values ----------

function round3(x) {
  // Three significant figures: 12.4 million, 843,000, 7.21 billion.
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 2);
  return Math.round(x / p) * p;
}
function big(x) {
  const r = round3(x);
  if (r >= 1e12) return `${trim(r / 1e12)} trillion`;
  if (r >= 1e9) return `${trim(r / 1e9)} billion`;
  if (r >= 1e6) return `${trim(r / 1e6)} million`;
  return Math.round(r).toLocaleString("en-US");
}
const trim = (x) => String(Number(x.toPrecision(3)));
const whole = (x) => Math.round(x).toLocaleString("en-US");

// Returns [main line, smaller second line].
function show(t, v) {
  switch (t.format) {
    case "count": return [big(v), t.unit];
    case "exact": return [whole(v), t.unit];
    case "money": return [`$${big(v)}`, t.unit];
    case "area": return [`${big(v)} km²`, `${big(v / 2.58999)} square miles`];
    case "height": return [`${whole(v)} m`, `${whole(v / 0.3048)} feet`];
    case "length": return [`${whole(v / 1000)} km`, `${whole(v / 1609.344)} miles`];
    case "year": return [String(yearOf(v)), t.unit];
    case "duration": {
      const m = Math.round(v / 60);
      return [`${Math.floor(m / 60)} h ${m % 60} min`, `${m} minutes`];
    }
    default: return [String(v), ""];
  }
}

// ---------- Drawing ----------

function cardHead(item) {
  const [name, desc] = item;
  return `<h3 class="mol-name">${esc(name)}</h3>${desc ? `<p class="mol-desc">${esc(desc)}</p>` : ""}`;
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function valueHTML(t, v, label) {
  const [main, sub] = show(t, v);
  const order = t.format === "year"
    ? `<p class="mol-sub">${esc(sub)}</p><p class="mol-value">${esc(main)}</p>`
    : `<p class="mol-value">${esc(main)}</p><p class="mol-sub">${esc(sub)}</p>`;
  return `<div class="mol-reveal"${label ? ` aria-label="${esc(label)}"` : ""}>${order}</div>`;
}

function drawTopic() {
  questionEl.textContent = topic.question;
  noteEl.textContent = topic.note || "";
  noteEl.hidden = !topic.note;
}

function drawKnown() {
  knownEl.innerHTML = cardHead(topic.items[known]) + valueHTML(topic, valueOf(topic, known));
}

function drawGuess() {
  const item = topic.items[guess];
  guessEl.dataset.result = "";
  guessEl.style.minHeight = "";
  guessEl.innerHTML = `${cardHead(item)}
    <p class="mol-ask">${esc(topic.ask.replace("{known}", topic.items[known][0]))}</p>
    <div class="mol-choices">${choiceButtons()}</div>`;
}

// Same layout in every category: the smaller answer on the left, the bigger
// one on the right (Fewer | More, Shorter | Longer, Before | After).
function choiceButtons() {
  const more = `<button type="button" class="mol-choice" data-choice="more">${esc(topic.more)}</button>`;
  const less = `<button type="button" class="mol-choice" data-choice="less">${esc(topic.less)}</button>`;
  return less + more;
}

function drawScore() {
  streakEl.textContent = streak;
  bestEl.textContent = best;
}

function enter(el, from) {
  if (reduceMotion.matches) return;
  el.animate(
    [{ opacity: 0, transform: from }, { opacity: 1, transform: "none" }],
    { duration: 420, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
  );
}

// Count up to the value, so the answer lands with a little suspense.
function countUp(el, t, v, done) {
  const target = el.querySelector(".mol-value");
  if (reduceMotion.matches || t.format === "year") {
    done();
    return;
  }
  const start = performance.now();
  const ms = 700;
  const from = v * 0.05;
  const final = target.textContent;
  (function frame(now) {
    const k = Math.min(1, (now - start) / ms);
    const eased = 1 - Math.pow(1 - k, 3);
    if (k < 1) {
      target.textContent = show(t, from + (v - from) * eased)[0];
      requestAnimationFrame(frame);
    } else {
      target.textContent = final;
      done();
    }
  })(start);
}

// ---------- Playing ----------

// Tell GoatCounter that someone started a run. Does nothing offline or if it's blocked.
const countPlay = () =>
  window.goatcounter?.count?.({ path: "play-more-or-less", title: "Started More or Less", event: true });

function start() {
  streak = 0;
  over = false;
  recentTopics = [];
  // The end-of-run panel lives in the answer card while shown; take it back out first.
  root.querySelector(".mol-stage").append(overEl);
  overEl.hidden = true;
  newTopic();
  drawTopic();
  drawKnown();
  drawGuess();
  drawScore();
  enter(knownEl, "translateY(8px)");
  enter(guessEl, "translateY(8px)");
}

function answer(choice) {
  if (busy || over) return;
  busy = true;
  if (streak === 0) countPlay(); // the first guess of a run
  const a = valueOf(topic, known);
  const b = valueOf(topic, guess);
  const right = choice === "more" ? b > a : b < a;
  // Hold the card's height while the buttons turn into the answer, so nothing jumps.
  guessEl.style.minHeight = `${guessEl.offsetHeight}px`;
  const picked = guessEl.querySelector(`[data-choice="${choice}"]`);
  guessEl.querySelectorAll(".mol-choice").forEach((btn) => (btn.disabled = true));
  picked.classList.add("is-picked");

  const choices = guessEl.querySelector(".mol-choices");
  const ask = guessEl.querySelector(".mol-ask");
  ask.remove();
  choices.insertAdjacentHTML("beforebegin", valueHTML(topic, b));
  choices.remove();
  const reveal = guessEl.querySelector(".mol-reveal");
  countUp(guessEl, topic, b, () => {
    guessEl.dataset.result = right ? "right" : "wrong";
    // One line: the badge, and after a wrong answer, how the run went.
    const line = document.createElement("p");
    line.className = "mol-result";
    line.innerHTML = `<span class="mol-verdict">${right ? "Correct" : "Wrong"}</span>`;
    reveal.append(line);
    if (right) {
      streak++;
      if (streak > best) {
        best = streak;
        localStorage.setItem(BEST_KEY, String(best));
      }
      drawScore();
      setTimeout(next, reduceMotion.matches ? 700 : 1100);
    } else {
      setTimeout(end, 500);
    }
  });
}

function next() {
  roundsInTopic++;
  if (roundsInTopic >= ROUNDS_PER_TOPIC) {
    newTopic();
    drawTopic();
    enter(questionEl.parentElement, "translateY(6px)");
    drawKnown();
    drawGuess();
    enter(knownEl, "translateY(8px)");
    enter(guessEl, "translateY(8px)");
  } else {
    const partner = pickPartner(topic, guess);
    if (partner == null) {
      roundsInTopic = ROUNDS_PER_TOPIC;
      next();
      return;
    }
    known = guess;
    guess = partner;
    markSeen(topic, guess);
    drawKnown();
    drawGuess();
    enter(knownEl, "translateX(24px)");
    enter(guessEl, "translateX(24px)");
  }
  busy = false;
  const first = guessEl.querySelector(".mol-choice");
  if (document.activeElement?.classList.contains("mol-choice")) first.focus();
}

function end() {
  over = true;
  busy = false;
  const isBest = streak > 0 && streak === best;
  const note = document.createElement("span");
  note.className = "mol-run";
  note.textContent =
    streak === 0
      ? "Ended before it started."
      : `${streak} in a row.${isBest ? " A new best!" : ` Your best is ${best}.`}`;
  guessEl.querySelector(".mol-result")?.append(note);
  shareBtn.hidden = streak === 0;
  // Show it inside the answer card, right where the guess buttons were, so
  // "Play again" is under your thumb without scrolling.
  guessEl.append(overEl);
  guessEl.style.minHeight = "";
  overEl.hidden = false;
  enter(overEl, "translateY(6px)");
  againBtn.focus({ preventScroll: true });
  // On a short screen, bring the buttons fully into view.
  const box = overEl.getBoundingClientRect();
  if (box.bottom > window.innerHeight - 8) {
    window.scrollBy({ top: box.bottom - window.innerHeight + 16, behavior: reduceMotion.matches ? "auto" : "smooth" });
  }
}

guessEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-choice]");
  if (btn) answer(btn.dataset.choice);
});
againBtn.addEventListener("click", start);
document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea")) return;
  if (!over && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    // Left and right pick the button on that side.
    const btns = guessEl.querySelectorAll("[data-choice]");
    const btn = btns[e.key === "ArrowLeft" ? 0 : 1];
    if (!btn) return;
    e.preventDefault();
    answer(btn.dataset.choice);
  } else if (over && e.key === "Enter" && document.activeElement === document.body) {
    start();
  }
});

// ---------- Sharing ----------

const canShare = typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;
shareBtn.textContent = canShare ? "Share result" : "Copy result";

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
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
  const text = `I got ${streak} in a row on More or Less.`;
  const url = "https://stovsky.com/games/more-or-less/";
  const label = shareBtn.textContent;
  if (canShare) {
    try {
      await navigator.share({ text, url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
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

start();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
