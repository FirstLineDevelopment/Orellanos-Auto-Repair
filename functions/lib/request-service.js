import { createHash, randomUUID } from "node:crypto";

export const SERVICE_OPTIONS = new Set([
  "General repair question", "Brakes", "Engine", "Transmission", "A/C", "Diagnostics", "General maintenance"
]);
export const REQUEST_RETENTION_DAYS = 90;
export const MAX_BODY_BYTES = 16 * 1024;
export const PROJECT_ID = "orellanos-auto-repair";
export const SMTP_ACCOUNT = "firstlinedevnt@gmail.com";
export const SENDER_DISPLAY_NAME = "Orellano's Auto Repair — Website Requests";
export const DESTINATION = "orellanosautorepair@gmail.com";
export const PRODUCTION_ORIGINS = new Set([
  "https://orellanosautorepair.com",
  "https://orellanos-auto-repair.web.app",
  "https://orellanos-auto-repair.firebaseapp.com"
]);

const CONTROL_EXCEPT_TAB_NEWLINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/u;
const CONTROL_OR_LINE = /[\u0000-\u001F\u007F-\u009F]/u;
const PHONE = /^[0-9+().\- /xXextEXT]+$/;
const EMAIL = /^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"()]+$/u;
const ALLOWED_KEYS = new Set(["name", "email", "phone", "service", "message"]);

function invalid(message = "invalid_request") {
  const error = new Error(message);
  error.code = message;
  return error;
}

function stringField(value, label, max, { required = true, multiline = false } = {}) {
  if (value === undefined && !required) return "";
  if (typeof value !== "string") throw invalid();
  const normalized = multiline ? value.replace(/\r\n?/g, "\n").trim() : value.trim();
  if ((required && !normalized) || normalized.length > max) throw invalid();
  if (multiline ? CONTROL_EXCEPT_TAB_NEWLINE.test(normalized) : CONTROL_OR_LINE.test(normalized)) throw invalid();
  return normalized;
}

export function validateRequestBody(body) {
  if (!body || Array.isArray(body) || typeof body !== "object") throw invalid();
  if (![Object.prototype, null].includes(Object.getPrototypeOf(body))) throw invalid();
  for (const [key, value] of Object.entries(body)) {
    if (!ALLOWED_KEYS.has(key) || typeof value !== "string") throw invalid();
  }
  const name = stringField(body.name, "name", 120);
  const email = stringField(body.email, "email", 254);
  const phone = stringField(body.phone, "phone", 60, { required: false });
  const service = stringField(body.service, "service", 64);
  const message = stringField(body.message, "message", 3000, { multiline: true });
  if (!EMAIL.test(email) || email.includes("..")) throw invalid();
  if (phone && (!PHONE.test(phone) || !/\d/u.test(phone))) throw invalid();
  if (!SERVICE_OPTIONS.has(service)) throw invalid();
  return { name, email, phone, service, message };
}

export function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

export function normalizeIp(address) {
  if (typeof address !== "string" || !address.trim()) return null;
  let ip = address.trim().toLowerCase();
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/u.test(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.some((part) => part > 255)) return null;
    return parts.join(".");
  }
  if (!/^[0-9a-f:]+$/u.test(ip) || !ip.includes(":")) return null;
  const [left] = ip.split("::");
  const groups = left ? left.split(":").filter(Boolean) : [];
  if (groups.some((group) => group.length > 4)) return null;
  return `${groups.slice(0, 4).map((group) => group.padStart(4, "0")).join(":").padEnd(19, "0")}/64`;
}

/** Deliberately ignores forwarding headers. Activation is blocked until ingress-derived client IP is verified. */
export function trustedClientIp(request) {
  return normalizeIp(request?.socket?.remoteAddress);
}

export function ipBucket(ip) {
  return createHash("sha256").update(`orellanos-auto-repair:ip-bucket:v1:${ip}`).digest("hex");
}

export function utcWindows(now = new Date()) {
  const hourStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours()));
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return { hourStart, hourEnd: new Date(hourStart.getTime() + 3600000), dayStart, dayEnd: new Date(dayStart.getTime() + 86400000) };
}

export function retryAfterSeconds(now, hourEnd, dayEnd, ipLimited) {
  const end = ipLimited ? hourEnd : dayEnd;
  return Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 1000));
}

