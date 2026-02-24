# 🚀 TIME SLOT ENGINE - PARTEA 2 (CLIENT HTML)

## Dashboard pentru Gestionarea Programărilor

### 📋 **OVERVIEW**

Dashboard HTML cu jQuery pentru gestionarea programărilor cu sistem avansat de rezolvare a conflictelor. Se integrează perfect cu API-ul Time Slot Engine (Partea 1).

**Funcționalități principale:**

- ✅ Gestionarea serviciilor cu 20+ servicii predefinite în 5 categorii
- ✅ Sistem de conflict resolution cu 3 strategii (eroare/alternative/gravitațional)
- ✅ Preț dinamic pe baza orei (reduceri dimineața, adaosuri seara)
- ✅ Timeline interactiv pentru programări (doar date din API)
- ✅ Auto-detecție primul interval liber disponibil
- ✅ Polling periodic pentru intervale disponibile
- ✅ Design responsive pentru desktop și mobile
- ✅ Afișare doar data viitoare deasupra liniei "ACUM"

---

## 🚀 **DEPLOYMENT PE SERVER**

### **Upload Fișiere**

Uploadează toate fișierele din acest director pe serverul web:

```
partea2-html/
├── 📄 index.html           # Dashboard principal
├── 📄 README.md            # Această documentație
├── 📁 css/
│   ├── dashboard.css       # Stiluri generale
│   ├── services.css        # Stiluri pentru servicii
│   └── timeline.css        # Stiluri timeline gravitațional
└── 📁 js/
    ├── config.js           # Configurare aplicație ⚙️ IMPORTANT
    ├── services-config.js  # Configurare servicii ⚙️ IMPORTANT
    ├── api.js             # Client pentru API
    ├── services.js        # Manager servicii
    ├── timeline-canvas.js  # Manager timeline canvas (principal)
    └── app.js             # Inițializare aplicație
```

### **Configurare pe Server**

**1. Editează `js/config.js`** pentru producție:

```javascript
const APP_CONFIG = {
  api: {
    baseUrl: "https://api.pentru.casa", // ⚙️ URL-ul API-ului tău real
    version: "v1",
    timeout: 10000
  },

  provider: {
    id: "provider-123", // ⚙️ ID-ul real din baza de date
    name: "Clinica Mea", // ⚙️ Numele clinicii/business-ului
    type: "dental" // ⚙️ Tipul de servicii (dental/medical/beauty/education/consulting)
  },

  demo: {
    enabled: false // ⚠️ IMPORTANT: Întotdeauna false - fără date de test
  }
};
```

**2. Personalizează serviciile în `js/services-config.js`:**

```javascript
const SERVICES_CONFIG = {
  dental: {
    // sau medical, beauty, education, consulting
    name: "Serviciile Mele",
    services: {
      "consultatie-mea": {
        name: "Consultația Mea",
        duration: 30, // minute
        price: 150, // preț în RON
        currency: "RON",
        description: "Descrierea serviciului",
        color: "#007bff", // culoare în timeline
        priority: 5 // 1=urgent, 9=flexibil
      }
      // ... adaugă toate serviciile tale
    }
  }
};
```

**3. Testează conexiunea:**

- Deschide dashboard-ul în browser
- Verifică console-ul (F12) pentru erori
- Testează crearea unui slot cu modul demo dezactivat

---

## 🎯 **UTILIZARE**

### **Accesarea Dashboard-ului**

După upload, accesează: `https://domeniul-tau.com/path-to-dashboard/`

### **Prima Programare**

1. **Completează form-ul din sidebar:**

   - Data: selectează data dorită
   - Categorie Serviciu: alege categoria (ex: Dental)
   - Tip Serviciu: alege serviciul specific
   - Ora începerii: setează ora (ex: 14:00)
   - Durată: lasă standard sau personalizează
   - Nume Client: opțional

2. **Selectează strategia de rezolvare conflicte:**

   - **Alternative Inteligente** (recomandat): Oferă sugestii când există conflicte
   - **Rezolvare Gravitațională**: Reorganizează automat timeline-ul
   - **Eroare la Conflict**: Comportament clasic (pentru debugging)

3. **Click "Creează Slot"**

### **Gestionarea Conflictelor**

Când există suprapuneri, sistemul va:

**Cu strategie "Alternative":**

- Detectează conflictele cu precizie
- Oferă 3-5 alternative scorurite
- Sugerează modificări de durată
- Afișează tot într-un modal elegant

**Cu strategie "Gravitațional":**

