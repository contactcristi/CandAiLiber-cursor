# Plan complet — Time Slot Engine

Scop: centralizare și pregătire pentru execuție — pilot → scale → primii 1.000 clienți.

---

## Rezumat (PLAN/README.md)

Scop: centralizare plan implementare complet (produs + marketing + operațiuni) și execuție pentru a atinge primii 1.000 clienți.

Structură: directoare pentru marketing, product, ops, tests, legal și sales.

Obiective SMART (30/90/180 zile):

- 0–30 zile: structură, instrumentare analytics, pricing minim, trial funcțional — 20 piloturi înscrise
- 30–90 zile: piloturi validate și 100 clienți activi (trial→paid optimizat)
- 90–180 zile: scale la 1.000 clienți prin canale validate, onboarding automatizat și parteneri

Roluri și responsabilități (owneri):

- Product (you): coordonează backlog, release playbook
- Dev (programator): implementări, QA
- Growth: marketing + campanii plătite
- Sales/CS: piloturi & onboarding
- Legal/Ops: compliance, SLA

Livrabile cheie:

- `PLAN/marketing/plan.md` – plan de marketing si calendar
- `PLAN/product/plan.md` – liste de feature, roadmap, release playbook
- `PLAN/tests/functional-tests.md` – scenarii și rezultate
- `PLAN/ops/release-checklist.md` – proceduri operaționale pentru producție
- `PLAN/legal/compliance.md` – GDPR, DPA, TOS templates
- `PLAN/sales/go-to-market.md` – funnel, pricing, demo flow

---

## PLAN/marketing — Plan de marketing (Pilot → Scale)

Scop: atragere primilor 1.000 clienți prin piloturi validate, canale performante și parteneriate.

Obiective inițiale (30/90/180 zile):

- 30 zile: 20 pilot-uri semnate; instrumentare UTM + CRM funcțional
- 90 zile: 100 clienți activi; 2 canale cu CAC pozitiv
- 180 zile: 1.000 clienți activi; self-serve + parteneri operaționali

Audiențe & ICP prioritare:

- Clinici medicale mici (1–5 medici) – prioritate 1
- Clinici medii (5–30 medici) – prioritate 2
- Salons / Spa – prioritate 3
- Chains / Multi-site operations – enterprise
- IT integrators / Platform providers – tech partners

Mesaj de valoare / USPs:

- Reducere timp administrativ + compactare programări
- API-first → integrare ușoară cu PMS/EHR
- Concurență: split/merge atomic, optimizare gravitațională, optimistic locking

Canale prioritare & tactici:

- Organic: SEO + blog + studiile de caz cu ROI
- Paid: Google Search (clinici) + LinkedIn (chains) + FB/IG (salon)
- Partners: Integrări PMS/EHR + Asociații medicale locale
- Outreach: direct demos & cold-email for clinics/local networks
- Content: 4 blog posts/month, 1 case study per pilot

Conversion funnel & activation:

- Landing page (vertical-specific) → Trial Signup → Onboarding email sequence → Concierge kickoff for pilot
- Early funnel targets: 10% traffic→trial; 50% trial→activate in pilot

Active imediat (assets):

- Landing page (medical) + demo video (3 min)
- One-pager pricing for clinics
- Case study template
- Demo script + onboarding playbook
- Referral program spec

KPI-uri marketing:

- Leads / month (pilot phase): 40
- Trial signups / month: 20
- Trial→activated: >= 50% pilot

---

## PLAN/product — Product roadmap & release playbook

Scop: transformare într-un produs robust, scalabil și ușor de integrat (API-first). Prioritizăm fiabilitate, instrumentare, onboarding, apoi UX.

Obiective cheie (30/90/180 zile):

- 30 zile: Stabilitate critică (core flows), acceptance tests automatizate
- 90 zile: UX îmbunătățit + onboarding automatizat + API docs finale
- 180 zile: Self-serve, multi-tenant scaling, marketplace integrations

Backlog prioritizat (MVP -> Next):

- Critic / Blocker:
  - Logging & observability complet (events pentru analytics)
  - Acceptance tests pentru CREATE/UPDATE/SPLIT/MERGE/AVAIL
  - Release playbook + rollback plan
- High:
  - Billing integration (Stripe/PayPal) & pricing guardrails
  - Trial / self-serve onboarding flow
  - Improve metadata handling & test coverage
