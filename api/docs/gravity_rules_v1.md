# SPECIFICAȚIE GRAVITY RULESET v1 (Faza BOOKING)

Versiune: 1.0
Status: Draft (în așteptarea aprobării)
Ultima actualizare: 2025-08-11

## 1. Scop

Reguli deterministe pentru reordonarea sloturilor de tip `BOOKING` după orice operațiune, cu persistență automată dacă gravitația este activă. Obiectiv: timeline dens, coerent, fără suprapuneri și respectând timpul prezent.

## 2. Domeniu (Faza 1)

- Se procesează doar sloturile cu `slot_type = BOOKING`.
- Sloturile FIXED / BUFFER / PAUSE vor fi integrate în faze ulterioare.
- Nu se creează / șterg / scurtează / extind sloturi în timpul optimizării (optimizarea lucrează DOAR cu start_time). Extinderile sunt realizate DOAR de utilizator.

## 3. Definiții

- `NOW`: Timpul serverului (secundă exactă) la momentul declanșării optimizării.
- `THRESHOLD_NOW (TN)`: NOW avansat până la următorul multiplu de 5 minute (rotunjire în sus). Exemplu:
  - NOW = 10:03 → TN = 10:05
  - NOW = 10:05 → TN = 10:05
  - NOW = 10:06 → TN = 10:10
- "Fereastră protejată": intervalul [NOW, TN].
- "Slot blocat":
  - a început deja (start_time <= NOW)
  - sau start_time < TN (intră în fereastra protejată)
  - sau `can_move = false`.
- "Slot eligibil": slot BOOKING cu start_time >= TN și `can_move = true`.

## 4. Invariante

1. Niciun slot nu este mutat înainte de TN (limita inferioară). TN este NOW rotunjit în sus la următorul multiplu de 5 minute.
2. Sloturile pot fi mutate doar în sus (mai devreme) până la TN sau lăsate în poziția lor dacă nu există spațiu valid.
3. Nu există reguli speciale, dacă exista singur un slot în viitor, acesta este mutat la TN (dacă poate fi mutat) conform regulii generale de compactare.
4. Ordinea relativă a sloturilor eligibile se păstrează (algoritm stabil).
5. Duratele nu se modifică în optimizare (doar start_time); extinderi / reduceri se fac explicit prin operațiuni ale utilizatorului.
6. Nu se introduc pauze / buffere automat în v1.

## 5. Trigger-e (declanșare optimizare)

Dacă `GRAVITY_ENABLED=true` (in setarile utilizatorului - neincluse in API), se rulează imediat după succesul oricăreia dintre operațiuni:

- Creare slot
- Actualizare slot (inclusiv extindere / reducere durată)
- Mutare slot
- Split slot
- Merge slot
- Ștergere slot
- Batch operations (o singură optimizare după commit)

## 6. Două moduri de mișcare

Există două tipuri de reorganizare:

1. Compactare "catre TN, NOW, PREZENT" (shrink gaps) – cazul standard.
2. Împingere în viitor "cascade push" – DOAR când un slot existent este extins și produce overlap asupra sloturilor viitoare.

Motorul detectează tipul de scenariu:

- Dacă o extindere (creștere de durată) produce conflict → se aplică cascade push (Secțiunea 9) înainte de compactare.
- Apoi (opțional) se aplică compactarea pentru segmentele după ultima mutare (dacă mai rămân goluri artificiale din refacerea structurii).

## 7. Algoritm principal: COMPACT_PACK_V1

Orientare timeline: jos = 00:00, sus = 23:59. "A coborî" înseamnă apropiere de începutul zilei (spre jos), "a urca" înseamnă spre finalul zilei (spre sus).

Intrare: toate sloturile de la `provider_id` în `slot_date`, ordonate crescător după `start_time`.

Obiectiv: toate sloturile cu `start_time >= NOW` (adică aflate "sus" față de prezent) și `can_move = true` vor fi coborâte cât mai jos posibil, până la `TN` și până la barierele existente, păstrând ordinea lor și fără suprapuneri.

Pași (determinist):

1. Calculează `NOW` și `TN` (rotunjire în sus la multiplu de 5 minute). Definește `DAY_START = 00:00:00` și `DAY_END = 23:59:59`.

