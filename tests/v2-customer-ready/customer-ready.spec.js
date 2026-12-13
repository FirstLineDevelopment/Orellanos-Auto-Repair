import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import firstline from "../../firstline.config.js";

const forbiddenCustomerTerms = ["prototype", "preview", "demo", "research methodology", "proposed classification"];

async function createLocalRequestReceiver() {
  let mode = "success";
  let requests = 0;
  const sockets = new Set();
  const server = createServer((request, response) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (request.method === "OPTIONS") {
      response.writeHead(204).end();
      return;
    }
    requests += 1;
    if (mode === "hang") return;
    if (mode === "success") {
      setTimeout(() => response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ accepted: true, receiptId: "local-test-001" })), 750);
      return;
    }
    if (mode === "receiver-error") return response.writeHead(503, { "Content-Type": "application/json" }).end(JSON.stringify({ accepted: false }));
    if (mode === "empty") return response.writeHead(200, { "Content-Type": "application/json" }).end();
    if (mode === "malformed") return response.writeHead(200, { "Content-Type": "application/json" }).end("not json");
    return response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ accepted: false, receiptId: "local-test-002" }));
  });
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    endpoint: `http://127.0.0.1:${port}/request-service`,
    requests: () => requests,
    setMode: (nextMode) => { mode = nextMode; },
    close: () => new Promise((resolve, reject) => {
      for (const socket of sockets) socket.destroy();
      server.close((error) => error ? reject(error) : resolve());
    })
  };
}

test("customer-facing copy uses Watertown and excludes internal prototype language", async ({ page }) => {
  await page.goto("/");
  const text = (await page.locator("body").innerText()).toLowerCase();
  for (const term of forbiddenCustomerTerms) expect(text).not.toContain(term);
  await expect(page.getByText(/Watertown, Connecticut/i).first()).toBeVisible();
  const structuredData = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) => scripts.map((script) => JSON.parse(script.textContent || "")));
  expect(structuredData.some((entry) => JSON.stringify(entry).includes("Watertown"))).toBe(true);
  await expect(page.locator("#coverage")).toContainText(/Waterbury/i);
});

test("launch mode presents the full Watertown site", async ({ page }) => {
  expect(firstline.comingSoon).toBe(false);
  await page.goto("/");
  await expect(page.locator(".topline").getByText("Watertown, Connecticut", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Auto repair that comes to you/i })).toBeVisible();
});

test("request service validates, acknowledges an isolated local receiver, and reports receiver failures", async ({ page }) => {
  const receiver = await createLocalRequestReceiver();
  try {
  await page.goto("/");
  const form = page.locator("[data-firstline-form]");
  const submit = form.locator('button[type="submit"]');
  await submit.click();
  await expect(form.locator('input[name="name"]')).toBeFocused();

  await form.locator('input[name="name"]').fill("Local Test Customer");
  await form.locator('input[name="email"]').fill("customer@example.com");
  await form.locator('textarea[name="message"]').fill("A local receiver should acknowledge this request.");
  await submit.click();
  await expect(form.locator(".form-call-fallback")).toContainText(/Online requests are not available right now/i);
  await expect(form.locator(".fl-status")).toContainText(/Online requests are not available right now/i);
  await expect(form.locator(".fl-status")).not.toContainText(/sent successfully/i);
  await form.evaluate((node, endpoint) => node.dataset.formEndpoint = endpoint, receiver.endpoint);

  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(form.locator(".fl-status")).toContainText(/Sending your request/i);
  await form.evaluate((node) => node.requestSubmit());
  await expect(form.locator(".fl-status")).toContainText(/sent successfully/i);
  expect(receiver.requests()).toBe(1);

  await form.locator('input[name="name"]').fill("Local Test Customer");
  await form.locator('input[name="email"]').fill("customer@example.com");
  await form.locator('textarea[name="message"]').fill("The receiver will fail this request.");
  receiver.setMode("receiver-error");
  await submit.click();
  await expect(form.locator(".fl-status")).toContainText(/could not send your request/i);

  receiver.setMode("empty");
  await submit.click();
  await expect(form.locator(".fl-status")).toContainText(/could not send your request/i);

  receiver.setMode("malformed");
  await submit.click();
  await expect(form.locator(".fl-status")).toContainText(/could not send your request/i);

  receiver.setMode("negative");
  await submit.click();
  await expect(form.locator(".fl-status")).toContainText(/could not send your request/i);

  receiver.setMode("hang");
  await form.evaluate((node) => node.dataset.formTimeoutMs = "250");
  const defaultLabel = await submit.textContent();
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(form.locator(".fl-status")).toContainText(/Sending your request/i);
  await form.evaluate((node) => node.requestSubmit());
  await expect.poll(receiver.requests).toBe(6);
  await expect(form.locator(".fl-status")).toContainText(/could not send your request/i, { timeout: 3000 });
  await expect(submit).toBeEnabled();
  await expect(submit).toHaveText(defaultLabel || "");

  receiver.setMode("success");
  await form.evaluate((node) => delete node.dataset.formTimeoutMs);
  await submit.click();
  await expect(form.locator(".fl-status")).toContainText(/sent successfully/i);
  expect(receiver.requests()).toBe(7);

  await receiver.close();
  await form.locator('input[name="name"]').fill("Local Test Customer");
  await form.locator('input[name="email"]').fill("customer@example.com");
  await form.locator('textarea[name="message"]').fill("The receiver is now closed.");
  await submit.click();
  await expect(form.locator(".fl-status")).toContainText(/could not send your request/i);
  } finally {
    await receiver.close().catch(() => {});
  }
});

test("mobile navigation uses a three-line hamburger with an accessible open and close state", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const toggle = page.locator("[data-mobile-nav-toggle]");
  await expect(toggle.locator("> span:not(.sr-only)")).toHaveCount(3);
  const geometry = await toggle.locator("> span:not(.sr-only)").evaluateAll((lines) => lines.map((line) => {
    const box = line.getBoundingClientRect();
    return { width: box.width, height: box.height };
  }));
  for (const line of geometry) {
    expect(line.width).toBeGreaterThanOrEqual(18);
    expect(line.height).toBeGreaterThanOrEqual(1);
  }
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(toggle).toHaveAttribute("aria-label", "Close menu");
  const navLayout = await page.locator(".fl-nav").evaluate((nav) => {
    const style = getComputedStyle(nav);
    return { justifyContent: style.justifyContent, paddingTop: style.paddingTop };
  });
  expect(navLayout).toEqual({ justifyContent: "flex-start", paddingTop: "10px" });
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toHaveAttribute("aria-label", "Open menu");
});
