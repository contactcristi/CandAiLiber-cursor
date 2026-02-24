# 🎯 Time Slot Engine - Production-Ready Scheduling System

## Overview

**Time Slot Engine** is a complete multi-tenant scheduling system with advanced concurrency control, real-time availability detection, and gravitational optimization. Built for service providers who need robust, scalable time management.

### 🌟 Key Features

- ✅ **Optimistic Locking** - Prevents data loss from concurrent editing
- ✅ **Gravitational Optimization** - Physics-inspired automatic schedule organization
- ✅ **Real-Time Availability** - Instant availability checks and predictions
- ✅ **Multi-Tenant Ready** - Complete provider isolation
- ✅ **RESTful API** - 30 endpoints for complete slot management
- ✅ **Production Tested** - Validated with race condition scenarios

---

## 📁 Project Structure

```
/
├── api/                          # Backend API (PHP 8.x + MySQL)
│   ├── src/
│   │   ├── Controllers/          # HTTP request handlers
│   │   │   ├── SlotController.php
│   │   │   ├── AvailabilityController.php
│   │   │   ├── OptimizationController.php
│   │   │   ├── GravityController.php
│   │   │   └── HealthController.php
│   │   ├── Services/             # Business logic
│   │   │   ├── SlotService.php
│   │   │   ├── AvailabilityService.php
│   │   │   ├── OptimizationService.php
│   │   │   ├── GravitationalEngine.php
│   │   │   └── CacheService.php
│   │   ├── Models/               # Data entities
│   │   │   └── TimeSlot.php
│   │   ├── Database/             # DB connection
│   │   │   └── DatabaseConnection.php
│   │   ├── routes.php            # API endpoints
│   │   └── bootstrap.php         # App initialization
│   ├── database/
│   │   └── migrations/
│   │       └── 001_create_time_slots_schema.sql
│   ├── docs/                     # Complete documentation
│   │   ├── API-ENDPOINTS-COMPLETE.md  # Complete API reference
│   │   ├── OPTIMISTIC_LOCKING.md
│   │   ├── DEPLOYMENT.md
│   │   ├── DEPLOYMENT-FILE-MANAGER.md
│   │   ├── CACHE-ELIMINATION-CHANGELOG.md
│   │   └── gravity_rules_v1.md
│   ├── public/
│   │   ├── index.php             # API entry point
│   │   ├── diagnostic.html       # Health check UI
│   │   └── Comenzi-API.md        # Quick reference
│   ├── storage/
│   │   ├── logs/                 # Application logs
│   │   └── cache/                # Cache files (if used)
│   ├── composer.json
│   ├── .env                      # Environment config
│   └── README.md                 # API documentation
│
├── clientpart/                   # Frontend Dashboard
│   ├── index.html
│   ├── js/
│   │   ├── api.js                # API client
│   │   ├── api-config.js         # API configuration
│   │   ├── timeline-canvas.js    # Visual timeline
│   │   ├── timeline.js           # Timeline logic
│   │   ├── services-manager.js   # Services management
│   │   ├── settings-manager.js   # Settings management
│   │   └── app.js                # Main application
│   ├── css/
│   │   ├── dashboard.css
│   │   ├── timeline.css
│   │   └── services.css
│   ├── api/                      # Client-side API endpoints
│   │   ├── config.php
│   │   ├── settings.php
│   │   └── service.php
│   ├── data/
│   │   └── provider-config.json
│   └── README.md
│
├── auth-example/                 # Authentication server
│   ├── settings_api.php
│   └── settings-codes.json
│
├── .github/
│   └── instructions/
│       └── instructiuni.instructions.md
│
├── AUTH-FLOW.md                  # Authentication flow docs
├── brainstorming.md              # Development notes
├── PROPUNERI-UI.md               # UI proposals
├── AGENTS.MD                     # AI agent instructions
└── README.md                     # This file
```

---

## 🚀 Quick Start

### Prerequisites

- PHP 8.0+
- MySQL 8.0+ or MariaDB 10.5+
- Composer
- Apache with mod_rewrite

