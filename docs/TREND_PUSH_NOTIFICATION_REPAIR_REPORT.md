# TREND Push Notification Audit, Repair & Verification Report

**Date:** 2026-12-29  
**Repositories:**
- Frontend: `/home/antigravity/TREND-Cop/frontend` (branch `fix/customer-avatar-upload-sync`, base `9944f2c`)
- Backend: `/home/antigravity/TREND-Cop/backend` (branch `feat/admin-message-webpush`, base `26d50c0`)
- Live Web App: `https://trend.org.ng` (Cloudflare Pages)
- Live Backend Worker: `https://backend.trend-api.workers.dev` (Cloudflare Workers + D1 `trend-db`)

---

## 1. Initial Notification Architecture

- **Frontend Framework:** Expo SDK `^57.0.7`, React Native `0.86.0`, `expo-router ~57.0.12`, web bundle (`web.output: "single"`).
  - **Native Push (`expo-notifications` / FCM / APNs):** Not installed (`expo-notifications` is absent from `package.json`; no `google-services.json` or `expo-notifications` plugin in `app.json`). EAS project ID is `4120ee7b-5a5d-44f4-bdf3-922c6ee8c4a4` (`com.trend.app`).
  - **Web / PWA Push:** Service Worker (`public/sw.js`) + `PushManager` + VAPID (`GET /api/push/vapid-key`, `POST /api/push/subscribe`, `DELETE /api/push/subscribe`).
- **Backend Framework:** Cloudflare Workers (`src/index.js`) with Cloudflare D1 (`trend-db`), WebCrypto RFC 8291 (`aes128gcm`) + RFC 8292 (VAPID ES256 JWT) sender (`src/webpush.js`), SSRF-validated push endpoint allowlist (`src/security.js`), and cron triggers (`0 20 * * *`, `*/30 * * * *`).
- **Database Tables:** `push_subscriptions(id, user_id, role, endpoint, p256dh, auth, created_at)`, `notifications(id, user_id, type, title, body, delivery, is_read, created_at)`, `api_telemetry`.
- **Live VAPID Status:** Verified via `GET https://backend.trend-api.workers.dev/api/push/vapid-key` → `configured: true` (public key present; private key secret is never printed).

---

## 2. Root Causes of Push Notification Failures

1. **Account-Switch 403 Silent Rejection (Primary Failure):**
   - Logout (`UserContext.logout`, provider `LogoutScreen`) never called `DELETE /api/push/subscribe` or `sub.unsubscribe()`.
   - On the same device/browser, logging into a second account reused the previous account's `PushSubscription.endpoint`. `POST /api/push/subscribe` enforced strict ownership and returned `403`, which the frontend silently swallowed (`return res.ok`). Result: the new account was never subscribed.
2. **Stale VAPID Key Subscription Reuse:**
   - `registerCustomerWebPush()` and `registerWebPushSubscription()` reused any existing `reg.pushManager.getSubscription()` without comparing `sub.options.applicationServerKey` against the server's current `VAPID_PUBLIC_KEY`. Subscriptions created before VAPID key changes fail at the push service with `401`/`403`.
3. **Service Worker Registration Race:**
   - `navigator.serviceWorker.register('/sw.js')` only lived inside `WebInstallPrompt.tsx`. Calling `await navigator.serviceWorker.ready` in `webPush.ts` / `providerAlerts.ts` could hang indefinitely if `WebInstallPrompt` had not registered `/sw.js`.
4. **Missing Server-Side Push Preference Enforcement:**
   - `notify()` in `backend/src/index.js` did not check `s.push !== false`.
   - `PUT /api/settings/notifications` did not normalize `push`.
   - `UserContext.setNotificationSettings` sent `sms` and `email` without sending `push`.
5. **Silent Backend Delivery Failures & No Retries:**
   - `sendWebPush()` had no retry on transient `429`/`5xx` errors and `notify()` dropped failure reasons instead of recording `push:failed:...` or `api_telemetry`.
6. **Incomplete Role Coverage & Deep-Linking:**
   - `src/app/index.tsx` only auto-registered Web Push on session restore for `client` (not `business` or `staff`).
   - All push payloads hardcoded `url: "/"` instead of routing to bookings, messages, or partner screens.
   - `public/sw.js` had no `pushsubscriptionchange` handler.
7. **Native Android/iOS Push Not Configured:**
   - No `expo-notifications` dependency or Firebase FCM `google-services.json` exists yet; native APK/IPA remote push requires a separate EAS native build setup.

---

## 3. Files Inspected

