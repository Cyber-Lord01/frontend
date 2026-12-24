# TREND — Production Remediation Stage 2 Report

**Date:** December 24, 2026  
**Branches:** `TREND-Cop/frontend` (`production-remediation`), `TREND-Cop/backend` (`production-remediation`)  
**Production Changes Made:** **NONE** (strictly local commits; zero deployments, zero live DB edits, zero secret rotations)

---

## Stage 2 Task-by-Task Summary

| Task | Scope | Status | Evidence / Key Metrics |
|---|---|---|---|
| **Task 1 — Provider Image Reliability** | Migrate ~208 raw `<Image>` usages in `provider/src/` to `SafeImage` | **FIXED** | Migrated **208 `<Image>` tags across 97 files** in `provider/src/` to `provider/src/components/SafeImage.tsx` (loading state, URI-change reset, `blob:` rejection, auto avatar/media fallback). `provider` `npx tsc --noEmit`: **0 errors**. Existing Cloudinary assets untouched. |
| **Task 2 — Token Security Investigation** | Audit every JWT storage site across Customer, Provider, Staff, Admin & plan safe migration | **PARTIALLY FIXED (Architecture Documented; Migration Blocked on Phase Zero)** | Complete storage inventory below. No partial `HttpOnly` migration was attempted (would break the drifted 141-route live backend). `expo-secure-store` verified compatible with Expo SDK 57 (`~57.x`). Confirmed `BOS_SAVED_LOGIN_KEY` stores `{ identifier, saveLogins }` only (no password). |
| **Task 3 — Booking Concurrency Testing** | Test exact-time, overlapping durations, different staff/businesses, concurrent bookings/reschedules, cancelled slot reuse | **FIXED** *(in Git source; merge pending Phase Zero)* | Discovered that exact-start unique index (`ux_b_active_slot`) alone does NOT block overlapping durations (`10:00–11:00` vs `10:30–11:00`). Upgraded `POST /api/bookings` and `POST /api/bookings/:id/reschedule` to single-statement atomic `WHERE NOT EXISTS (... start_time < ? AND end_time > ?)` overlap-guarded SQL. Verified in `backend/test/concurrency_and_staff_auth.test.mjs` (**11/11 PASS**). |
| **Task 4 — Staff Authentication Hardening** | Code expiry, one-time consumption, failed-attempt limits, regeneration, deactivation, session revocation | **FIXED** *(in Git source; merge pending Phase Zero)* | Reduced staff code TTL from 30 days to **24 hours** (`STAFF_CODE_TTL_HOURS`), added **atomic one-time consumption** on `POST /api/auth/staff-login`, added per-IP (`8/15m`) + per-code (`5/15m`) D1 rate limits, verified code regeneration invalidates prior code, and verified deactivation revokes active JWTs immediately (`401`). Verified in `concurrency_and_staff_auth.test.mjs`. |
| **Task 5 — Dependency Security** | Audit CVEs without `npm audit fix --force`, apply compatible upgrades only | **PARTIALLY FIXED** | Eliminated **100% of CRITICAL CVEs** across all 3 workspaces: `frontend` `28 (2C/15H/11M)` → **`12 (0C/6H/6M)`**, `provider` `23 (2C/10H/11M)` → **`11 (0C/5H/6M)`**, `admin` **`0`**. Pinned `"expo-router": "~57.0.12"` (fixing floating `"latest"` that Playwright caught breaking SDK 57). Removed unused `@supabase/supabase-js` & dead `src/lib/supabase.ts`. Remaining 6H/5H are breaking major upgrades (`react-native-svg@10.0.0`, `expo@52.0.49`, `expo-router@58.x`). |
| **Task 6 — Frontend E2E Testing (Playwright)** | Add Playwright suite covering Customer, Provider, and Admin journeys | **FIXED** *(Mocked Frontend E2E)* | Created `playwright.config.ts`, `e2e/customer.spec.ts`, `e2e/provider.spec.ts`, `e2e/admin.spec.ts`. Executed against real exported web bundle + Vite `admin/dist` with isolated network mocks: **6/6 PASS in 8.7s**. Clearly distinguished from staging backend integration tests (which remain **BLOCKED** on staging environment). |
| **Task 7 — Performance (25 MB JS / 76 MB Export)** | Profile bundle, test route splitting, remove dead deps, preserve mobile builds | **PARTIALLY FIXED** | Removed unused `@supabase/supabase-js` & dead `src/lib/supabase.ts`. Tested Expo Router `asyncRoutes: { web: true }` (split into 235 route chunks, `entry-*.js` dropped `25 MB → 1.1 MB`), **but Playwright E2E caught a runtime blank-screen regression on Expo 57 single-output**, so `asyncRoutes` was safely reverted. Profiling `__common-*.js` (`21.18 MB` raw / `5.28 MB` gzip) pinpointed the two exact root causes: **(1) `lucide-react-native` barrel imports bundling all 1,773 icons in Metro**, and **(2) 24 MB of bundled `.mp4` tutorial videos** in `provider/assets/videos/`. |