### Installation

1. **Clone Repository**

```bash
git clone https://github.com/your-repo/time-slot-engine.git
cd time-slot-engine
```

2. **Install Dependencies**

```bash
cd api
composer install --no-dev --optimize-autoloader
```

3. **Create Database**

```bash
mysql -u user -p database < database/migrations/001_create_time_slots_schema.sql
```

4. **Configure Environment**
   Edit `api/src/bootstrap.php`:

```php
define('DB_HOST', 'localhost');
define('DB_NAME', 'your_database');
define('DB_USER', 'your_user');
define('DB_PASS', 'your_password');
```

5. **Test Installation**

```bash
curl https://your-domain.com/api/health
```

Expected response:

```json
{
  "status": "healthy",
  "version": "1.0.0"
}
```

---

## 📖 Documentation

### Complete Guides

- **[API-ENDPOINTS-COMPLETE.md](./api/docs/API-ENDPOINTS-COMPLETE.md)** - Complete API documentation (all 30+ endpoints)
- **[OPTIMISTIC_LOCKING.md](./api/docs/OPTIMISTIC_LOCKING.md)** - Concurrency control guide
- **[DEPLOYMENT.md](./api/docs/DEPLOYMENT.md)** - Hosting setup instructions
- **[gravity_rules_v1.md](./api/docs/gravity_rules_v1.md)** - Gravitational engine rules

### Quick Links

- API Base URL: `https://api.emeniu.com/api`
- Health Check: `GET /health`
- Version Info: `GET /v1/health`

---

## 🔌 API Examples

### Get Slots for a Date

```bash
curl -X GET "https://api.emeniu.com/api/v1/provider/SpalBejan/slots/date/2029-03-10" \
  -H "X-API-Key: your-api-key"
```

### Create New Slot

```bash
curl -X POST "https://api.emeniu.com/api/v1/provider/SpalBejan/slots" \
  -H "X-API-Key: your-api-key" \
  -H "Content-Type: application/json" \
  -d '{
    "slot_date": "2029-03-10",
    "start_time": "10:00",
    "duration_minutes": 60,
    "slot_type": "BOOKING",
    "expected_version": 5
  }'
```

### Check Availability

```bash
curl -X GET "https://api.emeniu.com/api/v1/provider/SpalBejan/availability/now" \
  -H "X-API-Key: your-api-key"
```

---

## 🎯 Core Concepts

### Optimistic Locking

Every timeline has a version number. When editing, you must provide the `expected_version`. If someone else modified the timeline, you'll get a `409 Conflict` response.

```javascript
// 1. Load timeline
const response = await api.getSlotsByDate("2029-03-10");
const version = response.timeline_version; // Store this!

// 2. Make changes and save with version
await api.createSlot({
  ...slotData,
  expected_version: version // Must match current version!
});
```

### Gravitational Optimization

Slots have "mass" and "gravity" that pulls them together, eliminating gaps and optimizing density.

```bash
curl -X POST "https://api.emeniu.com/api/v1/provider/SpalBejan/gravitational-optimize" \
  -d '{"date": "2029-03-10", "max_iterations": 10}'
```

---

## 🧪 Testing

The system has been validated with comprehensive concurrency tests:

✅ **CREATE**: 3-actor concurrent creation with version conflicts  
✅ **UPDATE**: Simultaneous updates with proper conflict detection  
✅ **DELETE**: Concurrent deletions handled correctly  
✅ **MOVE**: Race conditions prevented during slot moves  
✅ **Multi-Provider**: Complete isolation between providers

---

## 🔒 Security

### Authentication

- API key required in `X-API-Key` header
- Per-provider key isolation
- Secure key storage

### Data Protection

- Multi-tenant data isolation via `provider_id`
- SQL injection prevention (PDO prepared statements)
- Optimistic locking prevents concurrent corruption

---

## 📊 Performance

- **Response Time**: <10ms for simple queries
- **Concurrency**: Handles 100+ concurrent users
- **Scalability**: 1000+ requests/hour per provider
- **Database**: Optimized with 15+ indexes

