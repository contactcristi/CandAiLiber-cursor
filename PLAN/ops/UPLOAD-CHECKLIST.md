# 📤 Files to Upload to Server

## ⚠️ IMPORTANT: Upload these files for full functionality

### 1. Core API Files (MUST UPLOAD)

```
api/src/Services/SlotService.php
api/src/Controllers/SlotController.php
api/src/routes.php
```

**Why**: These contain the new features:

- `resetDatabaseToFresh()` method
- `cleanupOldTimelineVersions()` method
- `getTimelineVersionsStats()` method
- `resetDatabase()` endpoint
- `cleanupTimelineVersions()` endpoint
- `getTimelineVersionsStats()` endpoint
- Reset database route

---

### 2. Test Endpoints After Upload

#### A. Get Statistics

```bash
curl -X GET "https://api.emeniu.com/api/v1/provider/SpalBejan/timeline-versions/stats" \
  -H "X-API-Key: sk_spalbejan_prod_xxxxxxxxxxxxxxxx"
```

**Expected Response**:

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

#### B. Test Cleanup

```bash
curl -X POST "https://api.emeniu.com/api/v1/provider/SpalBejan/timeline-versions/cleanup" \
  -H "X-API-Key: sk_spalbejan_prod_xxxxxxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{"days_to_keep": 0}'
```

**Expected Response**:

```json
{
  "success": true,
  "message": "Timeline versions cleanup completed",
  "deleted_count": 0,
  "cutoff_date": "2025-12-07"
}
```

#### C. Test Reset (Safety Check)

```bash
# Should FAIL with wrong confirmation
curl -X POST "https://api.emeniu.com/api/v1/provider/SpalBejan/reset-database" \
  -H "X-API-Key: sk_spalbejan_prod_xxxxxxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{"confirm": "WRONG"}'
```

**Expected Response (400)**:

```json
{
  "success": false,
  "error": "CONFIRMATION_REQUIRED",
  "message": "You must provide {\"confirm\": \"RESET_ALL_DATA\"} to execute this destructive operation"
}
```

---

### 3. Documentation Files (OPTIONAL - for reference)

These are already in Git but useful to have on server:

```
PROJECT-OVERVIEW.md
CLEANUP-SUMMARY.md
README.md (updated)
api/docs/API-COMPLETE-REFERENCE.md
api/docs/OPTIMISTIC_LOCKING.md
```

---

### 4. Verification Checklist

After upload, verify:

- [ ] Statistics endpoint works
- [ ] Cleanup endpoint works
- [ ] Reset endpoint requires confirmation
- [ ] All existing endpoints still work
- [ ] No PHP errors in logs
- [ ] Health check passes

---

### 5. Existing Features (No Upload Needed)

These were already uploaded and work:

✅ GET /slots/date/{date}  
✅ POST /slots (with optimistic locking)  
✅ PUT /slots/{id}  
✅ DELETE /slots/{id}  
✅ POST /slots/{id}/move  
✅ GET /timeline-version  
✅ GET /availability/\*

---

## 🚨 CRITICAL: Mapping Fix Already Uploaded

The `date` → `slot_date` mapping in `SlotController.php` was already uploaded (you tested it).

If you get "Undefined array key 'slot_date'" errors, re-upload `api/src/Controllers/SlotController.php`.

---

## 📝 Upload Order (Recommended)

1. **Backup current files** (download from server first)
2. **Upload SlotService.php** (has new methods)
3. **Upload SlotController.php** (has new endpoints)
4. **Upload routes.php** (has new routes)
5. **Test each endpoint** (statistics, cleanup, reset safety)
6. **Verify existing features** still work

---

## ⚡ Quick Upload Commands (if using SSH/FTP)

### Using SCP (if you have SSH access)

```bash
scp api/src/Services/SlotService.php user@server:/path/to/api/src/Services/
scp api/src/Controllers/SlotController.php user@server:/path/to/api/src/Controllers/
scp api/src/routes.php user@server:/path/to/api/src/
```

### Using FTP

Upload these 3 files to their respective locations:

- `api/src/Services/SlotService.php`
- `api/src/Controllers/SlotController.php`
- `api/src/routes.php`

---

## 🎯 What's New (After Upload)

### New Endpoints Available:

1. `GET /timeline-versions/stats` - Database statistics
2. `POST /timeline-versions/cleanup` - Remove old versions
3. `POST /reset-database` - Complete system reset

### New Service Methods:

- `cleanupOldTimelineVersions($daysToKeep)`
- `getTimelineVersionsStats()`
- `resetDatabaseToFresh()`

### Safety Features:

- Reset requires explicit confirmation string
- Cleanup has configurable retention period
- Statistics are read-only (safe to call)

---

## 📊 Expected Server State After Upload

### Before Upload:

- 27 working endpoints
- No cleanup utilities
- No statistics endpoint
- No reset capability

### After Upload:

- 30 working endpoints ✅
- Automated cleanup available ✅
- Statistics monitoring ✅
- Safe reset with confirmation ✅

---

**Status**: Ready to upload  
**Risk Level**: Low (adding new features, not modifying existing)  
**Rollback**: Keep backup of 3 files before upload  
**Testing Time**: 5 minutes after upload
