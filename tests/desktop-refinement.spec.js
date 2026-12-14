import { expect, test } from "@playwright/test";

test("desktop refinement keeps section padding at 20px", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  await expect(page.locator("[data-ticker-toggle]")).toHaveCount(0);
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
    expect.objectContaining({ paddingTop: "20px", paddingBottom: "20px" })
  ]));
  for (const section of sections) {
    expect(section.paddingTop, `${section.selector} top padding`).toBe("20px");
    expect(section.paddingBottom, `${section.selector} bottom padding`).toBe("20px");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
