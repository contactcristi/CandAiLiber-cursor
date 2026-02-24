# PLAN/tasks/ops-tasks.md — Task-uri operațiuni & release

Owner suggested: Ops / Dev

1. Staging environment hardening

- Estimate: 12h
- Acceptance criteria:
  - Staging mirror of production DB schema
  - Automated DB snapshots available

2. Release playbook finalization (detailed steps)

- Estimate: 4h
- Acceptance criteria:
  - `PLAN/product/release-playbook.md` completed with scripts and rollback commands

3. Monitoring dashboard (errors & latency)

- Estimate: 8h
- Acceptance criteria:
  - Alerts for 5xx rate and avg latency
  - Grafana/Datadog dashboards configured on staging

4. Secure reset-database flow & audit logs

- Estimate: 6h
- Acceptance criteria:
  - Reset endpoint requires master key + confirmation
  - Audit entries for each reset action

5. CI/CD pipeline for deployments (smoke test stage)

- Estimate: 16h
- Acceptance criteria:
  - Deploy pipeline with automatic smoke tests on staging

6. Migration & backups checklist automation

- Estimate: 8h
- Acceptance criteria:
  - Pre-deploy migration plan script
  - Post-deploy verification scripts

Notes:

- Coordinate with Product/Dev owners when scheduling pipeline work.
