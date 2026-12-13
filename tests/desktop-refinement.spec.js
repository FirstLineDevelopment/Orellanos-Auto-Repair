import { expect, test } from "@playwright/test";

test("desktop refinement keeps section padding at 10px and hides the ticker pause control", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  await expect(page.locator("[data-ticker-toggle]")).toBeHidden();
  const sections = await page.locator("main > section").evaluateAll((nodes) => nodes.map((node) => {
    const style = getComputedStyle(node);
    return {
      selector: node.id ? `#${node.id}` : `.${[...node.classList].join(".")}`,
      paddingTop: style.paddingTop,
      paddingBottom: style.paddingBottom
    };
  }));

  expect(sections).not.toHaveLength(0);
  expect(sections).toEqual(expect.arrayContaining([
    expect.objectContaining({ paddingTop: "10px", paddingBottom: "10px" })
  ]));
  for (const section of sections) {
    expect(section.paddingTop, `${section.selector} top padding`).toBe("10px");
    expect(section.paddingBottom, `${section.selector} bottom padding`).toBe("10px");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test("mobile ticker pause control remains visible and operable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const toggle = page.locator("[data-ticker-toggle]");
  const track = page.locator("[data-ticker-track]");
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Resume moving service ticker");
  await expect(track).toHaveAttribute("data-ticker-paused", "true");
});
