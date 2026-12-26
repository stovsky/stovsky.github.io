// The menu on phones: one button that drops the links down from the header.
// On wider screens the links are always showing and none of this does anything.
(() => {
  "use strict";
  const header = document.querySelector(".site-header");
  const btn = header && header.querySelector(".menu-btn");
  if (!btn) return;

  const dim = document.createElement("div");
  dim.className = "menu-dim";
  header.after(dim);

  const isOpen = () => btn.getAttribute("aria-expanded") === "true";
  function set(open) {
    btn.setAttribute("aria-expanded", String(open));
    header.classList.toggle("menu-open", open);
  }

  btn.addEventListener("click", () => set(!isOpen()));
  dim.addEventListener("click", () => set(false));
  header.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => set(false)));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen()) return;
    set(false);
    btn.focus();
  });
  // Coming back with the Back button: start closed.
  window.addEventListener("pagehide", () => set(false));

  // iPhone Safari only shows pressed (:active) styles once the page listens for touches.
  document.addEventListener("touchstart", () => {}, { passive: true });
})();
