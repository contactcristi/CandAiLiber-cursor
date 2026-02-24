# PLAN/tasks/product-tasks.md — Task-uri produs (MVP → Next)

Owner suggested: Product / Dev

1. Events schema & minimal instrumentation

- Estimate: 6h
- Acceptance criteria:
  - events list published in `PLAN/tests/events-spec.md`
  - server emits events on staging for create/update/split/merge

2. Acceptance tests automation (core flows)

- Estimate: 16h
- Acceptance criteria:
  - Automated tests for CREATE / UPDATE / SPLIT / MERGE / AVAIL on CI
  - Reports saved to `PLAN/tests/results/` on each run

3. Metadata handling fix review & unit tests

- Estimate: 4h
- Acceptance criteria:
  - Unit tests covering json_encode on metadata
  - Code comments documenting why direct SQL needs json_encode

4. Billing integration spec + dev ticket (Stripe)

- Estimate: 8h spec + 24h dev
- Acceptance criteria:
  - Billing flow documented (webhook, invoices)
  - Staging integration test end-to-end

5. Trial signup → onboarding flow (back + front)

- Estimate: 20h (api + UI tasks)
- Acceptance criteria:
  - User can sign-up a trial and receive emails
  - Product flags created and trial expiry honored

6. Admin dashboard prototype (for providers)

- Estimate: 40h
- Acceptance criteria:
  - Basic dashboard for plan & invoices

7. Roadmap / sprint planning (create milestones)

- Estimate: 3h
- Acceptance criteria:
  - `PLAN/product/roadmap.md` created with 12-week milestones

Notes:

- Break large dev tasks into 1–2 day subtasks.
- Link any required API changes back to `api/docs/API-ENDPOINTS-COMPLETE.md`.
