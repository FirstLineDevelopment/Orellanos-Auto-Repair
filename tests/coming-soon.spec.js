import { expect, test } from "@playwright/test";
import firstline from "../firstline.config.js";

test("launch mode serves the full homepage at root, index, query, and hash routes", async ({ page }) => {
  expect(firstline.comingSoon).toBe(false);
  for (const path of ["/", "/index.html", "/?source=google#services"]) {
    await page.goto(path);
    await expect(page).not.toHaveURL(/\/coming-soon\.html/);
    await expect(page.getByRole("heading", { name: /Auto repair that comes to you/i })).toBeVisible();
    await expect(page.locator("[data-site-header]")).toBeVisible();
    await expect(page.locator("[data-request-form-notice]")).toBeHidden();
  }
});

test("request service restores the prepared live form while withholding delivery acknowledgement until the receiver confirms it", async ({ page }) => {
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

  expect(firstline.requestForm.visible).toBe(true);
  expect(firstline.defaultFormMode).toBe("request");
  expect(firstline.requestForm.endpoint).toBe("https://us-east1-orellanos-auto-repair.cloudfunctions.net/submitServiceRequest");
  await expect(notice).toBeHidden();
  await expect(section.locator("[data-request-form-intro]")).toBeVisible();
  await expect(form).toBeVisible();
  await expect(form.locator("[data-form-fields]")).not.toHaveAttribute("disabled", "");
  await expect(submit).toBeEnabled();
  await expect(form.locator('input, select, textarea, button[type="submit"]')).toHaveCount(6);

  const result = await form.evaluate(async (node) => {
    let fetchCalls = 0;
    const originalFetch = window.fetch;
    node.querySelector('input[name="name"]').value = "Prepared Live Form";
    node.querySelector('input[name="email"]').value = "prepared@example.com";
    node.querySelector('textarea[name="message"]').value = "A negative receiver acknowledgement must not produce a success message.";
    window.fetch = () => {
      fetchCalls += 1;
      return Promise.resolve(new Response(JSON.stringify({ ok: false, error: "notification_failed" }), { status: 503, headers: { "Content-Type": "application/json" } }));
    };
    const event = new SubmitEvent("submit", { cancelable: true });
    node.dispatchEvent(event);
    await new Promise((resolve, reject) => {
      const status = node.querySelector(".fl-status");
      const isFinalError = () => status?.dataset.state === "error"
        && status.textContent === "We could not send your request. Please call us directly for service.";
      if (isFinalError()) return resolve();
      const observer = new MutationObserver(() => {
        if (!isFinalError()) return;
        clearTimeout(timeoutId);
        observer.disconnect();
        resolve();
      });
      const timeoutId = setTimeout(() => {
        observer.disconnect();
        reject(new Error("The request form did not reach its final fail-closed error state."));
      }, 3000);
      observer.observe(status, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["data-state"] });
    });
    window.fetch = originalFetch;
    return { defaultPrevented: event.defaultPrevented, fetchCalls, status: node.querySelector(".fl-status")?.textContent };
  });
  expect(result).toEqual({ defaultPrevented: true, fetchCalls: 1, status: "We could not send your request. Please call us directly for service." });

  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#request");
    await expect(section.getByRole("heading", { name: "Tell Orellano what is happening with the vehicle." })).toBeVisible();
    await expect(notice).toBeHidden();
    await expect(form).toBeVisible();
    await expect(page.locator('a[href="#request"]')).toHaveCount(10);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
  expect(runtimeErrors).toEqual([]);
});
