# syntax=docker/dockerfile:1
# Non-root envsubst-templated Nginx API Gateway (UID 101, port 8080)

FROM nginxinc/nginx-unprivileged:1.27-alpine

ENV NGINX_PORT=8080 \
    NGINX_RESOLVER=127.0.0.11 \
    USER_SERVICE_HOST=user-service:8000 \
    PRODUCT_SERVICE_HOST=product-service:8000 \
    ORDER_SERVICE_HOST=order-service:8000 \
    PAYMENT_SERVICE_HOST=payment-service:8000 \
    NOTIFICATION_SERVICE_HOST=notification-service:8000

COPY --chown=101:101 backend/api-gateway/templates/default.conf.template /etc/nginx/templates/default.conf.template

USER 101:101

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- "http://127.0.0.1:${NGINX_PORT}/health/" >/dev/null 2>&1 || exit 1
