# PLAN/tasks/master-checklist.md — Master checklist pentru o persoană

Scop: listă concentrată, prioritizată și estimată pentru o singură persoană — folosește-o ca plan de lucru zilnic pe 2 săptămâni.

---

## Prioritate (ordinea de lucru) — sarcini principale

1. Finalizează schema events + implementare emitere evenimente pe staging

- Estimare: 6–8 ore
- Owner: Dev
- Criterii de acceptare:
  - `events-spec.md` creat în `PLAN/tests/` cu lista de evenimente (booking_created, booking_updated, split, merge, trial_signup)
  - Emitere evenimente corecte pe staging la create/update/split/merge
  - Test manual/basic vizibilitate în logs/console
- Notă: prioritar — folosit pentru analytics și automatizări

2. Scrie teste unitare pentru metadata (json_encode) & review splitSlot fix

- Estimare: 2–4 ore
- Owner: Dev
- Criterii de acceptare:
  - Unit tests care assert-ează că metadata se salvează corect ca JSON
  - Tests pentru splitSlot verifică că metadata e json_encoded la INSERT
  - CI rulează testele și trec

3. Automatizează acceptance tests pentru CREATE / UPDATE / SPLIT / MERGE / AVAIL

- Estimare: 16 ore
- Owner: Dev/QA
- Criterii de acceptare:
  - Test runner în CI (ex: phpunit / behat / codecept) configurat
  - Test suite include scenariile critice (create + split + merge + availability)
  - Rapoarte de test în `PLAN/tests/results/`

4. Setează staging complet + CI job pentru acceptance tests

- Estimare: 8–12 ore
- Owner: Dev/Ops
- Criterii de acceptare:
  - Staging are DB snapshot și date de test (SpalBejan_test)
  - CI rulează acceptance tests la PR și pe branch staging
  - Smoke tests rapide pentru deploy

5. Implementare flow minim trial signup (backend) + email triggers

- Estimare: 12 ore
- Owner: Dev
- Criterii de acceptare:
  - Endpoint de trial signup functional (create trial record + emails)
  - Email sequence (4 emails) planificată / integrată cu SMTP provider (ex: SendGrid)
  - Trial expirations urmărite și flag-uri setate

6. Conectează landing page cu trial signup (form → CRM)

- Estimare: 4–6 ore
- Owner: Growth + Dev (suport frontend)
- Criterii de acceptare:
  - Formular pe landing capturează lead și trimite în CRM (HubSpot/Pipedrive)
  - UTM tracking corect
  - Test end-to-end: completează form → apare lead în CRM

7. Implementare reset-database securizat (audit logs) și testare

- Estimare: 4–6 ore
- Owner: Dev/Ops
- Criterii de acceptare:
  - Reset endpoint necesită master key și confirmă acțiunea (two-step)
  - Audit log înregistrat cu user/ip/timestamp
  - Testat în staging, nu expus public

8. Config monitoring & alerts (errors, latency, 5xx)

- Estimare: 6–8 ore
- Owner: Ops
- Criterii de acceptare:
  - Dashboards active (error rate, avg latency)
  - Alertă configurată pentru spikes 5xx sau latency > threshold

9. Spec pentru billing + flow tests (Stripe spec)

- Estimare: 8 ore (spec) + later dev time
- Owner: Product/Dev
- Criterii de acceptare:
  - Document cu flow: pricing tiers, trial → paid conversion, webhook handling
  - Tests plan pentru facturare + sample invoices

10. Pregătire release playbook final și rollback scripts

- Estimare: 4 ore
- Owner: Dev/Ops
- Criterii de acceptare:
  - Release playbook complet în `PLAN/product/release-playbook.md`
  - Script backup + rollback gata pentru producție

11. Admin dashboard minimal (plan/invoices) - prototip

- Estimare: 40 ore
- Owner: Product/Dev
- Criterii de acceptare:
  - Pagina pentru vizualizare plan și facturi
  - Interacțiune minimă: schimbare plan, vizualizare invoice

---

## Plan 2‑săptămâni (calendar pentru o singură persoană)

Săptămâna 1 (Zile 1–5)

- Ziua 1: Finalizează events schema + emitere evenimente pe staging (task #1)
- Ziua 2: Scrie teste unitare metadata & review splitSlot (#2)
- Zilele 3–4: Începe automatizare acceptance tests (migrări + test creation) (#3)
- Ziua 5: Setează staging + CI pentru acceptance tests (#4)

Săptămâna 2 (Zile 6–10)

- Ziua 6–7: Implementare flow trial signup backend + email triggers (#5)
- Ziua 8: Conectează landing page cu trial signup (#6)
- Ziua 9: Implement reset-database securizat + audit logs (#7)
- Ziua 10: Configuración monitoring & alerts + finalize small docs (#8 + #10)

Dacă au rămas ore libere: treci la #9 (spec billing) sau începe prototipul dashboard (#11).

---

## Rutina zilnică recomandată (pentru o singură persoană)

- 09:00 — Check CI + logs (staging) — 30 min
- 09:30 — Focus work in 3–4h blocks on highest priority task
- 13:30 — Quick sync/update commit + notes (what worked / blockers)
- 14:00 — Remaining tasks + testing + docs updates
- 17:30 — Final commit & short daily report (1–3 lines) in `PLAN/ops/progress/`

---

## Dacă vrei: next steps automate

- Pot genera un `PLAN/tasks/master-checklist.csv` pentru import în Excel / Sheets.
- Pot crea fișiere `PLAN/ops/progress/daily-YYYY-MM-DD.md` automat când marchezi task-uri complete.

---

_Master checklist creat — spune-mi dacă vrei să actualizez ordine/estimări sau să export în CSV/Sheets._
