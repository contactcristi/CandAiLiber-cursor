# PLAN/tests/events-spec.md

Scop: definiția schema evenimentelor (names, payload) folosite pentru analytics, onboarding automation, testare și audit.

Observație: toate evenimentele trebuie emise după confirmarea persistării (DB COMMIT) pentru a evita evenimente false la rollback.

---

## 1. Convenții generale

- `event_id`: string (UUID), unic pentru fiecare eveniment
- `event_type`: string (ex: booking_created, slot_split)
- `provider_id`: string (ex: SpalBejan)
- `timestamp`: ISO 8601 (UTC)
- `payload`: JSON object cu date specifice evenimentului
- `metadata`: optional, struct generica
- Emitere: după succes (DB commit)
- Idempotency: fiecare event poate avea `event_id` și `source_id` pentru a preveni duplicate

---

## 2. Lista evenimente (nume + descriere + payload)

### booking_created

Descriere: Un nou slot a fost creat
Payload:

```json
{
  "event_id": "uuid-v4",
  "event_type": "booking_created",
  "provider_id": "SpalBejan",
  "slot_id": "slot_abc123",
  "slot_date": "2025-12-15",
  "start_time": "10:00:00",
  "end_time": "11:30:00",
  "duration_minutes": 90,
  "slot_type": "BOOKING",
  "priority": 5,
  "metadata": {},
  "timestamp": "2025-12-08T10:00:00Z"
}
```

Use case: analytics (funnel), audit, triggers (welcome/waitlist)

---

### booking_updated

Descriere: Slot existent modificat
Payload (include changed_fields array):

```json
{
  "event_id": "...",
  "event_type": "booking_updated",
  "provider_id": "SpalBejan",
  "slot_id": "slot_abc123",
  "changed_fields": ["duration_minutes", "start_time"],
  "previous": { "start_time": "10:00:00", "duration_minutes": 90 },
  "current": { "start_time": "10:30:00", "duration_minutes": 60 },
  "metadata": {},
  "timestamp": "2025-12-08T10:10:00Z"
}
```

---

### booking_deleted

Descriere: Slot șters
Payload:

```json
{
  "event_id": "...",
  "event_type": "booking_deleted",
  "provider_id": "SpalBejan",
  "slot_id": "slot_abc123",
  "timestamp": "...",
  "reason": "deleted by user|cleanup|merge"
}
```

---

### slot_split

Descriere: Un slot a fost spart în două părți
Payload:

```json
{
  "event_id": "...",
  "event_type": "slot_split",
  "provider_id": "SpalBejan",
  "original_slot_id": "slot_aaa",
  "first_part_id": "slot_aaa",
  "second_part_id": "slot_bbb",
  "split_at_minute": 45,
  "timestamp": "..."
}
```

Use case: analytics (split rate), audit

---

### slot_merged

Descriere: Două sloturi au fost unite
Payload:

```json
{
  "event_id": "...",
  "event_type": "slot_merged",
  "provider_id": "SpalBejan",
  "merged_slot_id": "slot_aaa",
  "deleted_slot_id": "slot_bbb",
  "combined_duration_minutes": 90,
  "timestamp": "..."
}
```

---

### trial_signup

Descriere: Utilizator/lead s-a înregistrat pentru trial
Payload:

```json
{
  "event_id": "...",
  "event_type": "trial_signup",
  "provider_id": "SpalBejan",
  "lead_email": "test@example.com",
  "lead_name": "Clinic X",
  "trial_id": "trial_123",
  "timestamp": "..."
}
```

Use case: onboarding emails, conversion funnel

---

## 3. Schema de stocare (exemplu SQL)

(recomandat pentru staging; adaptare pentru producție care folosește queue)

```sql
CREATE TABLE events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  event_id VARCHAR(100) NOT NULL UNIQUE,
  event_type VARCHAR(100) NOT NULL,
  provider_id VARCHAR(100) NULL,
  payload JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMP NULL,
  attempts INT DEFAULT 0
);
```

Observații:

- `processed_at` marcat după ce un worker / consumer procesează evenimentul
- `attempts` folosit pentru retry/dlq

---

## 4. Emisie recomandată (pattern)

1. Emitere sincronă: scrii rând în `events` table imediat după commit (low-effort, safe)
2. Procesare asinc: worker preia rânduri noi (processed_at NULL) și lansează acțiunile (analytics, emails, webhooks)
3. Logging: scrie și structured logs JSON pentru tracing
4. Idempotency: folosește `event_id` pentru a evita dublarea

---

## 5. Verificare manuală / quick-check pentru staging

- Creare slot: API POST -> verifica `SELECT * FROM events WHERE event_type='booking_created' ORDER BY created_at DESC LIMIT 1;`
- Split slot: POST split -> verifică `slot_split` event în tabel
- Merge slot: POST merge -> verifică `slot_merged`

---

## 6. Teste automate (unit + integration)

- Unit: mock EventEmitter / DB writer -> assert că un apel a fost făcut cu payload corect
- Integration: run API request against staging -> assert event row in `events`

---

## 7. Exemple practice (logs) — format JSON single-line

```
{"event_id":"uuid..","event_type":"booking_created","provider_id":"SpalBejan","slot_id":"slot_x","timestamp":"2025-12-08T10:00:00Z","payload":{...}}
```

---

## 8. Workitems (next) — link to implementation tasks

- Add migration for `events` table on staging
- Implement EventEmitter class (driver: DB writer / logger) and inject in services
- Update `SlotService.php` to emit events after commit
- Add unit & integration tests

---

Document created by the plan team — folosește-l ca sursă de adevar pentru emiterea evenimentelor.
