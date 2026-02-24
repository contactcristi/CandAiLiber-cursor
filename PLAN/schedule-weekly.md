# PLAN – Calendar săptămânal detaliat (12 săptămâni)

Scop: roadmap executabil, organizat pe obiective săptămânale, owners și livrabile pentru pilot → scale.

Notă: Toate task-urile sunt ticket-ready; fiecare task trebuie transformat în issue cu owner și estimare.

## Săptămâna 0 (Pregătire - zile 0–7)

- Kickoff: confirmare obiective și owners
- Creează repo issues pentru fiecare livrabil (Product, Dev, QA, Growth, Sales, Legal, Ops)
- Setup staging env & test DB snapshot
- Deliverables: `PLAN/` finalizat (README + sub-folders), issues list, staging ready

## Săptămâna 1 (Documentație & instrumentare inițială)

- Finalizează event schema pentru analytics (activation, booking_created, split, merge, trial_signup)
- Instrumentare minimală în staging (Google Analytics / Segment events)
- Finalizează `PLAN/tests/functional-tests.md` + scrie 5 test cases automatizate
- Deliverables: events spec, basic events firing on staging

## Săptămâna 2 (Landing page + CRM + Pilot Outreach)

- Build 1 landing page vertical (medical) cu UTM tracking
- Setup CRM (HubSpot/Pipedrive) + lead capture forms
- Lista pilot targets (20 clinic candidates) + outreach templates
- Deliverables: live landing page, CRM pipeline, outreach list

## Săptămâna 3 (Pilot Onboarding + Release Playbook)

- Implement trial signup → onboarding email flow (automate simple sequence)
- Release playbook & rollback steps published
- QA runs core acceptance tests on staging
- Deliverables: onboarding flow, release playbook, QA signoff checklist

## Săptămâna 4 (Pilot 1 launch)

- Start contacting pilot clinics (concierge onboarding)
- Run first 5 pilot onboardings with CS support
- Monitor activation, time-to-value, first-booking metric
- Deliverables: 5 pilot onboarded, feedback collected

## Săptămâna 5 (Feedback loop & quick iteration)

- Triage pilot feedback + fix top 3 friction items
- A/B test landing page variations based on pilot messaging
- Deliverables: top fixes deployed to staging/production, AB landing ready

## Săptămâna 6 (Expand pilot cohort)

- Onboard next 15 pilots (total 20 target)
- Start content program: 1 pilot case-study in draft
- Metrics: track Activation Rate & NPS

## Săptămâna 7 (Billing + Pricing validation)

- Finalize pricing tiers (Starter / Clinic / Enterprise)
- Implement billing spec and sample invoices (billing gateway integration ticket created)
- Run billing end-to-end test flows in staging

## Săptămâna 8 (Scale acquisition channels)

- Start paid channel tests (Google Search + LinkedIn/FB) with small budgets
- Optimize landing page and CTAs per funnel data
- Start partner outreach (PMS/EHR vendors)

## Săptămâna 9 (Operationalize onboarding)

- Automate onboarding steps for self-serve (in-product checklist)
- CS playbook for pilot-to-paid transition
- Implement automated trial→activation emails based on events

## Săptămâna 10 (Iterate and measure CAC/LTV)

- Measure channel CAC, conversion, retention; pick top 2 channels
- Iterate on messaging and landing pages
- Prepare scaling infra (DB performance checks, logs, runbooks)

## Săptămâna 11 (Expand partnerships & integrations)

- Close first 1–2 partner referrals / integrations
- Build partner onboarding documentation + developer quickstart for integrators

## Săptămâna 12 (Scale to 100+ users & prepare 1,000 runway)

- Full review: KPIs, funnel metrics, retention, churn, NPS
- Plan for automated onboarding + reseller program
- Deliverables: scale playbook, optimized funnel, partner program kickoff

---

## Măsurare și reporting

- Rapoarte săptămânale (dashboard): new trials, activations, trial→paid, CAC, churn, NPS
- Daily health check în primele 72h post release pentru orice modificare

## Riscuri și mitigări rapide

- Observability missing → prioritate instrumentare events
- Legal unclear → get DPA/TOS checked ASAP
- Poor funnel conversion → iterate landing pages & onboarding quick wins

## Next steps (after week 12)

- Plan pe 3 luni pentru scaling la 1.000 (canal & ops heavy) + hiring plan pentru Growth/CS
- Scale roadmap tehnic: horizontal scaling, multi-region if required

---

Toate task-urile din calendar sunt gata pentru a fi convertite în issues cu owner, estimare și prioritate.
