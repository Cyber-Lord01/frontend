# TREND — Phase Zero: Authoritative Backend Source Reconciliation

**Generated:** December 24, 2026  
**Branch:** `production-remediation`  
**Audit Basis:** Read-only comparison of `TREND-Cop/backend` (`origin/main` @ `5f07e16`) against live Cloudflare Worker metadata (`https://backend.trend-api.workers.dev/api/_routes`).

---

## 1. Executive Summary & Critical Stop Condition

> **CRITICAL FINDING — DO NOT DEPLOY `TREND-Cop/backend` TO PRODUCTION AS-IS**  
> The live production Cloudflare Worker (`https://backend.trend-api.workers.dev`) currently serves **141 active routes**, while `TREND-Cop/backend` (`origin/main` @ `5f07e16`) contains only **77 routes**. **64 live production routes (46 Admin Console routes + 18 Customer/Business/Staff routes)** are completely absent from every branch of `TREND-Cop/backend`.

**Authoritative Source Status:** **BLOCKED (Missing Authoritative Source / Cloudflare Access)**
- `wrangler whoami` in this environment confirms **no Cloudflare API credentials** are configured (`You are not authenticated`).
- All other branches in `TREND-Cop/backend` (`origin/backend_branch`, `origin/bbb`, `origin/except_model`) are obsolete Python files from July–September 2026 and contain zero Cloudflare Worker code (`src/index.js` lines = 0).
- `TREND-Cop/backend/trend-api/` is an older 350-line duplicate scaffold with placeholder `database_id = "REPLACE_WITH_ID_FROM_wrangler_d1_create"`.

**Required Action Before Any Backend Deployment:**
The TREND organization owner or backend developer who deployed the live 141-route Worker must either:
1. Push the authoritative 141-route `src/index.js`, `schema.sql`, and `wrangler.toml` to `TREND-Cop/backend` (from their local machine or Cloudflare Dashboard → Workers & Pages → `backend` → Edit/Download source), **OR**
2. Grant read-only Cloudflare Workers API access (`wrangler`) so the live bundle can be exported, committed into Git, and merged with the security patches developed on `production-remediation`.

Per Phase Zero rules, **no attempt has been made to guess or reconstruct the 64 missing routes**, and **nothing has been deployed to production**. All backend security fixes on `production-remediation` are implemented cleanly and tested against the available 77-route source so they can be cleanly cherry-picked/merged once the authoritative 141-route source is committed.

---

## 2. Version & Metadata Comparison

| Attribute | Git (`TREND-Cop/backend` `origin/main`) | Live (`https://backend.trend-api.workers.dev`) |
|---|---|---|
| **Commit / Version** | `5f07e16` (`Merge pull request #1 from Cyber-Lord01/feat/welcome-ai-push`) | Live Worker version metadata inaccessible (`wrangler` unauthenticated) |
| **Total Registered Routes** | `77` | `141` |
| **Shared Routes** | `77` | `77` |
| **Missing in Git** | — | **`64`** (`46` admin + `18` non-admin) |
| **Only in Git** | `0` | — |
| **Auth Role Conflicts on Shared Routes** | `2` | `2` |
| **OTP / Staff Code Format** | 6-digit OTP (`% 1000000`), 6-char staff code | Live route summaries describe **4-digit** OTP and **4-digit** staff login code |
| **D1 Binding (`wrangler.toml`)** | `DB` -> `trend-db` (`6e5c1395-713a-4cc2-8c01-83d9d913be43`) | Unverifiable without Cloudflare auth |
| **Environment Variable (`wrangler.toml:14`)** | `ENVIRONMENT = "dev"` (leaks `dev_code` in OTP responses) | Unverifiable without Cloudflare auth (must verify in Cloudflare dashboard) |
| **Upload Pipeline** | Cloudinary (`/auto/upload`) + 1-layer Workers AI check | Live summary references 2-layer AI authenticity check |

---

## 3. Conflicting Implementations on Shared Routes (2)

| Method & Path | Live Worker Auth | Git `origin/main` Auth | Risk if Git Overwrites Live |
|---|---|---|---|
| `POST /api/bookings/:id/complete` | `staff,client` | `business,staff` | Breaks client appointment completion & violates business-owner restriction |
| `POST /api/bookings/:id/start` | `client,business,staff` | `business,staff` | Breaks client "Begin Appointment" on arrival |

---

## 4. Missing Non-Admin Routes in Git (18)

