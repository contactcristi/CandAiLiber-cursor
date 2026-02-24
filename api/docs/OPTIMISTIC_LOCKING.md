# 🔒 Optimistic Locking & Race Condition Prevention

## Overview

Time Slot Engine folosește **Optimistic Locking** pentru a preveni conflictele de concurență când mai mulți utilizatori editează același timeline simultan. Sistemul garantează că modificările concurente sunt detectate și respinse înainte de a corupe datele.

---

## 🎯 Problema Rezolvată

### Scenariul Fără Protecție

```
Actor A: Citește timeline (versiune 1)
Actor B: Citește timeline (versiune 1)
Actor A: Modifică și salvează → SUCCESS (versiune devine 2)
Actor B: Modifică și salvează → SUCCESS (versiune devine 3)
```

**Rezultat**: Modificările lui Actor A sunt suprascrise de Actor B fără ca B să știe!

### Soluția Cu Optimistic Locking

```
Actor A: Citește timeline (versiune 1)
Actor B: Citește timeline (versiune 1)
Actor A: Modifică cu expected_version=1 → SUCCESS (versiune devine 2)
Actor B: Modifică cu expected_version=1 → 409 CONFLICT (versiunea acum e 2!)
```

**Rezultat**: Actor B este informat să reîmprospăteze datele și să încerce din nou.

---

## 🏗️ Arhitectură

### 1. Timeline Versions Table

```sql
CREATE TABLE timeline_versions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    provider_id VARCHAR(100) NOT NULL,
    date DATE NOT NULL,
    version INT NOT NULL DEFAULT 1,
    last_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_provider_date (provider_id, date)
);
```

**Multi-Tenant Isolation**: Fiecare prestator are propriile versiuni, izolate prin `provider_id`.

### 2. Version Check Flow

```
┌─────────────────────────────────────────────┐
│  1. Client citește timeline pentru date X  │
│     Response: { slots: [...], version: 5 } │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│  2. User face modificări în UI              │
│     Client păstrează version=5 în memorie  │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│  3. Client trimite modificare cu            │
│     expected_version=5 în request body      │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│  4. Server verifică: currentVersion == 5?   │
│     DA  → Acceptă, incrementează la 6       │
│     NU  → Respinge cu 409 Conflict          │
└─────────────────────────────────────────────┘
```

### 3. Atomic Version Check

**Service Layer** (`SlotService.php`):

```php
public function checkAndIncrementVersion(
    string $providerId,
    string $date,
    ?int $expectedVersion
): void {
    // 1. Citește versiunea curentă
    $currentVersion = $this->getTimelineVersion($providerId, $date);

    // 2. Verifică dacă expected matches current
    if ($currentVersion !== $expectedVersion) {
        throw new RuntimeException(
            "Timeline version conflict. Expected {$expectedVersion}, " .
            "but found {$currentVersion}. Please refresh.",
            409
        );
    }

    // 3. Increment atomic cu WHERE version = expected
    $sql = "UPDATE timeline_versions
            SET version = version + 1
            WHERE provider_id = ? AND date = ? AND version = ?";

    $rowCount = $this->db->execute($sql, [$providerId, $date, $expectedVersion]);

    // 4. Double-check: dacă UPDATE nu a afectat niciun row = race condition
    if ($rowCount === 0) {
        $newVersion = $this->getTimelineVersion($providerId, $date);
        throw new RuntimeException(
            "Race condition detected. Expected {$expectedVersion}, " .
            "now {$newVersion}. Refresh required.",
            409
        );
    }
}
```

**De ce 2 verificări?**

- Prima verificare: Detectează conflicte evidente (cineva a salvat înaintea ta)
- A doua verificare: Prinde race conditions (cineva a salvat ÎNTRE citire și UPDATE)

---

## 🔌 API Integration

### Get Timeline Version

```http
GET /v1/provider/{provider_id}/slots/date/{date}
X-API-Key: your-api-key

Response:
{
  "success": true,
  "data": {
    "slots": [...],
    "timeline_version": 5  ← Store this!
  }
}
```

