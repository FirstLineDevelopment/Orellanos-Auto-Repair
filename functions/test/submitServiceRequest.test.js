import assert from "node:assert/strict";
import test from "node:test";
import {
  DESTINATION, MAX_BODY_BYTES, SENDER_DISPLAY_NAME, SMTP_ACCOUNT, buildHandler, classifySmtpError, classifySmtpResult, escapeHtml,
  ipBucket, mailContent, normalizeIp, trustedClientIp, validateRequestBody
} from "../lib/request-service.js";
import { assertExpectedProjectId, createMailer, submitServiceRequest } from "../index.js";

const valid = { name: "José Driver", email: "customer@example.com", phone: "+1 (203) 555-0100 ext 9", service: "Brakes", message: "Brake pedal\r\nfeels soft.\tPlease help." };
const NOW = new Date("2026-12-12T12:34:56Z");

function fakeDb({ ipCount = 0, globalCount = 0, transactionFailure = false, transactionRetries = 1, sendingFailure = false, finalFailure = false } = {}) {
  const docs = new Map(); const updates = []; let mailWrites = 0;
  const doc = (path) => ({
    path,
    update: async (value) => {
      updates.push({ path, value });
      if ((sendingFailure && value.notificationStatus === "sending") || (finalFailure && value.notificationStatus !== "sending")) throw new Error("write failure");
      docs.set(path, { ...(docs.get(path) || {}), ...value });
    },
    id: path.split("/").at(-1)
  });
  return {
    docs, updates, get mailWrites() { return mailWrites; }, markMail: () => { mailWrites += 1; },
    collection: (name) => ({ doc: (id) => doc(`${name}/${id}`) }),
    runTransaction: async (callback) => {
      if (transactionFailure) throw new Error("transaction failure");
      for (let attempt = 0; attempt < transactionRetries; attempt += 1) {
        await callback({
          get: async (reference) => ({
            exists: reference.path.startsWith("serviceRequestRateLimits/ip_") ? ipCount > 0 : globalCount > 0,
            data: () => ({ count: reference.path.startsWith("serviceRequestRateLimits/ip_") ? ipCount : globalCount })
          }),
          set: (reference, value) => docs.set(reference.path, value),
          create: (reference, value) => docs.set(reference.path, value)
        });
      }
    }
  };
}

function response() {
  return { headers: {}, statusCode: null, body: null, setHeader(key, value) { this.headers[key] = value; }, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; }, end() { this.ended = true; return this; } };
}
function request(overrides = {}) {
  return { method: "POST", headers: { origin: "https://orellanosautorepair.com", "content-type": "application/json", "content-length": "200" }, body: { ...valid }, socket: { remoteAddress: "::ffff:203.0.113.7" }, ...overrides };
}
function handler(db, sendMail = async () => ({ accepted: [DESTINATION], messageId: "message-1" }), log = { error() {} }) {
  return buildHandler({ db, fieldValue: { serverTimestamp: () => "SERVER_TIME" }, timestampFromDate: (date) => `TS:${date.toISOString()}`, sendMail, now: () => NOW, newReceiptId: () => "receipt-test", log });
}

test("exports the named Firebase receiver without resolving a secret at module load", () => {
  assert.equal(typeof submitServiceRequest, "function");
  assert.doesNotThrow(() => assertExpectedProjectId("demo-orellano-request-service", true));
  assert.throws(() => assertExpectedProjectId("wrong-project", false), /Unexpected Firebase project/u);
});

test("validates exact schema, boundaries, Unicode, line normalization, and service allowlist", () => {
  assert.deepEqual(validateRequestBody(valid), { ...valid, message: "Brake pedal\nfeels soft.\tPlease help." });
  assert.equal(validateRequestBody({ ...valid, name: "a".repeat(120) }).name.length, 120);
  for (const body of [{ ...valid, unexpected: "x" }, { ...valid, phone: 7 }, { ...valid, message: "\0" }, { ...valid, name: "name\nline" }, { ...valid, email: "Jane <x@example.com>" }, { ...valid, email: "x@example.com,y@example.com" }, { ...valid, phone: "extension only" }, { ...valid, service: "General Maintenance" }, { ...valid, message: "x".repeat(3001) }]) assert.throws(() => validateRequestBody(body));
});

