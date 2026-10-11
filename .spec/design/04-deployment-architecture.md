# Deployment Architecture

**Status:** Approved baseline; provider/domain pending  
**Target:** Một VPS Linux public, Docker Compose, không Kubernetes.

## Topology

```mermaid
flowchart TB
  User[Admin / Resident browser] -->|HTTPS| Caddy
  Payment[Payment provider webhook] -->|HTTPS| Caddy
  MeterSim[MQTT simulator / meter] -->|MQTTS| MQTT[Mosquitto]

  subgraph VPS[Linux VPS — Docker Compose]
    Caddy[Caddy reverse proxy + TLS]
    Web[Next.js web]
    API[NestJS API]
    Worker[NestJS worker]
    PG[(PostgreSQL)]
    Redis[(Redis)]
    MQTT
    Caddy --> Web
    Caddy --> API
    API --> PG
    API --> Redis
    Worker --> PG
    Worker --> Redis
    MQTT --> API
  end

  API -->|S3 API over TLS| R2[Cloudflare R2]
  Worker -->|S3 API over TLS| R2
  CI[GitHub Actions] -->|SSH deploy| VPS
```

## Compose Services

- `caddy`: only public HTTP/HTTPS entry point; redirects HTTP to HTTPS.
- `web`: Next.js application.
- `api`: NestJS REST/webhook endpoint.
- `worker`: NestJS/BullMQ consumer and scheduled jobs; no public port.
- `postgres`: persistent named volume; exposed only to the Compose network.
- `redis`: persistent configuration/queue volume as needed; not public.
- `mosquitto`: MQTTS endpoint for simulator/device; credentials and TLS required outside local development.

## VPS Baseline

- Recommended minimum: **2 vCPU, 4 GB RAM, 60 GB SSD**, Ubuntu LTS.
- Buy/configure a domain and point DNS to the VPS before receiving real provider webhooks.
- Open only ports 80/443 and MQTT TLS port if external simulator/device requires it. Never expose PostgreSQL or Redis publicly.
- Set Docker restart policies; health checks gate dependent services.

## CI/CD Flow

1. Pull request: lint, unit tests, integration tests and build.
2. Merge to `main`: build tagged Docker images and publish to GitHub Container Registry.
3. Deploy job connects by SSH, pulls the immutable image tags, runs database migration once, then `docker compose up -d`.
4. Run health check and preserve previous image tag for rollback.

## Backup and Recovery Baseline

- Daily encrypted PostgreSQL logical backup, retained off-VPS.
- Record R2 bucket lifecycle/versioning policy and verify object restore periodically.
- Store deployment configuration and non-secret Compose files in Git; keep runtime secrets only in GitHub/VPS secret stores.
- Single VPS is a graduation-project deployment, not highly available production infrastructure.
