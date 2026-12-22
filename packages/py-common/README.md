# `@ec/py-common` (`ec-py-common`)

Shared Python technical infrastructure library for the 5 Clothes Apparel Co. (`ec-monorepo`) Django microservices.

## Design Rule

`py-common` contains **only** cross-service technical infrastructure. Service-specific domain logic (such as Bakong KHQR generation in `payment-service`, order state transitions in `order-service`, or user role rules in `user-service`) lives strictly inside its owning microservice.

## Modules

- `py_common.env`: Standardized environment resolution (`DJANGO_ENV`), non-overriding local `.env` loading (disabled in `production` and `test`), database config builder, and fail-fast production secret validation.
- `py_common.auth`: Unified HS256 JWT generation, `token_type` enforcement, Redis `jti` revocation blocklist, and `StatelessJWTAuthentication`.
- `py_common.permissions`: Unified RBAC (`IsStaffOrAdmin`, `IsCourierOrAdmin`, `IsSuperUser`) and constant-time internal S2S authentication (`IsInternalService`).
- `py_common.health`: Standardized `/health/live/` and `/health/ready/` (DB + Redis) probe views.
- `py_common.exceptions`: Uniform DRF error envelope (`{success: false, error: {code, message, details, request_id}}`).
- `py_common.middleware`: `X-Request-ID` propagation and structured JSON access logging.
- `py_common.http_client`: Timeout-bounded internal HTTP client injecting `X-Internal-Service-Key` and `X-Request-ID`.
- `py_common.responses`: Standardized DRF JSON response helpers (`api_success`, `api_error`).