---

## 🛠️ Maintenance

### Cleanup Old Data

```bash
curl -X POST "https://api.emeniu.com/api/v1/provider/SpalBejan/timeline-versions/cleanup" \
  -H "X-API-Key: your-key" \
  -d '{"days_to_keep": 0}'
```

### Get Statistics

```bash
curl -X GET "https://api.emeniu.com/api/v1/provider/SpalBejan/timeline-versions/stats" \
  -H "X-API-Key: your-key"
```

### Reset Database (Destructive!)

```bash
curl -X POST "https://api.emeniu.com/api/v1/provider/SpalBejan/reset-database" \
  -H "X-API-Key: your-key" \
  -d '{"confirm": "RESET_ALL_DATA"}'
```

---

## 🏗️ Architecture

```
Client → API Gateway → Controllers → Services → Database
                                   → Models
                                   → Cache
```

- **Controllers**: HTTP request/response handling
- **Services**: Business logic and version checks
- **Models**: Data entities with validation
- **Database**: MySQL with optimized schema

---

## 🌍 Live Demo

**API**: https://api.emeniu.com/api  
**Frontend**: https://spalatoriebejan.com/clientpart  
**Auth**: https://api.emeniu.com/autentificare

---

## 📦 What's Included

- ✅ Complete API backend (PHP 8.x)
- ✅ Database migrations (MySQL)
- ✅ Frontend dashboard (HTML/JS)
- ✅ Authentication system
- ✅ Comprehensive documentation
- ✅ Deployment guides
- ✅ Health monitoring
- ✅ Cleanup utilities

---

## 🎓 Learn More

1. Start with **[PROJECT-OVERVIEW.md](./PROJECT-OVERVIEW.md)** for business context
2. Read **[API-ENDPOINTS-COMPLETE.md](./api/docs/API-ENDPOINTS-COMPLETE.md)** for technical details
3. Study **[OPTIMISTIC_LOCKING.md](./api/docs/OPTIMISTIC_LOCKING.md)** for concurrency
4. Follow **[DEPLOYMENT.md](./api/DEPLOYMENT.md)** for hosting

---

## 📞 Support

- **Documentation**: See `/docs` folder
- **Issues**: Check error logs in `api/storage/logs/`
- **Health Check**: `GET /health` endpoint
- **Version**: 1.0.0 (December 2025)

---

## 📜 License

Proprietary - All rights reserved

---

**Ready to deploy?** Follow the Quick Start guide above! 🚀
║ │ • api*key │ │ │ ║
║ │ • weburl │ │ Componente interne: │ ║
║ └─────────────────────────────┘ │ • SlotController │ ║
║ │ │ • GravityController │ ║
║ │ (2) Răspuns JSON │ • AvailabilityController │ ║
║ │ │ • SlotService │ ║
║ ▼ │ • GravitationalEngine │ ║
║ ┌─────────────────────────────┐ │ • CacheService │ ║
║ │ localStorage (browser) │ └──────────────────┬─────────────────────┘ ║
║ │ │ │ ║
║ │ auth = { │ │ (5) Query/Persist ║
║ │ providerId: "cristi", │ ▼ ║
║ │ admin: true, │ ┌────────────────────────────────────────┐ ║
║ │ expiresAt: 17356..., │ │ 4. BAZA DE DATE MySQL │ ║
║ │ expiresInDays: 30, │ │ │ ║
║ │ apiKey: "sk*...", │ │ Tabele: │ ║
║ │ weburl: "https://..." │ │ • time_slots (id, provider_id, date, │ ║
║ │ } │ │ start_time, duration, type, priority)│ ║
║ └─────────────────────────────┘ │ • slot_history │ ║
║ │ │ • optimization_sessions │ ║
║ │ (3) La reîncărcare pagină │ • system_metrics │ ║
║ │ verifică expirare └────────────────────────────────────────┘ ║
║ │ ║
║ └──► Dacă valid → sare direct la pasul (4) ║
║ Dacă expirat → arată formular cod → pasul (1) ║
║ ║
╚══════════════════════════════════════════════════════════════════════════════════╝

