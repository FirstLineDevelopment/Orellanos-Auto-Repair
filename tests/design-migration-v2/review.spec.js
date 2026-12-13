import { expect, test } from "@playwright/test";

const anchors = ["top", "mobile", "services", "coverage", "request", "contact"];
const widths = [320, 360, 375, 390, 414, 430, 768, 1024, 1440];
const serviceImages = ["service-brakes.png", "service-engine.png", "service-transmission.png", "service-ac.png", "service-diagnostics.png", "service-maintenance.png"];

test("review lane restores the canonical customer flow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Auto repair that comes to you/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Get the repair conversation started without towing first/i })).toBeVisible();
  await expect(page.locator(".process-list li")).toHaveCount(3);
  await expect(page.locator(".service-card")).toHaveCount(6);
  await expect(page.locator(".hours-list div")).toHaveCount(3);
  await expect(page.locator(".best-for li")).toHaveCount(5);
  await expect(page.getByRole("heading", { name: /Mobile mechanic help is one call away/i })).toBeVisible();
  for (const id of anchors) await expect(page.locator(`#${id}`)).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Call \(203\) 706-5687/i }).first()).toHaveAttribute("href", "tel:2037065687");
  await expect(page.getByRole("link", { name: /Request Help/i }).first()).toHaveAttribute("href", "#request");
});

test("removes only the duplicate desktop header call action at every supported width", async ({ page }) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");

    await expect(page.locator(".nav-call")).toHaveCount(0);
    await expect(page.locator(".topline a")).toHaveText("Call (203) 706-5687");
    await expect(page.locator(".topline a")).toHaveAttribute("href", "tel:2037065687");
    await expect(page.locator(".hero-actions").getByRole("link", { name: "Call (203) 706-5687" })).toHaveAttribute("href", "tel:2037065687");
    await expect(page.locator(".final-cta").getByRole("link", { name: "Call (203) 706-5687" })).toHaveAttribute("href", "tel:2037065687");

    const header = page.locator("[data-site-header]");
    const headerBox = await header.boundingBox();
    expect(headerBox, `header geometry at ${width}px`).not.toBeNull();
    expect(headerBox.height, `header height at ${width}px`).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);

    const toggle = page.locator("[data-mobile-nav-toggle]");
    if (width <= 800) {
      await expect(toggle).toBeVisible();
      await toggle.click();
      await expect(page.locator("[data-mobile-nav]")).toHaveClass(/is-open/);
      await page.keyboard.press("Escape");
    } else {
      await expect(toggle).not.toBeVisible();
      await expect(page.getByLabel("Primary navigation")).toBeVisible();
    }
  }
});

test("uses all six canonical service images with keyboard-visible links", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator(".service-card");
  for (let index = 0; index < serviceImages.length; index += 1) {
    await expect(cards.nth(index).locator("img")).toHaveAttribute("src", `/assets/client/${serviceImages[index]}`);
    await expect(cards.nth(index)).toHaveAttribute("href", "#request");
    await expect(cards.nth(index).locator(":scope > img, :scope > strong")).toHaveCount(2);
    await expect(cards.nth(index)).not.toContainText(/^0[1-6]$/);
  }
  await cards.first().focus();
  await expect(cards.first()).toBeFocused();
});

test("customer-facing coverage stays simple and map research UI is absent at every supported width", async ({ page }) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Serving Watertown and nearby towns/i })).toBeVisible();
    await expect(page.locator(".coverage-map, .coverage-legend, .coverage-communities, .coverage-key, .coverage-attribution")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
  }
});

test("request form remains fail-closed and preserves its no-JS fallback", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  const form = page.locator("[data-firstline-form]");
  await form.locator('input[name="name"]').fill("Demo User");
  await form.locator('input[name="email"]').fill("customer@example.com");
  await form.locator('textarea[name="message"]').fill("Brake concern");
  await expect(form.getByText("If online requests are unavailable, please call us directly.")).toHaveCount(0);
  await form.getByRole("button", { name: /Send Request/i }).click();
  await expect(form.locator(".fl-status")).toContainText(/Online requests are not available right now/i);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const noJs = await context.newPage(); await noJs.goto(baseURL);
  await expect(noJs.locator("[data-form-fields]")).toHaveAttribute("disabled", "");
  await expect(noJs.getByRole("link", { name: /203\) 706-5687/i }).first()).toBeVisible();
  await context.close();
});

