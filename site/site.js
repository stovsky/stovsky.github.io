(() => {
  "use strict";

  const header = document.querySelector(".site-header");
  const links = [...document.querySelectorAll('.site-header nav a[href^="#"]')];
  const sections = links
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);
  if (!header) return;

  // Mark the section in view: the last one whose top has passed 40% of the window.
  function update() {
    const line = window.innerHeight * 0.4;
    let current = null;
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= line) current = section.id;
    }
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom && sections.length) current = sections[sections.length - 1].id;

    for (const a of links) {
      if (a.getAttribute("href") === `#${current}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
  }

  let queued = false;
  window.addEventListener(
    "scroll",
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        update();
      });
    },
    { passive: true }
  );
  window.addEventListener("resize", update);
  update();
})();
