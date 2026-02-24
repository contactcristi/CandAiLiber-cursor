# 🔐 Sistem de autentificare cu cod pentru dashboard-ul de programări

Acest fișier explică **pas cu pas** cum funcționează autentificarea cu cod pentru prestatori și ce trebuie instalat pe server.

---

## 1. Componentele sistemului

### 1.1. settings_api.php

Endpoint PHP care:

- Primește un `code` (cod de acces)
- Caută codul într-un fișier JSON
- Întoarce `idprestator`, `weburl`, `admin`, `expires_in_days` și `api_key`
- Verifică CORS dinamic bazat pe weburl-urile configurate
- Verifică dacă cererea vine de pe adresa corectă (`weburl`)

### 1.2. settings-codes.json

Fișier de configurare pentru prestatori:

```json
{
  "11111": {
    "weburl": "https://zamolxes.eu/partea2-html",
    "idprestator": "cristi",
    "admin": true,
    "expires_in_days": 30,
    "api_key": "sk_cristi_prod_xxxxxxxxxxxxxxxx"
  },
  "22222": {
    "weburl": "https://zamolxes.eu/partea2-html",
    "idprestator": "diana",
    "admin": true,
    "expires_in_days": 30,
    "api_key": "sk_diana_prod_xxxxxxxxxxxxxxxx"
  }
}
```

**Câmpuri obligatorii:**

- `weburl` - URL-ul unde e găzduit dashboard-ul prestatorului
- `idprestator` - ID-ul unic al prestatorului în sistem
- `admin` - boolean pentru acces la setări avansate

**Câmpuri opționale (recomandate pentru producție):**

- `expires_in_days` - durata de valabilitate a autentificării (default: 30)
- `api_key` - cheie API pentru webhook-uri și integrări externe

### 1.3. ConfigAuthManager

Cod JavaScript (clientpart/js/config-auth-manager.js) care:

- Verifică auth din localStorage cu expirare
- Cheamă `settings_api.php` pentru autentificare
- Salvează `providerId`, `admin`, `expiresInDays` și `apiKey`
- Configurează dashboard-ul pentru acel prestator

---

## 2. Unde pui fișierele pe server

### 2.1. Backend API (partea de sloturi)

Backend-ul API se instalează separat și este documentat complet în:

- **[api/DEPLOYMENT.md](api/DEPLOYMENT.md)** - Ghid pas cu pas pentru Hostinger shared hosting
- **[api/README.md](api/README.md)** - Documentație tehnică API

**Pași rapizi:**

1. Urcă directorul `api/` pe server (ex: `https://api.pentru.casa/`)
2. Configurează `.env` cu credențialele bazei de date și CORS:
   ```env
   DB_HOST=localhost
   DB_NAME=your_database
   DB_USER=your_user
   DB_PASS=your_password
   CORS_ALLOWED_ORIGINS=https://zamolxes.eu,https://site-prestator.ro
   ```
3. Importă schema din `database/migrations/001_create_time_slots_schema.sql`
4. Testează: `curl https://api.pentru.casa/v1/health`

### 2.2. Server de autentificare (settings_api.php)

1. Alege un server unde rulezi PHP (poate fi același hosting sau un subdomeniu dedicat)
2. Creează un director, de exemplu `auth/`
3. În acel director urcă:
   - `settings_api.php`
   - `settings-codes.json`
4. Notează-ți URL-ul complet al scriptului, de exemplu:
   - `https://api.emeniu.com/settings_api.php`

În proiectul tău există deja un exemplu în directorul `auth-example/`. Poți copia conținutul de acolo pe serverul real.

**Important:** Asigură-te că `settings-codes.json` are permisiuni corecte și nu e accesibil public direct (adaugă în `.htaccess`):

```apache
<Files "settings-codes.json">
    Order allow,deny
    Deny from all
</Files>
```

### 2.3. Dashboard Frontend (clientpart/)

1. Urcă directorul `clientpart/` pe serverul prestatorului (ex: `https://zamolxes.eu/partea2-html/`)
2. Configurează `js/api-config.js` cu URL-urile corecte

---

## 3. Cum se configurează clientul (dashboard-ul)

Deschide `clientpart/js/api-config.js` și asigură-te că secțiunea AUTH pointează la serverul tău de autentificare:

```js
window.API_CONFIG = {
  AUTH: {
    BASE_URL: "https://api.emeniu.com",
    ENDPOINTS: {
      SETTINGS_API: "/settings_api.php"
    }
  }
  // ...
};
```

`ConfigAuthManager` folosește:

```js
this.CONFIG_API_URL = window.API_CONFIG.getAuthUrl("/settings_api.php");
```

Deci va apela `https://api.emeniu.com/settings_api.php` cu un body de forma:

```json
{ "code": "11111" }
```

---

## 4. Fluxul complet la nivel de client (user)

### 4.1. Link pe website

Pe site-ul tău principal pui un **link simplu**, fără cod în URL:

```html
<a href="https://zamolxes.eu/partea2-html/"> Deschide panoul de programări </a>
```

- `weburl` din `settings-codes.json` este `https://zamolxes.eu/partea2-html`
- Linkul nu conține `?code=...` – codul se introduce în interfață la prima deschidere