- `frontend/package.json`, `frontend/app.json`, `frontend/public/_headers`, `frontend/public/sw.js`
- `frontend/src/utils/webPush.ts`, `frontend/provider/src/utils/providerAlerts.ts`
- `frontend/src/store/UserContext.tsx`, `frontend/src/app/index.tsx`
- `frontend/src/screens/auth/SignInScreen.tsx`, `frontend/src/screens/profile/LogoutScreen.tsx`
- `frontend/provider/src/screens/profile/LogoutScreen.tsx`, `frontend/provider/src/screens/staff/StaffLogoutScreen.tsx`
- `frontend/src/components/WebInstallPrompt.tsx`
- `backend/src/index.js`, `backend/src/webpush.js`, `backend/src/security.js`, `backend/wrangler.toml`, `backend/test/webpush.test.mjs`

---

## 4. Files Modified

### Frontend (`/home/antigravity/TREND-Cop/frontend`)
- `public/sw.js`
- `src/utils/webPush.ts`
- `provider/src/utils/providerAlerts.ts`
- `src/store/UserContext.tsx`
- `src/app/index.tsx`
- `provider/src/screens/profile/LogoutScreen.tsx`
- `docs/TREND_PUSH_NOTIFICATION_REPAIR_REPORT.md` (this report)

### Backend (`/home/antigravity/TREND-Cop/backend`)
- `src/webpush.js`
- `src/index.js`
- `test/webpush.test.mjs`

*(Per repository preservation rules, no commits, pushes, or production deployments were executed without authorization.)*

---

## 5. Exact Fixes Implemented

1. **Frontend Registration, Rotation & Logout Cleanup:**
   - Added `ensureServiceWorkerRegistration()` in both `src/utils/webPush.ts` and `provider/src/utils/providerAlerts.ts`.
   - Added `applicationServerKey` byte comparison; mismatched subscriptions are unsubscribed and re-created automatically.
   - Added `403` account-switch handling: if an endpoint belongs to a previous user on the same browser, the client calls `sub.unsubscribe()`, generates a fresh `PushSubscription`, and retries `POST /api/push/subscribe`.
   - Added `unregisterCustomerWebPush()` and `unregisterWebPushSubscription(role)` and wired them into customer and business owner logout flows before clearing auth tokens.
   - Updated `src/app/index.tsx` to auto-register Web Push on persisted session restore for all 3 roles (`client`, `business`, `staff`) when permission is `granted`.
   - Updated `UserContext.setNotificationSettings` to persist `push` to `PUT /api/settings/notifications`.
2. **Service Worker (`public/sw.js`):**
   - Bumped cache to `trend-pwa-v7`, passed `tag`, `renotify`, `vibrate`, `timestamp`, and validated same-origin `url` in `push` and `notificationclick` handlers, and added `pushsubscriptionchange` notification to active clients.
3. **Backend Delivery, Retries, Preferences & Diagnostics:**
   - Added `sendWebPushDetailed()` in `backend/src/webpush.js` with subscription key validation and bounded retry (1 retry on transient `429`/`5xx`/network error; zero retries on permanent `4xx` or `404`/`410`).
   - Added `resolveNotificationUrl(type, role)` and shared `deliverUserWebPush()` in `backend/src/index.js`, wired into `notify()` and `notifyAdminMessage()`.
   - Enforced `s.push !== false` inside `notify()` and persisted `push` in `PUT /api/settings/notifications`.
   - Recorded Web Push delivery telemetry (`service = 'webpush'`) in `api_telemetry` without logging raw endpoints or tokens.
   - Added `GET /api/push/status` and rate-limited `POST /api/push/test` (authenticated, user-scoped) for live verification.

---

## 6. Database Changes

- No destructive migrations required. Existing `push_subscriptions`, `notifications`, `users.settings`, and `api_telemetry` tables in D1 (`trend-db`) already support all repaired functionality.

---

## 7. Provider Configuration Requirements

- **Web Push (Active Architecture):**
  - Cloudflare Worker secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (already bound on live Worker; verified `/api/push/vapid-key` returns `configured: true`).
  - Optional Worker var: `VAPID_SUBJECT` (defaults to `mailto:support@trend.org.ng`).
  - HTTPS origin (`https://trend.org.ng`) and Service Worker `/sw.js` served at root scope.
- **Native Android/iOS Push (Future Native Build Only):**
  - Requires installing `expo-notifications`, adding `google-services.json` (Android FCM v1) / APNs key to EAS (`projectId: 4120ee7b-5a5d-44f4-bdf3-922c6ee8c4a4`), and building a native binary via `eas build`.

---

## 8. Security Improvements