---

## Task 2 — Complete JWT Token Storage Inventory & Safe Migration Architecture

### Current Storage Locations
| App / Role | File & Line | Storage Mechanism | Key |
|---|---|---|---|
| **Customer (Web & Native)** | `src/api/trendApi.ts:10, 42-70` | Web: `window.localStorage` / Native: `AsyncStorage` (unencrypted) | `@trend_customer_auth_token` |
| **Business Owner (Web & Native)** | `provider/src/api/trendApi.ts:18, 77-138` | Web: `window.localStorage` / Native: `AsyncStorage` (unencrypted) | `@trend_provider_auth_token` |
| **Staff (Web & Native)** | `provider/src/api/trendApi.ts:19, 77-138` | Web: `window.localStorage` / Native: `AsyncStorage` (unencrypted) | `@trend_staff_auth_token` |
| **Admin Console (Web)** | `admin/src/api/adminApi.ts:5-6, 675-692` | `window.localStorage` | `trend_admin_jwt`, `trend_admin_user` |
| **Logout Guards (Web)** | `BusinessOwnerLoginScreen.tsx:254`, `StaffLoginCodeScreen.tsx:47` | `window.sessionStorage` (boolean flags only, no JWTs) | `trend_logged_out_business`, `trend_logged_out_staff` |
| **Saved Identifier (Provider)** | `BusinessOwnerLoginScreen.tsx:35`, `SignUpScreen.tsx:35` | `AsyncStorage` (`{ identifier, saveLogins }` only — no password) | `@trend_bos_saved_login_v1` |

### Safe Migration Architecture (To Execute Once 141-Route Backend Is Reconciled)
1. **Native Android / iOS (`expo-secure-store`):**
   - Compatible with Expo SDK 57 (`npx expo install expo-secure-store`).
   - Replace `AsyncStorage` calls inside `src/api/trendApi.ts` and `provider/src/api/trendApi.ts` on `Platform.OS !== 'web'` with `SecureStore.setItemAsync` / `getItemAsync` / `deleteItemAsync` (hardware-backed Android Keystore / iOS Keychain), with one-time migration read from `AsyncStorage` so existing logged-in users aren't logged out.
2. **Web & Admin Console (`HttpOnly` Cookies + CSRF):**
   - **Prerequisite:** Backend must be reconciled (Phase Zero) and served under a shared eTLD+1 (e.g., `api.trend.org.ng` alongside `trend.org.ng` and `admin.trend.org.ng`, instead of `*.workers.dev`) so `SameSite=Lax`/`Strict` cookies work reliably without third-party cookie blocking.
   - Backend sets `Set-Cookie: trend_session=<jwt>; HttpOnly; Secure; SameSite=Strict; Path=/` on login + issues a double-submit CSRF token header (`X-CSRF-Token`) on state-changing requests.
   - Frontend switches `fetch()` to `credentials: 'include'` and removes all `localStorage` JWT reads/writes.

---

## Task 7 — Performance Root-Cause Breakdown & Next Optimization Steps

- **Before Stage 2:** Single `entry-*.js` = **25 MB** raw; total web export = **76 MB** (`24 MB` `.mp4` videos + `25 MB` JS + compressed images/fonts).
- **Root Cause #1 (JS Size):** Metro does not tree-shake barrel imports (`import { Icon } from 'lucide-react-native'`), pulling all **1,773 icons** into the bundle (`21.18 MB` raw / `5.28 MB` gzip). Switching to direct subpath imports or a Babel transform (`babel-plugin-transform-imports` mapping `lucide-react-native` → `lucide-react-native/dist/esm/icons/<kebab>`) will cut the JS bundle by an estimated **60–70%** without breaking Android/iOS!
- **Root Cause #2 (Export Size):** `provider/src/constants/tutorialSteps.ts` and `staffTutorialSteps.ts` statically `require()` **20 `.mp4` tutorial videos (~24 MB)**. Uploading those 20 `.mp4` files to Cloudinary / Cloudflare R2 and loading them by HTTPS URL on demand removes **24 MB** from both web exports and mobile app binaries immediately.