```

---

## 📊 Flux Detaliat de Interacțiuni

```

┌────────────────────────────────────────────────────────────────────────────────┐
│ FLUX AUTENTIFICARE │
├────────────────────────────────────────────────────────────────────────────────┤
│ │
│ UTILIZATOR DASHBOARD AUTH SERVER │
│ │ │ │ │
│ │──── Accesează URL ────►│ │ │
│ │ │ │ │
│ │ │◄─ Verifică localStorage ─│ │
│ │ │ │ │
│ │ ┌────┴────┐ │ │
│ │ │ Auth │ │ │
│ │ │ valid? │ │ │
│ │ └────┬────┘ │ │
│ │ │ │ │
│ │ ┌─────────┼─────────┐ │ │
│ │ │ DA │ │ NU/EXPIRAT │ │
│ │ ▼ │ ▼ │ │
│ │ Pornește │ Arată formular │ │
│ │ timeline │ "Cod de acces" │ │
│ │ │ │ │ │ │
│ │ │ │ │ │ │
│ │◄─────────────┘ │◄────────┤ │ │
│ │ │ │ │ │
│ │─── Introduce cod ─────►│ │ │ │
│ │ │────── POST {code} ──────►│ │
│ │ │ │ │
│ │ │◄─ {idprestator, admin, ──│ │
│ │ │ expires_in_days, │ │
│ │ │ api_key, weburl} │ │
│ │ │ │ │
│ │ │─► Salvează în localStorage │
│ │ │─► Setează CONFIG.API.PROVIDER_ID │
│ │ │─► Pornește timeline │
│ │ │ │ │
└────────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────────┐
│ FLUX OPERAȚIUNI SLOTURI │
├────────────────────────────────────────────────────────────────────────────────┤
│ │
│ DASHBOARD API BACKEND DATABASE │
│ │ │ │ │
│ │─── GET /provider/{id}/slots/date/2025-01-15 ────────────► │ │
│ │ │─── SELECT \* FROM time_slots─►│ │
│ │ │◄─── rows ────────────────────│ │
│ │◄─── [{slot1}, {slot2}...] ─│ │ │
│ │ │ │ │
│ │─── POST /provider/{id}/slots ────────────────────────────►│ │
│ │ {slot_date, start_time, duration_minutes, slot_type} │ │
│ │ │ │ │
│ │ │─► Validare + Conflict Check │ │
│ │ │─── INSERT INTO time_slots ──►│ │
│ │ │◄─── new slot id ─────────────│ │
│ │◄─── {success: true, slot} ─│ │ │
│ │ │ │ │
│ │─── POST /provider/{id}/gravitational-optimize ───────────►│ │
│ │ {date: "2025-01-15"} │ │ │
│ │ │─► GravitationalEngine.optimize() │
│ │ │ - Calculează forțe între sloturi │
│ │ │ - Mută sloturile pentru compactare │
│ │ │ - Elimină goluri │
│ │ │──── UPDATE time_slots ──────►│ │
│ │◄─── {optimized_slots} ─────│ │ │
│ │ │ │ │
└────────────────────────────────────────────────────────────────────────────────┘

````

---

## 🌐 Configurare URL-uri (api-config.js)

