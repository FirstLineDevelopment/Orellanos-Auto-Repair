import { expect, test } from "@playwright/test";
import firstline from "../firstline.config.js";

test("launch mode serves the full homepage at root, index, query, and hash routes", async ({ page }) => {
  expect(firstline.comingSoon).toBe(false);
  for (const path of ["/", "/index.html", "/?source=google#services"]) {
    await page.goto(path);
    await expect(page).not.toHaveURL(/\/coming-soon\.html/);
    await expect(page.getByRole("heading", { name: /Auto repair that comes to you/i })).toBeVisible();
    await expect(page.locator("[data-site-header]")).toBeVisible();
    await expect(page.locator("[data-firstline-form]")).toBeVisible();
  }
});
