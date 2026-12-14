export function bindMotion({ revealSelector = "[data-reveal]" } = {}) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const revealItems = [...document.querySelectorAll(revealSelector)];
  let observer;

  function revealAll() { revealItems.forEach((item) => item.classList.remove("is-pending")); }
  if (!reduce.matches && "IntersectionObserver" in window) {
    revealItems.forEach((item) => item.classList.add("is-pending"));
    observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove("is-pending");
      observer.unobserve(entry.target);
    }), { threshold: .14 });
    revealItems.forEach((item) => observer.observe(item));
  }

  function setReduced() {
    document.documentElement.classList.toggle("reduce-motion", reduce.matches);
    if (reduce.matches) {
      observer?.disconnect();
      revealAll();
    }
  }

  reduce.addEventListener("change", setReduced);
  setReduced();
}
