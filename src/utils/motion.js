export function bindMotion({ revealSelector = "[data-reveal]", tickerSelector = "[data-ticker-track]", tickerToggleSelector = "[data-ticker-toggle]" } = {}) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const revealItems = [...document.querySelectorAll(revealSelector)];
  let observer;

  function revealAll() { revealItems.forEach((item) => item.classList.remove("is-pending")); }
  if (!reduce.matches && "IntersectionObserver" in window) {
    revealItems.forEach((item) => item.classList.add("is-pending"));
    observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove("is-pending"); observer.unobserve(entry.target);
    }), { threshold: .14 });
    revealItems.forEach((item) => observer.observe(item));
  }
  const ticker = document.querySelector(tickerSelector);
  const tickerToggle = document.querySelector(tickerToggleSelector);
  const tickerStateKey = "orellano-ticker-paused";
  let userPaused = sessionStorage.getItem(tickerStateKey) === "true";

  function setTickerPaused(paused, { persist = false } = {}) {
    if (!ticker || !tickerToggle) return;
    ticker.dataset.tickerPaused = String(paused);
    tickerToggle.setAttribute("aria-pressed", String(paused));
    tickerToggle.textContent = paused ? "Resume ticker" : "Pause ticker";
    tickerToggle.setAttribute("aria-label", paused ? "Resume moving service ticker" : "Pause moving service ticker");
    if (persist) sessionStorage.setItem(tickerStateKey, String(paused));
  }

  function setReduced() {
    document.documentElement.classList.toggle("reduce-motion", reduce.matches);
    if (reduce.matches) {
      observer?.disconnect();
      revealAll();
    }
    setTickerPaused(reduce.matches || userPaused);
  }

  tickerToggle?.addEventListener("click", () => {
    userPaused = !userPaused;
    setTickerPaused(userPaused, { persist: true });
  });

  reduce.addEventListener("change", setReduced); setReduced();
}
