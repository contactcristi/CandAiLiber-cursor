// =====================================================
// 🔧 CONFIGURARE UNIFICATĂ - Time Slot Manager
// =====================================================
// Acest fișier conține TOATE setările pentru partea client:
// - URL-uri API (autentificare, backend, client)
// - Setări Timeline
// - Setări Servicii
// - Setări UI
// =====================================================

window.CONFIG = {
    // ===================================================
    // 🌐 API CONFIGURATION
    // ===================================================
    API: {
        // 🔐 API pentru Autentificare
        AUTH: {
            BASE_URL: 'https://api.emeniu.com/autentificare',
            ENDPOINTS: {
                SETTINGS_API: '/settings_api.php'
            }
        },
        
        // 🚀 API Principal pentru Slots, Servicii și Management
        MAIN: {
            BASE_URL: 'https://api.emeniu.com/api',
            VERSION: 'v1'
        },
        
        // ⚙️ API pentru Settings/Services (PHP endpoints locale pe serverul clientului)
        CLIENT: {
            // Calculează URL-ul bazat pe locația curentă a paginii
            get BASE_URL() {
                const pathParts = window.location.pathname.split('/');
                pathParts.pop(); // elimină numele fișierului
                const basePath = pathParts.join('/');
                return window.location.origin + basePath + '/api';
            },
            ENDPOINTS: {
                SETTINGS: '/settings.php',
                SERVICES: '/service.php',
                GET_SETTINGS: '/get-settings.php',
                SAVE_SETTINGS: '/save-settings.php',
                GET_SERVICES: '/get-services.php',
                SAVE_SERVICES: '/save-services.php'
            }
        },
        
        // Setări generale
        PROVIDER_ID: null,  // Se setează dinamic de ConfigAuthManager după autentificare
        TIMEOUT: 30000,
        RETRY_ATTEMPTS: 3,
        
        // Getter pentru compatibilitate cu codul vechi care folosește CONFIG.API.BASE_URL
        // NOTA: api.js adaugă /v1/ la endpoint-uri, deci returnăm doar BASE fără versiune
        get BASE_URL() {
            return this.MAIN.BASE_URL;
        }
    },

    // ===================================================
    // ⏰ TIMELINE CONFIGURATION
    // ===================================================
    TIMELINE: {
        START_HOUR: 8,      // Ora de început (se actualizează din settings)
        END_HOUR: 24,       // Ora de sfârșit (24 = miezul nopții)
        HOUR_HEIGHT: 60,    // Pixeli per oră
        SLOT_MARGIN: 2,     // Pixeli între sloturi
        REVERSE_ORDER: false,
        GRAVITY_DIRECTION: 'up',
        GRAVITY_ENABLED: true
    },

    // ===================================================
    // 🛠️ SERVICE CONFIGURATION
    // ===================================================
    SERVICE: {
        TYPE: 'GENERAL',
        CATEGORY: 'servicii-generale',
        NAME: 'Serviciu Standard',
        DEFAULT_DURATION: 30,   // minute
        MIN_DURATION: 5,
        MAX_DURATION: 120,
        DURATION_STEP: 5
    },

    // ===================================================
    // 🎨 UI CONFIGURATION
    // ===================================================
    UI: {
        REFRESH_INTERVAL: 30000,    // 30 secunde (polling)
        AUTO_REFRESH: true,
        DEFAULT_VIEW_DATE: null,    // Se setează dinamic (null = today)
        AVAILABLE_REFRESH_INTERVALS: [
            { label: '30 secunde', value: 30000 },
            { label: '1 minut', value: 60000 },
            { label: '2 minute', value: 120000 },
            { label: '3 minute', value: 180000 },
            { label: '5 minute', value: 300000 }
        ]
    },

    // ===================================================
    // 🐛 DEBUG CONFIGURATION
    // ===================================================
    DEBUG: {
        ENABLED: false
    }
};

// =====================================================
// 🔧 HELPER METHODS
// =====================================================

/**
 * Obține URL-ul pentru API-ul de autentificare
 * @param {string} endpoint - Endpoint-ul (ex: '/settings_api.php')
 * @returns {string} URL complet
 */
window.CONFIG.getAuthUrl = function(endpoint = '') {
    return `${this.API.AUTH.BASE_URL}${endpoint}`;
};

/**
 * Obține URL-ul pentru API-ul principal (fără versiune)
 * @param {string} endpoint - Endpoint-ul
 * @returns {string} URL complet
 */
window.CONFIG.getMainUrl = function(endpoint = '') {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint.substring(1) : endpoint;
    return `${this.API.MAIN.BASE_URL}/${cleanEndpoint}`;
};

/**
 * Obține URL-ul pentru API-ul principal cu versiune
 * @param {string} endpoint - Endpoint-ul (ex: '/provider/123/slots')
 * @returns {string} URL complet cu versiune
 */
window.CONFIG.getVersionedUrl = function(endpoint = '') {
    return `${this.API.MAIN.BASE_URL}/${this.API.MAIN.VERSION}${endpoint}`;
};

/**
 * Obține URL-ul pentru API-ul client (local)
 * @param {string} endpoint - Endpoint-ul (ex: '/settings.php')
 * @returns {string} URL complet
 */
window.CONFIG.getClientApiUrl = function(endpoint = '') {
    return `${this.API.CLIENT.BASE_URL}${endpoint}`;
};

// =====================================================
// 🔄 BACKWARDS COMPATIBILITY - API_CONFIG alias
// =====================================================
// Pentru compatibilitate cu codul existent care folosește window.API_CONFIG

window.API_CONFIG = {
    AUTH: window.CONFIG.API.AUTH,
    MAIN: {
        BASE_URL: window.CONFIG.API.MAIN.BASE_URL,
        VERSION: window.CONFIG.API.MAIN.VERSION,
        ENDPOINTS: {
            get VERSIONED_URL() {
                return window.CONFIG.getVersionedUrl();
            }
        }
    },
    CLIENT_API: {
        get BASE_URL() {
            return window.CONFIG.API.CLIENT.BASE_URL;
        },
        ENDPOINTS: window.CONFIG.API.CLIENT.ENDPOINTS
    },
    SETTINGS: {
        TIMEOUT: window.CONFIG.API.TIMEOUT,
        RETRY_ATTEMPTS: window.CONFIG.API.RETRY_ATTEMPTS
    },
    getAuthUrl: function(endpoint) {
        return window.CONFIG.getAuthUrl(endpoint);
    },
    getMainUrl: function(endpoint) {
        return window.CONFIG.getMainUrl(endpoint);
    },
    getVersionedUrl: function(endpoint) {
        return window.CONFIG.getVersionedUrl(endpoint);
    }
};

// =====================================================
// ✅ VALIDATION & LOGGING
// =====================================================

(function validateConfig() {
    console.log('🔧 CONFIG loaded:', {
        auth: window.CONFIG.API.AUTH.BASE_URL,
        main: window.CONFIG.API.MAIN.BASE_URL,
        versioned: window.CONFIG.getVersionedUrl(),
        client: window.CONFIG.API.CLIENT.BASE_URL
    });
})();
