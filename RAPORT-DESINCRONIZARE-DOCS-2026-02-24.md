# Raport desincronizări documentație vs cod (2026-02-24)

Acest raport listează unde documentația `.md` **nu mai reflectă exact** implementarea curentă din cod. Nu s-au făcut modificări în cod sau în documentația existentă.

## 1) API general (`README.md`, `PLAN/PROJECT-OVERVIEW.md`, `api/docs/API-ENDPOINTS-COMPLETE.md`)

- **Health check & monitoring**
  - **Documentație**:
    - `API-ENDPOINTS-COMPLETE.md` și `api/docs/DEPLOYMENT.md` arată răspunsuri de health cu câmpuri precum `database: "connected"`, `cache: "operational"`, și status structurat sub `data`.
  - **Cod**:
    - `HealthController::check()` întoarce:
      - `success: true`
      - `data.status: "healthy"`
      - `data.environment`, `data.version`, dar setat static, fără verificare reală DB/cache.
  - **Desincronizare**:
    - Documentația sugerează health complex cu verificări reale, codul are un health foarte simplu și nu validează efectiv conexiunea DB/cache.

- **Structura răspunsului `GET /v1/provider/{provider_id}/slots/date/{date}`**
  - **Documentație** (API-ENDPOINTS-COMPLETE + PROJECT-OVERVIEW):
    - Exemple cu:
      - `data.slots: []`
      - câmpuri în slot: `type`, `status`, `reason` etc.
  - **Cod**:
    - `SlotController::getSlotsByDate()`:
      - `success: true`
      - `data.provider_id`, `data.date`, `data.timeline_version`, `data.slots`, `data.count`.
    - `TimeSlot::jsonSerialize()` expune:
      - `slot_type`, `gravitational_mass`, `can_move`, `metadata` etc., nu câmpuri generice `type`/`status`/`reason`.
  - **Desincronizare**:
    - Documentația amestecă un model mai vechi (`type`, `status`, `reason`) cu ceea ce produce acum `TimeSlot`.

- **Endpoint-uri timeline/availability**
  - **Documentație** (PROJECT-OVERVIEW.md):
    - Listează endpoint-uri fără prefixul `/provider/{id}` sau fără gruparea exactă din `routes.php`, de ex. `GET /slots/date/{date}`, `GET /availability/now` listate ca simple, fără segmentul `provider`.
  - **Cod**:
    - Toate endpoint-urile de business real sunt sub:
      - `/v1/provider/{provider_id}/slots/...`
      - `/v1/provider/{provider_id}/availability/...`
      - `/v1/provider/{provider_id}/optimized-slots/...`
  - **Desincronizare**:
    - Documentația de overview nu evidențiază clar componenta `provider/{provider_id}` ca obligatorie.

- **Security & rate limiting**
  - **Documentație**:
    - PROJECT-OVERVIEW și DEPLOYMENT.md vorbesc despre:
      - „database connection pooling”
      - „cache”, „query cache hit rate”
      - rate limiting generic.
  - **Cod**:
    - `DatabaseConnection` nu implementează pooling real (doar o singură instanță PDO).
    - Nu există un layer de cache explicit la nivel de API pentru sloturi/availability.
    - Rate limiting:
      - Middleware în `bootstrap.php` folosește fișiere în `storage/logs/rate_limit_*` și o fereastră de 1 oră; extrage `provider_id` din URL folosind `/providers/` (plural), în timp ce rutele au `/provider/` (singular).
  - **Desincronizare**:
    - Documentația exagerează capabilități de caching / pooling și nu reflectă exact implementarea actuală a rate limiting-ului.

## 2) Deployment (`api/docs/DEPLOYMENT.md`, root `README.md`)

- **Configurarea DB în `bootstrap.php` vs `.env`**
  - **Documentație** (root README, secțiunea Quick Start):
    - Sugerează editarea manuală a `bootstrap.php`:
      ```php
      define('DB_HOST', 'localhost');
      define('DB_NAME', 'your_database');
      define('DB_USER', 'your_user');
      define('DB_PASS', 'your_password');
      ```
  - **Cod**:
    - `bootstrap.php` folosește exclusiv variabile `.env` (`DB_HOST`, `DB_NAME`, `DB_USERNAME`/`DB_USER`, `DB_PASSWORD`/`DB_PASS`).
  - **Desincronizare**:
    - README indică un mod de configurare depășit (hardcode în bootstrap) care nu mai există; sursa de adevăr este `.env`.

- **Verificare health după deploy**
  - **Documentație**:
    - `DEPLOYMENT.md` spune să verifici `https://yourdomain.com/api/v1/health` și arată un payload cu `database`, `cache` etc.
  - **Cod**:
    - `HealthController::check()` nu interoghează DB/cache, doar seturi statice.
  - **Desincronizare**:
    - Documentația promite un health mai bogat decât implementarea actuală.

