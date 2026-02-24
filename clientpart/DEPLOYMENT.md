# 🎯 DEPLOYMENT CLIENTPART - Ghid Complet

## 📋 **INTRODUCERE**

Acest ghid descrie instalarea **Time Slot Dashboard** (clientpart) care funcționează cu API-ul de la `api.emeniu.com`.

**Arhitectură:**

```
┌─────────────────────────────────────────────────────────────────┐
│                         UTILIZATOR                              │
│                             │                                   │
│                             ▼                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │          CLIENTPART (Dashboard HTML/JS)                  │   │
│  │          https://zamolxes.eu/partea2-html/               │   │
│  │          sau https://emeniu.com/clientpart/              │   │
│  └──────────────────────────────────────────────────────────┘   │
│                             │                                   │
│           1. Autentificare cu cod                               │
│                             ▼                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │     AUTENTIFICARE                                        │   │
│  │     https://api.emeniu.com/autentificare/                │   │
│  │     → Returnează: provider_id + api_key                  │   │
│  └──────────────────────────────────────────────────────────┘   │
│                             │                                   │
│           2. Cereri API cu X-API-Key                            │
│                             ▼                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │     API BACKEND                                          │   │
│  │     https://api.emeniu.com/api/v1/...                    │   │
│  │     → Validează X-API-Key + provider_id                  │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔐 **FLUX AUTENTIFICARE**

### **Cum funcționează:**

1. **Utilizatorul introduce codul de acces** (ex: `11111`, `MaE25`)
2. **Clientpart trimite codul** la `/autentificare/settings_api.php`
3. **Serverul returnează:**
   ```json
   {
     "success": true,
     "idprestator": "cristi",
     "admin": true,
     "api_key": "sk_cristi_prod_xxxxxxxxxxxxxxxx",
     "api_base_url": "https://api.emeniu.com/api"
   }
   ```
4. **Clientpart salvează** `api_key` în localStorage
5. **Toate cererile API** includ header-ul `X-API-Key`
6. **Backend-ul validează** că API key-ul corespunde cu provider_id din URL

---

## 📁 **STRUCTURA FIȘIERELOR**

```
clientpart/
├── index.html                 # Dashboard principal
├── DEPLOYMENT.md              # Această documentație
├── README.md                  # Documentație legacy
│
├── css/
│   ├── dashboard.css          # Stiluri generale
│   ├── services.css           # Stiluri servicii
│   └── timeline.css           # Stiluri timeline
│
├── js/
│   ├── api-config.js          # ⚙️ URL-uri API (IMPORTANT)
│   ├── config.js              # Configurare aplicație
│   ├── api.js                 # Client API cu X-API-Key
│   ├── config-auth-manager.js # Manager autentificare
│   ├── settings-manager.js    # Manager setări
│   ├── services-config.js     # Configurare servicii
│   ├── services.js            # Manager servicii
│   ├── timeline.js            # Manager timeline
│   ├── timeline-canvas.js     # Canvas timeline
│   └── app.js                 # Inițializare aplicație
│
└── api/                       # API-uri PHP locale pentru setări
    ├── config.php             # Configurare API local
    ├── settings.php           # Endpoint setări (GET/POST)
    ├── get-settings.php       # Citire setări
    ├── save-settings.php      # Salvare setări
    ├── service.php            # Endpoint servicii
    ├── get-services.php       # Citire servicii
    ├── save-services.php      # Salvare servicii
    └── settings-config.php    # Configurare comună
```

**📍 Notă despre directorul `api/`:**
Acest director conține API-uri PHP **locale** pentru gestionarea setărilor și serviciilor specifice fiecărui client. Este diferit de API-ul principal de la `api.emeniu.com` care gestionează sloturile și programările.

```

---

## 🚀 **PASUL 1: UPLOAD FIȘIERE**

### **1.1 Alege destinația**

Clientpart-ul poate fi instalat în **ORICE director** pe orice server web:

```

✅ https://zamolxes.eu/partea2-html/
✅ https://emeniu.com/clientpart/
✅ https://spalatoriebejan.com/programari/
✅ https://clinica-mea.ro/dashboard/rezervari/
✅ https://example.com/ (chiar și în rădăcină)

````

**📍 Unde se configurează acest lucru?**

În fișierul `settings-codes.json` de pe serverul API (`api.emeniu.com/autentificare/`):

```json
{
  "CODUL_TAU": {
    "weburl": "https://site-ul-tau.com/directorul-ales",
    ...
  }
}
````

### **1.2 Cum funcționează validarea `weburl`?**

Serverul de autentificare verifică **originea cererii** (domeniul) contra valorii `weburl`:

| weburl configurat               | Cerere de la                 | Rezultat         |
| ------------------------------- | ---------------------------- | ---------------- |
| `https://emeniu.com/clientpart` | `https://emeniu.com`         | ✅ Acceptat      |
| `https://emeniu.com/clientpart` | `https://emeniu.com/alt-dir` | ✅ Acceptat      |
| `https://emeniu.com/clientpart` | `https://alt-site.ro`        | ❌ Respins (403) |

