# Raport tehnic proiect (bazat strict pe cod)

Data: 2026-02-24  
Autor analiză: Agent AI (audit static)  
Metodă: analiză de cod sursă (fără a considera documentația text ca sursă de adevăr)

## 1) Context și limitări

- Proiectul este gândit pentru deployment pe servere separate (`api`, `auth`, `clientpart`), deci această evaluare este făcută strict pe cod și pe consistența dintre componente.
- Nu s-a făcut validare end-to-end reală cross-server în acest mediu local.
- Concluziile de mai jos sunt despre ce reiese din implementare, nu din fișierele de plan/documentație.

## 2) Imagine de ansamblu (din cod)

- Backend API în `api/` (Slim 4 + PHP 8.1 + MySQL), cu rutare în `api/src/routes.php`.
- Frontend principal în `clientpart/` (HTML + JS), cu manageri de autentificare, setări și timeline.
- Micro-endpoint-uri PHP locale în `clientpart/api/` pentru persistență JSON pe serverul clientului.
- Server auth separat în `auth-example/settings_api.php` bazat pe coduri de acces și mapare provider.
- Există logică avansată pentru sloturi: CRUD, conflict resolution, optimistic locking, availability, optimizare.

## 3) Ce funcționează bine (conform codului)

- **Arhitectură API clară pe domenii funcționale**
  - Rute separate pentru `slots`, `availability`, `optimized-slots`, `timestamp`, `admin`.
  - Controlere și servicii distincte (`SlotController`, `AvailabilityController`, `OptimizationController`, etc.).

- **Fluxul de lucru principal e implementat cap-coadă**
  - Creare, update, delete, move, split, merge pentru sloturi.
  - Polling inteligent cu timestamp pentru refresh incremental între tab-uri.
  - Endpoint-uri de disponibilitate (`now`, `next`, `window`, `suggest`, `segments`).

- **Mecanism de optimistic locking există și e folosit**
  - Versiuni timeline per provider + zi (`timeline_versions`).
  - Verificare/ increment versiune în create/update/delete.
  - Conflict 409 tratat explicit în backend și client.

- **Frontend-ul are control de acces și izolare pe provider**
  - Login pe cod, expirare sesiune, stocare sesiune pe tab (`sessionStorage`).
  - Setare dinamică provider pentru API calls.
  - Suport admin/non-admin în UI.

- **Validări de bază și structură de date rezonabilă**
  - Validări în model (`TimeSlot`) și în endpoint-uri.
  - Sanitizare `clientId` în endpoint-urile locale de setări/servicii.

## 4) Ce NU merge sau este riscant (prioritizat)

### Critic (de rezolvat imediat)

1. **Secrete comise în repository**
   - Fișierul `api/.env` conține credentiale reale (DB user/parolă) și chei administrative.
   - Impact: compromitere infrastructură/API, acces neautorizat.

2. **`MASTER_API_KEY` expus în exemplu**
   - `api/.env.example` include o valoare concretă pentru cheia master.
   - Impact: practică periculoasă + risc reutilizare accidentală în producție.

3. **Autentificare slabă pe endpoint-urile locale din `clientpart/api/`**
   - `Access-Control-Allow-Origin: *` și lipsă mecanism de autentificare/semnare request.
   - Impact: modificare setări/servicii de către origini necontrolate dacă endpoint-urile sunt expuse.

### Major (afectează corectitudinea/robustețea)

4. **Rate limiting inconsistent și parțial defect**
   - În cod: regex caută `/providers/` (plural), dar rutele reale sunt `/provider/` (singular).
   - Consecință: identificatorul multi-tenant nu se extrage corect.
   - Plus mismatch config: codul citește `API_RATE_LIMIT` + fereastră de 1 oră, dar `.env` are `RATE_LIMIT_PER_MINUTE` / `RATE_LIMIT_BURST`.

5. **`HealthController` raportează DB "connected" fără verificare reală**
   - `api/src/Controllers/HealthController.php` întoarce status pozitiv hardcodificat.
   - Impact: false positive la monitorizare.