test("escapes mail HTML and canonicalizes IP without trusting client forwarding headers", () => {
  assert.equal(escapeHtml("<&\"'>"), "&lt;&amp;&quot;&#39;&gt;");
  assert.equal(normalizeIp("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(normalizeIp("2001:db8:0:1:abcd::42"), "2001:0db8:0000:0001/64");
  assert.equal(normalizeIp("999.1.1.1"), null);
  assert.equal(trustedClientIp({ socket: { remoteAddress: "203.0.113.7" }, headers: { "x-forwarded-for": "198.51.100.1" } }), "203.0.113.7");
  assert.notEqual(ipBucket("203.0.113.7"), ipBucket("203.0.113.8"));
});

test("classifies accepted, rejected, definite, and ambiguous SMTP outcomes", () => {
  assert.equal(classifySmtpResult({ accepted: [DESTINATION], messageId: "a" }).status, "smtp_accepted");
  assert.deepEqual(classifySmtpResult({ accepted: [] }), { status: "failed", errorCode: "smtp_recipient_rejected" });
  assert.equal(classifySmtpError({ code: "ETIMEDOUT" }).status, "unknown");
  assert.equal(classifySmtpError({ code: "EAUTH" }).status, "failed");
});

test("rejects CORS/method/content-type/body/schema paths before persistence or mail", async () => {
  const db = fakeDb(); let calls = 0; const run = handler(db, async () => { calls += 1; return { accepted: [DESTINATION] }; });
  const cases = [
    [request({ method: "GET" }), 405, "method_not_allowed"],
    [request({ headers: { origin: "https://evil.example", "content-type": "application/json" } }), 403, "origin_not_allowed"],
    [request({ headers: { origin: "https://orellanosautorepair.com", "content-type": "text/plain" } }), 415, "unsupported_media_type"],
    [request({ headers: { origin: "https://orellanosautorepair.com", "content-type": "application/json", "content-length": String(MAX_BODY_BYTES + 1) } }), 413, "payload_too_large"],
    [request({ rawBody: Buffer.from("{bad") }), 400, "malformed_json"],
    [request({ body: { ...valid, nope: "no" } }), 400, "invalid_request"],
    [request({ body: null }), 400, "invalid_request"]
  ];
  for (const [input, code, error] of cases) {
    const res = response(); await run(input, res); assert.equal(res.statusCode, code); assert.deepEqual(res.body, { ok: false, error }); assert.equal(res.headers["Cache-Control"], "no-store");
  }
  assert.equal(db.docs.size, 0); assert.equal(calls, 0);
});

test("returns exact allowed preflight and rejects disallowed preflight without side effects", async () => {
  const db = fakeDb(); const run = handler(db); const allowed = response();
  await run(request({ method: "OPTIONS", headers: { origin: "https://orellanosautorepair.com", "access-control-request-method": "POST", "access-control-request-headers": "Content-Type" } }), allowed);
  assert.equal(allowed.statusCode, 204); assert.equal(allowed.headers["Access-Control-Allow-Origin"], "https://orellanosautorepair.com"); assert.equal(allowed.headers["Access-Control-Allow-Methods"], "POST, OPTIONS"); assert.equal(allowed.headers["Access-Control-Allow-Headers"], "Content-Type");
  for (const input of [request({ method: "OPTIONS", headers: { origin: "https://evil.example", "access-control-request-method": "POST" } }), request({ method: "OPTIONS", headers: { origin: "https://orellanosautorepair.com", "access-control-request-method": "GET" } }), request({ method: "OPTIONS", headers: { origin: "https://orellanosautorepair.com", "access-control-request-method": "POST", "access-control-request-headers": "X-Not-Allowed" } })]) {
    const res = response(); await run(input, res); assert.ok([403, 415].includes(res.statusCode)); assert.equal(res.headers["Cache-Control"], "no-store");
  }
  assert.equal(db.docs.size, 0);
});

test("transaction retries write only one record shape and invoke SMTP only once after the transaction", async () => {
  const db = fakeDb({ transactionRetries: 2 }); let calls = 0; const res = response();
  await handler(db, async () => { calls += 1; return { accepted: [DESTINATION], messageId: "smtp-id" }; })(request(), res);
  const stored = db.docs.get("serviceRequests/receipt-test"); const records = [...db.docs.entries()];
  const [ipPath, ip] = records.find(([path]) => path.startsWith("serviceRequestRateLimits/ip_")); const global = db.docs.get("serviceRequestRateLimits/global_2026-12-12");
  assert.equal(res.statusCode, 200); assert.deepEqual(res.body, { ok: true, receiptId: "receipt-test", notificationStatus: "smtp_accepted" }); assert.equal(calls, 1);
  assert.match(ipPath, /ip_2026-12-12T12:00:00\.000Z_[a-f0-9]{64}$/u);
  assert.deepEqual(ip, { kind: "ip", count: 1, windowStart: "TS:2026-12-12T12:00:00.000Z", expiresAt: "TS:2026-12-14T13:00:00.000Z", updatedAt: "SERVER_TIME" });
  assert.deepEqual(global, { kind: "global", count: 1, windowStart: "TS:2026-12-12T00:00:00.000Z", expiresAt: "TS:2026-12-15T00:00:00.000Z", updatedAt: "SERVER_TIME" });
  assert.equal(records.filter(([path]) => path.startsWith("serviceRequests/")).length, 1); assert.equal(stored.expiresAt, "TS:2027-03-12T12:34:56.000Z"); assert.equal(stored.notificationAttemptCount, 1);
  assert.equal(stored.smtpAcceptedAt, "SERVER_TIME"); assert.equal(stored.notificationCompletedAt, "SERVER_TIME");
});

test("IP and global limits return exact 429 Retry-After without request creation or SMTP", async () => {
  for (const [options, expectedRetry] of [[{ ipCount: 5 }, "1504"], [{ globalCount: 100 }, "41104"]]) {
    const db = fakeDb(options); let calls = 0; const res = response();
    await handler(db, async () => { calls += 1; return { accepted: [DESTINATION] }; })(request(), res);
    assert.equal(res.statusCode, 429); assert.deepEqual(res.body, { ok: false, error: "rate_limited" }); assert.equal(res.headers["Retry-After"], expectedRetry); assert.equal(res.headers["Access-Control-Allow-Origin"], "https://orellanosautorepair.com"); assert.equal(db.docs.size, 0); assert.equal(calls, 0);
  }
});

test("storage and sending-transition failures do not invoke SMTP", async () => {
  for (const options of [{ transactionFailure: true }, { sendingFailure: true }]) {
    const db = fakeDb(options); let calls = 0; const res = response(); await handler(db, async () => { calls += 1; return { accepted: [DESTINATION] }; })(request(), res);
    assert.equal(res.statusCode, 503); assert.equal(calls, 0);
  }
});

test("recipient rejection and definite SMTP failure persist failed without smtpAcceptedAt", async () => {
  for (const send of [async () => ({ accepted: [] }), async () => { throw Object.assign(new Error("auth"), { code: "EAUTH" }); }]) {
    const db = fakeDb(); let calls = 0; const res = response(); await handler(db, async (...args) => { calls += 1; return send(...args); })(request(), res);
    const stored = db.docs.get("serviceRequests/receipt-test"); assert.equal(res.statusCode, 503); assert.deepEqual(res.body, { ok: false, error: "notification_failed", receiptId: "receipt-test", notificationStatus: "failed" }); assert.equal(calls, 1); assert.equal(stored.notificationStatus, "failed"); assert.equal(stored.notificationCompletedAt, "SERVER_TIME"); assert.equal("smtpAcceptedAt" in stored, false);
  }
});

test("ambiguous SMTP failure persists unknown without smtpAcceptedAt and does not retry", async () => {
  const db = fakeDb(); let calls = 0; const res = response(); await handler(db, async () => { calls += 1; throw Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }); })(request(), res);
  const stored = db.docs.get("serviceRequests/receipt-test"); assert.equal(res.statusCode, 503); assert.deepEqual(res.body, { ok: false, error: "notification_unconfirmed", receiptId: "receipt-test", notificationStatus: "unknown" }); assert.equal(calls, 1); assert.equal(stored.notificationStatus, "unknown"); assert.equal(stored.notificationErrorCode, "smtp_unconfirmed"); assert.equal(stored.notificationCompletedAt, "SERVER_TIME"); assert.equal("smtpAcceptedAt" in stored, false);
});

