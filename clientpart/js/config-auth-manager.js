// Configuration and Authentication Manager
class ConfigAuthManager {
    constructor() {
        this.CONFIG_API_URL = window.API_CONFIG.getAuthUrl('/settings_api.php');
        this.config = null;
        this.isAuthenticated = false;
        this.isAdmin = false;
        this.auth = null; // { providerId, admin, weburl }
    }

    async init() {
        console.log('[ConfigAuth] Initializing configuration and authentication...');

        // 1) Încercăm să folosim autentificarea salvată (auth object) cu expirare
        // Folosim sessionStorage pentru a permite tab-uri separate pentru prestatori diferiți
        try {
            const savedAuth = sessionStorage.getItem('auth');
            if (savedAuth) {
                this.auth = JSON.parse(savedAuth);
                if (this.auth && this.auth.providerId) {
                    const now = Date.now();
                    const expiresAt = this.auth.expiresAt || null;

                    if (expiresAt && now > expiresAt) {
                        console.log('[ConfigAuth] Saved auth expired, clearing and requesting new code');
                        sessionStorage.removeItem('auth');
                        this.auth = null;
                    } else {
                    // dacă nu avem expirare, folosim valoarea default a serverului (30 zile)
                        if (!expiresAt) {
                            const ttlDays = this.auth.expiresInDays || 30;
                            this.auth.expiresAt = now + ttlDays * 24 * 60 * 60 * 1000;
                            try {
                                sessionStorage.setItem('auth', JSON.stringify(this.auth));
                            } catch (e) {
                                console.warn('[ConfigAuth] Failed to persist upgraded auth expiry', e);
                            }
                        }

                        console.log('[ConfigAuth] Found saved auth in sessionStorage:', this.auth);
                        this.config = {
                            idprestator: this.auth.providerId,
                            admin: !!this.auth.admin
                        };
                        this.isAuthenticated = true;
                        this.isAdmin = !!this.auth.admin;
                        this.updateUI();
                        return;
                    }
                }
            }
        } catch (e) {
            console.warn('[ConfigAuth] Failed to parse saved auth from sessionStorage', e);
        }

        // 2) Nu avem auth valid -> cerem codul de acces
        console.log('[ConfigAuth] No valid auth found, showing code prompt');
        this.showConfigurationMessage();
    }