## 3) Optimistic locking (`api/docs/OPTIMISTIC_LOCKING.md`)

- **Semnături și câmpuri sunt în mare parte aliniate** cu codul actual:
  - `timeline_versions` există cu structura descrisă.
  - `SlotService::checkAndIncrementVersion()` este implementat și folosit din `createSlot`, `updateSlot`, `deleteSlot`, exact ca în document.
  - Fluxul de 409 Conflict și mesaje de tip „Timeline version conflict. Expected X, found Y” apare și în cod.
- **Diferențe minore**:
  - Doc-ul arată exemplu de get timeline version prin `GET /v1/provider/{provider_id}/slots/date/{date}` cu `data.timeline_version`; codul chiar întoarce `timeline_version` în `SlotController::getSlotsByDate()`, dar doc-ul separă uneori `GET /timeline-version?date=X`– în cod există endpoint dedicat, dar response-ul său este ușor diferit de exemplul generic.
  - Nu este reflectat în document faptul că, în cod, la prima creație de timeline (`version=0`) există logică specială de insert și verificare.

Per ansamblu însă, documentația de optimistic locking este **cel mai aproape** de codul real, cu doar detalii de finețe care pot fi ajustate.

## 4) Gravity rules (`api/docs/gravity_rules_v1.md` vs `OptimizationService`/`GravitationalEngine`)

- **Aliniere conceptuală bună**:
  - Documentul descrie:
    - `GRAVITY_V1`, `COMPACT_PACK_V1`, `CASCADE_PUSH_V1`.
    - Endpoint unic `POST /v1/provider/{provider_id}/optimized-slots/{date}?mode=...&persist=...`.
    - Câmpuri `optimized_start_time`, `shift_minutes`, `cascade_shift`, `barrier_jump`, `moved`.
  - Codul din `OptimizationService`:
    - Are `optimizeUnified($providerId, $date, $options)` cu parametri `mode`, `persist`, `threshold_round`.
    - Construiește `metrics`, `algorithms_applied`, și adaugă exact flag-urile menționate (`shift_minutes`, `cascade_shift`, `barrier_jump`, `moved`) în `augmentSlotsWithDiff`.
    - `routes.php` declară:
      - `GET /v1/provider/{provider_id}/optimized-slots/{date}` (preview, persist=false, `mode=compact-only` implicit).
      - `POST /v1/provider/{provider_id}/optimized-slots/{date}` (persist opțional, cu `mode` în query și `operations` în body).
- **Diferențe punctuale**:
  - Documentația:
    - Indică și posibilitatea `slot_type` în query; în cod, `optimizeUnified` nu folosește încă `slot_type`.
  - Documentația:
    - Menționează caching la nivel de GET; în cod, nu există implementare explicită de cache pentru aceste endpoint-uri, doar logica în memorie + DB.

## 5) Auth flow (`AUTH-FLOW.md` vs `auth-example/settings_api.php` și `clientpart/js/config-auth-manager.js`)

- **Stocare sesiune: localStorage vs sessionStorage**
  - **Documentație**:
    - În mai multe diagrame și descrieri, se vorbește de `localStorage` pentru `auth` (persistență mai lungă „pe acest dispozitiv”).
  - **Cod**:
    - `ConfigAuthManager` folosește **`sessionStorage`** pentru `auth`, per tab.
  - **Desincronizare**:
    - Descrierea e ușor în urmă cu implementarea actuală care a trecut pe `sessionStorage` pentru a permite tab-uri independente și pentru a reduce riscul de persistare prea lungă.

- **URL-uri concrete și path-uri**
  - **Documentație**:
    - Exemple cu `https://zamolxes.eu/partea2-html` pentru `weburl`.
    - `AUTH-FLOW` menționează `js/api-config.js` ca loc principal de configurare, cu `window.API_CONFIG`.
  - **Cod**:
    - Config unificată actuală este în `clientpart/js/config.js`, care definește `window.CONFIG` și apoi `window.API_CONFIG` ca alias compatibilitate.
  - **Desincronizare**:
    - Fișierul menționat în doc (`api-config.js`) nu mai este „sursa principală”; acum `config.js` este autoritatea, iar `API_CONFIG` este aliat pentru cod legacy.

- **Validarea originii în auth**
  - **Documentație**:
    - Descrie verificarea originii cererii vs `weburl` din `settings-codes.json`.
  - **Cod**:
    - `auth-example/settings_api.php` implementează exact asta (CORS + comparare origine/`weburl`).
  - **Aliniere**:
    - Partea aceasta este în principiu sincronizată.

## 6) Frontend dashboard docs (`clientpart/README.md`, `clientpart/SETTINGS-API-DOCS.md`, `clientpart/API-SERVICES-DOCS.md`)

