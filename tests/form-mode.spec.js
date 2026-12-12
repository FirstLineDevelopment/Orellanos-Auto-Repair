import { expect, test } from "@playwright/test";
import { createServer } from "node:http";

test.skip(!process.env.FORM_MODE_REVIEW, "This direct form-adapter regression requires the review server.");

async function createHangingReceiver() {
  let mode = "body-hang";
  let requests = 0;
  const sockets = new Set();
  const server = createServer((request, response) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (request.method === "OPTIONS") return response.writeHead(204).end();
    requests += 1;
    if (mode === "hang") return;
    if (mode === "body-hang") {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.write('{"accepted":true');
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ accepted: true, receiptId: "retry-001" }));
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
    succeed: () => { mode = "success"; },
    close: () => new Promise((resolve, reject) => {
      for (const socket of sockets) socket.destroy();
      server.close((error) => error ? reject(error) : resolve());
    }),
    listening: () => server.listening
  };
}

test("configured production adapter aborts a hanging acknowledgement body and permits a successful retry", async ({ page }) => {
  const receiver = await createHangingReceiver();
  try {
    await page.goto("/");
    const form = page.locator("[data-firstline-form]");
    const submit = form.locator('button[type="submit"]');
    const defaultLabel = await submit.textContent();
    await form.locator('input[name="name"]').fill("Timeout Test Customer");
    await form.locator('input[name="email"]').fill("timeout@example.com");
    await form.locator('textarea[name="message"]').fill("The receiver deliberately withholds acknowledgement-body completion.");
    await form.evaluate((node, endpoint) => {
      node.dataset.formEndpoint = endpoint;
      node.dataset.formTimeoutMs = "250";
    }, receiver.endpoint);

    await submit.click();
    await expect(form.locator(".fl-status")).toContainText(/Sending your request/i);
    await expect(submit).toBeDisabled();
    await form.evaluate((node) => node.requestSubmit());
    await expect.poll(receiver.requests).toBe(1);
    await expect(form.locator(".fl-status")).toContainText(/could not send your request/i, { timeout: 3000 });
    await expect(submit).toBeEnabled();
    await expect(submit).toHaveText(defaultLabel || "");

    receiver.succeed();
    await form.evaluate((node) => delete node.dataset.formTimeoutMs);
    await submit.click();
    await expect(form.locator(".fl-status")).toContainText(/sent successfully/i);
    expect(receiver.requests()).toBe(2);
  } finally {
    await receiver.close().catch(() => {});
  }
  expect(receiver.listening()).toBe(false);
});