2. Clasifică sloturile:

   - `fixed_set` (bariere): sloturi cu `can_move = false` (inclusiv cele de tip FIXED). Acestea NU se mută și își păstrează poziția exactă (inclusiv intervalul ocupat).
   - `movable_set`: sloturi BOOKING cu `can_move = true` și `start_time >= NOW`.
   - `past_or_locked`: sloturi care au început înainte de `NOW` sau au `start_time < TN` (nu sunt mutate).

3. Construiește segmente de umplere între bariere, începând de la TN:

   - Initializează `cursor_start = TN`.
   - Parcurge `fixed_set` ordonat după `start_time`. Pentru fiecare barieră `F`:
     - Dacă `cursor_start < F.start_time`, adaugă segmentul [ `cursor_start`, `F.start_time` ).
     - Setează `cursor_start = max(cursor_start, F.end_time)` pentru a continua după barieră.
   - După ultima barieră, dacă `cursor_start < DAY_END`, adaugă segmentul final [ `cursor_start`, `DAY_END` ].

4. Compactează `movable_set` în ordinea lor cronologică, umplând segmentele de jos în sus:

   - Pentru fiecare slot `S` din `movable_set` (în ordinea inițială, după `start_time`):
     - Caută primul segment curent cu suficient spațiu liber pentru `duration(S)`; spațiul se măsoară de la `segment.cursor` până la `segment.end`.
     - Dacă încape: setează `S.optimized_start_time = segment.cursor` și avansează `segment.cursor += duration(S)`.
     - Dacă nu încape: treci la următorul segment (adică peste barierele fixe) și repetă; dacă nu mai există segmente, `S` rămâne nemișcat (start_time original).
   - Observații:
     - Se păstrează întotdeauna ordinea inițială a sloturilor mutabile.
     - Coborârea poate depăși `original_start_time` (se permite mutarea mai devreme) dar NICIODATĂ sub `TN` și NICIODATĂ peste barierele fixe.
     - Dacă rămâne spațiu liber înaintea unei bariere fixe în care următorul slot nu încape, spațiul rămâne liber; slotul este plasat după barieră, în segmentul următor.

5. Calculează metrici (Secțiunea 9) pe baza noilor poziții (shift negativ pentru sloturile coborâte).

6. Persistă mutările (UPDATE doar sloturile cu start schimbat) într-o tranzacție; invalidează cache la commit.

## 8. Cascade Push (extindere cu impact)

Declanșare: `updateSlot` / `merge` / `split` care cresc durata unui slot și produc overlap cu sloturi ulterioare (aflate "mai sus" în timeline, adică în viitor).

Principiu: împinge în viitor sloturile afectate păstrând ordinea și respectând barierele fixe (can_move=false). Dacă un slot nu încape sub o barieră fixă, va sări deasupra ei și va continua să împingă mai departe sloturile următoare.

Pași:

1. Identifică slotul extins S (nou_end_time > vechi_end_time). Setează `anchor_end = nou_end_time` (capătul curent al valului de împingere).

2. Parcurge sloturile ulterioare ordonate după `start_time` (doar cele cu `start_time >= vechi_end_time`):

   - Dacă slotul este FIX sau `can_move=false` (barieră):
     - Nu îl mișca. Dacă `anchor_end <= barrier.start_time` → valul se oprește înaintea barierei (nu mai există overlap), continuă la pasul următor pentru eventuale sloturi mai departe.
     - Dacă `anchor_end > barrier.start_time` → sari bariera: setează `anchor_end = barrier.end_time` (plasările următoare se vor face după barieră).
   - Dacă slotul este `can_move=true` (mutabil):
     - Dacă `slot.start_time < anchor_end` → mută `slot.start_time = anchor_end` (shift pozitiv, în viitor) și actualizează `anchor_end = slot.start_time + slot.duration`.
     - Altfel (nu există overlap) → nu muta; actualizează `anchor_end = max(anchor_end, slot.end_time)` (valul poate continua dacă există bariere mai sus).

3. Dacă există mai multe bariere fixe pe traseu, repetă logica de sărit peste fiecare barieră când `anchor_end` le depășește.

4. Marchează sloturile mutate cu `cascade_shift=true` și calculează `shift_minutes` (pozitiv).

