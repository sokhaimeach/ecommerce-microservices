# DevOps, Infrastructure & CI/CD Architecture Specification

**Containerization:** Docker Multi-Stage Builds + Docker Compose (Dev & Prod overlays)  
**Orchestration:** Kubernetes + Kustomize (`base` + `overlays/{dev,staging,prod}`)  
**CI/CD & Registry:** GitHub Actions + GitHub Container Registry (`ghcr.io`)  
**Observability:** Structured JSON Logs + Prometheus + Grafana

---

## 1. Docker Architecture (Hardened Multi-Stage Images)

All 5 Django microservices, both Angular applications, and the Nginx API Gateway are packaged as immutable, non-root, multi-stage images with strict `.dockerignore` files excluding `.git`, `node_modules`, `.env*`, `*.sqlite3`, `__pycache__`, and test caches.

### 1.1 Django Microservice & Worker Image (`python:3.12-slim`)
Built from the repository root build context so `packages/py-common` is cleanly installed into every service without copy-pasting:
- **Stage 1 (`builder`):** Installs build prerequisites, builds wheels for `packages/py-common` and `<service>/requirements.txt` (including `gunicorn`, `celery[redis]`, `django-prometheus`).
- **Stage 2 (`runtime`):** Clean `python:3.12-slim` image, creates unprivileged `appuser` (`UID 10001`), installs pre-built wheels, copies service code, runs `collectstatic`, switches to `USER appuser`, exposes `:8000`, defines `HEALTHCHECK` against `/health/live/`, and runs:
  - **API container entrypoint:** `gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3 --threads 2 --timeout 30 --access-logfile -`
  - **Celery Worker container (same image, overridden `command`):** `celery -A config worker -Q <queue> -l info --concurrency=2`
  - **Celery Beat container:** `celery -A config beat -l info`

### 1.2 Angular Frontend Images (`apps/web/Dockerfile`, `apps/admin/Dockerfile`)
- **Stage 1 (`build`):** `node:22-alpine` + `corepack enable pnpm`, runs `turbo run build --filter=<app>` with target environment configuration.
- **Stage 2 (`serve`):** `nginxinc/nginx-unprivileged:alpine` (`UID 101`, non-root on `:8080`) with SPA fallback (`try_files $uri $uri/ /index.html`), Brotli/Gzip compression, immutable asset cache headers, and CSP headers.

### 1.3 API Gateway Image (`backend/api-gateway/Dockerfile`)
- Based on `nginx:1.27-alpine`, utilizing `envsubst` templates (`/etc/nginx/templates/default.conf.template`) so DNS resolver (`127.0.0.11` in Docker Compose vs `kube-dns.kube-system.svc.cluster.local` in Kubernetes) and upstream hostnames are parameterized cleanly without editing `nginx.conf`.

---

## 2. Docker Compose Local & Production-Like Topologies

We separate local developer productivity from production parity using Compose override files under `infrastructure/docker/`:

1. **`docker-compose.yml` (Base Shared Topology):**
   - `postgres` (`postgres:16-alpine`, `pgdata` volume, `01-init-databases.sh`, `pg_isready` healthcheck)
   - `redis` (`redis:7-alpine`, AOF persistence `redisdata` volume, `redis-cli ping` healthcheck)
   - `user-service`, `product-service`, `order-service`, `payment-service`, `notification-service` (all with `/health/ready/` healthchecks and `depends_on: condition: service_healthy`)
   - `celery-worker-inventory`, `celery-worker-orders`, `celery-worker-payments`, `celery-worker-notifications`, `celery-beat`
   - `gateway` (Nginx on `:80`, `depends_on` healthy upstream services)
2. **`docker-compose.dev.yml` (Local Development Overlay):**
   - Bind-mounts source directories for **all 5** microservices (fixing the missing mounts on `payment-service` and `notification-service`) plus `packages/py-common`.
   - Includes **`mailpit`** (`axllent/mailpit`, SMTP `:1025`, Web UI `:8025`) to inspect real transactional emails locally without external SMTP credentials.
   - Binds service debug ports exclusively to `127.0.0.1:8001..8005` while recommending all frontend calls traverse `http://127.0.0.1:80/api/v1`.
3. **`docker-compose.prod.yml` (Production-Parity Verification Overlay):**
   - Runs `gunicorn`, `DJANGO_DEBUG=False`, removes host port bindings `8001..8005` (internal `expose: ["8000"]` only so `/internal/*` cannot be reached outside the Docker network), and includes containerized `web` (`:4200`), `admin` (`:4201`), `prometheus`, and `grafana`.

---

## 3. Kubernetes Architecture (Kustomize Managed)

To avoid introducing external templating binaries unavailable on developer workstations while supporting multi-environment overlays (`dev`, `staging`, `prod`), Kubernetes manifests are structured with **native Kustomize** (`kubectl apply -k`):

