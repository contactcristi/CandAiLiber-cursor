# PLAN/ops – Release checklist & operational playbook

## Release checklist (pre-deploy)

- [ ] DB backup complet
- [ ] Run migrations on staging and verify
- [ ] Smoke tests on staging green
- [ ] Instrumentation events validated on staging
- [ ] Monitoring dashboards ready (errors, latency)
- [ ] Release notes & CS notification prepared

## Post-deploy checks

- [ ] Sanity tests on production (smoke)
- [ ] Verify timeline_version increment behavior
- [ ] Verify CREATE/SPLIT/MERGE operations work as expected
- [ ] Monitor for errors (first 2 hours)

## Runbooks

- How to roll back: revert tag + restore DB backup
- Incident escalation: contact dev product lead + hosting provider

## Operational notes

- Reset DB endpoint is destructive — restrict to master key and add audit log
- Cache elimination confirmed — treat caching carefully on clients