5. Opțional: după împingere, rulează COMPACT_PACK_V1 (Secțiunea 7) DOAR peste intervalul începând de la `TN` până la `DAY_END` sau cel puțin după ultimul slot afectat, pentru a elimina micro-goluri rezultate din mutări partiale (fără a coborî sub TN și fără a atinge barierele).

Notă: În cascade push NU încercăm să comprimăm sloturile; scopul este exclusiv eliminarea overlap-urilor prin mutare în viitor. Compactarea este un pas separat.

## 9. Metrici

- `slots_total`
- `slots_moved_count` (include compact + cascade)
- `total_shift_negative_minutes` (sumă absolută a mutărilor în jos – compactare; negative ca semn, raportăm valoare absolută)
- `total_shift_forward_minutes` (sumă mutări în sus – cascade; valori pozitive)
- `max_shift_negative_minutes` (valoare absolută maximă pentru compactare)
- `max_shift_forward_minutes`
- `barrier_jumps` (număr de salturi peste bariere fixe în cascade push)
- `segments_count` (numărul de segmente de umplere folosite în compactare)
- `packing_window_minutes` = last_end - first_effective_start
- `total_duration_minutes` = sum(duration)
- `utilization_percent` = total_duration_minutes / packing_window_minutes \* 100 (2 zecimale)

## 10. Persistență și Cache

- Toate mutările (compactare și/sau cascade) într-o singură tranzacție per optimizare.
- La commit: invalidare cache sloturi brute + cache optimizate pentru (provider_id, date).
- Caching pentru endpoint read-only permis (cheie include versiunea regulilor + algoritm(e) aplicate + provider + data).

## 11. JSON flag-uri per slot

Exemplu câmpuri adiționale în răspuns intern / endpoint:

```json
{
  "id": "...",
  "original_start_time": "10:30:00",
  "optimized_start_time": "10:05:00",
  "duration_minutes": 45,
  "shift_minutes": -25,
  "cascade_shift": false,
  "barrier_jump": false,
  "moved": true
}
```

Observație: `shift_minutes` semn:

- negativ => slot tras mai devreme (compactare)
- pozitiv => slot împins în viitor (cascade push)
- 0 => fără mutare
  Observație 2: `barrier_jump=true` indică faptul că slotul a fost plasat după o barieră fixă deoarece nu încăpea sub ea.

## 12. Erori / Edge Cases

- Extindere care împinge dincolo de `DAY_END` (23:59:59) → eroare, rollback, fără efecte.
- În compactare, dacă nu există niciun segment cu spațiu suficient (între TN și bariere / DAY_END), slotul rămâne nemișcat.
- În cascade, barierele fixe nu se mută niciodată; se sare peste ele când e necesar.
- TN este limită inferioară doar pentru compactare (nu pentru cascade push, care mută în viitor).
- Concurență: dacă două update-uri afectează aceleași sloturi, introduceți (versiune ulterioară) optimistic locking bazat pe `updated_at`.

## 13. Semnătură funcțională propusă

```php
optimizeGravityV1(string $providerId, string $date, array $options = [
  'mode' => 'auto',              // auto | compact-only | cascade-only
  'persist' => true,
  'now' => null,                 // DateTime override
  'threshold_round' => 5         // minute
]): array
```

Returnează structura:

```php
[
  'algorithm' => 'GRAVITY_V1',
  'algorithms_applied' => ['COMPACT_PACK_V1'] | ['CASCADE_PUSH_V1'] | ['COMPACT_PACK_V1','CASCADE_PUSH_V1'],
  'date' => 'YYYY-MM-DD',
  'provider_id' => '...',
  'metrics' => [...],
  'slots' => [...],
  'persisted' => true,
  'timestamp' => '...'
]
```

## 14. Endpointuri API (unic pentru optimizare)

Bază: https://api.pentru.casa

Endpoint principal (POST, suportă preview și aplicare):