    async fetchConfiguration(configCode) {
        try {
            // Show loader
            this.showLoader('Se obține configurația...');
            
            console.log('[ConfigAuth] Sending POST request to:', this.CONFIG_API_URL);
            
            const response = await fetch(this.CONFIG_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ code: configCode })
            });

            if (!response.ok) {
                // Traducere erori HTTP în mesaje prietenoase
                const errorMessages = {
                    400: 'Codul introdus nu este valid. Verifică formatul.',
                    401: 'Cod de acces greșit sau expirat. Verifică codul primit.',
                    403: 'Acces interzis. Acest cod nu este acceptat pentru acest site.',
                    404: 'Serviciul de autentificare nu este disponibil.',
                    429: 'Prea multe încercări. Așteaptă câteva minute și încearcă din nou.',
                    500: 'Eroare de server. Încearcă din nou mai târziu.',
                    502: 'Serverul nu răspunde. Încearcă din nou mai târziu.',
                    503: 'Serviciul este temporar indisponibil. Încearcă din nou.'
                };
                const friendlyMessage = errorMessages[response.status] || `Eroare de conexiune (cod ${response.status})`;
                throw new Error(friendlyMessage);
            }

            const data = await response.json();
            console.log('[ConfigAuth] Configuration received:', data);

            // Suportăm și format nou (cu success) și format vechi (idprestator gol)
            const success = (typeof data.success !== 'undefined')
                ? !!data.success
                : (data.hasOwnProperty('idprestator') && data.idprestator !== '');

            if (!success) {
                throw new Error(data.error || 'Cod de configurare invalid sau neacceptat pentru acest site');
            }

            if (data.hasOwnProperty('idprestator')) {
                if (data.idprestator === '') {
                    throw new Error('Cod de configurare invalid sau inexistent');
                }
                
                // Salvăm într-un obiect unificat de autentificare cu expirare
                const now = Date.now();
                const expiresInDays = data.expires_in_days || 30; // folosește valoarea de la server
                this.auth = {
                    providerId: data.idprestator,
                    admin: !!data.admin,
                    weburl: data.weburl || (window.location.origin + window.location.pathname),
                    expiresInDays: expiresInDays,
                    expiresAt: now + expiresInDays * 24 * 60 * 60 * 1000,
                    apiKey: data.api_key || null // salvează API key pentru webhook-uri
                };
                try {
                    sessionStorage.setItem('auth', JSON.stringify(this.auth));
                } catch (e) {
                    console.warn('[ConfigAuth] Failed to save auth object', e);
                }

                this.config = data;
                this.isAuthenticated = true;
                this.isAdmin = data.admin;
                
                console.log('[ConfigAuth] Configuration saved and applied:', {
                    providerId: data.idprestator,
                    admin: data.admin
                });
                
                // Update settings manager with new provider ID
                if (window.settingsManager && typeof window.settingsManager.updateProviderId === 'function') {
                    await window.settingsManager.updateProviderId(data.idprestator);
                }
                
                this.updateUI();
                
                // Remove config parameter from URL
                this.cleanupURL();
                
                // START POLLING for real-time sync after successful authentication
                if (window.PollingManager) {
                    console.log('[ConfigAuth] Starting real-time sync polling...');
                    window.PollingManager.updateSettings(true, 30000); // 30 seconds interval
                }
            } else {
                throw new Error('Invalid configuration response');
            }
        } catch (error) {
            console.error('[ConfigAuth] Failed to fetch configuration:', error);
            this.showConfigurationError(error.message);
        } finally {
            this.hideLoader();
        }
    }

    showConfigurationMessage() {
        // Afișăm direct formularul de introducere a codului
        this.renderCodePrompt();
    }

    showConfigurationError(message) {
        // Refolosim același UI, dar afișăm mesajul de eroare sub input
        this.renderCodePrompt(message);
    }

    /**
     * Afișează formularul pentru introducerea codului de acces
     */
    renderCodePrompt(errorMessage = '') {
        const container = document.querySelector('.timeline-container');
        if (!container) return;

        // Salvăm conținutul original pentru a-l restaura după autentificare
        if (!this._originalTimelineContent) {
            this._originalTimelineContent = container.innerHTML;
        }

        container.innerHTML = `
            <div style="display: flex; justify-content: center; align-items: center; min-height: 100vh; padding: 30px; box-sizing: border-box;">
                <div class="card p-4 shadow-sm" style="max-width: 420px; width: 100%; margin: auto;">
                    <h5 class="mb-3 text-primary">
                        <i class="fas fa-key me-2"></i>
                        Autentificare cu cod
                    </h5>
                    <p class="text-muted small mb-3">
                        Introdu codul de acces primit de la administratorul tău pentru a folosi panoul de programări.
                    </p>
                    <div class="mb-3">
                        <label for="access-code-input" class="form-label small">Cod de acces</label>
                        <input type="text" id="access-code-input" class="form-control" placeholder="Ex: 11111">
                    </div>
                    ${errorMessage ? `<div class="alert alert-danger py-2 small mb-3">${errorMessage}</div>` : ''}
                    <button id="btn-access-code-login" class="btn btn-primary w-100">
                        Continuă
                    </button>
                    <p class="text-muted small mt-3 mb-0">
                        Codul va fi reținut pe acest dispozitiv pentru o perioadă limitată, astfel încât să nu fie nevoie să îl introduci de fiecare dată.
                    </p>
                </div>
            </div>
        `;

        // Ascundem restul UI și oprim timeline-ul până la autentificare
        this.hideUIElements();
        this.preventTimelineInitialization();

        const button = document.getElementById('btn-access-code-login');
        const input = document.getElementById('access-code-input');

        if (input) {
            input.focus();
            input.addEventListener('keyup', (e) => {
                if (e.key === 'Enter') {
                    button?.click();
                }
            });
        }

        if (button) {
            button.onclick = async () => {
                const code = (input?.value || '').trim();
                if (!code) return;
                await this.fetchConfiguration(code);
            };
        }
    }

    updateUI() {
        if (!this.isAuthenticated) {
            this.showConfigurationMessage();
            return;
        }

        console.log('[ConfigAuth] Updating UI for authenticated user:', {
            providerId: this.config.idprestator,
            admin: this.isAdmin
        });

        // Dacă am înlocuit conținutul cu formularul de login, facem reload pentru a restaura UI-ul complet
        if (this._originalTimelineContent) {
            console.log('[ConfigAuth] Reloading page to restore full UI after authentication...');
            window.location.reload();
            return;
        }

        // Update provider ID in CONFIG
        if (window.CONFIG && window.CONFIG.API) {
            window.CONFIG.API.PROVIDER_ID = this.config.idprestator;
            console.log('[ConfigAuth] Updated CONFIG.API.PROVIDER_ID to:', this.config.idprestator);
        }

        // Update settings manager with new provider ID
        if (window.settingsManager && window.settingsManager.updateProviderId) {
            window.settingsManager.updateProviderId(this.config.idprestator);
        }

        // Update services manager with new provider ID
        if (window.servicesManager && window.servicesManager.updateClientId) {
            window.servicesManager.updateClientId(this.config.idprestator);
        }

        // Show/hide settings button based on admin status
        const settingsButton = document.getElementById('settings-button');
        if (settingsButton) {
            if (this.isAdmin) {
                settingsButton.style.setProperty('display', 'inline-flex', 'important');
            } else {
                settingsButton.style.setProperty('display', 'none', 'important');
            }
        }

        // Update provider display
        const providerDisplay = document.getElementById('current-provider-display');
        if (providerDisplay) {
            providerDisplay.textContent = this.config.idprestator;
        }

        // Show main UI elements
        this.showUIElements();

        // Enable timeline initialization
        window.TIMELINE_DISABLED = false;
        
        // Show canvas container
        const canvasContainer = document.getElementById('canvas-timeline-container');
        if (canvasContainer) {
            canvasContainer.style.display = 'block';
        }

        // Initialize the timeline if available
        if (window.CanvasTimelineManager && !window.canvasTimelineManager) {
            try {
                console.log('[ConfigAuth] Initializing timeline manager...');
                window.canvasTimelineManager = new window.CanvasTimelineManager();
            } catch (error) {
                console.error('[ConfigAuth] Error initializing timeline:', error);
            }
        } else if (window.canvasTimelineManager) {
            window.canvasTimelineManager.loadSlots();
        }

        // Dispatch event to notify other components
        window.dispatchEvent(new CustomEvent('configurationLoaded', {
            detail: {
                providerId: this.config.idprestator,
                admin: this.isAdmin
            }
        }));
    }

    hideUIElements() {
        // Hide controls bar
        const controlsBar = document.querySelector('.controls-bar');
        if (controlsBar) controlsBar.style.display = 'none';

        // Hide timeline header buttons/controls if any
        const timelineControls = document.querySelectorAll('.timeline-control, .btn-control');
        timelineControls.forEach(el => el.style.display = 'none');
    }

    showUIElements() {
        // Show controls bar
        const controlsBar = document.querySelector('.controls-bar');
        if (controlsBar) controlsBar.style.display = 'flex';

        // Show timeline controls but exclude settings button (controlled by admin status)
        const timelineControls = document.querySelectorAll('.timeline-control, .btn-control');
        timelineControls.forEach(el => {
            if (el.id === 'settings-button') {
                // Skip settings button - its visibility is controlled by admin status
                return;
            }
            el.style.display = 'inline-block';
        });
    }

    showLoader(message = 'Se încarcă...') {
        if (window.appLoader) {
            window.appLoader.show(message);
        }
    }

    hideLoader() {
        if (window.appLoader) {
            window.appLoader.hide();
        }
    }

    cleanupURL() {
        // Remove code parameter from URL without page reload
        const url = new URL(window.location);
        url.searchParams.delete('code');
        window.history.replaceState({}, document.title, url.toString());
        console.log('[ConfigAuth] Cleaned up URL, removed code parameter');
    }

    preventTimelineInitialization() {
        // Prevent timeline canvas from initializing by removing/hiding the container
        const canvasContainer = document.getElementById('canvas-timeline-container');
        if (canvasContainer) {
            canvasContainer.innerHTML = '';
            canvasContainer.style.display = 'none';
        }
        
        // Set a flag to prevent timeline initialization
        window.TIMELINE_DISABLED = true;
        
        // If timeline manager already exists, destroy it
        if (window.canvasTimelineManager) {
            try {
                if (window.canvasTimelineManager.destroy) {
                    window.canvasTimelineManager.destroy();
                }
                window.canvasTimelineManager = null;
            } catch (error) {
                console.warn('[ConfigAuth] Error destroying timeline manager:', error);
            }
        }
        
        console.log('[ConfigAuth] Timeline initialization prevented');
    }

    // Getters
    getProviderId() {
        return this.config?.idprestator || null;
    }

    isUserAdmin() {
        return this.isAdmin;
    }

    isUserAuthenticated() {
        return this.isAuthenticated;
    }

    // Ensure provider settings file exists, create if needed
    async ensureProviderSettingsExist(providerId) {
        try {
            console.log('[ConfigAuth] Checking if settings file exists for provider:', providerId);
            
            // Try to load settings for this provider
            const settingsUrl = `${window.location.origin}/partea2-html/api/settings.php?client=${encodeURIComponent(providerId)}`;
            const response = await fetch(settingsUrl, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            if (response.ok) {
                const data = await response.json();
                console.log('[ConfigAuth] Settings file exists for provider:', providerId);
                
                // Update the prestator info in the settings to match authentication
                if (data && data.prestator && data.prestator.id !== providerId) {
                    console.log('[ConfigAuth] Updating prestator ID in settings to match authentication');
                    data.prestator.id = providerId;
                    data.prestator.name = this.generateProviderName(providerId);
                    
                    // Save the updated settings
                    const saveResponse = await fetch(settingsUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(data)
                    });
                    
                    if (saveResponse.ok) {
                        console.log('[ConfigAuth] Prestator ID updated in settings file');
                    }
                }
            } else {
                console.log('[ConfigAuth] Settings file does not exist, creating with default settings for provider:', providerId);
                
                // Create default settings for this new provider
                const defaultSettings = this.createDefaultSettingsForProvider(providerId);
                
                const createResponse = await fetch(settingsUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(defaultSettings)
                });
                
                if (createResponse.ok) {
                    console.log('[ConfigAuth] Default settings created for new provider:', providerId);
                } else {
                    console.warn('[ConfigAuth] Failed to create default settings for provider:', providerId);
                }
            }
        } catch (error) {
            console.error('[ConfigAuth] Error checking/creating provider settings:', error);
        }
    }
    
    // Generate a friendly provider name from provider ID
    generateProviderName(providerId) {
        if (!providerId || providerId === 'default-provider') {
            return 'Provider Name';
        }
        
        // Convert providerId to a more friendly display name
        // Examples: "SpalBejan" -> "Spăl Bejan", "cristi" -> "Cristi"
        const name = providerId
            .replace(/([a-z])([A-Z])/g, '$1 $2') // Add space before capital letters
            .replace(/^./, str => str.toUpperCase()); // Capitalize first letter
        
        return name;
    }
    
    // Create complete default settings for a new provider
    createDefaultSettingsForProvider(providerId) {
        return {
            prestator: {
                id: providerId,
                name: this.generateProviderName(providerId),
                email: `contact@${providerId}.com`
            },
            timeline: {
                startHour: 9,
                endHour: 18,
                gravityDirection: 'up',
                gravityEnabled: true
            },
            ui: {
                refreshInterval: 180000,
                autoRefresh: true,
                defaultViewDate: new Date().toLocaleDateString('en-CA')
            },
            api: {
                baseUrl: window.API_CONFIG?.getMainUrl() || 'https://api.emeniu.com/api/',
                timeout: 30000,
                retryAttempts: 3
            },
            mobile: {
                bottomMargin: 50
            },
            sms: {
                intervalMinim: 20,
                offsetNegativ: 20,
                offsetPozitiv: 20,
                enabled: false
            },
            availablePrestators: [
                {
                    id: providerId,
                    name: this.generateProviderName(providerId),
                    email: `contact@${providerId}.com`
                }
            ],
            lastUpdated: new Date().toISOString()
        };
    }
}

// Global instance
window.configAuthManager = new ConfigAuthManager();

console.log('[ConfigAuth] Configuration and Authentication Manager loaded');