**⚠️ Important:** Validarea verifică că **domeniul** corespunde, nu calea exactă. Aceasta permite:

- Mutarea clientpart-ului în alt director fără modificări pe server
- Testare locală dacă adaugi `http://localhost:xxxx` în `weburl`

### **1.3 Încarcă fișierele**

Uploadează tot conținutul directorului `clientpart/` pe server, **inclusiv** directorul `api/`.

**📍 Directorul `api/` este necesar** pentru funcționalitățile locale de setări și servicii. Serverul web trebuie să suporte PHP pentru aceste endpoint-uri.

---

## ⚙️ **PASUL 2: CONFIGURARE**

### **2.1 Editează `js/api-config.js`**

```javascript
const API_CONFIG = {
  // Endpoint autentificare
  AUTH: {
    BASE_URL: "https://api.emeniu.com/autentificare",
    SETTINGS_ENDPOINT: "/settings_api.php"
  },

  // API principal
  MAIN: {
    BASE_URL: "https://api.emeniu.com/api",
    VERSION: "v1"
  },

  // Metodă helper pentru URL complet
  getVersionedUrl: function () {
    return `${this.MAIN.BASE_URL}/${this.MAIN.VERSION}`;
  },

  getAuthUrl: function () {
    return `${this.AUTH.BASE_URL}${this.AUTH.SETTINGS_ENDPOINT}`;
  }
};
```

### **2.2 Verifică `js/config.js`**

```javascript
const CONFIG = {
  API: {
    BASE_URL: window.API_CONFIG.getVersionedUrl(),
    PROVIDER_ID: null, // Se setează automat după autentificare
    TIMEOUT: 10000
  }

  // ... restul configurărilor
};
```

### **2.3 Verifică integrarea X-API-Key în `js/api.js`**

Fișierul `api.js` trebuie să conțină:

```javascript
class TimeSlotAPI {
  constructor() {
    // ...
    this.apiKey = null; // Se setează din auth
  }

  // Metodă pentru a obține API key
  getApiKey() {
    if (this.apiKey) return this.apiKey;

    // Din configAuthManager
    if (window.configAuthManager?.auth?.apiKey) {
      return window.configAuthManager.auth.apiKey;
    }

    // Din localStorage
    try {
      const auth = JSON.parse(localStorage.getItem("auth"));
      if (auth?.apiKey) return auth.apiKey;
    } catch (e) {}

    return null;
  }

  async makeRequest(method, endpoint, data = null) {
    const headers = {
      "Content-Type": "application/json"
    };

    // Adaugă X-API-Key
    const apiKey = this.getApiKey();
    if (apiKey) {
      headers["X-API-Key"] = apiKey;
    }

    // ... restul metodei
  }
}
```

---

## 🔒 **PASUL 3: CONFIGURARE PE SERVER API**

### **3.1 Adaugă codul în `settings-codes.json`**

Pe serverul API (`api.emeniu.com/autentificare/settings-codes.json`):

```json
{
  "CODUL_TAU": {
    "weburl": "https://site-ul-tau.com",
    "idprestator": "provider_id_unic",
    "admin": true,
    "expires_in_days": 30,
    "api_key": "sk_provider_prod_generatAleator123",
    "api_base_url": "https://api.emeniu.com/api"
  }
}
```

**📍 Explicație câmpuri:**

| Câmp              | Descriere                                                     | Exemplu                      |
| ----------------- | ------------------------------------------------------------- | ---------------------------- |
| `weburl`          | **Domeniul** de unde se pot face cereri (fără trailing slash) | `https://emeniu.com`         |
| `idprestator`     | ID-ul unic al provider-ului în baza de date                   | `cristi`, `SpalBejan`        |
| `admin`           | Dacă are drepturi de administrare                             | `true` / `false`             |
| `expires_in_days` | Câte zile rămâne valid token-ul în browser                    | `30`                         |
| `api_key`         | Cheia pentru autentificare API                                | `sk_...`                     |
| `api_base_url`    | URL-ul de bază al API-ului                                    | `https://api.emeniu.com/api` |

**⚠️ Important despre `weburl`:**

- Pune **doar domeniul**, nu calea completă
- Exemplu corect: `https://emeniu.com`
- NU: `https://emeniu.com/clientpart/`
- Aceasta permite mutarea clientpart-ului în orice director

### **3.2 Generează API Key unic**

Format recomandat: `sk_{provider}_{env}_{random}`

Exemplu: `sk_cristi_prod_a1b2c3d4e5f6g7h8`

---

## 🧪 **PASUL 4: TESTARE**

### **4.1 Test autentificare**

1. Deschide clientpart-ul în browser
2. Introdu codul de acces
3. Verifică în Console (F12):
   ```
   [ConfigAuth] Configuration received: {success: true, idprestator: "...", api_key: "..."}
   🔑 API Key set
   ```

### **4.2 Test cereri API**

1. Verifică în Network tab că cererile au header-ul `X-API-Key`
2. Verifică că răspunsurile sunt 200 OK

