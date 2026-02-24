# 🎯 DEPLOYMENT PE api.emeniu.com - Ghid complet

## 📋 **INTRODUCERE**

Acest ghid descrie instalarea Time Slot Engine pe subdomeniul `api.emeniu.com` cu structura:

```
api.emeniu.com/
├── autentificare/     ← Sistemul de autentificare cu coduri
│   ├── settings_api.php
│   └── settings-codes.json
├── api/               ← Backend-ul Time Slot Engine
│   ├── public/
│   ├── src/
│   ├── vendor/
│   └── ...
└── (nimic în rădăcină - doar .htaccess)
```

**URL-uri finale:**

- **Autentificare:** `https://api.emeniu.com/autentificare/settings_api.php`
- **API Backend:** `https://api.emeniu.com/api/v1/...`

---

## 🚀 **PASUL 1: PREGĂTEȘTE PROIECTUL LOCAL**

### **1.1 Instalează Composer (dacă nu ai)**

**Windows:**

1. Descarcă: https://getcomposer.org/Composer-Setup.exe
2. Rulează installerul
3. Verifică în CMD: `composer --version`

**Mac:**

```bash
brew install composer
```

### **1.2 Instalează dependențele**

```cmd
cd C:\calea\ta\api
composer install --no-dev --optimize-autoloader
```

**✅ Succes:** Folder `vendor/` creat cu librăriile necesare.

---

## 🗄️ **PASUL 2: BAZA DE DATE**

### **2.1 Creează baza de date în Hostinger**

1. **hPanel → Databases → Create Database**
2. Completează:
   - Database name: `timeslots`
   - Username: `slot_user`
   - Password: (generează și salvează!)

**📝 Notează datele complete:**

```
DB_HOST=localhost
DB_NAME=u123456789_timeslots
DB_USERNAME=u123456789_slot_user
DB_PASSWORD=parola_generata
```

### **2.2 Importă schema**

1. **phpMyAdmin → Import**
2. Selectează: `database/migrations/001_create_time_slots_schema.sql`
3. Click **Go**

---

## 📁 **PASUL 3: ÎNCARCĂ FIȘIERELE**

### **3.1 Creează structura de directoare**

În **File Manager**, navighează la folderul subdomeniu-lui `api.emeniu.com` (de obicei `domains/api.emeniu.com/public_html`):

```
public_html/              ← sau domains/api.emeniu.com/public_html
├── autentificare/       ← creează acest folder
└── api/                 ← creează acest folder
```

### **3.2 Încarcă modulul de autentificare**

În folderul `autentificare/`, încarcă din `auth-example/`:

- `settings_api.php`
- `settings-codes.json`

### **3.3 Încarcă backend-ul API**

**Metoda recomandată (ZIP):**

1. Arhivează local folderul `api/` ca ZIP
2. Încarcă ZIP-ul în `public_html/`
3. Extrage și mută conținutul în `api/`

### **3.4 Structura finală verificată**

```
public_html/
├── .htaccess             ← pentru rutare (vezi Pasul 4.3)
├── autentificare/
│   ├── settings_api.php
│   └── settings-codes.json
└── api/
    ├── public/
    │   ├── index.php
    │   └── .htaccess
    ├── src/
    ├── vendor/           ← OBLIGATORIU!
    ├── storage/
    │   ├── cache/
    │   └── logs/
    ├── database/
    ├── .env
    └── composer.json
```

---

## ⚙️ **PASUL 4: CONFIGURARE**

### **4.1 Configurează api/.env**

```bash
# Environment
APP_ENV=production
APP_DEBUG=false

# Database
DB_HOST=localhost
DB_NAME=u123456789_timeslots
DB_USERNAME=u123456789_slot_user
DB_PASSWORD=parola_ta_aici

# CORS - permite frontend-urile
CORS_ALLOWED_ORIGINS=https://emeniu.com,https://www.emeniu.com,https://api.emeniu.com

# API Key Authentication
API_KEY_AUTH_ENABLED=true
API_ALLOW_ADMIN_CROSS_ACCESS=false

# Cache & Logging
CACHE_ENABLED=true
LOG_ENABLED=true
```

**Variabile API Key Authentication:**

- `API_KEY_AUTH_ENABLED=true` - Activează validarea X-API-Key header
- `API_ALLOW_ADMIN_CROSS_ACCESS=false` - Dacă true, admin-ii pot accesa orice provider

### **4.2 Configurează autentificare/settings-codes.json**

```json
{
  "DEMO1": {
    "weburl": "https://emeniu.com",
    "idprestator": "restaurant1",
    "admin": true,
    "expires_in_days": 30,
    "api_key": "sk_restaurant1_prod_xxxxx",
    "api_base_url": "https://api.emeniu.com/api"
  },
  "CLIENT2": {
    "weburl": "https://altsite.ro",
    "idprestator": "client2",
    "admin": false,
    "expires_in_days": 30,
    "api_base_url": "https://api.emeniu.com/api"
  }
}
```