- Creează slot-ul exact unde ai cerut
- Mută automat alte slots pentru a face loc
- Raportează toate schimbările făcute
- Optimizează eficiența timeline-ului

---

## ⚙️ **CONFIGURĂRI AVANSATE**

### **Preț Dinamic**

Prețurile se ajustează automat pe baza orei:

```javascript
// În GLOBAL_SERVICE_CONFIG
priceModifiers: {
    "earlyBird": {
        hours: ["08:00", "09:00"],
        modifier: 0.9,    // 10% reducere
        label: "Reducere Matinală"
    },
    "primetime": {
        hours: ["10:00", "11:00", "14:00", "15:00", "16:00"],
        modifier: 1.0,    // preț normal
        label: "Ore Prime"
    },
    "evening": {
        hours: ["17:00", "18:00"],
        modifier: 1.1,    // 10% adaos
        label: "Tarif Seară"
    }
}
```

### **Sistem de Priorități**

Serviciile au priorități 1-9 pentru algoritmi gravitaționale:

- **1-3**: Urgențe (roșu/portocaliu/galben)
- **4-6**: Normale (albastru/verde/gri)
- **7-9**: Flexibile (gri deschis/alb)

### **Ore de Lucru**

```javascript
// În APP_CONFIG
provider: {
    workingHours: {
        start: '08:00',
        end: '18:00'
    },
    workingDays: [1, 2, 3, 4, 5]  // Luni - Vineri
}
```

---

## 🐛 **DEBUGGING**

### **Activarea Debug Mode**

```javascript
// În js/config.js
const DEBUG_CONFIG = {
  enabled: true,
  logLevel: "debug",
  logApiCalls: true,
  showPerformanceMetrics: true
};
```

### **Verificarea Funcționalității**

Toate acțiunile sunt loggate în console (F12):

```
[INFO] API Request: POST /v1/provider/demo-provider/slots
[INFO] API Response: 201 {success: true, data: {...}}
```

---

## 📱 **MOBILE READY**

Dashboard-ul este complet responsive:

- ✅ Funcționează perfect pe telefoane și tablete
- ✅ Sidebar se transformă în modal pe mobile
- ✅ Timeline se poate derula orizontal
- ✅ Formulare optimizate pentru touch

---

## 🔄 **INTEGRARE CU PARTEA 1**

Dashboard-ul consumă următoarele endpoint-uri din API:

- `POST /v1/provider/{id}/slots?resolve_conflicts=alternatives`
- `GET /v1/provider/{id}/slots/date/{date}`
- `PUT /v1/provider/{id}/slots/{slot_id}`
- `DELETE /v1/provider/{id}/slots/{slot_id}`
- `POST /v1/provider/{id}/gravitational-optimize`

**Toate cu sistemul avansat de conflict resolution implementat în Partea 1!**

---

## ✅ **REZUMAT**

**Pentru deployment:**

1. ✅ Upload toate fișierele pe server
2. ✅ Configurează `js/config.js` cu URL-ul API real
3. ✅ Personalizează serviciile în `js/services-config.js`
4. ✅ Dezactivează demo mode: `APP_CONFIG.demo.enabled = false`

**🎉 Dashboard-ul este gata pentru producție cu sistem complet de conflict resolution!** 🚀

1. **Deschide proiectul în VS Code:**

```bash
# Navigează în directorul proiectului
cd "f:\UTILIZARE AI\CandAiLiber2\partea2-html"

# Deschide în VS Code
code .
```

2. **Instalează extensia Live Server:**

   - Apasă `Ctrl+Shift+X`
   - Caută "Live Server"
   - Instalează extensia de Ritwick Dey

3. **Pornește serverul:**
   - Click dreapta pe `index.html`
   - Selectează "Open with Live Server"
   - Se va deschide automat în browser la `http://127.0.0.1:5500`

### **Metoda 2: Python Server**

```bash
# Navigează în directorul proiectului
cd "f:\UTILIZARE AI\CandAiLiber2\partea2-html"

# Python 3
python -m http.server 8000

# Sau Python 2
python -m SimpleHTTPServer 8000

# Accesează: http://localhost:8000
```

### **Metoda 3: Node.js Server**

```bash
# Instalează http-server global
npm install -g http-server

# Navigează în directorul proiectului
cd "f:\UTILIZARE AI\CandAiLiber2\partea2-html"

# Pornește serverul
http-server -p 8000

# Accesează: http://localhost:8000
```

### **Metoda 4: XAMPP/WAMP (Windows)**

