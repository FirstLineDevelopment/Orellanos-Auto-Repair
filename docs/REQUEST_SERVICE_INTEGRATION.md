# Request Service backend candidate

This candidate adds only the isolated backend receiver. The public form remains in demo mode and its endpoint remains blank. No Firebase resource, secret, account, email, or Hosting release was changed while creating this candidate.

## Architecture

- Firebase project: `orellanos-auto-repair` only
- Functions source/codebase/function: `functions` / `orellano-request-service` / `submitServiceRequest`
- Region/runtime: `us-east1`, Node 22, Cloud Functions for Firebase v2
- Firestore collections: `serviceRequests`, `serviceRequestRateLimits`
- Firestore client access: denied by `firestore.rules`
- Secret: `ORELLANO_GMAIL_APP_PASSWORD`, bound only to this function at deploy time
- Mail From/To: `Orellano's Auto Repair <orellanosautorepair@gmail.com>` and `orellanosautorepair@gmail.com`

The receiver stores a validated request and rate-limit counter transactionally, marks the request as sending, sends exactly one SMTP attempt, then persists `smtp_accepted`, `failed`, or `unknown`. HTTP 200 is returned only after Gmail accepted the fixed destination and the final status was written. SMTP acceptance is not proof of Inbox delivery.

The static production origin allowlist is the custom domain plus the project's two standard Firebase Hosting domains. `www` is deliberately not included because no attached serving domain was verified. Local origins are not permitted by production code.

## Important activation blocker: trusted client IP

The code intentionally ignores `X-Forwarded-For` and hashes only `request.socket.remoteAddress`; clients cannot choose their bucket with a forwarded header. This is not yet proof that the socket address represents the original client after Google-managed ingress. Verify the platform trust boundary during an authorized deployment/readiness review before live activation. Until then, keep the frontend endpoint blank and demo mode enabled.

## Owner prerequisites

1. Confirm Blaze billing for `orellanos-auto-repair`, choose the intended billing account, and configure budget alerts/spend controls.
2. Let authorized Firebase provisioning identify and enable only needed services; do not enable unrelated APIs speculatively.
3. Verify no Firestore database already exists. If none exists, an authorized owner creates Firestore Native `(default)` in `us-east1` before backend deployment.
4. Create the dedicated runtime service account `orellano-request-service@orellanos-auto-repair.iam.gserviceaccount.com` with narrow Firestore and secret-access permissions. Do not use service-account keys.
5. Privately enable/confirm Google 2-Step Verification for `orellanosautorepair@gmail.com` and create an App Password named `Orellano website service requests` only when ready to deploy.
6. Enter the App Password directly through the hidden Firebase CLI prompt:

   `firebase functions:secrets:set ORELLANO_GMAIL_APP_PASSWORD --project orellanos-auto-repair`

   Never provide the value through chat, email, task boards, command arguments, source files, environment files, screenshots, or browser code.
7. The Owner approved 90-day `serviceRequests.expiresAt` retention on December 12, 2026. TTL policy activation remains a separate authorized project operation; this candidate only writes expiry timestamps.
8. The Owner approved keeping Email required. For the later, separate frontend activation candidate only, replace the unavailable fallback text with exactly: `For urgent service, please call (203) 706-5687 for service.` Preserve its placement, link, and styling.

## Deployment and rollback

After owner prerequisites and independent QA, deploy only the backend/rules/indexes first (not Hosting):

`firebase deploy --only firestore:rules,firestore:indexes,functions:orellano-request-service --project orellanos-auto-repair`

Verify the deployed project, codebase, service account, secret binding, CORS, endpoint responses, trusted-IP behavior, persistence, and one authorized identified email with owner Inbox/Spam/All Mail confirmation. Then make a separate minimal frontend activation candidate that changes both endpoint and live mode, followed by its own review.

For a frontend rollback, restore a verified Hosting release where the endpoint is blank; setting demo mode alone does not stop a previously configured endpoint. Do not automatically resend records marked `unknown`, `pending`, or `sending`.

## Secret rotation

Create a new Gmail App Password privately, add a new secret version through the hidden prompt, redeploy this function, perform identified validation, then revoke the old App Password and retire the old secret version only after confirming no serving revision uses it. A Google Account password change can revoke App Passwords.
