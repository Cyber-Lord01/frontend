# TREND — Database Integrity Remediation Report

**Date:** December 24, 2026  
**Branch:** `production-remediation`  
**Schema File:** `TREND-Cop/backend/schema.sql`

---

## 1. Remediations Implemented

| Issue | Fix Implemented | Evidence / Verification | Status |
|---|---|---|---|
| **Missing Foreign Keys** | Enabled `PRAGMA foreign_keys = ON` and added `REFERENCES` constraints across `businesses`, `services`, `addons`, `staff`, `portfolio`, `bookings`, `reviews`, `wishlist`, `payments`, and `payouts` in `schema.sql` | Executed full `schema.sql` cleanly in `node:sqlite` (`test/security.test.mjs`) | **FIXED** *(for new/migrated DBs — check prod for orphans before enabling on live D1)* |
| **Concurrent Double-Booking Race** | Added partial unique index `ux_b_active_slot ON bookings(staff_id, date, start_time) WHERE status IN ('pending','upcoming','awaiting_arrival','in_progress')` + unique-violation `409` handling in `POST /api/bookings` and `/reschedule` | `test/security.test.mjs` #7: second booking on same staff/date/start returns `409` | **FIXED** *(in Git source)* |
| **OTP Concurrent Replay Race** | Replaced non-atomic `SELECT` + `UPDATE` with conditional `UPDATE otps SET used=1 WHERE id=? AND used=0` checking `meta.changes === 1` | `test/security.test.mjs` #2: second use of OTP returns `401` | **FIXED** *(in Git source)* |
| **Unsafe Service Hard Deletion** | Changed `DELETE /api/business/services/:id` to soft-delete (`UPDATE services SET active=0`) and switched `bookings` joins to `LEFT JOIN services` | `test/security.test.mjs` #7: deleting a booked service preserves the booking in `GET /api/bookings` | **FIXED** *(in Git source)* |
| **Duplicate Confirmed Payments** | Added `ux_payments_booking_confirmed` partial unique index + pre-insert duplicate guard | `test/security.test.mjs` #7: duplicate cash payment returns `409` | **FIXED** *(in Git source)* |
| **Missing Indexes & Pagination** | Added 12 indexes (`ix_otps_lookup`, `ix_services_biz_active`, `ix_addons_service`, `ix_staff_biz_active`, `ix_portfolio_staff`, `ix_reviews_service`, `ix_reviews_staff`, `ix_messages_pair`, `ix_messages_unread`, `ix_notifications_user`, `ix_payments_biz_status`, `ix_payments_payer`, `ix_payments_booking`, `ix_audit_created`) + `limit`/`offset` pagination (`clampPage`) on list endpoints | Executed cleanly in `node:sqlite` | **FIXED** *(in Git source)* |
| **Staging / Production DB Separation** | Added `[env.staging]` and `[env.dev]` blocks to `backend/wrangler.toml` | Reviewed `backend/wrangler.toml` | **PARTIALLY FIXED** *(requires authorized `wrangler d1 create trend-db-staging`)* |

---

## 2. Backup, Restoration & Pre-Migration Procedure (Requires Authorized Cloudflare Access)

**Backup Readiness Status:** **UNVERIFIED** (Cloudflare credentials are not available in this VM, so an isolated D1 restore test cannot be executed here).

Before applying any schema migration to production D1 (`trend-db`):
1. **Export snapshot:** `npx wrangler d1 export trend-db --remote --output=trend-db-backup-$(date +%F).sql`
2. **Test isolated restore:** Create an isolated DB (`wrangler d1 create trend-db-restore-test`), import the snapshot (`wrangler d1 execute trend-db-restore-test --remote --file=trend-db-backup-*.sql`), and verify row counts match production.
3. **Check for orphaned rows** before enabling `FOREIGN KEY` constraints on existing production tables.
4. **Verify Cloudflare D1 Time Travel** bookmark availability (`wrangler d1 time-travel info trend-db`) for 30-day point-in-time recovery.
