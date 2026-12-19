# 0001. SQL-first migrations; Drizzle schema is introspected

**Status:** accepted (Phase 0)

**Context.** The schema relies on things ORMs model badly: exclusion constraints (no double booking), generated range columns, composite foreign keys on every tenant relation, row-level security policies, deferred constraint triggers and views. PLAN.md originally had `drizzle-kit generate` produce tables and custom SQL for the rest.

**Decision.** Plain, reviewed SQL files in `backend/src/db/migrations` are the single source of truth, applied by a small forward-only runner (advisory lock, one transaction per file, checksums so merged files cannot be edited). `drizzle-kit pull` introspects the migrated database into `schema.generated.ts` to give typed queries; it is never edited by hand. The first migrations were generated once from the plan's DDL by `src/db/tools/gen-schema-sql.ts`, which expands the tenancy rules mechanically (tenant column, composite FKs, tenant-prefixed unique keys, RLS).

**Consequences.** One migration system instead of two. Constraints and policies are visible in review. After each new migration run `pnpm db:pull`. The generator is kept for provenance and must not be re-run over applied migrations.