- POST /v1/provider/{provider_id}/optimized-slots/{date}?mode=auto|compact-only|cascade-only&persist=0|1[&slot_type=BOOKING]
  - mode:
    - compact-only: aplică doar compactarea către TN (Secțiunea 7)
    - cascade-only: simulează/efectuează doar împingerea în viitor pentru extinderi/overlap (Secțiunea 8)
    - auto (implicit dacă lipsește): cascade push (dacă e nevoie) urmat de compactare
  - persist: 0 = preview (fără scriere în DB), 1 = aplică în DB (tranzacție)
  - slot_type: în v1 acceptat doar BOOKING (default)
  - Body (opțional) pentru simulări, câmp `operations`:
    {
    "operations": [
    { "type": "extend", "slot_id": "<id>", "new_duration_minutes": 90 },
    { "type": "move", "slot_id": "<id>", "new_start_time": "HH:MM:SS" },
    { "type": "create", "data": { "provider_id": "...", "slot_date": "YYYY-MM-DD", "start_time": "HH:MM:SS", "duration_minutes": N, "slot_type": "BOOKING", "can_move": true, "priority": 5 } }
    ]
    }
    - persist=0: operațiile se aplică in-memory, apoi se rulează mode (preview)
    - persist=1: operațiile se aplică în DB, apoi se rulează mode și se persistă optimizarea

Endpoint secundar (GET, preview rapid compact-only fără body):

- GET /v1/provider/{provider_id}/optimized-slots/{date}?slot_type=BOOKING
  - Echivalent POST cu mode=compact-only&persist=0 (caching permis)

Răspuns (rezumat):
{
"success": true,
"data": {
"gravity_rules_version": "1.0",
"algorithm": "GRAVITY_V1",
"algorithms_applied": ["COMPACT_PACK_V1"],
"provider_id": "...",
"date": "YYYY-MM-DD",
"metrics": { ... },
"slots": [ { "id": "...", "original_start_time": "...", "optimized_start_time": "...", "duration_minutes": N, "shift_minutes": +/-M, "cascade_shift": bool, "barrier_jump": bool, "moved": bool } ]
},
"timestamp": "..."
}

Caching: activ pentru GET și pentru POST cu persist=0 și fără `operations` când mode=compact-only.

## 15. Logging

Nivel info: {provider_id,date,mode,slots_moved,total_shift_negative,total_shift_forward,barrier_jumps,segments_count,runtime_ms}
Nivel debug: listă sloturi mutate (id, old_start, new_start, shift, cascade_shift, barrier_jump)

## 16. Extensibilitate

Viitoare versiune v2 va introduce:

- Integrare FIXED (ca bariere)
- BUFFER dinamic (regenerare după compactare)
- Parametru de configurare pentru limitarea mutărilor totale.

---

Confirmă acest document sau indică schimbări. După aprobare: implementare motor + endpoint.

## 17. Exemple de apeluri API (concrete)

Bază: https://api.pentru.casa

1. Preview compactare (fără persist, fără body)
   GET
   https://api.pentru.casa/v1/provider/PROV123/optimized-slots/2025-08-13?slot_type=BOOKING

2. Preview compactare (POST explicit)
   POST
   https://api.pentru.casa/v1/provider/PROV123/optimized-slots/2025-08-13?mode=compact-only&persist=0
   Body (gol) sau {}

3. Preview extindere + cascade push (simulare, fără persist)
   POST
   https://api.pentru.casa/v1/provider/PROV123/optimized-slots/2025-08-13?mode=cascade-only&persist=0
   Body
   {
   "operations": [
   { "type": "extend", "slot_id": "SLOT_ABC", "new_duration_minutes": 120 }
   ]
   }

4. Execuție completă auto (persistă: aplică operații, cascade dacă e cazul, apoi compactare)
   POST
   https://api.pentru.casa/v1/provider/PROV123/optimized-slots/2025-08-13?mode=auto&persist=1
   Body
   {
   "operations": [
   { "type": "extend", "slot_id": "SLOT_ABC", "new_duration_minutes": 90 }
   ]
   }

5. Simulare creare slot în viitor + compactare către TN (fără persist)
   POST
   https://api.pentru.casa/v1/provider/PROV123/optimized-slots/2025-08-13?mode=compact-only&persist=0
   Body
   {
   "operations": [
   { "type": "create", "data": {
   "provider_id": "PROV123",
   "slot_date": "2025-08-13",
   "start_time": "15:00:00",
   "duration_minutes": 45,
   "slot_type": "BOOKING",
   "can_move": true,
   "priority": 5
   }}
   ]
   }

Notă: pentru toate cazurile cu persist=1, rezultatul este aplicat în DB în cadrul unei tranzacții, iar cache-ul este invalidat pentru provider și data respectivă.