### **4.3 Test acces neautorizat**

1. Șterge localStorage: `localStorage.clear()`
2. Refresh pagina
3. Încearcă să accesezi fără autentificare
4. Trebuie să vezi ecranul de login

---

## 🚨 **DEPANARE**

### **Problema: "API key required" (401)**

**Cauze:**

- Utilizatorul nu e autentificat
- `api_key` nu a fost salvat în localStorage

**Soluții:**

1. Verifică în Console: `localStorage.getItem('auth')`
2. Re-autentifică cu codul de acces

### **Problema: "Access denied" (403)**

**Cauze:**

- API key-ul nu corespunde cu provider_id din URL
- Provider_id setat greșit după autentificare

**Soluții:**

1. Verifică `settings-codes.json` - `idprestator` trebuie să fie corect
2. Verifică în Console: `CONFIG.API.PROVIDER_ID`

### **Problema: CORS errors**

**Cauze:**

- Domeniul cererii nu e în `CORS_ALLOWED_ORIGINS` pe server API
- `weburl` din `settings-codes.json` nu conține domeniul corect

**Soluții:**

1. Verifică `.env` pe server API - adaugă domeniul în `CORS_ALLOWED_ORIGINS`
2. Verifică `settings-codes.json` - `weburl` trebuie să fie domeniul (ex: `https://emeniu.com`)

### **Problema: "Cod valid, dar nu pentru acest site" (403)**

**Cauze:**

- Clientpart-ul e pe alt domeniu decât cel din `weburl`
- Codul e valid dar configurat pentru alt site

**Soluții:**

1. Verifică domeniul din `weburl` în `settings-codes.json`
2. Asigură-te că domeniul corespunde cu cel de unde accesezi clientpart-ul

### **Problema: "Network Error"**

**Cauze:**

- URL-ul API-ului e greșit
- Serverul API nu răspunde

**Soluții:**

1. Testează direct: `curl https://api.emeniu.com/api/v1/health`
2. Verifică `js/api-config.js`

---

## 📊 **FLUXUL COMPLET**

```
┌─────────────────────────────────────────────────────────────────┐
│  1. UTILIZATOR deschide clientpart                              │
│     ↓                                                           │
│  2. configAuthManager verifică localStorage pentru auth         │
│     ↓                                                           │
│  ┌─ DACĂ auth există și nu e expirat ─────────────────────┐     │
│  │  3a. Setează CONFIG.API.PROVIDER_ID                    │     │
│  │  3b. TimeSlotAPI.getApiKey() returnează api_key        │     │
│  │  3c. Încarcă dashboard-ul                              │     │
│  └────────────────────────────────────────────────────────┘     │
│     ↓                                                           │
│  ┌─ DACĂ auth nu există sau e expirat ────────────────────┐     │
│  │  3a. Afișează ecranul de login cu cod                  │     │
│  │  3b. User introduce codul                              │     │
│  │  3c. POST /autentificare/settings_api.php              │     │
│  │  3d. Salvează auth în localStorage                     │     │
│  │  3e. Setează CONFIG.API.PROVIDER_ID                    │     │
│  │  3f. Încarcă dashboard-ul                              │     │
│  └────────────────────────────────────────────────────────┘     │
│     ↓                                                           │
│  4. ORICE cerere API:                                           │
│     - api.js.getApiKey() → citește din auth                     │
│     - Adaugă header X-API-Key                                   │
│     - Trimite cererea la api.emeniu.com/api/v1/...              │
│     ↓                                                           │
│  5. BACKEND validează:                                          │
│     - X-API-Key există?                                         │
│     - API key e valid?                                          │
│     - API key corespunde cu provider_id din URL?                │
│     ↓                                                           │
│  6. RĂSPUNS către client                                        │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔗 **REFERINȚE**

| Fișier                      | Rol                          |
| --------------------------- | ---------------------------- |
| `js/api-config.js`          | URL-uri API (auth + backend) |
| `js/config.js`              | Configurare aplicație        |
| `js/api.js`                 | Client API cu X-API-Key      |
| `js/config-auth-manager.js` | Gestionare autentificare     |

| Endpoint                                      | Descriere             |
| --------------------------------------------- | --------------------- |
| `POST /autentificare/settings_api.php`        | Autentificare cu cod  |
| `GET /api/v1/health`                          | Health check (public) |
| `GET /api/v1/provider/{id}/slots/date/{date}` | Sloturi pentru dată   |
| `POST /api/v1/provider/{id}/slots`            | Creare slot           |

---

## ✅ **CHECKLIST DEPLOYMENT**

- [ ] Fișierele uploadate pe server
- [ ] `js/api-config.js` configurat cu URL-urile corecte
- [ ] Cod adăugat în `settings-codes.json` pe server API
- [ ] `weburl` corespunde cu URL-ul clientpart-ului
- [ ] `api_key` generat unic pentru provider
- [ ] Testat autentificarea
- [ ] Testat cererile API cu X-API-Key
- [ ] Verificat în Console că nu sunt erori

---

_Ultima actualizare: Decembrie 2025_
