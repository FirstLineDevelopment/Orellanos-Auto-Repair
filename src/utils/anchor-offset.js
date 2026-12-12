export function bindAnchorOffset({ headerSelector = "[data-site-header]", linkSelector = 'a[href^="#"]', extraOffset = 0 } = {}) {
  const links = [...document.querySelectorAll(linkSelector)];
  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const headerHeight = () => Math.ceil(document.querySelector(headerSelector)?.getBoundingClientRect().height || 0);
  const layoutTop = (element) => {
    let top = 0;
    let current = element;
    while (current instanceof HTMLElement) {
      top += current.offsetTop;
      current = current.offsetParent;
    }
    return top;
  };
  function scrollToHash(hash) {
    if (!hash || hash === "#") return false;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return false; }
    const target = document.getElementById(id);
    if (!target) return false;
    const targetOffset = Number.parseFloat(target.dataset.anchorOffset ?? "");
    const offset = Number.isFinite(targetOffset) ? targetOffset : extraOffset;
    const top = layoutTop(target) - headerHeight() - offset;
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
