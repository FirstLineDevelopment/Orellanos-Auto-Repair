import { initializeApp, getApps } from "firebase-admin/app";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import nodemailer from "nodemailer";
import { PROJECT_ID, DESTINATION, buildHandler, mailContent } from "./lib/request-service.js";

const gmailAppPassword = defineSecret("ORELLANO_GMAIL_APP_PASSWORD");

function getApp() {
  const app = getApps()[0] || initializeApp();
  const projectId = app.options.projectId || process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;
  if (projectId && projectId !== PROJECT_ID) throw new Error("Unexpected Firebase project");
  return app;
}

function buildMailer() {
  const password = gmailAppPassword.value();
  if (!password) throw new Error("Gmail secret is unavailable");
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth: { user: DESTINATION, pass: password },
    connectionTimeout: 4000, greetingTimeout: 4000, socketTimeout: 8000,
    disableFileAccess: true, disableUrlAccess: true, tls: { rejectUnauthorized: true }
  });
  return async (receiptId, request) => {
    const content = mailContent(receiptId, request);
    let timer;
    try {
      return await Promise.race([
        transport.sendMail({
          from: "Orellano's Auto Repair <orellanosautorepair@gmail.com>", to: DESTINATION,
          replyTo: request.email || undefined, subject: `Orellano website service request [${receiptId}]`, ...content
        }),
        new Promise((_, reject) => { timer = setTimeout(() => { transport.close(); const error = new Error("SMTP deadline exceeded"); error.code = "ETIMEDOUT"; reject(error); }, 10000); })
      ]);
    } finally { clearTimeout(timer); }
  };
}

function handler() {
  const app = getApp();
  return buildHandler({
    db: getFirestore(app), fieldValue: FieldValue, timestampFromDate: Timestamp.fromDate, sendMail: buildMailer()
  });
}

export const submitServiceRequest = onRequest({
  region: "us-east1", minInstances: 0, maxInstances: 2, concurrency: 10, memory: "256MiB", cpu: 1,
  timeoutSeconds: 20, cors: false, serviceAccount: "orellano-request-service@orellanos-auto-repair.iam.gserviceaccount.com",
  secrets: [gmailAppPassword]
}, (request, response) => handler()(request, response));