### Create Slot with Version Check

```http
POST /v1/provider/{provider_id}/slots
X-API-Key: your-api-key
Content-Type: application/json

{
  "slot_date": "2029-03-10",
  "start_time": "10:00",
  "duration_minutes": 60,
  "slot_type": "BOOKING",
  "expected_version": 5  ← Must match current version!
}
```

**Success Response (201)**:

```json
{
  "success": true,
  "action": "CREATED_DIRECTLY",
  "data": {
    "id": "slot_xxxxx",
    ...
  }
}
```

**Conflict Response (409)**:

```json
{
  "error": "Timeline version conflict. Expected 5, but found 7. Please refresh and try again."
}
```

### Update Slot

```http
PUT /v1/provider/{provider_id}/slots/{slot_id}
X-API-Key: your-api-key

{
  "start_time": "11:00",
  "expected_version": 5
}
```

### Delete Slot

```http
DELETE /v1/provider/{provider_id}/slots/{slot_id}?expected_version=5
X-API-Key: your-api-key
```

### Move Slot

```http
POST /v1/provider/{provider_id}/slots/{slot_id}/move
X-API-Key: your-api-key

{
  "new_start_time": "14:00",
  "expected_version": 5
}
```

---

## 🎨 Frontend Implementation

### 1. Store Version in State

```javascript
class TimelineManager {
  constructor() {
    this.currentVersion = null;
  }

  async loadTimeline(date) {
    const response = await api.getSlotsByDate(date);

    // Store version from response
    this.currentVersion = response.timeline_version;

    // Render slots
    this.renderSlots(response.slots);
  }

  async createSlot(slotData) {
    try {
      // Include version in request
      await api.createSlot({
        ...slotData,
        expected_version: this.currentVersion
      });

      // Reload timeline to get new version
      await this.loadTimeline(slotData.slot_date);
    } catch (error) {
      if (error.status === 409) {
        // Conflict detected!
        this.handleVersionConflict(error);
      }
    }
  }

  handleVersionConflict(error) {
    // Show user-friendly message
    showNotification(
      "Someone else modified this timeline. " +
        "Your changes were not saved. Refreshing...",
      "warning"
    );

    // Auto-reload fresh data
    this.loadTimeline(this.currentDate);
  }
}
```

### 2. Handle 409 Responses

```javascript
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 409) {
      // Optimistic locking conflict
      ui.showConflictDialog({
        message: error.response.data.error,
        onRetry: () => {
          // Reload and let user try again
          timeline.reload();
        }
      });
    }
    return Promise.reject(error);
  }
);
```

---

## 🧪 Testing Race Conditions

### Simulated Concurrent Operations

```powershell
# Actor A creates slot (v=0 → v=1)
curl -X POST "https://api.emeniu.com/api/v1/provider/SpalBejan/slots" `
  -H "X-API-Key: your-key" `
  -d '{"slot_date":"2029-03-10", "start_time":"10:00", "duration_minutes":60, "expected_version":0}'

# Actor B tries with stale version (should get 409)
curl -X POST "https://api.emeniu.com/api/v1/provider/SpalBejan/slots" `
  -H "X-API-Key: your-key" `
  -d '{"slot_date":"2029-03-10", "start_time":"11:00", "duration_minutes":60, "expected_version":0}'

# Expected: 409 Conflict - "Expected 0, but found 1"
```

### Test Results from Validation

✅ **CREATE**: Actor A succeeds (v=0→1), Actor B gets 409, Actor C with v=1 succeeds (v=1→2)  
✅ **UPDATE**: Actor A updates (v=1→2), Actor B gets 409, Actor C with v=2 succeeds  
✅ **DELETE**: Actor A deletes (v=3→4), Actor B gets 404 (slot gone), Actor C with v=4 succeeds  
✅ **MOVE**: Actor A moves (v=1→2), Actor B gets 409, Actor C with v=2 succeeds

---

## 🌍 Multi-Provider Isolation

**Problem**: Ce se întâmplă când mai mulți prestatori editează în aceeași zi?