```text
infrastructure/kubernetes/
├── base/
│   ├── kustomization.yaml
│   ├── namespace.yaml
│   ├── configmaps/           # services-config, gateway-nginx-template, postgres-init-script
│   ├── secrets/              # services-secrets.example.yaml (NEVER commit real secrets; injected via CI/SealedSecrets)
│   ├── statefulsets/         # postgres (with 10Gi PVC + init script), redis (with 2Gi PVC)
│   ├── jobs/                 # db-migrations-job (runs manage.py migrate across 5 services)
│   ├── deployments/          # gateway, web, admin, 5x api services, celery-workers, celery-beat
│   ├── services/             # ClusterIP services for all workloads
│   ├── networkpolicies/      # default-deny, allow-gateway-to-apis, allow-apis-to-postgres-redis, allow-internal-s2s
│   ├── hpa/                  # HorizontalPodAutoscalers for stateless API & gateway pods
│   └── ingress/              # TLS Ingress (storefront, admin, api hosts — NO destructive rewrite-target: /)
└── overlays/
    ├── dev/                  # Minikube / kind: 1 replica, local pull policy, NodePort / nip.io ingress
    ├── staging/              # 1-2 replicas, ghcr.io/sokhaimeach/*:<sha> tags, staging TLS hostnames
    └── prod/                 # 2+ replicas, HPA active, PodDisruptionBudgets, managed DB option, strict limits
```

### Key Remedies Over Current K8s Manifests
- **Stateful Persistence:** Replaces stateless `postgres` Deployment with a `StatefulSet` + `volumeClaimTemplates` (`10Gi`) + mounted `01-init-databases.sh`.
- **Working API Gateway & Ingress:** Mounts Nginx ConfigMap into `gateway` pod using K8s CoreDNS; removes broken `rewrite-target: /` annotation from `gateway-ingress.yaml` and routes `api.<domain>`, `shop.<domain>`, and `admin.<domain>` with TLS.
- **Health Probes:** Every Django API pod defines:
  - `startupProbe`: `GET /health/live/` (`failureThreshold: 30`, `periodSeconds: 2`)
  - `livenessProbe`: `GET /health/live/` (lightweight process check — prevents cascading restarts during brief DB blips)
  - `readinessProbe`: `GET /health/ready/` (verifies PostgreSQL `SELECT 1` + Redis `PING` before receiving Service traffic)
- **Zero-Trust NetworkPolicies:** `postgres:5432` and `redis:6379` accept connections only from backend API and Celery pods; `/internal/*` and `/metrics` are unreachable from outside the cluster.
- **Scaling Strategy:** `HorizontalPodAutoscaler` scales `product-service`, `order-service`, `user-service`, and `gateway` (`minReplicas: 2`, `maxReplicas: 6` in `prod`) at `70%` CPU utilization.

---

## 4. CI/CD Automation Strategy (GitHub Actions + GHCR)

### 4.1 Branch & Environment Model
Reconciles `contribution.md` with GitHub repository governance:
- `feat/*`, `fix/*`, `refactor/*`, `docs/*`, `chore/*` -> Pull Request into **`development`**.
- **`development`:** Continuous integration & automatic build/publish of `:dev-<sha>` images to `ghcr.io` (+ optional auto-deploy to `dev`/`staging`).
- **`main`:** Protected production release branch. Merges only from verified `development` PRs after all status checks pass; requires manual GitHub Environment approval before production deployment.

### 4.2 GitHub Actions Pipelines (`.github/workflows/`)
1. **`ci-backend.yml` (Backend Quality & Tests):**
   - Spins up real **`postgres:16-alpine`** (initialized with the 5 databases) and **`redis:7-alpine`** service containers.
   - Runs `ruff check` & `ruff format --check`, `makemigrations --check --dry-run`, and `pytest --cov` across `packages/py-common` and all 5 microservices (excluding the deprecated monolith).
2. **`ci-frontend.yml` (Frontend Quality, Tests & Builds):**
   - Installs `pnpm@10.30.0` via Corepack with dependency caching.
   - Runs `pnpm turbo run lint test build` across `packages/types`, `apps/web`, and `apps/admin` (executing Vitest unit suites and production Angular compilation budgets).
3. **`ci-infra.yml` (Infrastructure & Container Validation):**
   - Validates `docker compose config` (dev and prod overlays).
   - Validates all Kustomize overlays (`kubectl kustomize infrastructure/kubernetes/overlays/{dev,staging,prod}`) with `kubeconform`.
   - Builds multi-stage Docker images with GitHub Actions Buildx cache (`type=gha`) and scans images for HIGH/CRITICAL CVEs via Trivy.
4. **`cd-publish-deploy.yml` (Registry Push & Staged Deployment):**
   - On push to `development` or `main` (and `v*.*.*` tags): pushes immutable `ghcr.io/sokhaimeach/ec-<component>:<git-sha>` images to GitHub Container Registry.
   - Deploys `overlays/staging` automatically on `development`, and pauses on GitHub Environment `production` manual approval gate before rolling out `overlays/prod` with `kubectl rollout status` verification and automatic rollback notification on failure.

---

## 5. Secrets Management, Logging, Monitoring & Backups

- **Secrets Policy:** Delete plaintext secrets from `infrastructure/kubernetes/secrets/services-secrets.yaml` (replace with untracked template `services-secrets.example.yaml` and a local secret generator script `scripts/generate_k8s_secrets.sh`). CI/CD injects secrets from **GitHub Actions Encrypted Environment Secrets**.
- **Logging:** All Gunicorn, Django, Celery, and Nginx containers log structured JSON to `stdout`/`stderr` including `request_id`, `service`, `user_id`, `order_id`, and `latency_ms` for aggregation by Kubernetes log collectors (Loki / Cloud Logging).
- **Monitoring:** Each Django service mounts `django-prometheus` at `/metrics` (blocked externally in Nginx `location /metrics { return 403; }`). Prometheus scrapes all 5 services (`15s` interval) using a PVC-backed TSDB, and Grafana automatically loads provisioned ConfigMap datasources and dashboards (API Latency/Error Rate, Checkout/Payment Conversion, Stock Reservation Expirations, Celery Queue Depth).
