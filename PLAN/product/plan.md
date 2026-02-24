# PLAN/product – Product roadmap & release playbook

Scop: transformăm Time Slot Engine într-un produs robust, scalabil și ușor de integrat (API-first). Priorităm fiabilitate, instrumentare, onboarding, iar apoi UX iterativ.

1. Obiective cheie (30/90/180 zile)

- 30 zile: Stabilitate critică (core flows), acceptance tests automatizate
- 90 zile: UX îmbunătățit + onboarding automatizat + API docs finale
- 180 zile: Self-serve, multi-tenant scaling, marketplace integrations

2. Backlog prioritizat (MVP -> Next)

- Critic / Blocker
  - Logging & observability complet (events pentru analytics)
  - Acceptance tests pentru CREATE/UPDATE/SPLIT/MERGE/Aval
  - Release playbook + rollback plan
- High
  - Billing integration (Stripe/PayPal) & pricing guardrails
  - Trial / self-serve onboarding flow
  - Improve metadata handling & test coverage
- Medium
  - UX polish (drag & drop improvements, timeline compactness)
  - Bulk operations + batch-operations endpoint
- Low
  - Admin dashboard for providers (plan tiers, invoices)

3. Release Playbook (culoare scurtă)

- Preconditions: All critical tests pass (unit+integration); staging stable; DB backup + migration scripts ready
- Steps:
  1. Tag release and deploy to staging
  2. Run smoke tests automatically
  3. Run canary deploy to small subset of traffic (if infra supports it)
  4. Deploy to production and run post-deploy sanity checks
  5. Notify CS + Growth teams
- Rollback: Restore DB backups (if schema change) + revert tag

4. Acceptance tests (must-have)

- CREATE slot (various durations) → no overlaps (or atomic split/merge allowed)
- SPLIT slot → resulting durations and metadata persisted
- MERGE slots → adjacency with tolerance allowed
- Availability: now/next/window suggestions accurate
- Timeline versioning: optimistic locking tests

5. Test infra & staging checklist

- Staging environment with production-like DB
- End-to-end tests triggered on PRs for critical paths
- CI jobs: run unit + integration + acceptance

6. Ownership & roles

- Product lead: define acceptance & sign-off
- Dev: implement changes & fix bugs
- QA: author acceptance tests and verify
- Growth: validate instrumentation events against analytics dashboard

7. Deliverables

- `PLAN/product/release-playbook.md` (detailed); `PLAN/tests/` updated with test cases; `PLAN/product/roadmap.md` with milestones

---

Următorul pas: voi crea fișiere pentru ops/tests/legal/sales.
