export function bindAnchorOffset({ headerSelector = "[data-site-header]", linkSelector = 'a[href^="#"]', extraOffset = 20 } = {}) {
  const links = [...document.querySelectorAll(linkSelector)];
  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const headerHeight = () => Math.ceil(document.querySelector(headerSelector)?.getBoundingClientRect().height || 0);

  function scrollToHash(hash) {
    if (!hash || hash === "#") return false;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return false; }
    const target = document.getElementById(id);
    if (!target) return false;
    const targetOffset = Number.parseFloat(target.dataset.anchorOffset ?? "0");
    const offset = extraOffset + (Number.isFinite(targetOffset) ? targetOffset : 0);
    const top = window.scrollY + target.getBoundingClientRect().top - headerHeight() - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? "auto" : "smooth" });
    return true;
  }
  links.forEach((link) => link.addEventListener("click", (event) => {
    const href = link.getAttribute("href") || "";
    if (!href.startsWith("#") || !scrollToHash(href)) return;
    event.preventDefault(); window.history.pushState(null, "", href);
  }));
  if (window.location.hash) requestAnimationFrame(() => requestAnimationFrame(() => scrollToHash(window.location.hash)));
}
