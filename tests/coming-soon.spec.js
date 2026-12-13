import { expect, test } from "@playwright/test";
import firstline from "../firstline.config.js";

test("launch mode serves the full homepage at root, index, query, and hash routes", async ({ page }) => {
  expect(firstline.comingSoon).toBe(false);
  for (const path of ["/", "/index.html", "/?source=google#services"]) {
    await page.goto(path);
    await expect(page).not.toHaveURL(/\/coming-soon\.html/);
    await expect(page.getByRole("heading", { name: /Auto repair that comes to you/i })).toBeVisible();
    await expect(page.locator("[data-site-header]")).toBeVisible();
    await expect(page.locator("[data-request-form-notice]")).toBeVisible();
  }
});

test("request service shows the call notice while preserving its hidden, disabled source form", async ({ page }) => {
  const runtimeErrors = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") runtimeErrors.push(message.text());
  });
  await page.goto("/");
  const form = page.locator("[data-firstline-form]");
  const section = page.locator("#request");
  const notice = section.locator("[data-request-form-notice]");
  const submit = form.locator('button[type="submit"]');

  expect(firstline.requestForm.visible).toBe(false);
  expect(firstline.defaultFormMode).toBe("demo");
  expect(firstline.requestForm.endpoint).toBe("");
  await expect(notice).toHaveText("Online requests coming soon.Please call (203) 706-5687 to request service.");
  await expect(notice.getByRole("link", { name: "(203) 706-5687", exact: true })).toHaveAttribute("href", "tel:+12037065687");
  await expect(section.locator("[data-request-form-intro]")).toBeHidden();
  await expect(form).toBeHidden();
  await expect(form.locator("[data-form-fields]")).toHaveAttribute("disabled", "");
  await expect(submit).toBeDisabled();
  await expect(form.locator('input, select, textarea, button[type="submit"]')).toHaveCount(6);

  const result = await form.evaluate((node) => {
    let fetchCalls = 0;
    const originalFetch = window.fetch;
    window.fetch = () => {
      fetchCalls += 1;
      return Promise.reject(new Error("A disabled form must not fetch."));
    };
    const event = new SubmitEvent("submit", { cancelable: true });
    node.dispatchEvent(event);
    window.fetch = originalFetch;
    return { defaultPrevented: event.defaultPrevented, fetchCalls };
  });
  expect(result).toEqual({ defaultPrevented: true, fetchCalls: 0 });

  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#request");
    await expect(section.getByRole("heading", { name: "Tell Orellano what is happening with the vehicle." })).toBeVisible();
    await expect(notice).toBeVisible();
    await expect(form).toBeHidden();
    await expect(page.locator('a[href="#request"]')).toHaveCount(10);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
  expect(runtimeErrors).toEqual([]);
});
