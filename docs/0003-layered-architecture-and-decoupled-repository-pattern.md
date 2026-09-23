# 3. Layered Architecture & Decoupled Repository Pattern

Date: 2026-09-23

## Status
Accepted

## Context
CacauLearn starts with PostgreSQL for question bank relational data and concept graph relationships. As the platform matures, graph operations (e.g. multi-hop pathfinding, prerequisite traversals, adaptive learning paths) may migrate or delegate to a dedicated graph database (such as Neo4j or Apache AGE).

Furthermore, in full-stack frameworks like Next.js, it is easy to blur boundaries by embedding database queries or business rules directly inside UI components, Server Components, or Route Handlers. Without clear separation, replacing the database or testing domain rules requires widespread, error-prone refactors.

## Decision
We enforce a strict **Layered Architecture** across the entire backend/server layer, separating responsibilities into three decoupled tiers:

```
[ Transport / Controller ]  -->  [ Service Layer ]  -->  [ Repository Layer ]  -->  [ Storage ]
(Route Handlers / Actions)      (Domain & Business)    (Interfaces & Adapters)     (Postgres / Graph DB)
```

### 1. Transport Layer (Controllers / Next.js Handlers & Actions)
- **Role**: Next.js Route Handlers (`app/api/**/route.ts`) and Server Actions (`actions/**.ts`).
- **Responsibilities**: Extract request parameters, validate input schemas (via Zod), handle authentication/authorization sessions, and format HTTP/JSON responses or UI state.
- **Rule**: Never execute business calculations or directly query repositories/databases. Always delegate to the Service layer.

### 2. Service Layer (Domain & Business Logic)
- **Role**: Pure TypeScript classes/modules located in `src/services/` (e.g., `GraphService`, `QuestionService`, `MasteryService`).
- **Responsibilities**: Educational business rules, scoring student attempts, calculating mastery trees, resolving prerequisite readiness.
- **Rule**: Framework-agnostic (no `NextRequest`, `NextResponse`, or Express `req`/`res`). Interacts only with domain models and Repository interfaces.

### 3. Repository Layer (Data Access & Abstraction)
- **Role**: TypeScript interfaces and implementations in `src/repositories/`.
- **Responsibilities**: Persistence and data querying.
  - **Contracts / Interfaces**: `IGraphRepository`, `IQuestionRepository`, `IUserRepository`.
  - **Pluggable Implementations**:
    - Initial: `PostgresGraphRepository`, `PostgresQuestionRepository` (using PostgreSQL via Prisma/Drizzle).
    - Future: `Neo4jGraphRepository` or hybrid graph adapters without changing a single line in Services or Transport layers.
- **Rule**: Route Handlers, Server Actions, and Services never import the raw database client (Prisma/Drizzle/pg) directly.

## Consequences
### Positive
- **Complete Storage Decoupling**: Migrating from PostgreSQL to a dedicated graph database (or a polyglot persistence model) only requires a new repository implementation satisfying the existing interfaces.
- **Testability**: Services and domain logic can be tested in isolation using lightweight in-memory or mock repositories without database dependencies.
- **Reusability**: Domain logic is reusable across REST API routes, Server Actions, background jobs, and CLI scripts without duplication.
- **Maintainability**: Clear mental model familiar to developers coming from clean architecture (Express/NestJS/Spring).

### Negative / Trade-offs
- Requires boilerplate (interfaces, repository classes, service classes) rather than calling ORM queries inline in server endpoints.