```javascript
window.API_CONFIG = {
  AUTH: {
    BASE_URL: "https://api.emeniu.com", // Server autentificare
    ENDPOINTS: { SETTINGS_API: "/settings_api.php" }
  },
  MAIN: {
    BASE_URL: "https://api.pentru.casa", // Backend API sloturi
    VERSION: "v1"
  }
};
````

---

## 🧩 Structura proiectului

```
├── api/                        # Backend PHP
│   ├── public/                 # Entry point (index.php)
│   ├── src/
│   │   ├── Controllers/        # SlotController, GravityController, etc.
│   │   ├── Services/           # SlotService, GravitationalEngine, etc.
│   │   ├── Models/             # TimeSlot
│   │   └── Database/           # DatabaseConnection
│   ├── database/migrations/    # Schema SQL
│   └── .env.example            # Configurări (copie în .env)
│
├── auth-example/               # Server de autentificare
│   ├── settings_api.php        # Endpoint validare coduri
│   └── settings-codes.json     # Configurări prestatori
│
├── clientpart/                 # Dashboard Frontend
│   ├── index.html              # Interfață principală
│   ├── css/                    # Stiluri
│   └── js/
│       ├── api-config.js       # URL-uri servere
│       ├── config.js           # Configurări client
│       ├── config-auth-manager.js  # Autentificare
│       ├── timeline-canvas.js  # Vizualizare timeline
│       └── app.js              # Logică principală
│
├── AUTH-FLOW.md                # Documentație autentificare
└── README.md                   # Acest fișier
```

---

## 🚀 1. Instalare rapidă

### 1.1. Cerințe

- PHP 8.1+ cu extensii: `pdo_mysql`, `json`, `mbstring`
- MySQL 8+
- Composer

### 1.2. Backend (api/)

> **📖 Pentru deployment complet pe Hostinger/shared hosting, vezi [api/DEPLOYMENT.md](api/DEPLOYMENT.md)**

```bash
cd api
composer install --no-dev --optimize-autoloader
cp .env.example .env
```

Editează `.env`:

```env
# Database
DB_HOST=localhost
DB_NAME=timeslots_db
DB_USER=utilizator
DB_PASS=parola

# CORS - domenii permise (separate cu virgulă)
CORS_ALLOWED_ORIGINS=https://zamolxes.eu,https://site-client.ro