### **4.3 Creează .htaccess în rădăcină (public_html/)**

```apache
RewriteEngine On

# Securitate - blochează fișiere sensibile
<FilesMatch "^\.">
    Order allow,deny
    Deny from all
</FilesMatch>

# Cererile către /api/* merg la api/public/index.php (păstrează PATH_INFO)
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^api(/.*)?$ api/public/index.php [QSA,L]

# Cererile către /autentificare/* rămân așa
RewriteRule ^autentificare/(.*)$ autentificare/$1 [L]

# Redirecționează rădăcina către API info
RewriteRule ^$ api/public/index.php [L]
```

**⚠️ IMPORTANT:** Regula `^api(/.*)?$` trimite toate cererile `/api/*` către `index.php` păstrând calea completă. Slim Framework folosește base path `/api` configurat automat în `bootstrap.php`.

### **4.4 Verifică api/public/.htaccess**

```apache
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.php [QSA,L]
```

---

## 🔒 **PASUL 5: PERMISIUNI**

### **5.1 Foldere**

| Folder               | Permisiuni | Notă         |
| -------------------- | ---------- | ------------ |
| `autentificare/`     | 755        |              |
| `api/`               | 755        |              |
| `api/public/`        | 755        |              |
| `api/src/`           | 755        |              |
| `api/vendor/`        | 755        |              |
| `api/storage/`       | 755        |              |
| `api/storage/cache/` | **777**    | Obligatoriu! |
| `api/storage/logs/`  | **777**    | Obligatoriu! |

### **5.2 Fișiere**

| Fișier                              | Permisiuni | Notă      |
| ----------------------------------- | ---------- | --------- |
| `autentificare/settings_api.php`    | 644        |           |
| `autentificare/settings-codes.json` | **600**    | Sensibil! |
| `api/.env`                          | **600**    | Sensibil! |
| `api/public/index.php`              | 644        |           |
| `api/public/.htaccess`              | 644        |           |
| `.htaccess` (rădăcină)              | 644        |           |

---

## 🧪 **PASUL 6: TESTEAZĂ INSTALAREA**

### **6.1 Test autentificare**

**Request:**

```http
POST https://api.emeniu.com/autentificare/settings_api.php
Content-Type: application/json

{"code": "DEMO1"}
```

**Răspuns așteptat:**

```json
{
  "success": true,
  "weburl": "https://emeniu.com",
  "idprestator": "restaurant1",
  "admin": true,
  "expires_in_days": 30,
  "api_key": "sk_restaurant1_prod_xxxxx",
  "api_base_url": "https://api.emeniu.com/api"
}
```

### **6.2 Test API health**

**Request:**

```http
GET https://api.emeniu.com/api/v1/health
```

**Răspuns așteptat:**

```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "database": "connected",
    "cache": "operational"
  }
}
```

### **6.3 Test creare slot**

**Request (cu API Key):**

```http
POST https://api.emeniu.com/api/v1/provider/restaurant1/slots
Content-Type: application/json
X-API-Key: sk_restaurant1_prod_xxxxx

{
  "slot_date": "2025-12-15",
  "start_time": "10:00:00",
  "duration_minutes": 60,
  "slot_type": "BOOKING"
}
```

### **6.4 Test API Key - Acces neautorizat**

**Request (fără API Key):**

```http
GET https://api.emeniu.com/api/v1/provider/restaurant1/slots/date/2025-12-15
```

**Răspuns așteptat (401):**

```json
{
  "success": false,
  "error": "API key required",
  "message": "Missing X-API-Key header"
}
```

**Request (API Key greșit pentru provider):**

```http
GET https://api.emeniu.com/api/v1/provider/restaurant1/slots/date/2025-12-15
X-API-Key: sk_altprovider_prod_xxxxx
```

**Răspuns așteptat (403):**

```json
{
  "success": false,
  "error": "Access denied",
  "message": "API key not authorized for this provider"
}
```

---

## 🚨 **PASUL 7: DEPANARE**

### **Problema: 500 Internal Server Error**

**Verifică:**

1. `vendor/` există și e complet
2. `storage/cache/` și `storage/logs/` au permisiuni 777
3. `.env` are datele corecte de database

### **Problema: 404 Not Found pentru /api/**

**Soluții:**

1. Verifică `.htaccess` în rădăcină - trebuie să conțină regula `RewriteRule ^api(/.*)?$ api/public/index.php [QSA,L]`
2. Verifică `api/public/.htaccess` există
3. Activează `mod_rewrite` în PHP Configuration (Hostinger)
4. Verifică că `api/src/bootstrap.php` setează corect base path-ul `/api` (vezi secțiunea Slim Base Path mai jos)

### **Problema: "Not found" de la Slim (500 cu mesaj "Not found")**

**Cauză:** Slim nu primește calea corectă sau base path-ul nu e setat.

**Soluții:**

