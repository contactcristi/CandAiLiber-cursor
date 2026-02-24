# PLAN/tasks/tests-tasks.md — Task-uri teste & QA

Owner suggested: QA / Dev

1. Implement acceptance test runner on CI

- Estimate: 12h
- Acceptance criteria:
  - CI job runs acceptance tests on PRs
  - Test results saved to `PLAN/tests/results/`

2. Write automated test cases for core flows

- Estimate: 16h
- Acceptance criteria:
  - CREATE/UPDATE/SPLIT/MERGE tests present
  - Availability endpoints tested

3. Test data generator & seed scripts

- Estimate: 6h
- Acceptance criteria:
  - Test data seeding tool for `SpalBejan_test`
  - Can reset DB to known state for tests

4. Performance smoke tests for critical endpoints

- Estimate: 8h
- Acceptance criteria:
  - Baseline TPS/latency measured
  - Alerts for regression

5. Test reporting & publication

- Estimate: 3h
- Acceptance criteria:
  - Results published in `PLAN/tests/results/YYYY-MM-DD.md`

Notes:

- Prefer granular tests so failures are easy to triage.