# Rate limiting
RATE_LIMIT_ENABLED=true
API_RATE_LIMIT=100
```

Importă schema:

```bash
mysql -u utilizator -p timeslots_db < database/migrations/001_create_time_slots_schema.sql
```

### 1.3. Autentificare (auth-example/)

Copiază `settings_api.php` și `settings-codes.json` pe serverul PHP.

Configurează prestatorii în `settings-codes.json`:

```json
{
  "COD_PRESTATOR_1": {
    "weburl": "https://site-prestator.ro/clientpart",
    "idprestator": "prestator1",
    "admin": true,
    "expires_in_days": 30,
    "api_key": "sk_prestator1_prod_xxxxxxxxxxxxxxxx"
  }
}
```

### 1.4. Frontend (clientpart/)

Configurează `js/api-config.js`:

```js
window.API_CONFIG = {
  BASE_URL: "https://api.pentru.casa", // Backend-ul
  AUTH: {
    BASE_URL: "https://api.emeniu.com" // Server autentificare
  }
};
```

---

## 🔐 2. Sistem de autentificare

Sistemul folosește **autentificare cu cod** pentru prestatori:

1. Prestatorul accesează dashboard-ul
2. Introduce codul de acces (ex: `11111`)
3. `settings_api.php` validează codul și returnează:
   - `idprestator` - ID-ul unic în sistem
   - `admin` - acces la setări avansate
   - `expires_in_days` - durata sesiunii
   - `api_key` - pentru webhook-uri (opțional)
4. Dashboard-ul salvează sesiunea în localStorage

**Vezi [AUTH-FLOW.md](AUTH-FLOW.md) pentru detalii complete.**

---

## 📡 3. API Endpoints

**Complete API documentation with all 30+ endpoints:**

- **[API-ENDPOINTS-COMPLETE.md](./api/docs/API-ENDPOINTS-COMPLETE.md)** - Complete API reference (all endpoints, examples, bug fixes)

### Quick Examples

**Health Check:**

```bash
GET /health
GET /v1/health
```

**Slots Management:**

```bash
GET    /v1/provider/{provider_id}/slots/date/{date}
POST   /v1/provider/{provider_id}/slots
PUT    /v1/provider/{provider_id}/slots/{slot_id}
DELETE /v1/provider/{provider_id}/slots/{slot_id}
POST   /v1/provider/{provider_id}/slots/{slot_id}/split
POST   /v1/provider/{provider_id}/slots/merge
```

**Availability:**

```bash
GET /v1/provider/{provider_id}/availability/now
GET /v1/provider/{provider_id}/availability/next?duration=60
GET /v1/provider/{provider_id}/availability/suggest?duration=60&priority=high
```

**Optimization:**

```bash
POST /v1/provider/{provider_id}/gravitational-optimize
GET  /v1/provider/{provider_id}/optimized-slots/{date}
```

For complete request/response examples and all features, see the full documentation in `api/docs/`.

---

## 🖥️ 4. Dashboard Frontend

### Funcționalități

- **Timeline vizual** - vizualizare oră cu oră a programărilor
- **Drag & drop** - mutare programări cu mouse-ul
- **Optimizare automată** - motor gravitațional compactează programările
- **Multi-serviciu** - tipuri diferite de programări cu culori
- **Responsive** - funcționează pe desktop și mobil

### Configurare

`PROVIDER_ID` se setează automat după autentificare, nu trebuie hardcodat:

```js
// config.js - PROVIDER_ID e null până la autentificare
const CONFIG = {
  API: {
    BASE_URL: window.API_CONFIG.getVersionedUrl(),
    PROVIDER_ID: null, // Se setează dinamic
    TIMEOUT: 10000
  },
  TIMELINE: {
    START_HOUR: 8,
    END_HOUR: 18,
    GRAVITY_ENABLED: true
  }
};
```

---

## 🔒 5. Securitate

### CORS Configurat

Backend-ul și autentificarea folosesc CORS dinamic:

- Lista de origini permise în `.env`
- Nu se folosește wildcard `*` în producție

### Rate Limiting

- Limită per IP + provider_id
- Configurabil în `.env`
- Protecție împotriva abuse-ului

### API Keys

- Fiecare prestator poate avea un API key
- Folosit pentru webhook-uri și integrări externe

---

## 📊 6. Capacitate estimată

Cu un shared hosting mediu (4GB RAM, 4 CPU cores):

| Metric                   | Valoare |
| ------------------------ | ------- |
| Prestatori simultani     | 30-50   |
| Request-uri/secundă      | 50-100  |
| Sloturi per prestator/zi | 100+    |
| Timp răspuns mediu       | <200ms  |

---

## 🧪 7. Test rapid

1. Pornește backend-ul:

   ```bash
   cd api/public
   php -S localhost:8000
   ```

2. Testează health:

   ```bash
   curl http://localhost:8000/v1/health
   ```

3. Deschide dashboard-ul în browser
4. Introdu codul de acces
5. Creează o programare

---

## 📚 Documentație suplimentară

**API Backend:**

- [api/docs/API-ENDPOINTS-COMPLETE.md](api/docs/API-ENDPOINTS-COMPLETE.md) - **Complete API documentation (all endpoints)**
- [api/docs/DEPLOYMENT.md](api/docs/DEPLOYMENT.md) - **Deployment guide for Hostinger/shared hosting**
- [api/docs/OPTIMISTIC_LOCKING.md](api/docs/OPTIMISTIC_LOCKING.md) - Concurrency control
- [api/docs/gravity_rules_v1.md](api/docs/gravity_rules_v1.md) - Gravitational engine rules
- [api/README.md](api/README.md) - API overview

**Authentication & Client:**

- [AUTH-FLOW.md](AUTH-FLOW.md) - Complete authentication flow and setup
- [clientpart/README.md](clientpart/README.md) - Dashboard documentation

**Project Planning:**

- [brainstorming.md](brainstorming.md) - Development notes
- [PROPUNERI-UI.md](PROPUNERI-UI.md) - UI proposals

---

## ❓ Suport

Dacă ai nevoie de ajutor pentru:

- Deploy pe un hosting specific
- Configurare pentru business-ul tău
- Integrare cu alte sisteme

Contactează-mă cu detalii despre:

- Ce hosting folosești
- Ce tip de business (cabinet medical, salon, etc.)
- Ce funcționalități ai nevoie
