# Services Management API Documentation

Acest API permite gestionarea serviciilor pentru fiecare client în parte, salvate pe serverul frontend.

## Structura

```
partea2-html/
├── api/
│   ├── config.php          # Configurare și funcții comune
│   ├── get-services.php    # GET - obține serviciile unui client
│   ├── save-services.php   # POST - salvează toate serviciile unui client
│   └── service.php         # POST/PUT/DELETE - operații pe servicii individuale
├── data/
│   ├── default-services.json    # Serviciile clientului implicit
│   ├── client1-services.json    # Serviciile clientului client1
│   └── ...
└── .htaccess              # Configurare CORS și URL rewriting
```

## Endpoints API

### 1. Obținere servicii

```
GET /api/services?client=CLIENT_ID
GET /api/get-services.php?client=CLIENT_ID
```

**Răspuns:**

```json
{
  "services": [
    {
      "id": "service_123",
      "name": "Consultație generală",
      "duration": 30,
      "price": 150,
      "category": "STANDARD",
      "active": true,
      "createdAt": "2025-08-27T12:00:00Z"
    }
  ],
  "categories": ["STANDARD", "PREMIUM", "VIP"],
  "lastUpdated": "2025-08-27T12:00:00Z",
  "version": "1.0"
}
```

### 2. Salvare completă servicii

```
POST /api/services/save
POST /api/save-services.php
```

**Body:**

```json
{
  "services": [
    {
      "name": "Consultație generală",
      "duration": 30,
      "price": 150,
      "category": "STANDARD",
      "active": true
    }
  ]
}
```

### 3. Operații pe servicii individuale

#### Adăugare serviciu

```
POST /api/service?client=CLIENT_ID
```

**Body:**

```json
{
  "name": "Serviciu nou",
  "duration": 45,
  "price": 200,
  "category": "PREMIUM"
}
```

#### Actualizare serviciu

```
PUT /api/service?client=CLIENT_ID&id=SERVICE_ID
```

#### Ștergere serviciu

```
DELETE /api/service?client=CLIENT_ID&id=SERVICE_ID
```

## Categorii Disponibile

- **STANDARD** - categoria implicită
- **PREMIUM** - servicii premium
- **VIP** - servicii VIP

## Validări

### Serviciu Valid:

- `name`: string, obligatoriu
- `duration`: număr pozitiv (minute)
- `price`: număr non-negativ (RON)
- `category`: una din ["STANDARD", "PREMIUM", "VIP"]

## Securitate

- CORS activat pentru frontend
- Directorul `data/` este protejat (nu este accesibil direct)
- Client ID este sanitizat pentru a preveni path traversal
- Validare strictă a datelor de intrare

## Utilizare în JavaScript

```javascript
// Încărcare servicii
const response = await fetch("/api/services?client=myClient");
const data = await response.json();

// Salvare servicii
await fetch("/api/services/save", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ services: servicesArray })
});

// Adăugare serviciu
await fetch("/api/service?client=myClient", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    name: "Serviciu nou",
    duration: 30,
    price: 150,
    category: "STANDARD"
  })
});
```

## Fișiere de Date

Fișierele JSON sunt salvate în formatul:

```json
{
    "services": [...],
    "categories": ["STANDARD", "PREMIUM", "VIP"],
    "lastUpdated": "2025-08-27T12:00:00Z",
    "version": "1.0"
}
```

Fiecare client are propriul fișier: `{CLIENT_ID}-services.json`
