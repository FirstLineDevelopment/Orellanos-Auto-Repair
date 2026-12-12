import assert from "node:assert/strict";
import test from "node:test";
import {
  DESTINATION, MAX_BODY_BYTES, buildHandler, classifySmtpError, classifySmtpResult, escapeHtml,
  ipBucket, normalizeIp, trustedClientIp, validateRequestBody
} from "../lib/request-service.js";

const valid = { name: "José Driver", email: "customer@example.com", phone: "+1 (203) 555-0100 ext 9", service: "Brakes", message: "Brake pedal\r\nfeels soft.\tPlease help." };

test("exports the named Firebase receiver without resolving a secret at module load", async () => {
  const module = await import("../index.js");
  assert.equal(typeof module.submitServiceRequest, "function");
});

function fakeDb({ ipCount = 0, globalCount = 0, transactionFailure = false, transactionRetries = 1, sendingFailure = false, finalFailure = false } = {}) {
  const docs = new Map(); const updates = []; let mailWrites = 0;
  const doc = (path) => ({ path, update: async (value) => { updates.push({ path, value }); if ((sendingFailure && value.notificationStatus === "sending") || (finalFailure && value.notificationStatus !== "sending")) throw new Error("write failure"); docs.set(path, { ...(docs.get(path) || {}), ...value }); }, id: path.split("/").at(-1) });
  return {
    docs, updates, get mailWrites() { return mailWrites; }, markMail: () => { mailWrites += 1; },
    collection: (name) => ({ doc: (id) => doc(`${name}/${id}`) }),
    runTransaction: async (callback) => { if (transactionFailure) throw new Error("transaction failure"); for (let attempt = 0; attempt < transactionRetries; attempt += 1) await callback({
      get: async (reference) => ({ exists: reference.path.startsWith("serviceRequestRateLimits/ip_") ? ipCount > 0 : globalCount > 0, data: () => ({ count: reference.path.startsWith("serviceRequestRateLimits/ip_") ? ipCount : globalCount }) }),
      set: (reference, value) => docs.set(reference.path, value), create: (reference, value) => docs.set(reference.path, value)
    }); }
  };
}

function response() {
  return { headers: {}, statusCode: null, body: null, setHeader(key, value) { this.headers[key] = value; }, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; }, end() { this.ended = true; return this; } };
}
function request(overrides = {}) {
  return { method: "POST", headers: { origin: "https://orellanosautorepair.com", "content-type": "application/json", "content-length": "200" }, body: { ...valid }, socket: { remoteAddress: "::ffff:203.0.113.7" }, ...overrides };
}
function handler(db, sendMail = async () => ({ accepted: [DESTINATION], messageId: "message-1" })) {
  return buildHandler({ db, fieldValue: { serverTimestamp: () => "SERVER_TIME" }, timestampFromDate: (date) => `TS:${date.toISOString()}`, sendMail, now: () => new Date("2026-12-12T12:34:56Z"), newReceiptId: () => "receipt-test", log: { error() {} } });
}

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

test("classifies accepted, rejected, and ambiguous SMTP outcomes", () => {
  assert.equal(classifySmtpResult({ accepted: [DESTINATION], messageId: "a" }).status, "smtp_accepted");
  assert.equal(classifySmtpResult({ accepted: [] }).errorCode, "smtp_recipient_rejected");
  assert.equal(classifySmtpError({ code: "ETIMEDOUT" }).status, "unknown");
  assert.equal(classifySmtpError({ code: "EAUTH" }).status, "failed");
});

test("returns CORS/method/content-type/body-size errors before persistence or mail", async () => {
  const db = fakeDb(); const run = handler(db);
  for (const [input, code, error] of [[request({ method: "GET" }), 405, "method_not_allowed"], [request({ headers: { origin: "https://evil.example", "content-type": "application/json" } }), 403, "origin_not_allowed"], [request({ headers: { origin: "https://orellanosautorepair.com", "content-type": "text/plain" } }), 415, "unsupported_media_type"], [request({ headers: { origin: "https://orellanosautorepair.com", "content-type": "application/json", "content-length": String(MAX_BODY_BYTES + 1) } }), 413, "payload_too_large"], [request({ rawBody: Buffer.from('{bad') }), 400, "malformed_json"], [request({ body: { ...valid, nope: "no" } }), 400, "invalid_request"]]) { const res = response(); await run(input, res); assert.equal(res.statusCode, code); assert.equal(res.body.error, error); }
  assert.equal(db.docs.size, 0);
});

test("returns allowed exact-origin preflight", async () => {
  const res = response(); await handler(fakeDb())(request({ method: "OPTIONS", headers: { origin: "https://orellanosautorepair.com", "access-control-request-method": "POST", "access-control-request-headers": "Content-Type" } }), res);
  assert.equal(res.statusCode, 204); assert.equal(res.headers["Access-Control-Allow-Origin"], "https://orellanosautorepair.com");
});

test("commits once, sends exactly once outside transaction, and returns receipt only after SMTP acceptance", async () => {
  const db = fakeDb({ transactionRetries: 2 }); const res = response(); await handler(db, async () => { db.markMail(); return { accepted: [DESTINATION], messageId: "smtp-id" }; })(request(), res);
  assert.equal(res.statusCode, 200); assert.deepEqual(res.body, { ok: true, receiptId: "receipt-test", notificationStatus: "smtp_accepted" }); assert.equal(db.mailWrites, 1); assert.equal(db.docs.get("serviceRequests/receipt-test").notificationStatus, "smtp_accepted");
});

test("does not send mail when rate limited or storage/sending transition fails", async () => {
  for (const options of [{ ipCount: 5 }, { globalCount: 100 }, { transactionFailure: true }, { sendingFailure: true }]) { const db = fakeDb(options); const res = response(); await handler(db, async () => { db.markMail(); return { accepted: [DESTINATION] }; })(request(), res); assert.notEqual(res.statusCode, 200); assert.equal(db.mailWrites, 0); }
});

test("reports definite, ambiguous, and final-status persistence failures truthfully", async () => {
  for (const [send, options, error, status] of [[async () => { throw Object.assign(new Error("no"), { code: "EAUTH" }); }, {}, "notification_failed", "failed"], [async () => { throw Object.assign(new Error("late"), { code: "ETIMEDOUT" }); }, {}, "notification_unconfirmed", "unknown"], [async () => ({ accepted: [DESTINATION] }), { finalFailure: true }, "status_unconfirmed", "smtp_accepted"]]) { const res = response(); await handler(fakeDb(options), send)(request(), res); assert.equal(res.statusCode, 503); assert.equal(res.body.error, error); assert.equal(res.body.receiptId, "receipt-test"); assert.equal(res.body.notificationStatus, status); }
});
