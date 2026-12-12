# Tweetbase

# Distributed Twitter/X Backend Architecture

A scalable, event-driven social media backend built with **TypeScript**, **Node.js (Express)**, polyglot persistence (**PostgreSQL via Neon DB** + **MongoDB**), **Redis** (Caching, BullMQ Async Workers, Pub/Sub), **Elasticsearch** full-text search, and end-to-end **OpenTelemetry** tracing + **Pino** structured logging.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Database & Storage Strategy](#database--storage-strategy)
- [Project Structure](#project-structure)
- [Core API Endpoints](#core-api-endpoints)
- [Asynchronous Workflows & Pub/Sub](#asynchronous-workflows--pubsub)
- [Observability (Tracing & Logging)](#observability-tracing--logging)
- [Local Development Setup](#local-development-setup)
- [Testing (Smoke & Stress)](#testing-smoke--stress)
- [CI/CD Pipeline](#cicd-pipeline)

---

## System Architecture

```text
                        [ Client (Web / Mobile / Postman) ]
                                         │
                                  HTTP / WebSocket
                                         ▼
                        ┌─────────────────────────────────┐
                        │     Express API Server (TS)     │
                        │  • Helmet / CORS / RateLimiter  │
                        │  • JWT Auth + RBAC Middleware   │
                        │  • Zod Request Validation       │
                        │  • Swagger UI (/api-docs)       │
                        └───────┬────────┬────────┬───────┘
                                │        │        │
            ┌───────────────────┘        │        └───────────────────┐
            ▼                            ▼                            ▼
  ┌───────────────────┐        ┌───────────────────┐        ┌───────────────────┐
  │   Neon DB (PG)    │        │      MongoDB      │        │   Elasticsearch   │
  │  • Users & Auth   │        │  • Tweets         │        │  • Full-Text      │
  │  • Follow Graph   │        │  • Media Metadata │        │    Tweet & Bio    │
  │  • Likes          │        │  • Notifications  │        │    Search Index   │
  └───────────────────┘        └─────────┬─────────┘        └─────────▲─────────┘
                                         │                            │
                                  Enqueue Async Jobs                  │
                                         ▼                            │
                        ┌─────────────────────────────────┐           │
                        │         Redis Instance          │           │
                        │  1. BullMQ Queues               │           │
                        │     ├─ Media Worker ────────────┼───────────┘
                        │     ├─ Fan-out Worker           │ (Indexes new tweets)
                        │     └─ Search Sync Worker ──────┘
                        │  2. Timeline Cache (Sorted Sets)│
                        │  3. Pub/Sub (Live Notifications)│
                        └─────────────────────────────────┘
```

### Layered Code Pattern

Every module enforces a strict unidirectional flow:

```text
Routes ──► Controller ──► Service ──► Repository ──► Database / Queue
```

- **Routes:** URL mapping, Swagger JSDoc specs, rate limiting, auth, and Zod validation middlewares.
- **Controller:** Parses HTTP requests (`body`, `params`, `query`), invokes services, and returns standardized JSON responses.
- **Service:** Core business logic, cross-repository orchestration, and asynchronous job dispatching.
- **Repository:** Pure data-access layer isolated from HTTP objects (`req`/`res`).

---

## Tech Stack

| Category                    | Technology                                                       |
| :-------------------------- | :--------------------------------------------------------------- |
| **Runtime & Language**      | Node.js, TypeScript (`strict: true`), `tsx`                      |
| **Framework & Docs**        | Express.js, Swagger (`swagger-jsdoc`, `swagger-ui-express`), Zod |
| **Structured DB**           | PostgreSQL (Neon Serverless DB) + Prisma / Drizzle ORM           |
| **Unstructured DB**         | MongoDB + Mongoose                                               |
| **Cache, Queues & Pub/Sub** | Redis (`ioredis`, `bullmq`)                                      |
| **Search Engine**           | Elasticsearch (`@elastic/elasticsearch`)                         |
| **Observability**           | OpenTelemetry SDK, Jaeger (OTLP), Pino Structured Logger         |
| **Testing & Quality**       | Vitest + Supertest (Smoke), k6 (Stress/Load), Prettier, ESLint   |
| **DevOps & CI/CD**          | Docker, Docker Compose, GitHub Actions                           |

---

## Database & Storage Strategy

| Data Domain                            | Store                    | Rationale                                                                                                                         |
| :------------------------------------- | :----------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| **Users, Auth, Follow Graph, Likes**   | **PostgreSQL (Neon DB)** | Relational integrity, foreign keys, and ACID guarantees for social graph edges and unique constraints (`userId + tweetId` likes). |
| **Tweets, Replies, Media Metadata**    | **MongoDB**              | High write throughput and flexible schema for polymorphic tweet attachments (images, video processing states, polls).             |
| **Home Timelines, Sessions, Counters** | **Redis**                | Sub-millisecond reads using Sorted Sets (`ZADD feed:<userId>`) for pre-computed timelines and TTL-backed refresh tokens.          |
| **Tweet Content & Hashtag Search**     | **Elasticsearch**        | Inverted index with fuzzy matching, relevance scoring, and fast `#hashtag` aggregations.                                          |

---

## Project Structure

```text
twitter-backend/
├── .github/
│   └── workflows/
│       └── ci-cd.yml               # Lint, Typecheck, Smoke Tests, Docker Build & Push
├── src/
│   ├── config/
│   │   ├── env.ts                  # Zod-validated environment configuration
│   │   ├── postgres.ts             # Neon DB client initialization
│   │   ├── mongo.ts                # Mongoose connection & retry logic
│   │   ├── redis.ts                # ioredis clients (Cache, Queue, Pub/Sub)
│   │   ├── elastic.ts              # Elasticsearch client & index mappings
│   │   └── swagger.ts              # OpenAPI 3.0 configuration
│   ├── observability/
│   │   ├── tracing.ts              # OpenTelemetry SDK setup (preloaded before app)
│   │   └── logger.ts               # Pino logger with automatic traceId/spanId mixin
│   ├── middlewares/
│   │   ├── auth.middleware.ts      # JWT verification & user context attachment
│   │   ├── validate.middleware.ts  # Generic Zod schema validator
│   │   ├── rateLimit.middleware.ts # Redis-backed sliding window rate limiter
│   │   └── error.middleware.ts     # Centralized error formatter & HTTP status mapper
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── auth.repo.ts
│   │   │   └── auth.schema.ts
│   │   ├── users/
│   │   │   ├── user.routes.ts
│   │   │   ├── user.controller.ts
│   │   │   ├── user.service.ts
│   │   │   └── user.repo.ts
│   │   ├── tweets/
│   │   │   ├── tweet.routes.ts
│   │   │   ├── tweet.controller.ts
│   │   │   ├── tweet.service.ts
│   │   │   ├── tweet.repo.ts
│   │   │   └── tweet.model.ts
│   │   └── search/
│   │       ├── search.routes.ts
│   │       ├── search.controller.ts
│   │       └── search.service.ts
│   ├── jobs/
│   │   ├── queues.ts               # BullMQ queue definitions
│   │   ├── pubsub.ts               # Redis Pub/Sub publisher & subscriber handlers
│   │   └── workers/
│   │       ├── media.worker.ts     # Async image compression & storage upload
│   │       ├── fanout.worker.ts    # Timeline fan-out to followers' Redis feeds
│   │       └── search.worker.ts    # Syncing tweets to Elasticsearch
│   ├── app.ts                      # Express middleware pipeline & route mounting
│   └── server.ts                   # HTTP server boot & graceful shutdown hooks
├── tests/
│   ├── smoke/
│   │   └── api.smoke.test.ts       # Supertest end-to-end health & critical path checks
│   └── stress/
│       └── load-test.js            # k6 load simulation script
├── Dockerfile                      # Multi-stage production container build
├── docker-compose.yml              # Local Redis, MongoDB, Elasticsearch & Jaeger
├── .prettierrc
├── tsconfig.json
└── package.json
```

---

## Core API Endpoints

Interactive documentation is available at `/api-docs` when the server is running.

### Authentication & Users

| Method | Endpoint                   | Auth   | Description                                       |
| :----- | :------------------------- | :----- | :------------------------------------------------ |
| `POST` | `/api/v1/auth/register`    | Public | Register a new user in Neon DB                    |
| `POST` | `/api/v1/auth/login`       | Public | Authenticate & issue Access + Refresh JWTs        |
| `POST` | `/api/v1/auth/refresh`     | Public | Rotate refresh token stored in Redis              |
| `POST` | `/api/v1/auth/logout`      | Bearer | Revoke active refresh token in Redis              |
| `GET`  | `/api/v1/users/:username`  | Bearer | Get user profile, follower & following counts     |
| `POST` | `/api/v1/users/:id/follow` | Bearer | Follow/Unfollow user & publish notification event |

### Tweets & Timeline

| Method   | Endpoint                  | Auth   | Description                                         |
| :------- | :------------------------ | :----- | :-------------------------------------------------- |
| `POST`   | `/api/v1/tweets`          | Bearer | Create tweet (supports `multipart/form-data` media) |
| `GET`    | `/api/v1/tweets/feed`     | Bearer | Fetch paginated home timeline from Redis cache      |
| `GET`    | `/api/v1/tweets/:id`      | Bearer | Get single tweet with reply thread                  |
| `DELETE` | `/api/v1/tweets/:id`      | Bearer | Delete tweet from MongoDB & Elasticsearch index     |
| `POST`   | `/api/v1/tweets/:id/like` | Bearer | Toggle like in Neon DB & update Redis counter       |

### Search & System

| Method | Endpoint                       | Auth   | Description                                                            |
| :----- | :----------------------------- | :----- | :--------------------------------------------------------------------- |
| `GET`  | `/api/v1/search`               | Bearer | Full-text & `#hashtag` query via Elasticsearch (`?q=keyword&tag=node`) |
| `GET`  | `/api/v1/notifications/stream` | Bearer | Server-Sent Events (SSE) stream backed by Redis Pub/Sub                |
| `GET`  | `/api/v1/health`               | Public | Deep connectivity check across Postgres, Mongo, Redis & Elastic        |

---

## Asynchronous Workflows & Pub/Sub

### 1. Async Media Upload Pipeline (`mediaQueue`)

- **Request:** `POST /api/v1/tweets` accepts an image upload, stores the raw file temporarily, creates the MongoDB document with `status: "PROCESSING"`, and responds immediately (`201 Created`).
- **Worker:** `media.worker.ts` consumes the job, compresses/resizes the image (`sharp`), uploads it to object storage, updates MongoDB `mediaUrls`, and sets `status: "PUBLISHED"`.

### 2. Hybrid Timeline Fan-Out (`fanoutQueue`)

- **Write Fan-Out:** When a tweet is published, `fanout.worker.ts` fetches follower IDs from Neon DB and pushes the `tweetId` into each follower's Redis sorted set (`ZADD feed:<followerId> <timestamp> <tweetId>`).
- **Read Hydration:** `GET /api/v1/tweets/feed` reads the top `N` IDs from Redis and hydrates full tweet objects from MongoDB in a single `$in` query.

### 3. Real-Time Notifications (`Redis Pub/Sub`)

- Actions like **Likes**, **Replies**, and **New Follows** publish JSON payloads to `notifications:user:<targetUserId>`.
- Dedicated Redis subscriber connections forward events in real time to connected clients via Server-Sent Events (SSE) or WebSockets.

---

## Observability (Tracing & Logging)

1. **Distributed Tracing (OpenTelemetry):**
   - `src/observability/tracing.ts` is preloaded via `--import` before any application modules load, automatically instrumenting Express, PostgreSQL, Mongoose, `ioredis`, and Elasticsearch.
   - Trace context (`traceparent`) is injected into BullMQ job payloads so background workers continue the exact same trace initiated by the HTTP request.
2. **Correlated Structured Logging (Pino):**
   - Every log line automatically extracts `traceId` and `spanId` from `@opentelemetry/api`, allowing instant correlation between JSON logs and Jaeger trace waterfalls.

---

## Local Development Setup

### Prerequisites

- Node.js `v20+`
- Docker & Docker Compose
- A [Neon DB](https://neon.tech) PostgreSQL connection string

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/AbhinavKumar-Jha/Tweetbase.git
cd Tweetbase

npm init -y
npm install express dotenv zod cors helmet
npm install -D typescript @types/node @types/express @types/cors tsx prettier
npx tsc --init
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

```env
NODE_ENV=development
PORT=5000

# Databases
NEON_DATABASE_URL=postgresql://<user>:<password>@<neon-host>/<dbname>?sslmode=require
MONGO_URI=mongodb://localhost:27017/twitter
REDIS_URL=redis://localhost:6379
ELASTIC_URL=http://localhost:9200

# Security
JWT_ACCESS_SECRET=replace_with_32_char_random_secret
JWT_REFRESH_SECRET=replace_with_another_32_char_secret

# Observability
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318/v1/traces
SERVICE_NAME=twitter-backend
```

### 3. Start Infrastructure Services

Spin up MongoDB, Redis, Elasticsearch, and Jaeger locally:

```bash
docker compose up -d
```

- **Jaeger UI:** `http://localhost:16686`
- **Elasticsearch:** `http://localhost:9200`

### 4. Run Database Migrations & Start Server

```bash
# Run Prisma/Drizzle migrations on Neon DB
npm run db:migrate

# Start API server with OpenTelemetry preloaded
npm run dev

# Start background workers (in a separate terminal)
npm run worker:dev
```

Open **`http://localhost:5000/api-docs`** to explore the Swagger API documentation.

---

## Testing (Smoke & Stress)

### Smoke Tests (Vitest + Supertest)

Verifies database connectivity, authentication flow, tweet creation, and search indexing against live/containerized dependencies:

```bash
npm run test:smoke
```

### Stress & Load Tests (k6)

Simulates concurrent virtual users reading cached timelines and querying Elasticsearch:

```bash
k6 run tests/stress/load-test.js
```

---

## CI/CD Pipeline

Every push and pull request triggers `.github/workflows/ci-cd.yml`:

1. **Code Quality:** Runs `npm run format:check` (Prettier) and `npm run typecheck` (`tsc --noEmit`).
2. **Integration & Smoke Suite:** Spins up ephemeral Redis, MongoDB, and Elasticsearch service containers in GitHub Actions and runs `npm run test:smoke`.
3. **Container Build & Push:** On merge to `main`, builds the multi-stage production Docker image and pushes it to GitHub Container Registry (GHCR).
