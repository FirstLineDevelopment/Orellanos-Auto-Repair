import firstline from "../firstline.config.js";
import { renderFooterCredit } from "./components/footer-credit.js";
import { bindAnchorOffset } from "./utils/anchor-offset.js";
import { bindFormModes } from "./utils/form-mode.js";
import { bindMobileNav } from "./utils/mobile-nav.js";
import { bindMotion } from "./utils/motion.js";

document.querySelectorAll("[data-year]").forEach((target) => {
  target.textContent = String(new Date().getFullYear());
});
bindAnchorOffset({ headerSelector: "[data-site-header]", linkSelector: 'a[href^="#"]' });
bindMobileNav({ headerSelector: "[data-site-header]", navSelector: "[data-mobile-nav]", toggleSelector: "[data-mobile-nav-toggle]", desktopQuery: "(min-width: 801px)" });
const requestFormVisible = firstline.requestForm?.visible === true;
const requestSection = document.querySelector("#request");
requestSection?.setAttribute("data-request-form-visible", String(requestFormVisible));
requestSection?.querySelector("[data-request-form-intro]")?.toggleAttribute("hidden", !requestFormVisible);
requestSection?.querySelector("[data-firstline-form]")?.toggleAttribute("hidden", !requestFormVisible);
requestSection?.querySelector("[data-request-form-notice]")?.toggleAttribute("hidden", requestFormVisible);
bindFormModes({
  defaultMode: firstline.defaultFormMode || "request",
  requestForm: firstline.requestForm || {}
});
bindMotion();
renderFooterCredit({ enabled: true, selector: "[data-firstline-credit]" });