test("accepted SMTP followed by final write failure returns truthful failure without a retry or raw PII log", async () => {
  const db = fakeDb({ finalFailure: true }); const events = []; let calls = 0; const res = response();
  await handler(db, async () => { calls += 1; return { accepted: [DESTINATION] }; }, { error: (...event) => events.push(event) })(request(), res);
  assert.equal(res.statusCode, 503); assert.deepEqual(res.body, { ok: false, error: "status_unconfirmed", receiptId: "receipt-test", notificationStatus: "smtp_accepted" }); assert.equal(calls, 1); assert.deepEqual(events, [["request_service_status_unconfirmed", { receiptId: "receipt-test", errorCode: "final_status_write_failed" }]]); assert.equal(JSON.stringify(events).includes(valid.email), false); assert.equal(JSON.stringify(events).includes(valid.message), false);
});

test("actual mail helper uses fixed identity, validated Reply-To, complete escaped bodies, and safe transport options", async () => {
  let options; let sent; const transport = { sendMail: async (message) => { sent = message; return { accepted: [DESTINATION], messageId: "mail-1" }; }, close() {} };
  const send = createMailer({ getPassword: () => "fake-only", createTransport: (value) => { options = value; return transport; } });
  const content = mailContent("receipt-test", { ...valid, name: "<José>", message: "<unsafe>" });
  assert.match(content.text, /Receipt: receipt-test/u); assert.match(content.text, /Name: <José>/u); assert.match(content.html, /&lt;José&gt;/u); assert.match(content.html, /&lt;unsafe&gt;/u);
  await send("receipt-test", valid);
  assert.deepEqual({ host: options.host, port: options.port, secure: options.secure, user: options.auth.user, disableFileAccess: options.disableFileAccess, disableUrlAccess: options.disableUrlAccess, rejectUnauthorized: options.tls.rejectUnauthorized }, { host: "smtp.gmail.com", port: 465, secure: true, user: SMTP_ACCOUNT, disableFileAccess: true, disableUrlAccess: true, rejectUnauthorized: true });
  assert.equal(sent.from, `${SENDER_DISPLAY_NAME} <${SMTP_ACCOUNT}>`); assert.equal(sent.to, DESTINATION); assert.equal(sent.replyTo, valid.email);
  for (const value of ["Receipt: receipt-test", `Name: ${valid.name}`, `Email: ${valid.email}`, `Phone: ${valid.phone}`, `Service: ${valid.service}`, valid.message]) assert.match(sent.text, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "u"));
  assert.match(sent.html, /Service/u);
});