1. Copiază directorul `partea2-html` în `htdocs` (XAMPP) sau `www` (WAMP)
2. Pornește Apache din panoul de control
3. Accesează: `http://localhost/partea2-html`

---

## ⚙️ **CONFIGURARE**

### **1. Conectare la API (Partea 1)**

Editează `js/config.js`:

```javascript
const APP_CONFIG = {
  api: {
    baseUrl: "https://api.pentru.casa", // URL-ul API-ului tău
    version: "v1",
    timeout: 10000
  },

  provider: {
    id: "demo-provider", // Schimbă cu ID-ul tău real
    name: "Clinica Ta", // Numele clinicii/business-ului
    type: "dental" // sau medical, beauty, education, consulting
  }
};
```

### **2. Conectare la API (Partea 1) - OBLIGATORIU**

Editează `js/config.js`:

```javascript
const APP_CONFIG = {
  api: {
    baseUrl: "https://api.pentru.casa", // URL-ul API-ului tău REAL
    version: "v1",
    timeout: 10000
  },

  provider: {
    id: "demo-provider", // Schimbă cu ID-ul tău real din baza de date
    name: "Clinica Ta", // Numele clinicii/business-ului
    type: "dental" // sau medical, beauty, education, consulting
  },

  demo: {
    enabled: false // ÎNTOTDEAUNA false - fără date de test
  }
};
```

**⚠️ IMPORTANT**: Aplicația funcționează DOAR cu API real. Nu există date de test!

Modifică `js/services-config.js` pentru serviciile tale:

```javascript
const SERVICES_CONFIG = {
  medical: {
    name: "Serviciile Mele",
    icon: "fas fa-stethoscope",
    color: "#28a745",
    services: {
      "consultatie-mea": {
        name: "Consultația Mea",
        duration: 30,
        price: 100,
        currency: "RON",
        description: "Descrierea serviciului"
        // ... alte proprietăți
      }
    }
  }
};
```

---

## 🎯 **UTILIZARE**

### **1. Prima Rulare**

Când accesezi aplicația:

1. ✅ Se încarcă dashboard-ul cu timeline-ul gol
2. ✅ Sidebar-ul cu form pentru crearea de slots
3. ✅ Statistici rapide (0 slots inițial)
4. ✅ Navigare pentru data curentă

### **2. Crearea unui Slot**

**Pas 1:** Completează form-ul din sidebar:

- **Data**: Selectează data dorită
- **Categorie Serviciu**: Alege categoria (ex: Dental)
- **Tip Serviciu**: Alege serviciul specific (ex: Consultație Dentară)
- **Ora începerii**: Setează ora (ex: 14:00)
- **Durată**: Lasă standard sau personalizează
- **Nume Client**: Opțional
- **Rezolvare Conflicte**: Alege strategia

**Pas 2:** Click pe "Creează Slot"

**Pas 3:** Dacă există conflicte:

- ✅ **Alternative**: Primești sugestii alternative
- ✅ **Gravitațional**: Se reorganizează automat
- ✅ **Eroare**: Primești eroare (pentru debugging)

### **3. Gestionarea Serviciilor**

**Pentru a vedea toate serviciile:**

1. Click pe profilul din header
2. Selectează "Gestionează Servicii"
3. Explorează categoriile și serviciile
4. Click "Selectează" pentru a alege rapid un serviciu

### **4. Navigarea Timeline-ului**

- **Ziua Anterioară/Următoare**: Butoanele de navigare
- **Astăzi**: Revii rapid la data curentă
- **Optimizează**: Rulează optimizarea gravitațională
- **Reîmprospătează**: Reîncarcă datele

---

## 🔧 **FUNCȚIONALITĂȚI AVANSATE**

### **1. Preț Dinamic**

Prețurile se ajustează automat pe baza orei:

- **08:00-09:00**: 10% reducere (Early Bird)
- **10:00-16:00**: Preț normal (Prime Time)
- **17:00-18:00**: 10% adaos (Evening)

### **2. Sistem de Priorități**

Serviciile au priorități 1-9:

- **1-3**: Urgențe (roșu/portocaliu/galben)
- **4-6**: Normale (albastru/verde/gri)
- **7-9**: Flexibile (gri deschis/alb)

### **3. Proprietăți Gravitaționale**

Fiecare serviciu are:

- **canMove**: Poate fi mutat în timeline
- **canSplit**: Poate fi împărțit în părți
- **canMerge**: Poate fi combinat cu altele

---

## 🐛 **DEBUGGING ȘI TROUBLESHOOTING**

### **1. Activarea Debug Mode**

În `js/config.js`:

```javascript
const DEBUG_CONFIG = {
  enabled: true,
  logLevel: "debug",
  logApiCalls: true,
  showPerformanceMetrics: true
};
```

### **2. Probleme Comune**

**Aplicația nu se încarcă:**

- ✅ Verifică console-ul browser (F12)
- ✅ Asigură-te că toate fișierele JS sunt încărcate
- ✅ Verifică conexiunea la CDN-uri

**API-ul nu răspunde:**

- ✅ Verifică URL-ul API în `config.js`
- ✅ Testează health check: `https://api.pentru.casa/v1/health`
- ✅ Verifică că API-ul (Partea 1) funcționează
- ❌ Nu mai există demo mode - aplicația necesită API funcțional

**Serviciile nu apar:**

- ✅ Verifică `services-config.js` pentru erori de sintaxă
- ✅ Deschide console-ul pentru mesaje de eroare
- ✅ Reîmprospătează pagina (Ctrl+F5)

### **3. Loguri și Monitorizare**

Toate acțiunile sunt loggate în console:

```javascript
// Exemplu de log
[2025-08-05T14:30:00.000Z] [INFO] API Request: POST /v1/provider/demo-provider/slots
[2025-08-05T14:30:00.500Z] [INFO] API Response: 201 {success: true, data: {...}}
```

---

## 📱 **UTILIZARE MOBILĂ**

### **Responsive Design**

- ✅ Funcționează pe telefoane și tablete
- ✅ Sidebar se transformă în modal pe mobile
- ✅ Timeline se poate derula orizontal
- ✅ Formulare optimizate pentru touch

### **PWA Features (În dezvoltare)**

- ✅ Manifest pentru instalare ca app
- ✅ Service Worker pentru cache
- ✅ Notificări push
- ✅ Funcționare offline

---

## 🔄 **INTEGRARE CU PARTEA 1**

### **Configurare Production**

Pentru a conecta la API-ul real:

1. **Setează URL-ul corect:**

```javascript
const APP_CONFIG = {
  api: {
    baseUrl: "https://api.pentru.casa" // URL-ul tău real
  }
};
```

2. **Configurează provider-ul:**

```javascript
const APP_CONFIG = {
  provider: {
    id: "provider-123", // ID-ul real din baza de date
    name: "Clinica Mea",
    type: "dental"
  }
};
```

3. **Testează conexiunea:**
   - Deschide console-ul (F12)
   - Caută mesaje de tip "API Request/Response"
   - Verifică că primești date reale din API

---

## 📊 **MONITORIZARE ȘI STATISTICI**

### **Metrici Disponibile**

- ✅ Numărul total de slots
- ✅ Eficiența timeline-ului
- ✅ Conflicte rezolvate
- ✅ Timp de răspuns API
- ✅ Rate de succes operații

### **Dashboard Analytics**

În sidebar vezi în timp real:

- **Slots Totale**: Numărul de slots pentru ziua curentă
- **Eficiență**: Procentajul de utilizare a timpului
- **Conflicte Rezolvate**: Numărul de conflicte procesate

---

## 🚀 **NEXT STEPS**

### **Pentru Dezvoltare Avansată:**

1. **Drag & Drop**: Implementează mutarea slots-urilor prin drag & drop
2. **WebSocket**: Adaugă sync real-time între utilizatori
3. **Multi-Day View**: Vedere săptămânală/lunară
4. **Integrări**: Google Calendar, Outlook sync
5. **Analytics**: Dashboard-uri avansate cu grafice

### **Pentru Producție:**

1. **Optimizare**: Minificarea JS/CSS
2. **CDN**: Servirea statică optimizată
3. **Caching**: Strategii de cache pentru performance
4. **Securitate**: HTTPS, CSP headers
5. **Monitoring**: Sentry pentru error tracking

---

## ✅ **REZUMAT RAPID**

**Instalare rapidă:**

```bash
cd "f:\UTILIZARE AI\CandAiLiber2\partea2-html"
python -m http.server 8000
# Accesează: http://localhost:8000
```

**Configurare rapidă:**

1. Editează `js/config.js` - setează API URL și provider ID (OBLIGATORIU)
2. Personalizează `js/services-config.js` cu serviciile tale
3. Asigură-te că API-ul (Partea 1) funcționează

**Utilizare rapidă:**

1. Selectează categoria și serviciul
2. Setează data și ora (sau folosește auto-detecția)
3. Click "Creează Slot"
4. Gestionează conflictele cu strategiile disponibile

**🎯 Timeline-ul afișează DOAR date din API - fără simulări sau teste!** 🚀