1. Verifică că `bootstrap.php` conține codul pentru detectarea automată a base path-ului `/api`
2. Asigură-te că `.htaccess` din rădăcină folosește `[QSA,L]` și NU rescrie calea

### **Problema: CORS errors în browser**

**Verifică:**

1. `CORS_ALLOWED_ORIGINS` în `.env` include domeniul frontend-ului
2. `weburl` în `settings-codes.json` corespunde cu site-ul

### **Problema: Autentificare eșuează**

**Verifică:**

1. Codul există în `settings-codes.json`
2. `weburl` corespunde exact cu originea cererii
3. Fișierul JSON e valid (fără virgulă trailing)

### **Problema: Database connection failed**

**Verifică:**

1. Numele bazei de date are prefixul Hostinger (ex: `u123456789_`)
2. Username-ul are prefixul Hostinger
3. Parola e exactă (fără spații)

---

## 📊 **PASUL 8: ÎNTREȚINERE**

### **8.1 Curățare lunară**

```
api/storage/logs/   → șterge fișierele mai vechi de 7 zile
api/storage/cache/  → șterge toate fișierele .cache
```

### **8.2 Backup recomandat**

1. **Baza de date:** phpMyAdmin → Export → SQL
2. **Configurări:** Descarcă `.env` și `settings-codes.json`

### **8.3 Monitorizare**

Verifică periodic:

- `https://api.emeniu.com/api/v1/health` → răspuns < 2 secunde
- Log-uri pentru erori în `api/storage/logs/`

---

## 🔗 **URL-URI FINALE**

| Funcție           | URL                                                                       |
| ----------------- | ------------------------------------------------------------------------- |
| **Autentificare** | `https://api.emeniu.com/autentificare/settings_api.php`                   |
| **Health Check**  | `https://api.emeniu.com/api/v1/health`                                    |
| **API Root**      | `https://api.emeniu.com/api/`                                             |
| **Sloturi**       | `https://api.emeniu.com/api/v1/provider/{id}/slots/date/{date}`           |
| **Creare slot**   | `POST https://api.emeniu.com/api/v1/provider/{id}/slots`                  |
| **Availability**  | `https://api.emeniu.com/api/v1/provider/{id}/availability/now`            |
| **Optimizare**    | `POST https://api.emeniu.com/api/v1/provider/{id}/optimized-slots/{date}` |

---

## 📝 **MODIFICĂRI NECESARE ÎN FRONTEND**

După deployment, actualizează configurarea în frontend:

```javascript
// În api-config.js sau config.js
const CONFIG = {
  // Noul endpoint de autentificare
  API_AUTH_URL: "https://api.emeniu.com/autentificare/settings_api.php",

  // Noul API base URL
  API_BASE_URL: "https://api.emeniu.com/api"

  // ... restul configurărilor
};
```

---

## 🎯 **SUMAR STRUCTURĂ FINALĂ**

```
api.emeniu.com (public_html sau domains/api.emeniu.com/public_html)
│
├── .htaccess                    ← Rutare principală
│
├── autentificare/
│   ├── settings_api.php         ← POST /autentificare/settings_api.php
│   └── settings-codes.json      ← Coduri și configurări (600!)
│
└── api/
    ├── .env                     ← Configurare (600!)
    ├── composer.json
    ├── public/
    │   ├── index.php            ← Entry point API
    │   └── .htaccess            ← Rutare Slim
    ├── src/
    │   ├── bootstrap.php        ← Configurare Slim + base path /api
    │   ├── routes.php           ← Definire rute
    │   ├── Controllers/
    │   ├── Services/
    │   ├── Models/
    │   └── ...
    ├── vendor/                  ← Dependențe Composer
    ├── storage/
    │   ├── cache/               ← 777
    │   └── logs/                ← 777
    └── database/
        └── migrations/
```

---

## 🔧 **SLIM BASE PATH - Configurare Tehnică**

Fișierul `api/src/bootstrap.php` conține codul care detectează automat base path-ul:

```php
// Set base path pentru deployment în subdirector /api
$basePath = '';
$requestUri = $_SERVER['REQUEST_URI'] ?? '';

// Dacă REQUEST_URI începe cu /api, setăm base path
if (strpos($requestUri, '/api/') === 0 || $requestUri === '/api') {
    $basePath = '/api';
}

if ($basePath) {
    $app->setBasePath($basePath);
}
```

**Cum funcționează:**

1. Cererea `GET /api/v1/health` ajunge la server
2. `.htaccess` din rădăcină o trimite la `api/public/index.php` (fără a modifica `REQUEST_URI`)
3. `bootstrap.php` detectează că URI-ul începe cu `/api` și setează base path-ul
4. Slim potrivește `/v1/health` cu ruta definită în `routes.php`

---

**✅ Avantaje:**

- Separare clară autentificare / API
- URL-uri curate și logice
- Fișiere sensibile protejate
- Ușor de actualizat independent
- Structură profesională și scalabilă

---

_Ultima actualizare: Decembrie 2025_
