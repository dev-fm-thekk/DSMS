## What / why

## How it was tested

## Tenancy checklist

- [ ] No raw pool use; tenant data goes through `withTenant`
- [ ] New tables are tenant-scoped (macro, RLS, composite FKs) or on the documented allow-list
- [ ] New endpoints have a cross-tenant isolation test
- [ ] Contract (shared Zod schema) updated first, if the API changed

## Screenshots (UI changes)
