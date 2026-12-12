export function bindMobileNav({
  headerSelector = "[data-site-header]",
  navSelector = "[data-mobile-nav]",
  toggleSelector = "[data-mobile-nav-toggle]",
  openClass = "is-open",
  bodyOpenClass = "fl-nav-open",
  desktopQuery = "(min-width: 769px)"
} = {}) {
  const header = document.querySelector(headerSelector);
  const nav = document.querySelector(navSelector);
  const toggle = document.querySelector(toggleSelector);
  const media = window.matchMedia(desktopQuery);
  let previouslyFocused = null;

  if (!header || !nav || !toggle) return;

  function setOpen(open) {
    if (open) previouslyFocused = document.activeElement;
    nav.classList.toggle(openClass, open);
    document.body.classList.toggle(bodyOpenClass, open);
    document.documentElement.classList.toggle(bodyOpenClass, open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  function close({ restoreFocus = false } = {}) {
    setOpen(false);
    if (restoreFocus && (previouslyFocused instanceof HTMLElement || toggle instanceof HTMLElement)) {
      (previouslyFocused instanceof HTMLElement ? previouslyFocused : toggle).focus();
    }
    previouslyFocused = null;
  }

  toggle.addEventListener("click", (event) => {
    event.stopPropagation();
    setOpen(!nav.classList.contains(openClass));
  });

  nav.addEventListener("click", (event) => {
    const target = event.target;
    if (target === nav) {
      close();
      return;
    }
    if (target instanceof Element && target.closest("a,button")) close();
  });

  document.addEventListener("pointerdown", (event) => {
    if (!nav.classList.contains(openClass)) return;
    if (header.contains(event.target)) return;
    close();
  });

  document.addEventListener("keydown", (event) => {
    if (!nav.classList.contains(openClass)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close({ restoreFocus: true });
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [
      toggle,
      ...[...nav.querySelectorAll('a[href], button:not([disabled])')].filter((element) => element instanceof HTMLElement && !element.hidden && element.getClientRects().length > 0)
    ];
    const activeIndex = focusable.indexOf(document.activeElement);
    const nextIndex = activeIndex < 0
      ? (event.shiftKey ? focusable.length - 1 : Math.min(1, focusable.length - 1))
      : (activeIndex + (event.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
    event.preventDefault();
    focusable[nextIndex]?.focus();
  });

  window.addEventListener("hashchange", close);

  media.addEventListener("change", (event) => {
    if (event.matches) close();
  });
}