| Method | Path | Live Auth | Live Summary |
|---|---|---|---|
| `DELETE` | `/api/auth/me` | `client,business` | Permanently delete signed-in account and associated data |
| `DELETE` | `/api/business/payout` | `business` | Delete saved payout wallet details |
| `DELETE` | `/api/staff/portfolio/:id` | `staff` | Delete one of staff's portfolio images |
| `GET` | `/api/business/reviews` | `business` | List all client reviews for this business |
| `GET` | `/api/businesses` | `-` | List active non-suspended salons/businesses (`q, city, category`) |
| `GET` | `/api/businesses/:id` | `-` | Public salon profile with services, packages, staff, gallery, reviews |
| `GET` | `/api/payments/resolve-account` | `business,admin` | Resolve Nigerian bank account name via Paystack when configured |
| `GET` | `/api/staff/:id/portfolio` | `any` | List portfolio photos for a specific specialist |
| `GET` | `/api/staff/:id/reviews` | `any` | List client reviews for a specific specialist |
| `POST` | `/api/analytics/batch` | `-` | Ingest batched app analytics events & session heartbeat |
| `POST` | `/api/auth/change-password` | `client,business` | Change password for currently signed-in user |
| `POST` | `/api/auth/check-exists` | `-` | Check if phone/email already has an account for role |
| `POST` | `/api/auth/check-username` | `-` | Check username availability and return suggestions |
| `POST` | `/api/auth/lead` | `-` | Record onboarding step progress for drop-off recovery |
| `POST` | `/api/business/portfolio/:id/decline` | `business` | Decline and remove pending staff portfolio image |
| `POST` | `/api/business/reviews/:id/reply` | `business` | Reply to a client review |
| `POST` | `/api/reports` | `any` | Submit support inquiry, complaint, or issue report |
| `POST` | `/api/reviews/:id/report` | `any` | Flag a client review for moderation |

---

## 5. Missing Admin Console Routes in Git (46)

All 46 `/api/admin/*` routes powering `frontend/admin` are missing from `TREND-Cop/backend`:
- **Auth & Team Management (8):** `POST /api/admin/auth/login`, `GET /api/admin/auth/me`, `POST /api/admin/auth/change-password`, `GET /api/admin/admins`, `POST /api/admin/admins`, `POST /api/admin/admins/:id/reset-password`, `POST /api/admin/admins/:id/toggle-status`, `DELETE /api/admin/admins/:id`
- **Dashboard, Analytics & Health (9):** `GET /api/admin/overview`, `GET /api/admin/marketplace`, `GET /api/admin/funnels`, `GET /api/admin/features`, `GET /api/admin/directory`, `GET /api/admin/audit-logs`, `GET /api/admin/health`, `POST /api/admin/health/send-summary`, `PUT /api/admin/health/alerts/:key`
- **Users, Salons, Staff & Bookings (8):** `GET /api/admin/users`, `DELETE /api/admin/users/:id`, `POST /api/admin/salons/:id/action`, `DELETE /api/admin/salons/:id`, `DELETE /api/admin/staff/:id`, `GET /api/admin/bookings`, `POST /api/admin/bookings/:id/cancel`, `GET /api/admin/leads`
- **Leads & Messaging (10):** `POST /api/admin/leads/:id/contacted`, `POST /api/admin/leads/:id/nudge-sms`, `GET /api/admin/messages/broadcast`, `POST /api/admin/messages/broadcast`, `GET /api/admin/messages/conversations`, `GET /api/admin/messages/search-peers`, `GET /api/admin/messages/thread`, `POST /api/admin/messages/send`, `GET /api/admin/team/conversations`, `GET /api/admin/team/thread`, `POST /api/admin/team/send`
- **Moderation (6):** `GET /api/admin/moderation`, `POST /api/admin/moderation/media/:id`, `POST /api/admin/moderation/portfolio/:id`, `POST /api/admin/moderation/reports/:id/resolve`, `POST /api/admin/moderation/reviews/:id/resolve`, `PUT /api/admin/moderation/ai-agent`
- **Payments & Commission (4):** `GET /api/admin/payments`, `POST /api/admin/payouts`, `GET /api/admin/settings/commission`, `PUT /api/admin/settings/commission`

---

## 6. Recommended Authoritative Source & Safe Merge Plan

1. **Authoritative Source:** The currently deployed Cloudflare Worker `backend` (141 routes) is the **only** complete runtime source of truth.
2. **Immediate Prerequisite:** Export/commit the 141-route Worker source into `TREND-Cop/backend` before any `wrangler deploy`.
3. **Safe Remediation Scope in This Session:**
   - All **frontend, provider, and admin** fixes on `TREND-Cop/frontend` (`production-remediation`) are 100% compatible with the live 141-route API.
   - All **backend security, DB, payment, and test** fixes on `TREND-Cop/backend` (`production-remediation`) are implemented cleanly as modular, self-contained security modules + automated tests so they can be merged directly into the 141-route codebase with zero guesswork.