test("mobile navigation works from non-top scroll positions without scroll jumps", async ({ page }) => {
  test.setTimeout(120000);
  const positions = ["#top", ".quick-strip", "#services", "#coverage", "#request", ".fl-footer"];
  const destinations = [
    ["Mobile Service", "#mobile"],
    ["Services", "#services"],
    ["Coverage", "#coverage"],
    ["Request Help", "#request"],
    ["Contact", "#contact"]
  ];
  for (const width of [320, 360, 375, 390, 414, 430, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const toggle = page.locator("[data-mobile-nav-toggle]");
    const nav = page.locator("[data-mobile-nav]");
    const services = nav.getByRole("link", { name: "Services", exact: true });
    for (const position of positions) {
      await page.goto("/");
      await page.locator(position).scrollIntoViewIfNeeded();
      const scrollBeforeOpen = await page.evaluate(() => window.scrollY);
      await toggle.focus();
      await page.keyboard.press("Enter");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(nav).toHaveClass(/is-open/);
      expect(await page.evaluate(() => window.scrollY), `scroll jump at ${width}px / ${position}`).toBe(scrollBeforeOpen);
      await expect(services).toBeVisible();
      const [headerBox, navBox] = await Promise.all([page.locator("[data-site-header]").boundingBox(), nav.boundingBox()]);
      expect(headerBox, `sticky header geometry at ${width}px / ${position}`).not.toBeNull();
      expect(navBox, `open menu geometry at ${width}px / ${position}`).not.toBeNull();
      expect(headerBox.y, `sticky header viewport position at ${width}px / ${position}`).toBeGreaterThanOrEqual(-1);
      expect(navBox.y, `open menu viewport position at ${width}px / ${position}`).toBeGreaterThanOrEqual(headerBox.height - 1);
      const box = await services.boundingBox();
      expect(box, `Services link geometry at ${width}px / ${position}`).not.toBeNull();
      expect(box.y, `Services link viewport position at ${width}px / ${position}`).toBeGreaterThanOrEqual(navBox.y);
      expect(box.width, `Services link width at ${width}px / ${position}`).toBeGreaterThan(0);
      expect(box.height, `Services link height at ${width}px / ${position}`).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `horizontal overflow at ${width}px / ${position}`).toBeLessThanOrEqual(1);
      await page.keyboard.press("Escape");
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(toggle).toBeFocused();
    }
    for (const [name, selector] of destinations) {
      await page.goto("/");
      await page.locator("#services").scrollIntoViewIfNeeded();
      await toggle.click();
      await nav.getByRole("link", { name, exact: true }).click();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(page).toHaveURL(new RegExp(`${selector}$`));
      await expect.poll(async () => {
        const [header, target] = await Promise.all([page.locator("[data-site-header]").boundingBox(), page.locator(selector).boundingBox()]);
        if (!header || !target) return -Infinity;
        return target.y - header.height;
      }, { message: `sticky anchor clearance for ${name} at ${width}px`, timeout: 3000 }).toBeGreaterThanOrEqual(-1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `horizontal overflow after ${name} at ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});

test("mobile pointer anchors retain clearance from services, coverage, contact, and footer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const cases = [
    ["#services", "Mobile Service", "#mobile"],
    ["#coverage", "Services", "#services"],
    ["#contact", "Coverage", "#coverage"],
    [".fl-footer", "Request Help", "#request"],
    ["#services", "Contact", "#contact"]
  ];
  for (const [start, name, selector] of cases) {
    await page.goto("/");
    await page.locator(start).scrollIntoViewIfNeeded();
    const toggle = page.locator("[data-mobile-nav-toggle]");
    const nav = page.locator("[data-mobile-nav]");
    await toggle.click();
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect.poll(async () => {
      const [header, target] = await Promise.all([page.locator("[data-site-header]").boundingBox(), page.locator(selector).boundingBox()]);
      if (!header || !target) return -Infinity;
      return target.y - header.height;
    }, { message: `pointer anchor clearance for ${name} from ${start}`, timeout: 3000 }).toBeGreaterThanOrEqual(-1);
  }
});

test("mobile hamburger anchors land exactly on the sticky-header baseline", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 900 });
  const destinations = [
    ["Mobile Service", "#mobile"],
    ["Services", "#services"],
    ["Coverage", "#coverage"],
    ["Request Help", "#request"],
    ["Contact", "#contact"]
  ];

  for (const [name, selector] of destinations) {
    await page.goto("/");
    const toggle = page.locator("[data-mobile-nav-toggle]");
    const nav = page.locator("[data-mobile-nav]");
    await toggle.click();
    await nav.getByRole("link", { name, exact: true }).click();
    await expect.poll(async () => {
      const [header, target] = await Promise.all([
        page.locator("[data-site-header]").boundingBox(),
        page.locator(selector).boundingBox()
      ]);
      if (!header || !target) return Infinity;
      return Math.abs(target.y - header.height);
    }, { message: `hamburger anchor baseline for ${name}`, timeout: 3000 }).toBeLessThanOrEqual(1);
  }
});

test("reduced-motion mobile anchors apply the same layout-aware clearance", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 900 });
  const destinations = [
    ["Mobile Service", "#mobile"],
    ["Services", "#services"],
    ["Coverage", "#coverage"],
    ["Request Help", "#request"],
    ["Contact", "#contact"]
  ];
  for (const [name, selector] of destinations) {
    await page.goto("/");
    const toggle = page.locator("[data-mobile-nav-toggle]");
    const nav = page.locator("[data-mobile-nav]");
    await toggle.click();
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    const [header, target] = await Promise.all([page.locator("[data-site-header]").boundingBox(), page.locator(selector).boundingBox()]);
    expect(header, `reduced-motion header for ${name}`).not.toBeNull();
    expect(target, `reduced-motion target for ${name}`).not.toBeNull();
    expect(target.y - header.height, `reduced-motion anchor clearance for ${name}`).toBeGreaterThanOrEqual(-1);
  }
});

test("open mobile navigation keeps keyboard focus in its visible control order", async ({ page }) => {
  test.setTimeout(120000);
  const positions = ["#top", ".quick-strip", "#services", "#coverage", "#request", ".fl-footer"];
  for (const width of [320, 360, 375, 390, 414, 430, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const position of positions) {
      await page.goto("/");
      await page.locator(position).scrollIntoViewIfNeeded();

      const toggle = page.locator("[data-mobile-nav-toggle]");
      const nav = page.locator("[data-mobile-nav]");
      const links = ["Mobile Service", "Services", "Coverage", "Request Help", "Contact"].map((name) => nav.getByRole("link", { name, exact: true }));

      await toggle.focus();
      await page.keyboard.press("Enter");
      await expect(nav).toHaveClass(/is-open/);

      for (const control of [...links, toggle]) {
        await page.keyboard.press("Tab");
        await expect(control).toBeFocused();
        expect(await control.evaluate((element) => element.matches(":focus-visible")), `keyboard focus indicator state at ${width}px / ${position}`).toBe(true);
        const box = await control.boundingBox();
        expect(box, `visible focus target ${await control.getAttribute("href") ?? "toggle"} at ${width}px / ${position}`).not.toBeNull();
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(844);
      }

      for (const control of [...links].reverse()) {
        await page.keyboard.press("Shift+Tab");
        await expect(control).toBeFocused();
      }
      await page.keyboard.press("Shift+Tab");
      await expect(toggle).toBeFocused();

      await page.keyboard.press("Escape");
      await expect(nav).not.toHaveClass(/is-open/);
      await expect(toggle).toBeFocused();
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const toggle = page.locator("[data-mobile-nav-toggle]");
  const nav = page.locator("[data-mobile-nav]");
  const services = nav.getByRole("link", { name: "Services", exact: true });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await services.click();
  await expect(nav).not.toHaveClass(/is-open/);
  await expect(page.locator("#services")).toBeInViewport();
});

test("navigation, motion protections, and desktop anchors remain intact", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/");
  const toggle = page.locator("[data-mobile-nav-toggle]"); await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape"); await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveClass(/reduce-motion/);
  await expect(page.locator("[data-reveal].is-pending")).toHaveCount(0);
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 844 }); await page.goto("/");
    await expect(toggle).not.toBeVisible();
    const servicesLink = page.getByLabel("Primary navigation").getByRole("link", { name: "Services", exact: true });
    await expect(servicesLink).toBeVisible();
    await servicesLink.click();
    const [header, services] = await Promise.all([page.locator("[data-site-header]").boundingBox(), page.locator("#services").boundingBox()]);
    expect(header).not.toBeNull(); expect(services).not.toBeNull(); expect(services.y, `desktop sticky anchor clearance at ${width}px`).toBeGreaterThanOrEqual(header.height - 1);
  }
});

test("direct hash URLs settle below the sticky header after initial layout", async ({ browser, baseURL }) => {
  test.setTimeout(120000);
  const destinations = ["mobile", "services", "coverage", "request", "contact"];
  for (const width of [375, 390, 1440]) {
    for (const id of destinations) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      await context.route("**/*.ttf", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await route.continue();
      });
      const page = await context.newPage();
      await page.goto(new URL(`/?direct-hash=${id}#${id}`, baseURL).toString());
      await page.waitForTimeout(1500);
      await expect.poll(async () => {
        const [header, target] = await Promise.all([
          page.locator("[data-site-header]").boundingBox(),
          page.locator(`#${id}`).boundingBox()
        ]);
        if (!header || !target) return -Infinity;
        return target.y - header.height;
      }, { message: `direct hash clearance for #${id} at ${width}px`, timeout: 5000 }).toBeGreaterThanOrEqual(-1);
      await context.close();
    }
  }
});

test("ticker pause control is keyboard-operable, persisted for the page session, and honors reduced motion", async ({ page }) => {
  await page.goto("/");
  const track = page.locator("[data-ticker-track]");
  const toggle = page.locator("[data-ticker-toggle]");
  await expect(toggle).toHaveAccessibleName("Pause moving service ticker");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveText("Resume ticker");
  await expect(toggle).toHaveAccessibleName("Resume moving service ticker");
  await expect(track).toHaveAttribute("data-ticker-paused", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "Resume moving service ticker" })).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("[data-ticker-track]")).toHaveAttribute("data-ticker-paused", "true");
});