- **Structură proiect și nume fișiere**
  - **Documentație**:
    - Folosește structuri de tip `partea2-html/` și nume mai vechi (`api-config.js`, `services-config.js`, `timeline.js`, `services.js`, `settings-manager.js`).
  - **Cod** (`clientpart/`):
    - Fişiere actuale: `config.js` (config unificat), `settings-manager-server.js`, `services-manager.js`, `config-auth-manager.js`, `code-sequence-manager.js`, `timeline-canvas.js`, etc.
  - **Desincronizare**:
    - README și doc-urile API de settings/servicii descriu în parte arhitectura veche, nu pe cea actuală cu `settingsManagerServer` și `CONFIG` unificat.

- **Endpoints și path-uri**
  - **SETTINGS-API-DOCS.md**:
    - Documentează `GET /api/settings.php` și `POST /api/settings.php`, ceea ce corespunde `clientpart/api/settings.php`.
    - Spune că fișierele sunt în `partea2-html/data/` – în proiect actual e `clientpart/data/`.
  - **API-SERVICES-DOCS.md**:
    - Listează endpoints `GET /api/services`, `POST /api/services/save`, etc., plus `service.php` pentru CRUD individual.
    - Codul actual:
      - `clientpart/api/service.php`, `save-services.php`, `get-services.php` – numele sunt puțin diferite, dar semantica e apropiată.
  - **Desincronizări concrete**:
    - Numele directorului (`partea2-html` vs `clientpart`).
    - În cod există atât `get-services.php`/`save-services.php`, cât și `service.php` care mapează metodele HTTP; documentația amestecă rute „frumoase” (`/api/services`, `/api/services/save`) cu forma reală (`/api/service.php`, `/api/get-services.php`, `/api/save-services.php`).

- **Integrare cu settingsManager**
  - **Documentație**:
    - Descrie `window.settingsManager` în mod generic, fără detaliile noi de `settingsManagerServer` și integrarea cu `CONFIG`.
  - **Cod**:
    - `settings-manager-server.js` implementează un manager mai bogat (default-uri, import/export, migrare, updateProviderId, etc.).
  - **Desincronizare**:
    - Doc-ul este mai simplu și nu prezintă noile capabilități, ceea ce poate induce în eroare la extindere/refactor.

## 7) Alte documente de plan / analiză (`PLAN/*`, brainstorming, rapoarte)

- Fișierele din `PLAN/` (PROJECT-OVERVIEW, planuri marketing, legal, tests, etc.) sunt în mare parte **aliniate conceptual**, dar:
  - Enumeră uneori funcționalități „production grade” (cache, query cache, test coverage extins) care în cod nu sunt complet implementate.
  - Vorbesc despre „comprehensive test suite” deși în repo nu există teste proprii pentru `api/src` sau `clientpart`, doar teste din `vendor`.

## 8) Recomandări de actualizare a documentației (fără a schimba codul)

1. **Actualizare README și PROJECT-OVERVIEW**
   - Ajustare secțiuni care vorbesc despre:
     - pooling DB, cache, test suite extins – să reflecte ce există efectiv sau să fie marcate ca „planificate”.
     - health check – să descrie varianta simplă actuală sau să marcheze health complex ca „target design”.

2. **Sincronizare API docs (`API-ENDPOINTS-COMPLETE.md`) cu structurile reale**
   - Revizuirea exemplelor JSON pentru:
     - structuri `data` și câmpuri per slot (folosind ce produce `TimeSlot::jsonSerialize()`).
     - răspunsurile reale ale endpoint-urilor `/optimized-slots` și `/availability`.

3. **Clarificare modul de configurare DB**
   - Eliminarea instrucțiunilor de editat `bootstrap.php`, sublinierea `.env` ca singură sursă de adevăr.

4. **Actualizare AUTH-FLOW la sessionStorage și `config.js`**
   - Menționarea explicită:
     - că autentificarea este acum salvată în `sessionStorage` (per tab).
     - că `config.js` + `CONFIG` sunt noul centru de configurare, iar `API_CONFIG` este doar alias.

5. **Rescriere parțială a documentelor din `clientpart/`**
   - `clientpart/README.md`, `SETTINGS-API-DOCS.md`, `API-SERVICES-DOCS.md`:
     - să reflecte structura `clientpart/` actuală (nu `partea2-html/`).
     - să descrie clar `settings-manager-server.js`, `config-auth-manager.js`, `config.js`.
     - să standardizeze rutele efective (`settings.php`, `get-settings.php`, `save-settings.php`, `service.php`, `get-services.php`, `save-services.php`).

6. **Marcare clară a secțiunilor „aspiraționale”**
   - În special la caching, pool DB, log/reporting, test coverage – să fie etichetate ca „roadmap” nu „deja existent”.

Aceste actualizări ar face documentația mult mai onestă și utilă pentru un programator care intră acum în proiect, fără a cere modificări de cod.  