export function mailContent(receiptId, request) {
  const lines = [
    `Receipt: ${receiptId}`,
    `Name: ${request.name}`,
    `Email: ${request.email}`,
    `Phone: ${request.phone || "(not provided)"}`,
    `Service: ${request.service}`,
    "", "Message:", request.message
  ];
  const htmlRows = [["Receipt", receiptId], ["Name", request.name], ["Email", request.email], ["Phone", request.phone || "(not provided)"], ["Service", request.service]]
    .map(([label, value]) => `<tr><th align="left">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`).join("");
  return { text: lines.join("\n"), html: `<h1>Orellano website service request</h1><table>${htmlRows}</table><h2>Message</h2><pre>${escapeHtml(request.message)}</pre>` };
}

export function classifySmtpResult(info, destination = DESTINATION) {
  const accepted = Array.isArray(info?.accepted) && info.accepted.some((item) => String(item).trim().replace(/^<|>$/gu, "").toLowerCase() === destination);
  if (accepted) return { status: "smtp_accepted", messageId: typeof info.messageId === "string" ? info.messageId.slice(0, 200) : undefined };
  return { status: "failed", errorCode: "smtp_recipient_rejected" };
}

export function classifySmtpError(error) {
  const code = String(error?.code || "").toUpperCase();
  if (["ETIMEDOUT", "ESOCKET", "ECONNECTION", "ECONNRESET", "EPIPE"].includes(code)) return { status: "unknown", errorCode: "smtp_unconfirmed" };
  return { status: "failed", errorCode: "smtp_delivery_failed" };
}