- Medium:
  - UX polish (drag & drop improvements, timeline compactness)
  - Bulk operations + batch-operations endpoint
- Low:
  - Admin dashboard for providers (plan tiers, invoices)

Release Playbook (sumar):

- Preconditions: tests pass, staging stable, DB backup + migrations ready
- Steps: tag release → deploy staging → smoke tests → canary → prod → post-deploy checks → notify CS/Growth
- Rollback: DB backup restore + revert tag

Acceptance tests must include:

- CREATE/UPDATE/SPLIT/MERGE (atomic behavior)
- Availability endpoints
- Timeline versioning/optimistic locking

Test infra & staging checklist:

- Staging env with production-like DB
- End-to-end tests on PRs
- CI jobs: unit + integration + acceptance

---

## PLAN/ops — Release checklist & operational playbook

Pre-deploy checklist:

- DB backup complet
- Run migrations on staging
- Smoke tests green on staging
- Instrumentation events validated on staging
- Monitoring dashboards ready (errors, latency)
- Release notes & CS notification prepared

Post-deploy checks:

- Sanity tests on production
- Verify timeline_version behavior
- Verify CREATE/SPLIT/MERGE operations
- Monitor for errors (first 2 hours)

Runbooks & notes:

- Rollback: revert tag + restore DB backup
- Incident escalation: dev product lead + hosting provider
- Reset DB endpoint is destructive — restrict to master key and audit

---

## PLAN/tests — Functional & acceptance tests

Scenarii critice (automatizate):

1. CREATE slot — persistență, metadata json, durată și end_time corect
2. UPDATE slot — persistă, timeline_version incrementat, optimistic locking
3. SPLIT slot — prima parte UPDATE, a doua parte INSERT, metadata JSON păstrat, fără overlap error
4. MERGE slots — merge corect, delete slot secondary, adiacență cu toleranță
5. Availability endpoints — reflectă DB
6. Reset-database admin — folosit doar în staging/test

Test data & medii:

- Staging provider: `SpalBejan_test` (seeded data)
- Test DB isolation pentru rulări paralele

Reporting: publicare rezultate în `PLAN/tests/results/YYYY-MM-DD.md`

---

## PLAN/legal — Compliance & Legal templates

Articole minime necesare:

- Privacy Policy
- Data Processing Agreement (DPA)
- Terms of Service (TOS)
- GDPR checklist (retentie, portabilitate, ștergeri)
- Security checklist (incident response, backups, encryption)

Acțiuni imediate:

- Review legal scurt pentru DPA/TOS
- Pagina de privacy pentru landing pages
- Asigurare DPA cu hosting provider

---

## PLAN/sales — Go-to-market & Sales playbook

Model de vânzări:

- Pilot/outreach (concierge) → convert to paid
- Self-serve pentru Starter tier + enterprise sales pentru clienți mari

Funnel & CRM:

- Landing page forms (UTM) → qualify → discovery call → demo → pilot/close
- Assets: demo script, case study template, pricing one-pager, pilot success checklist

KPIs sales:

- Lead→Trial ≥ 25% pilot outreach
- Trial→Paid ≥ 10%
- Time to first booking <= 15 min

---

## Calendar săptămânal (12 săptămâni)

S0 (Pregătire): kickoff, issues, staging setup, `PLAN/` complet
S1: event spec, analytics minimal, 5 test cases autom.
S2: landing page medical + CRM + listă pilot
S3: trial onboarding flow + release playbook + QA signoff
S4: onboard primii 5 piloti, colectează feedback
S5: triage feedback + A/B landing tests
S6: onboard restul pilotilor (până la 20)
S7: pricing & billing validation + staging billing tests
S8: start paid channel tests + partner outreach
S9: automate onboarding steps + CS playbook
S10: measure CAC/LTV, pick channels to scale
S11: partnership & developer quickstart for integrators
S12: review KPIs, prepare scaling program pentru 100–1.000

---

## Next actions (ticket-ready)

- Transform fiecare element din `PLAN/` în issues cu: titlu clar, descriere, acceptance criteria, estimate, labels, assignee, milestone
- Implementare analytics events minimal în stagging
- Landing page medical live + CRM + pilot outreach list
- Pilot onboarding & feedback loop

---

_Acesta e planul consolidat exportat din repository `PLAN/` — folosește-l ca bază pentru generarea issue-urilor sau export pentru management._
