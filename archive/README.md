# Archived Legacy Applications

This directory preserves retired components for historical reference without keeping them in active build, test, or deployment paths.

## `archive/ecommerce-django-backend/`

- **Status:** Archived (read-only historical reference)
- **Archived In:** `TASK-006` (`2026-12-21`) via `git mv backend/ecommerce-django-backend archive/ecommerce-django-backend`
- **History Preservation:** Full file-level Git history is preserved and inspectable with:
  ```bash
  git log --follow archive/ecommerce-django-backend/manage.py
  ```
- **Active Replacement:** All active backend development takes place in the five independent Django microservices under `backend/services/`:
  - `backend/services/user-service`
  - `backend/services/product-service`
  - `backend/services/order-service`
  - `backend/services/payment-service`
  - `backend/services/notification-service`

Do not add new features or CI jobs targeting `archive/ecommerce-django-backend/`.