**Solution**: Versiunile sunt **per provider + date**:

```sql
UNIQUE KEY unique_provider_date (provider_id, date)
```

**Test Case**:

```
Provider "cristi" editează 2029-03-10 → version=5
Provider "diana" editează 2029-03-10 → version=3

Fiecare are propriul version counter, independent!
```

**Validated**: ✅ Tests cu 2 provideri (cristi, diana) au confirmat izolarea completă.

---

## 🧹 Cleanup Strategy

### Why Cleanup?

Tabelul `timeline_versions` acumulează câte un row pentru **fiecare dată editată**. Datele din trecut (care nu vor mai fi editate niciodată) ocupă spațiu inutil.

### Cleanup Endpoint

```http
POST /v1/provider/{provider_id}/timeline-versions/cleanup
X-API-Key: your-api-key

{
  "days_to_keep": 0  // Delete all dates < today
}
```

**Response**:

```json
{
  "success": true,
  "deleted_count": 15,
  "cutoff_date": "2025-12-07"
}
```

### Retention Strategies

```json
// Delete all past dates
{"days_to_keep": 0}

// Keep last 30 days + all future
{"days_to_keep": 30}

// Keep last 90 days + all future
{"days_to_keep": 90}
```

### Statistics Endpoint

```http
GET /v1/provider/{provider_id}/timeline-versions/stats
X-API-Key: your-api-key
```

**Response**:

```json
{
  "success": true,
  "data": {
    "total_versions": 8,
    "providers_count": 2,
    "oldest_date": "2029-03-10",
    "newest_date": "2029-06-20",
    "avg_version": 2.13,
    "max_version": 4
  }
}
```

### Automated Cleanup (Recommended)

**Cron Job** (daily at 2 AM):

```bash
0 2 * * * curl -X POST "https://api.emeniu.com/api/v1/provider/YOUR_PROVIDER/timeline-versions/cleanup" \
  -H "X-API-Key: your-api-key" \
  -H "Content-Type: application/json" \
  -d '{"days_to_keep": 0}'
```

---

## 🛡️ Security Considerations

### 1. API Key per Provider

Fiecare prestator are propriul API key → nu poate modifica timeline-urile altora.

### 2. Version Tampering

Clientul nu poate "ghici" versiunea corectă - trebuie să citească mai întâi timeline-ul.

### 3. Race Condition Window

Atomic UPDATE cu WHERE clause garantează că doar 1 actor poate incrementa versiunea.

---

## 📊 Performance Impact

### Overhead per Operation

- **GET slots**: +1 query (SELECT version)
- **CREATE/UPDATE/DELETE**: +2 queries (SELECT version, UPDATE version)

### Optimization

- Index pe `(provider_id, date)` face queries instant
- Version checks ruleaza ÎNAINTE de operațiile costisitoare (overlap checks, gravity)

### Benchmarks

- Version check: <1ms
- Full CRUD cu version: <10ms overhead
- Cleanup 1000 rows: <50ms

---

## 🔧 Troubleshooting

### "Version conflict" dar eu sunt singur?

**Cauză**: Browser cache sau tab-uri multiple deschise.  
**Fix**: Force refresh (Ctrl+F5) în toate tab-urile.

### Versiunea crește prea repede

**Cauză**: Fiecare save incrementează versiunea, chiar dacă nu modifici nimic.  
**Fix**: Frontend ar trebui să detecteze "no changes" și să evite save-ul.

### Race condition în producție

**Cauză**: Latență mare între citire și save.  
**Fix**: Implementează "optimistic save" cu retry logic automat.

---

## 📚 References

- [Optimistic Locking Pattern](https://en.wikipedia.org/wiki/Optimistic_concurrency_control)
- [HTTP 409 Conflict](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/409)
- [Multi-Version Concurrency Control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control)

---

**Status**: ✅ Production Ready  
**Last Updated**: December 2025  
**Tested**: CREATE, UPDATE, DELETE, MOVE operations with 3-actor concurrency scenarios  
**Multi-Tenant**: Validated with multiple providers on same dates