- Strict server-side ownership preserved on `POST /api/push/subscribe` (`403` on cross-user endpoint takeover) and `DELETE /api/push/subscribe` (`WHERE user_id=?`).
- SSRF endpoint host allowlist (`validatePushEndpoint`) remains enforced.
- `POST /api/push/test` is authenticated (`"any"`), rate-limited (`5 req/min/user`), and strictly scoped to `c.user.sub`.
- Telemetry logs only aggregate counts (`sent`, `gone`, `failed`, HTTP status) — never raw push endpoints, auth secrets, or JWTs.
- Same-origin path validation enforced in `public/sw.js` for `notificationclick` navigation.

---

## 9. Automated Test Results

| Check | Status | Evidence |
|---|---|---|
| Backend unit & security suite (`node --test test/*.test.mjs`) | **VERIFIED** | 14/14 tests passed (`1396ms`), including RFC 8291 encryption/decryption, VAPID JWT header, transient `503` retry, permanent `401` no-retry, `410` gone handling, and missing-key cleanup |
| Provider TypeScript (`cd provider && npx tsc --noEmit`) | **VERIFIED** | Exit code `0` (0 errors) |
| Root TypeScript on modified files (`npx tsc --noEmit`) | **VERIFIED** | 0 errors in all modified files |
| Frontend Jest/Vitest automated runner | **NOT APPLICABLE** | No frontend unit test runner is configured in `frontend/package.json` |

---

## 10. Build Results

| Target | Status | Notes |
|---|---|---|
| Backend Workers runtime compatibility | **VERIFIED** | Pure WebCrypto + Fetch (`src/webpush.js`), zero Node.js-only dependencies |
| Frontend Provider TypeScript check | **VERIFIED** | 0 errors |
| Production deploy (Cloudflare Workers / Pages) | **BLOCKED** | Not executed per Section 13 (requires explicit user authorization to commit, push, and deploy) |

---

## 11. Real-Device Verification Matrix

| Test | Status | Notes |
|---|---|---|
| First permission request (Android Chrome / iOS 16.4+ PWA) | **BLOCKED** | Requires deploying the local repairs and testing on a physical device |
| Permission granted & device registration | **BLOCKED** | Requires deploy + physical device; verify via `GET /api/push/status` (`subscriptionCount >= 1`) |
| Test push (`POST /api/push/test`) | **BLOCKED** | Requires deploying backend changes first, then calling `POST /api/push/test` while signed in |
| Background / closed-browser delivery | **BLOCKED** | Requires deploy + physical Android Chrome (or iOS Home Screen PWA) |
| Notification tapped → deep-link screen | **BLOCKED** | Requires deploy + physical device (`sw.js` navigates to `/home/bookings`, `/home/messages`, `/partner/appointments`, etc.) |
| Logout & login with another user on same browser | **BLOCKED** | Code repaired (`unregister*` + `403` rotation); requires deploy + physical device confirmation |
| Native Android APK / Expo FCM delivery | **NOT APPLICABLE** | App is currently a Web/PWA (`expo-notifications` and FCM native config not installed) |

---

## 12. Remaining External Dependencies

1. User authorization to commit & push frontend + backend PRs.
2. Redeploying Cloudflare Worker (`backend`) from `~/Trend/trend-backend-prod` (`NODE_OPTIONS="--dns-result-order=ipv4first" npx wrangler deploy --env=""`).
3. Cloudflare Pages auto-rebuild after merging the frontend PR.
4. Physical Android Chrome / iOS Home Screen PWA test using `GET /api/push/status` and `POST /api/push/test`.

---

## 13. Production Deployment Requirements

1. Commit & merge the backend changes (`src/webpush.js`, `src/index.js`, `test/webpush.test.mjs`) to `TREND-Cop/backend:main`.
2. Deploy backend Worker from laptop:
   ```bash
   cd ~/Trend/trend-backend-prod
   git pull origin main
   NODE_OPTIONS="--dns-result-order=ipv4first" npx wrangler deploy --env=""
   ```
3. Commit & merge the frontend changes (`public/sw.js`, `src/utils/webPush.ts`, `provider/src/utils/providerAlerts.ts`, `src/store/UserContext.tsx`, `src/app/index.tsx`, `provider/src/screens/profile/LogoutScreen.tsx`) to `TREND-Cop/frontend:trend_authentication-auth`.
4. After Pages rebuilds, sign in on a phone, grant notifications, close Chrome, and trigger `POST /api/push/test` or a booking/admin message to verify physical delivery.

---

## 14. Outstanding Blockers

- **Deployment & Physical Device Test:** Waiting for your go-ahead to commit/push these repairs so you can merge, redeploy the Worker, and confirm physical delivery on your phone.
- **Native APK/IPA Push (optional future phase):** If you later ship a Play Store / App Store native binary, `expo-notifications` + Firebase `google-services.json` (Android) + APNs key (iOS) will need to be added to EAS.
