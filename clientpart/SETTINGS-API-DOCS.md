# Settings Management API Documentation

## Overview

Sistemul de management al setărilor permite salvarea și încărcarea setărilor utilizatorului pe serverul frontend în fișiere JSON, similar cu sistemul de servicii.

## API Endpoints

### GET /api/settings.php?client={clientId}

Încarcă setările pentru un client specificat.

**Response:**

- Returnează setările salvate + valorile default pentru câmpurile lipsă
- Dacă nu există fișier salvat, returnează doar setările default

### POST /api/settings.php?client={clientId}

Salvează setările pentru un client specificat.

**Request Body:** JSON cu structura de setări
**Response:** Confirmarea salvării + setările salvate

## Structura Setărilor

```json
{
  "prestator": {
    "id": "dentist123",
    "name": "Dr. Example",
    "email": "doctor@example.com"
  },
  "availablePrestators": [
    {
      "id": "dentist123",
      "name": "Dr. Example",
      "email": "doctor@example.com",
      "specialization": "Dentistry"
    }
  ],
  "timeline": {
    "startHour": 3,
    "endHour": 24,
    "gravityDirection": "up",
    "gravityEnabled": true
  },
  "ui": {
    "refreshInterval": 180000,
    "autoRefresh": true,
    "showAnimations": true,
    "defaultViewDate": "2025-08-27"
  },
  "api": {
    "baseUrl": "https://api.pentru.casa",
    "timeout": 30000,
    "retryAttempts": 3
  }
}
```

## Frontend Integration

### JavaScript Settings Manager

- `window.settingsManager` - instanța globală
- `window.settingsManagerServer` - aceeași instanță pentru claritate

### Metode Principale

- `await settingsManager.setPrestator(prestator)` - Setează prestatorul
- `await settingsManager.setTimeline(timeline)` - Setează setările timeline
- `await settingsManager.setUI(ui)` - Setează setările UI
- `await settingsManager.updateSetting(section, key, value)` - Actualizează o setare specifică
- `settingsManager.getSetting(section, key, default)` - Citește o setare
- `settingsManager.isGravityEnabled()` - Verifică dacă gravity este activat
- `settingsManager.getCurrentDate()` - Obține data curentă

### Compatibility

Sistemul menține compatibilitatea cu codul existent care folosește `window.settingsManager`.

## File Storage

- Locație: `partea2-html/data/{clientId}-settings.json`
- Format: JSON pretty-printed cu UTF-8
- Backup: Nu mai folosește localStorage ca backup

## Migration

Nu există migrare automată din localStorage. Utilizatorii vor începe cu setările default și le vor personaliza conform preferințelor.

## Examples

### Load Settings

```javascript
// Settings se încarcă automat la inițializare
await settingsManager.waitForInitialization();
console.log(settingsManager.getPrestator());
```

### Update Single Setting

```javascript
await settingsManager.updateSetting("timeline", "startHour", 8);
await settingsManager.updateSetting("ui", "autoRefresh", false);
```

### Bulk Update

```javascript
await settingsManager.setTimeline({
  startHour: 8,
  endHour: 20,
  gravityEnabled: false
});
```

### Reset to Defaults

```javascript
await settingsManager.resetToDefaults();
```
