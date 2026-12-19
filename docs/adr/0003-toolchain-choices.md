# 0003. Toolchain choices

**Status:** accepted (Phase 0)

- **pnpm workspace** with `shared`, `backend` (and `frontend` later). `@dsms/shared` is TypeScript source consumed directly (tsx/vitest in dev, bundled by tsup for the server build).
- **TypeScript 6.0**, not 7: `typescript-eslint` does not support 7.x yet. Revisit when it does.
- **Express 5**, Zod 4 (one set of schemas for validation, types and the OpenAPI document), jose (JWT), `@node-rs/argon2` (prebuilt binaries, no native build step), pino.
- **Tests use a real Postgres 17** (`embedded-postgres`, no Docker), so RLS, exclusion constraints and triggers are tested for real. CI uses a Postgres service container via `TEST_DATABASE_URL_ADMIN`.
- **pg-boss** (jobs) is not installed yet; it arrives in Phase 2 with the tenant fan-out jobs.
- Product name is still open (PLAN.md Q15); package scope `@dsms` is a placeholder.
