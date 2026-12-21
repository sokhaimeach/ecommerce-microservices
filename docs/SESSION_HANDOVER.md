# Session Handover (`SESSION_HANDOVER.md`)

**Session Date:** `2026-12-21`  
**Session Type:** Completed `TASK-005` through `TASK-012` (`12 / 42` Tasks Complete; Milestone `M2` Complete, Milestone `M3` `3/4`)  
**Active Git Branch:** `development` (synchronized with `origin/development`; `main` untouched at `21d63ea`)

---

## 1. Latest Completed Task (`TASK-012`)

- **Task ID & Status:** `TASK-012` — `COMPLETED`
- **Branch:** `feat/TASK-012-user-auth-security-hardening` (commits `8bddbf4`, `2aa597e`, merged into `development` via `2554eb1`, then deleted locally and on `origin`)
- **Summary:**
  - Remediated Google OAuth raw-email takeover (`400`), enforced `email_verified`, `aud == GOOGLE_CLIENT_ID`, and explicit `redirect_uri` (removed legacy `localhost:3000` fallback).
  - Locked `is_staff`, `is_superuser`, and `is_active` strictly read-only on `PATCH /api/v1/users/me/`; locked `GET /api/v1/users/<id>/` to `IsStaffOrAdmin`.
  - Added refresh token rotation on `POST /api/v1/auth/refresh/`, added `POST /api/v1/auth/logout/` revoking access & refresh JTIs in Redis, and fixed DRF `authenticate_header()` so revoked tokens return HTTP `401`.
  - Enforced partial unique constraint `unique_default_address_per_user` on `CustomerAddress` (`0002_unique_default_address.py`).
  - Added OAuth CSRF `state` nonce validation in `apps/web` (`google-oauth-state.ts` + `google-oauth-state.spec.ts`, `login-page.ts`, `google-callback-page.ts`).
- **Verification:** `24/24` `user-service` pytest tests (including 12 in `test_auth_security.py`), `11/11` `py-common` pytest tests, clean `makemigrations --check`, and `apps/web` `lint`, `9/9` Vitest tests, and prod `build` passed.

---

## 2. Exact Next Recommended Task

- **`TASK-013` — `user-service` Password Change, Customer Directory & Staff User/Role Management APIs** (`Milestone M3`, branch `feat/TASK-013-user-roles-customer-directory` from `development`).
