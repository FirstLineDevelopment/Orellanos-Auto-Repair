# Request Service backend candidate

This activation candidate pairs the isolated backend receiver with a prepared, undeployed public form. The form is configured to call the deterministic production Functions URL but must not be deployed until the backend provision, deployed-ingress verification, and authorized end-to-end check are complete. No Firebase resource, secret, account, email, or Hosting release was changed while creating this candidate.

## Architecture

- Firebase project: `orellanos-auto-repair` only
- Functions source/codebase/function: `functions` / `orellano-request-service` / `submitServiceRequest`
- Region/runtime: `us-east1`, Node 22, Cloud Functions for Firebase v2
- Firestore collections: `serviceRequests`, `serviceRequestRateLimits`
- Firestore client access: denied by `firestore.rules`
- Secret: `ORELLANO_GMAIL_APP_PASSWORD`, bound only to this function at deploy time
- SMTP authentication/From: `Orellano's Auto Repair — Website Requests <firstlinedevnt@gmail.com>`
- Fixed recipient: `orellanosautorepair@gmail.com`; Reply-To: validated customer-submitted email

The receiver stores a validated request and rate-limit counter transactionally, marks the request as sending, sends exactly one SMTP attempt, then persists `smtp_accepted`, `failed`, or `unknown`. HTTP 200 is returned only after Gmail accepted the fixed destination and the final status was written. SMTP acceptance is not proof of Inbox delivery.

The static production origin allowlist is the custom domain plus the project's two standard Firebase Hosting domains. `www` is deliberately not included because no attached serving domain was verified. Local origins are not permitted by production code.

## Rate limiting

The receiver transactionally enforces 5 requests per normalized customer email per UTC hour and 100 requests globally per UTC day. The customer-email bucket is a deterministic, domain-separated SHA-256 hash; raw customer emails are not stored in rate-limit document IDs or rate-limit documents. Rate-limit records expire 48 hours after their window ends. The receiver does not depend on socket addresses or forwarding headers.

## Owner prerequisites

1. Confirm Blaze billing for `orellanos-auto-repair`, choose the intended billing account, and configure budget alerts/spend controls.
2. Let authorized Firebase provisioning identify and enable only needed services; do not enable unrelated APIs speculatively.
3. Verify no Firestore database already exists. If none exists, an authorized owner creates Firestore Native `(default)` in `us-east1` before backend deployment.
4. Create the dedicated runtime service account `orellano-request-service@orellanos-auto-repair.iam.gserviceaccount.com` with narrow Firestore and secret-access permissions. Do not use service-account keys.
5. Privately enable/confirm Google 2-Step Verification for `firstlinedevnt@gmail.com` and create a dedicated App Password named `Orellano website service requests` only when ready to deploy.
6. Enter the App Password directly through the hidden Firebase CLI prompt:

   `firebase functions:secrets:set ORELLANO_GMAIL_APP_PASSWORD --project orellanos-auto-repair`

   Never provide the value through chat, email, task boards, command arguments, source files, environment files, screenshots, or browser code.
7. The Owner approved 90-day `serviceRequests.expiresAt` retention on December 12, 2026. TTL policy activation remains a separate authorized project operation; this candidate only writes expiry timestamps.
8. The Owner approved keeping Email required. This candidate restores the original form and introductory content, hides the temporary coming-soon notice in live mode, and uses the deterministic `https://us-east1-orellanos-auto-repair.cloudfunctions.net/submitServiceRequest` endpoint. Do not deploy Hosting until backend-first validation succeeds.

## Deployment and rollback

After owner prerequisites and independent QA, deploy only the backend/rules/indexes first (not Hosting):

`firebase deploy --only firestore:rules,firestore:indexes,functions:orellano-request-service --project orellanos-auto-repair`

Verify the deployed project, codebase, service account, secret binding, CORS, endpoint responses, normalized customer-email rate-limit behavior without exposing customer data, persistence, and one authorized identified email with owner Inbox/Spam/All Mail confirmation. Then deploy this prepared Hosting candidate and verify the public form against the deployed ingress.

For a frontend rollback, restore a verified Hosting release where the endpoint is blank; setting demo mode alone does not stop a previously configured endpoint. Do not automatically resend records marked `unknown`, `pending`, or `sending`.

## Secret rotation

Create a new Gmail App Password privately, add a new secret version through the hidden prompt, redeploy this function, perform identified validation, then revoke the old App Password and retire the old secret version only after confirming no serving revision uses it. A Google Account password change can revoke App Passwords.