6. **Setări de runtime nepotrivite pentru producție în entrypoint**
   - `api/public/index.php` are `display_errors=1` și `opcache_reset()` necondiționat.
   - Impact: leak de informații + overhead.

7. **Inconsistențe de reguli business hours**
   - Diverse default-uri diferite: 0-24, 3-24, 3-22 (în locuri diferite).
   - Impact: comportament imprevizibil între endpoint-uri.

8. **Model vs DB inconsistente la priority**
   - Modelul permite priority 1-10, schema DB validează 1-5.
   - Impact: erori la insert/update pentru valori >5.

9. **Cale hardcodată de deployment în frontend**
   - `clientpart/js/config-auth-manager.js` folosește `.../partea2-html/api/settings.php`.
   - Impact: fail la deployment-uri cu altă structură URL.

### Mediu

10. **Testele automate ale aplicației lipsesc practic**
    - Nu există suite de teste proprii pentru `api/src` sau `clientpart`.
    - Ce există în `tests` este din `vendor`.

11. **Scriptul `composer test` nu rulează corect în mediul curent**
    - Rulează un `phpunit` global vechi (eroare `each()`), nu unul de proiect.
    - Impact: imposibil de verifica rapid regresii.

12. **Cod cu fallback-uri multiple și logică duplicată**
    - Mai ales în `clientpart/js/*` (settings/auth/timeline), multe ramuri pentru compatibilitate.
    - Impact: mentenanță dificilă, risc de bug-uri subtile.

## 5) Evaluare pe componente

### Backend API (`api/`)

- **Stare generală:** bună ca acoperire funcțională, dar cu riscuri de securitate/config.
- **Puncte forte:** rutare bogată, logică de conflict handling, locking, optimizare și polling.
- **Puncte slabe:** secrete în repo, rate limit inconsistent, health check nereal, setări dev în entrypoint.

### Frontend + API local (`clientpart/`)

- **Stare generală:** funcțional bogat, însă fragil la deployment și securizare.
- **Puncte forte:** auth flow tab-based, integrare cu API principal, management setări/servicii.
- **Puncte slabe:** endpoint-uri locale permissive (CORS `*`), hardcodări de path, complexitate ridicată cu multe fallback-uri.

### Auth server (`auth-example/`)

- **Stare generală:** logică utilă de mapare cod -> provider + API key.
- **Risc principal:** dacă fișierul de coduri e compromis sau prost gestionat, compromite întreg fluxul de acces.

## 6) Ce recomand să se îmbunătățească (în ordinea impactului)

1. **Securitate secret management**
   - Scoatere imediată `api/.env` din repo, rotație credentiale/chei, update proceduri deployment.

2. **Întărire endpoint-uri locale (`clientpart/api`)**
   - Restricții CORS pe origini explicite, token semnat/server-side auth, eventual mutarea persistenței în API principal.

3. **Corectare și standardizare rate limiting**
   - Uniformizare naming variabile env + corecție regex provider + metrică clară (per minut/per oră).

4. **Health check real**
   - Verificare efectivă conexiune DB și eventual dependențe critice.

5. **Eliminare setări dev din runtime producție**
   - `display_errors`, `opcache_reset`, plus hardening headers/erori.

6. **Unificare reguli business hours**
   - O singură sursă de adevăr pentru intervale orare, folosită uniform în API + frontend.

7. **Aliniere model-schema**
   - Priority constraints identice în `TimeSlot` și DB.

8. **Stabilizare deployment paths**
   - Eliminare path-uri hardcodate (`/partea2-html/...`), configurare centralizată per mediu.

9. **Introducere testare automată minimă**
   - Smoke tests API, teste pentru locking și conflict cases, plus câteva teste JS critice.

10. **Curățare complexitate frontend**
    - Reducere fallback-uri, clarificare ownership între `config-auth-manager`, `settings-manager-server`, `api.js`.

## 7) Verdict final

- **Proiectul are o bază tehnică bună și acoperă funcționalități reale importante.**
- **Nu este încă la nivel "production hardening" din cauza problemelor de securitate/configurare și a lipsei de teste automate proprii.**
- **Cu prioritățile 1-5 rezolvate, stabilitatea și siguranța cresc semnificativ.**

