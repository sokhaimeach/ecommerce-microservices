# syntax=docker/dockerfile:1
# Multi-stage non-root production image for notification-service (build context: repo root)

FROM python:3.12-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /build

COPY packages/py-common /build/packages/py-common
COPY backend/services/notification-service/requirements.txt /build/requirements.txt

RUN pip install --no-cache-dir --upgrade pip wheel \
    && pip wheel --no-cache-dir --wheel-dir /wheels \
       /build/packages/py-common \
       -r /build/requirements.txt \
       "gunicorn>=23.0.0,<24.0.0" \
       "celery[redis]>=5.4.0,<6.0.0" \
       "django-prometheus>=2.3.1,<3.0.0"

FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN groupadd --gid 10001 appuser \
    && useradd --uid 10001 --gid 10001 --create-home --shell /sbin/nologin appuser

WORKDIR /app

COPY --from=builder /wheels /wheels
RUN pip install --no-cache-dir --no-index --find-links=/wheels /wheels/*.whl \
    && rm -rf /wheels

COPY --chown=10001:10001 backend/services/notification-service /app
RUN chown -R 10001:10001 /app

USER 10001:10001

# Fail-fast build-time check: ensure ec-py-common is installed and importable by non-root runtime user
RUN python -c "import py_common, py_common.env, py_common.celery, py_common.auth, py_common.permissions, py_common.middleware, py_common.http_client, py_common.exceptions"

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; exec('ok=False\nfor u in (\"http://127.0.0.1:8000/health/live/\",\"http://127.0.0.1:8000/health/\"):\n try:\n  r=urllib.request.urlopen(u,timeout=3)\n  if r.status<500:\n   ok=True\n   break\n except Exception:\n  pass\nraise SystemExit(0 if ok else 1)')"

CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3", "--threads", "2", "--timeout", "30", "--access-logfile", "-"]
