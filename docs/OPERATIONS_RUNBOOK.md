# Operations Runbook (`OPERATIONS_RUNBOOK.md`)

**Platform:** CLOTHES Refined Atelier E-Commerce Platform (`ec-monorepo`)  
**Scope:** Docker Compose (Dev/Prod), Kubernetes Kustomize (`dev`/`staging`/`prod`), Prometheus & Grafana Monitoring, PostgreSQL 16 Backup/Restore, and Incident Triage.

---

## 1. Service & Port Topology

| Component | Internal Port | Database / Store | Celery Queue | Health Probes |
| :--- | :--- | :--- | :--- | :--- |
| `gateway` (Nginx) | `8080` (`:80` via Service) | Stateless | — | `/health/` |
| `user-service` | `8000` | `user_db`, Redis `db0` (JWT blocklist) | — | `/health/live/`, `/health/ready/`, `/metrics` |
| `product-service` | `8000` | `product_db`, Redis `db0` (Catalog cache) | `inventory` + Beat | `/health/live/`, `/health/ready/`, `/metrics` |
| `order-service` | `8000` | `order_db` | `orders` | `/health/live/`, `/health/ready/`, `/metrics` |
| `payment-service` | `8000` | `payment_db` | `payments` | `/health/live/`, `/health/ready/`, `/metrics` |
| `notification-service` | `8000` | `notification_db` | `notifications` | `/health/live/`, `/health/ready/`, `/metrics` |
| `web` (Storefront SPA) | `8080` | Stateless | — | `/health` |
| `admin` (Operations SPA) | `8080` | Stateless | — | `/health` |
| `postgres` | `5432` | 5 isolated logical DBs (`10Gi` PVC) | — | `pg_isready -U postgres` |
| `redis` | `6379` | AOF persistence (`2Gi` PVC) | Broker `db1`, Result `db2` | `redis-cli ping` |

---

## 2. Secret Generation & Rotation

**Never commit plaintext secrets to Git.**

1. Generate a local untracked Kubernetes Secret manifest:
   ```bash
   python scripts/generate_k8s_secrets.py --output infrastructure/kubernetes/secrets/services-secrets.yaml
   ```
2. Apply to the target namespace:
   ```bash
   kubectl -n ecommerce-prod apply -f infrastructure/kubernetes/secrets/services-secrets.yaml
   ```
3. In CI/CD, inject secrets via GitHub Encrypted Environment Secrets (`staging` and `production` environments).

---

## 3. Local Development & Production-Parity Docker Compose

```bash
# 1. Initialize local .env from template
cp infrastructure/docker/.env.example infrastructure/docker/.env

# 2. Local development overlay (hot-reload mounts + Mailpit UI on :8025)
docker compose -f infrastructure/docker/docker-compose.yml -f infrastructure/docker/docker-compose.dev.yml up -d --build

# 3. Production-parity overlay (Gunicorn, DEBUG=False, internal-only backends, containerized SPAs)
docker compose -f infrastructure/docker/docker-compose.yml -f infrastructure/docker/docker-compose.prod.yml up -d --build
```

Run live E2E verification suites once containers report `(healthy)`:
```bash
python scripts/verify_e2e_pipeline.py
python scripts/verify_security_hardening.py
python scripts/verify_admin_pipeline.py
python scripts/verify_delivery_pipeline.py
```

---

## 4. Kubernetes Kustomize Deployment & Rollback

### 4.1 Render & Validate Before Apply
```bash
kubectl kustomize infrastructure/kubernetes/overlays/staging
kubectl kustomize infrastructure/kubernetes/overlays/prod
kubectl kustomize infrastructure/monitoring
```

### 4.2 Deploy & Verify Rollout
```bash
# Apply workload overlay
kubectl apply -k infrastructure/kubernetes/overlays/prod

# Apply observability stack (Prometheus + Grafana)
kubectl apply -k infrastructure/monitoring

# Verify migration job and deployment rollouts
kubectl -n ecommerce-prod wait --for=condition=complete job/db-migrations --timeout=180s
kubectl -n ecommerce-prod rollout status deployment/gateway --timeout=180s
```

### 4.3 Rollback Procedure
```bash
# Roll back a specific deployment to its previous ReplicaSet
kubectl -n ecommerce-prod rollout undo deployment/<service-name>
kubectl -n ecommerce-prod rollout status deployment/<service-name> --timeout=180s
```

---

## 5. Observability (Prometheus & Grafana)

- **Prometheus (`prometheus:9090`):** Scrapes all 5 Django `/metrics` endpoints every `15s`. External `/metrics` access is blocked (`403`) at the Nginx Gateway.
- **Grafana (`grafana:3000`):** Auto-provisions the `Prometheus` datasource (`uid: ec-prometheus`) and loads the **CLOTHES E-Commerce Microservices Operations** dashboard (`HTTP Request Rate`, `5xx Error Rate`, `p95 Latency`, `PostgreSQL Query Latency p95`, and `Checkout/Reservation/Payment Throughput`).
- **Port-Forward Locally for Inspection:**
  ```bash
  kubectl -n ecommerce-prod port-forward svc/grafana 3000:3000
  kubectl -n ecommerce-prod port-forward svc/prometheus 9090:9090
  ```

---

## 6. PostgreSQL 16 Backup, Restore & DR Drill

- **Automated Daily Schedule:** `postgres-daily-backup` Kubernetes `CronJob` runs daily at `02:00 UTC` dumping all 5 logical databases (`user_db`, `product_db`, `order_db`, `payment_db`, `notification_db`) into `postgres-backups-pvc` (`10Gi`) with `SHA256SUMS` and 14-day retention pruning.
- **Manual Backup & Restore Drill:**
  ```bash
  # Take verified logical backup of all 5 databases
  PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD="$POSTGRES_MASTER_PASSWORD" \
    ./scripts/backup_postgres.sh ./backups/postgres

  # Verify SHA-256 checksums and restore all 5 databases cleanly
  PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD="$POSTGRES_MASTER_PASSWORD" \
    ./scripts/restore_postgres.sh ./backups/postgres/<YYYYMMDDTHHMMSSZ>
  ```

---

## 7. Incident Triage Playbooks

1. **Bakong KHQR Settlement Lag:**
   - Open Admin `/payments`, locate the pending payment intent, inspect the `PaymentTransaction` audit timeline, and trigger **Re-verify with Bakong**.
   - Check `celery-worker-payments` logs for `OutboxEvent` retry failures if `order-service` was temporarily unreachable.
2. **Stuck Stock Reservations:**
   - Confirm `celery-beat` and `celery-worker-inventory` pods are running (`kubectl -n ecommerce-prod get pods -l tier=worker`).
   - The 60-second `expire_stale_reservations` Beat task automatically releases overdue 15-minute `PENDING` reservations via `SELECT ... FOR UPDATE SKIP LOCKED`.
3. **Compromised Staff or Customer Account:**
   - In Admin `/users` (superuser required), uncheck **Account active** -> `user-service` disables the account and revokes active tokens via the Redis `jti` blocklist.
