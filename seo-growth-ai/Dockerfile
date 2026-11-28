FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package*.json frontend/.npmrc ./
RUN npm ci --ignore-scripts
COPY frontend/ ./
ARG APP_BASE=/
RUN npm run build -- --base=$APP_BASE

FROM python:3.13-slim-bookworm AS runtime
RUN pip install --no-cache-dir uv==0.11.29 && apt-get update && apt-get install -y --no-install-recommends postgresql-client ca-certificates && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --uid 10001 seo
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --python /usr/local/bin/python3
COPY app/ app/
COPY scripts/ scripts/
COPY migrations/ migrations/
COPY alembic.ini ./
COPY --from=frontend /build/dist frontend/dist
RUN mkdir /app/.state && chown -R seo:seo /app/.state
USER seo
ENV OLLAMA_NO_CLOUD=1 LANGSMITH_TRACING=false LANGCHAIN_TRACING_V2=false OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1

FROM runtime AS hosted
CMD ["sh", "scripts/hosted-start.sh"]

FROM runtime AS desktop
USER root
RUN apt-get update && apt-get install -y --no-install-recommends chromium nodejs && rm -rf /var/lib/apt/lists/*
COPY --from=frontend /build/node_modules frontend/node_modules
USER seo
ENV SEO_CHROME_EXECUTABLE=/usr/bin/chromium
CMD ["/app/.venv/bin/uvicorn", "app.main:create_app", "--factory", "--host", "127.0.0.1", "--port", "8765", "--no-access-log"]