### 4.2. Ce face dashboard-ul când se încarcă

1. **ConfigAuthManager.init()** rulează automat
2. Încearcă în ordine:

   - **a)** Să găsească auth salvat în `localStorage` (`auth` cu `providerId`, `admin`, `expiresAt`)
   - **b)** Să citească `code` din URL (`?code=11111`)
   - **c)** Dacă nu găsește nimic → arată formularul „Autentificare cu cod"

3. **Dacă găsește `code` în URL:**

   Trimite POST la `settings_api.php`:

   ```http
   POST /settings_api.php
   Content-Type: application/json

   { "code": "11111" }
   ```

   Răspuns server:

   ```json
   {
     "success": true,
     "weburl": "https://zamolxes.eu/partea2-html",
     "idprestator": "cristi",
     "admin": true,
     "expires_in_days": 30,
     "api_key": "sk_cristi_prod_xxxxxxxxxxxxxxxx"
   }
   ```

   Clientul salvează în `localStorage`:

   ```json
   {
     "providerId": "cristi",
     "admin": true,
     "weburl": "https://zamolxes.eu/partea2-html",
     "expiresInDays": 30,
     "expiresAt": 1735689600000,
     "apiKey": "sk_cristi_prod_xxxxxxxxxxxxxxxx"
   }
   ```

   Apoi:

   - Setează `CONFIG.API.PROVIDER_ID = "cristi"`
   - Anunță `settingsManager` că providerul s-a schimbat
   - Inițializează timeline-ul și pornește aplicația
   - Șterge parametrul `?code=...` din URL

4. **Dacă NU găsește `code` în URL și nu are `auth` salvat:**

   - Afișează formularul cu câmp „Cod de acces" și buton „Continuă"
   - La submit trimite POST și urmează același flux

5. **La vizitele următoare:**
   - Codul nu mai este necesar până la expirare
   - `ConfigAuthManager` citește `auth` din `localStorage`
   - Verifică `expiresAt`:
     - Valid → aplică `providerId` și pornește dashboard-ul
     - Expirat → șterge `auth` și cere din nou codul

---

## 5. Cum adaugi un prestator nou

1. Deschizi `settings-codes.json` pe serverul unde rulează `settings_api.php`
2. Adaugi o nouă intrare:

```json
{
  "11111": {
    "weburl": "https://zamolxes.eu/partea2-html",
    "idprestator": "cristi",
    "admin": true,
    "expires_in_days": 30,
    "api_key": "sk_cristi_prod_xxxxxxxxxxxxxxxx"
  },
  "NOU123": {
    "weburl": "https://domeniu-nou.ro/clientpart",
    "idprestator": "noulPrestator",
    "admin": true,
    "expires_in_days": 14,
    "api_key": "sk_noulprestator_prod_yyyyyyyyyyyy"
  }
}
```

3. Pe site-ul prestatorului nou pui link simplu (fără cod în URL):

```html
<a href="https://domeniu-nou.ro/clientpart/"> Deschide panoul de programări </a>
```

4. **Gata!** La prima accesare, prestatorul introduce codul `NOU123` în formularul de autentificare. Dashboard-ul se autentifică prin `settings_api.php`, primește `idprestator = noulPrestator` și pornește cu programările lui.

---

## 6. Securitate și best practices

### 6.1. CORS Configurat Dinamic

`settings_api.php` setează automat CORS headers bazat pe weburl-urile din `settings-codes.json`. Nu se folosește wildcard `*` în producție.

### 6.2. API Keys pentru Webhook-uri

Fiecare prestator poate avea un `api_key` unic pentru:

- Integrări cu sisteme externe
- Webhook-uri de notificare
- Automatizări

### 6.3. Expirare Configurabilă

`expires_in_days` permite setarea diferită pentru fiecare prestator:

- Prestatori de încredere: 30-90 zile
- Teste/demo: 1-7 zile
- Conturi temporare: ore (folosind fracții)

### 6.4. Recomandări de Securitate

1. **Nu expune** `settings-codes.json` direct în browser (folosește .htaccess sau similar)
2. **Generează** `api_key` unic pentru fiecare prestator (minim 32 caractere random)
3. **Monitorizează** logurile pentru încercări eșuate de autentificare
4. **Rotește** periodic codurile de acces pentru prestatori

---

## 7. Rezumat flux pentru configurare nouă

| Pas | Acțiune                                                                                                                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Instalezi dashboard-ul la o adresă fixă (ex. `https://zamolxes.eu/partea2-html`)                                                    |
| 2   | Instalezi `settings_api.php` + `settings-codes.json` pe un server PHP                                                               |
| 3   | În `settings-codes.json` definești pentru fiecare prestator: `code`, `weburl`, `idprestator`, `admin`, `expires_in_days`, `api_key` |
| 4   | Pe site-ul prestatorului pui un link simplu către dashboard (fără cod în URL)                                                       |
| 5   | La prima accesare, prestatorul introduce codul manual în formularul de autentificare                                                |
| 6   | La vizitele următoare codul nu mai este necesar până la expirare                                                                    |

Backend-ul de sloturi rămâne complet client‑agnostic - primește doar `provider_id` de la clientul autentificat.
