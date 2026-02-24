# PLAN/tests – Functional & acceptance tests

## Scenarii critice (toate automatizate)

1. CREATE slot

- Input: slot_date, start_time, duration_minutes
- Expected: slot created, duration/end time consistent, metadata saved as JSON

2. UPDATE slot

- Input: update duration/metadata
- Expected: data persisted, timeline_version increments, optimistic lock respected

3. SPLIT slot

- Input: split_at_minute
- Expected: original slot duration updated; second slot created; metadata JSON preserved; no overlap errors

4. MERGE slots

- Input: slot_id_1, slot_id_2
- Expected: merged slot updated, second slot deleted, adjacency tolerance handled, metadata preserved in merged slot

5. Availability endpoints

- now/next/window/suggest outputs valid, reflecting DB state

6. Reset-database (admin)

- Input: master API call
- Expected: DB cleaned, tests reset (use only in staging/test)

## Test data & environments

- Use staging provider "SpalBejan_test" with seeded test data
- Test DB isolation for parallel runs

## Reporting

- All test runs must publish results in `PLAN/tests/results/YYYY-MM-DD.md`