export function buildHandler({ db, fieldValue, timestampFromDate, sendMail, now = () => new Date(), newReceiptId = randomUUID, log = console }) {
  if (!db || !fieldValue || !timestampFromDate || !sendMail) throw new Error("Missing request service dependencies");
  const reply = (response, status, payload, origin) => {
    response.setHeader?.("Cache-Control", "no-store");
    if (origin) { response.setHeader?.("Access-Control-Allow-Origin", origin); response.setHeader?.("Vary", "Origin"); }
    response.status?.(status).json?.(payload);
  };
  return async (request, response) => {
    const origin = request.headers?.origin;
    const allowed = typeof origin === "string" && PRODUCTION_ORIGINS.has(origin);
    if (request.method === "OPTIONS") {
      if (!allowed || request.headers?.["access-control-request-method"] !== "POST") return reply(response, 403, { ok: false, error: "origin_not_allowed" });
      const headers = String(request.headers?.["access-control-request-headers"] || "").toLowerCase().split(",").map((item) => item.trim()).filter(Boolean);
      if (headers.some((header) => header !== "content-type")) return reply(response, 415, { ok: false, error: "unsupported_media_type" }, origin);
      response.setHeader?.("Cache-Control", "no-store"); response.setHeader?.("Access-Control-Allow-Origin", origin); response.setHeader?.("Vary", "Origin"); response.setHeader?.("Access-Control-Allow-Methods", "POST, OPTIONS"); response.setHeader?.("Access-Control-Allow-Headers", "Content-Type"); response.setHeader?.("Access-Control-Max-Age", "600"); response.status?.(204).end?.(); return;
    }
    if (request.method !== "POST") { response.setHeader?.("Allow", "POST, OPTIONS"); return reply(response, 405, { ok: false, error: "method_not_allowed" }, allowed ? origin : undefined); }
    if (!allowed) return reply(response, 403, { ok: false, error: "origin_not_allowed" });
    const contentType = String(request.headers?.["content-type"] || "").toLowerCase();
    if (!/^application\/json(?:\s*;\s*charset=[\w-]+)?$/u.test(contentType)) return reply(response, 415, { ok: false, error: "unsupported_media_type" }, origin);
    if (Number(request.headers?.["content-length"] || 0) > MAX_BODY_BYTES || request.rawBody?.length > MAX_BODY_BYTES) return reply(response, 413, { ok: false, error: "payload_too_large" }, origin);
    if (Buffer.isBuffer(request.rawBody)) {
      try { JSON.parse(request.rawBody.toString("utf8")); } catch { return reply(response, 400, { ok: false, error: "malformed_json" }, origin); }
    }
    let data;
    try { data = validateRequestBody(request.body); } catch (error) { return reply(response, 400, { ok: false, error: error.code === "malformed_json" ? "malformed_json" : "invalid_request" }, origin); }
    const clientIp = trustedClientIp(request);
    if (!clientIp) return reply(response, 503, { ok: false, error: "storage_unavailable" }, origin);
    const current = now(); const windows = utcWindows(current); const hash = ipBucket(clientIp); const receiptId = newReceiptId();
    const requestRef = db.collection("serviceRequests").doc(receiptId);
    const ipRef = db.collection("serviceRequestRateLimits").doc(`ip_${windows.hourStart.toISOString()}_${hash}`);
    const globalRef = db.collection("serviceRequestRateLimits").doc(`global_${windows.dayStart.toISOString().slice(0, 10)}`);
    let limited = null;
    try {
      await db.runTransaction(async (transaction) => {
        const [ipSnapshot, globalSnapshot] = await Promise.all([transaction.get(ipRef), transaction.get(globalRef)]);
        const ipCount = ipSnapshot.exists ? Number(ipSnapshot.data().count || 0) : 0;
        const globalCount = globalSnapshot.exists ? Number(globalSnapshot.data().count || 0) : 0;
        if (ipCount >= 5) { limited = "ip"; return; }
        if (globalCount >= 100) { limited = "global"; return; }
        const serverNow = fieldValue.serverTimestamp();
        transaction.set(ipRef, { kind: "ip", count: ipCount + 1, windowStart: timestampFromDate(windows.hourStart), expiresAt: timestampFromDate(new Date(windows.hourEnd.getTime() + 48 * 3600000)), updatedAt: serverNow });
        transaction.set(globalRef, { kind: "global", count: globalCount + 1, windowStart: timestampFromDate(windows.dayStart), expiresAt: timestampFromDate(new Date(windows.dayEnd.getTime() + 48 * 3600000)), updatedAt: serverNow });
        transaction.create(requestRef, { schemaVersion: 1, source: "orellano-request-service", ...data, status: "new", notificationStatus: "pending", notificationAttemptCount: 0, createdAt: serverNow, updatedAt: serverNow, expiresAt: timestampFromDate(new Date(current.getTime() + REQUEST_RETENTION_DAYS * 86400000)) });
      });
    } catch { return reply(response, 503, { ok: false, error: "storage_unavailable" }, origin); }
    if (limited) { const retry = retryAfterSeconds(current, windows.hourEnd, windows.dayEnd, limited === "ip"); response.setHeader?.("Retry-After", String(retry)); return reply(response, 429, { ok: false, error: "rate_limited" }, origin); }
    try { await requestRef.update({ notificationStatus: "sending", notificationAttemptCount: 1, notificationAttemptedAt: fieldValue.serverTimestamp(), updatedAt: fieldValue.serverTimestamp() }); }
    catch { return reply(response, 503, { ok: false, error: "storage_unavailable", receiptId, notificationStatus: "pending" }, origin); }
    let result;
    try { result = classifySmtpResult(await sendMail(receiptId, data)); } catch (error) { result = classifySmtpError(error); }
    const finalUpdate = { notificationStatus: result.status, notificationCompletedAt: fieldValue.serverTimestamp(), updatedAt: fieldValue.serverTimestamp() };
    if (result.status === "smtp_accepted") finalUpdate.smtpAcceptedAt = fieldValue.serverTimestamp();
    if (result.messageId) finalUpdate.messageId = result.messageId;
    if (result.errorCode) finalUpdate.notificationErrorCode = result.errorCode;
    try { await requestRef.update(finalUpdate); }
    catch { if (result.status === "smtp_accepted") log.error?.("request_service_status_unconfirmed", { receiptId, errorCode: "final_status_write_failed" }); return reply(response, 503, { ok: false, error: "status_unconfirmed", receiptId, notificationStatus: result.status }, origin); }
    if (result.status === "smtp_accepted") return reply(response, 200, { ok: true, receiptId, notificationStatus: result.status }, origin);
    return reply(response, 503, { ok: false, error: result.status === "unknown" ? "notification_unconfirmed" : "notification_failed", receiptId, notificationStatus: result.status }, origin);
  };
}
