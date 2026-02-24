// Settings Manager with Server-Side JSON Persistence
class SettingsManagerServer {
    constructor(clientId = null) {
        console.log('Initializing SettingsManagerServer...');
        // If no clientId provided, try to get from authentication
        this.clientId = clientId || this.getProviderIdFromAuth() || 'default';
        
        // Use centralized API config if available, fallback to relative path
        if (window.API_CONFIG && window.API_CONFIG.CLIENT_API) {
            this.apiBaseUrl = window.API_CONFIG.CLIENT_API.BASE_URL + 
                (window.API_CONFIG.CLIENT_API.ENDPOINTS.SETTINGS || '/settings.php');
        } else {
            // Fallback for backward compatibility
            this.apiBaseUrl = window.location.origin + '/api/settings.php';
        }
        
        this.initialized = false;
        this.settings = {};
        
        console.log('SettingsManagerServer using clientId:', this.clientId);
        console.log('SettingsManagerServer API URL:', this.apiBaseUrl);
        
        // Initialize asynchronously
        this.initializeAsync();
    }
    
    // Get provider ID from authentication system
    getProviderIdFromAuth() {
        try {
            // Check if configAuthManager is available and has provider ID
            if (window.configAuthManager && typeof window.configAuthManager.getProviderId === 'function') {
                const providerId = window.configAuthManager.getProviderId();
                console.log('Got provider ID from auth:', providerId);
                return providerId;
            }
            
            // Fallback: check sessionStorage directly (per-tab authentication)
            const savedProviderId = sessionStorage.getItem('providerId');
            if (savedProviderId && savedProviderId !== 'null' && savedProviderId !== '') {
                console.log('Got provider ID from sessionStorage:', savedProviderId);
                return savedProviderId;
            }
            
            console.log('No provider ID found in auth system');
            return null;
        } catch (error) {
            console.error('Error getting provider ID from auth:', error);
            return null;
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
    
    async initializeAsync() {
        try {
            this.settings = await this.loadSettings();
            this.applySettingsToConfig();
            this.initialized = true;
            console.log('SettingsManagerServer initialized successfully');
            
            // Trigger event for components waiting for settings
            window.dispatchEvent(new CustomEvent('settingsLoaded', { 
                detail: { settings: this.settings } 
            }));
            
            // Also trigger a more generic event
            window.dispatchEvent(new CustomEvent('settingsManagerReady', { 
                detail: { manager: this } 
            }));
        } catch (error) {
            console.error('Error in SettingsManagerServer initialization:', error);
            this.initializeFallback();
        }
    }
    
    initializeFallback() {
        console.warn('Using fallback settings due to initialization error');
        this.settings = this.getDefaultSettings();
        this.applySettingsToConfig();
        this.initialized = true;
    }

    getDefaultSettings() {
        // Get the actual provider ID from authentication system
        const actualProviderId = this.getProviderIdFromAuth();
        const providerId = actualProviderId || 'default-provider';
        
        return {
            prestator: {
                id: providerId,
                name: this.generateProviderName(providerId),
                email: `contact@${providerId}.com`
            },
            timeline: {
                startHour: 0,
                endHour: 24,
                gravityDirection: 'up',
                gravityEnabled: true
            },
            ui: {
                refreshInterval: 180000,
                autoRefresh: true,
                defaultViewDate: new Date().toLocaleDateString('en-CA')
            },
            api: {
                baseUrl: window.API_CONFIG.getMainUrl(),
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
                automat: true
            }
        };
    }

    async loadSettings() {
        try {
            // Cache-busting pentru date fresh
            const cacheBust = `_cb=${Date.now()}`;
            const url = `${this.apiBaseUrl}?client=${encodeURIComponent(this.clientId)}&${cacheBust}`;
            const response = await fetch(url, {
                method: 'GET',
                cache: 'no-store',
                headers: {
                    'Content-Type': 'application/json',
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }

            console.log('Settings loaded from server:', data);
            return data;
        } catch (error) {
            console.error('Failed to load settings from server:', error);
            // Return default settings if server fails
            return this.getDefaultSettings();
        }
    }

    async saveSettings() {
        try {
            const url = `${this.apiBaseUrl}?client=${encodeURIComponent(this.clientId)}`;
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(this.settings)
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            
            if (result.error) {
                throw new Error(result.error);
            }

            console.log('Settings saved to server successfully:', result);
            return result;
        } catch (error) {
            console.error('Failed to save settings to server:', error);
            throw error;
        }
    }

    applySettingsToConfig() {
        if (!window.CONFIG) {
            console.warn('CONFIG object not found, will retry when available');
            // Retry after a short delay
            setTimeout(() => this.applySettingsToConfig(), 100);
            return;
        }

        try {
            // Apply timeline settings
            if (this.settings.timeline) {
                if (!window.CONFIG.TIMELINE) window.CONFIG.TIMELINE = {};
                if (this.settings.timeline.startHour !== undefined) {
                    window.CONFIG.TIMELINE.START_HOUR = this.settings.timeline.startHour;
                }
                if (this.settings.timeline.endHour !== undefined) {
                    window.CONFIG.TIMELINE.END_HOUR = this.settings.timeline.endHour;
                }
                if (this.settings.timeline.gravityDirection !== undefined) {
                    window.CONFIG.TIMELINE.GRAVITY_DIRECTION = this.settings.timeline.gravityDirection;
                }
                if (this.settings.timeline.gravityEnabled !== undefined) {
                    window.CONFIG.TIMELINE.GRAVITY_ENABLED = this.settings.timeline.gravityEnabled;
                }
            }

            // Apply UI settings
            if (this.settings.ui) {
                if (!window.CONFIG.UI) window.CONFIG.UI = {};
                if (this.settings.ui.refreshInterval !== undefined) {
                    window.CONFIG.UI.REFRESH_INTERVAL = this.settings.ui.refreshInterval;
                }
                if (this.settings.ui.autoRefresh !== undefined) {
                    window.CONFIG.UI.AUTO_REFRESH = this.settings.ui.autoRefresh;
                }
                if (this.settings.ui.defaultViewDate !== undefined) {
                    window.CONFIG.UI.DEFAULT_VIEW_DATE = this.settings.ui.defaultViewDate;
                }
                
                // Trigger polling manager update when auto-refresh settings change
                if (this.settings.ui.refreshInterval !== undefined || this.settings.ui.autoRefresh !== undefined) {
                    if (window.PollingManager) {
                        console.log('Updating polling manager with new settings');
                        // NOTE: Removed PollingManager.updateSettings() call to prevent duplicate loadSlots()
                        // The main saveAndCloseSettings() function will call loadSlots() once at the end
                        // window.PollingManager.updateSettings(this.settings.ui.autoRefresh, this.settings.ui.refreshInterval);
                        console.log('PollingManager update skipped during settings save to prevent flicker');
                    }
                }
            }

            // Apply API settings
            if (this.settings.api) {
                if (!window.CONFIG.API) window.CONFIG.API = {};
                // NOTA: BASE_URL este acum un getter în config.js care returnează MAIN.BASE_URL
                // Nu încercăm să-l setăm direct - folosim doar valorile din config.js
                if (this.settings.api.timeout !== undefined) {
                    window.CONFIG.API.TIMEOUT = this.settings.api.timeout;
                }
                if (this.settings.api.retryAttempts !== undefined) {
                    window.CONFIG.API.RETRY_ATTEMPTS = this.settings.api.retryAttempts;
                }
            }

            // Apply prestator settings to API CONFIG
            if (this.settings.prestator && this.settings.prestator.id) {
                if (!window.CONFIG.API) window.CONFIG.API = {};
                window.CONFIG.API.PROVIDER_ID = this.settings.prestator.id;
                
                // Update API client if available
                if (window.api && window.api.updateProviderId) {
                    window.api.updateProviderId(this.settings.prestator.id);
                }
            }

            console.log('Settings applied to CONFIG');
        } catch (error) {
            console.error('Error applying settings to CONFIG:', error);
        }
    }

    // Getter methods
    getPrestator() {
        const prestator = this.settings.prestator || this.getDefaultSettings().prestator;
        console.log('getPrestator() called, returning:', prestator);
        console.log('Current settings.prestator:', this.settings.prestator);
        console.log('Full settings object:', this.settings);
        return prestator;
    }

    getTimeline() {
        return this.settings.timeline || this.getDefaultSettings().timeline;
    }

    getUI() {
        return this.settings.ui || this.getDefaultSettings().ui;
    }

    getAPI() {
        return this.settings.api || this.getDefaultSettings().api;
    }

    // Setter methods
    async setPrestator(prestator) {
        this.settings.prestator = { ...this.settings.prestator, ...prestator };
        await this.saveSettings();
        this.applySettingsToConfig();
        
        // Trigger timeline refresh if prestator ID changed
        if (prestator.id) {
            console.log('Prestator ID changed, triggering timeline refresh');
            // Dispatch event for timeline to refresh
            window.dispatchEvent(new CustomEvent('prestatorChanged', { 
                detail: { prestator: this.settings.prestator } 
            }));
        }
    }

    async setTimeline(timeline) {
        this.settings.timeline = { ...this.settings.timeline, ...timeline };
        await this.saveSettings();
        this.applySettingsToConfig();
    }

    async setUI(ui) {
        this.settings.ui = { ...this.settings.ui, ...ui };
        await this.saveSettings();
        this.applySettingsToConfig();
    }

    async setAPI(api) {
        this.settings.api = { ...this.settings.api, ...api };
        await this.saveSettings();
        this.applySettingsToConfig();
    }

    // Individual setting methods
    async updateSetting(section, key, value) {
        console.log('updateSetting called:', section, key, value);
        if (!this.settings[section]) {
            this.settings[section] = {};
        }
        this.settings[section][key] = value;
        console.log('Settings updated, saving to server...');
        await this.saveSettings();
        this.applySettingsToConfig();
        console.log('Setting saved successfully');
    }

    getSetting(section, key, defaultValue = null) {
        // Handle both getSetting(section, key) and getSetting('section.key') formats
        if (typeof key === 'undefined' && section.includes('.')) {
            const parts = section.split('.');
            return this.settings[parts[0]]?.[parts[1]] ?? defaultValue;
        }
        return this.settings[section]?.[key] ?? defaultValue;
    }

    // Export/Import functionality
    exportSettings() {
        return JSON.stringify(this.settings, null, 2);
    }

    async importSettings(settingsJson) {
        try {
            const importedSettings = JSON.parse(settingsJson);
            this.settings = { ...this.getDefaultSettings(), ...importedSettings };
            await this.saveSettings();
            this.applySettingsToConfig();
            console.log('Settings imported successfully');
            return true;
        } catch (error) {
            console.error('Failed to import settings:', error);
            return false;
        }
    }

    // Utility methods
    getCurrentDate() {
        return this.getSetting('ui', 'defaultViewDate', new Date().toLocaleDateString('en-CA'));
    }

    async resetToDefaults() {
        this.settings = this.getDefaultSettings();
        await this.saveSettings();
        this.applySettingsToConfig();
        console.log('Settings reset to defaults');
    }

    // Compatibility methods for existing code
    isGravityEnabled() {
        return this.getSetting('timeline', 'gravityEnabled', true);
    }

    getCurrentPrestator() {
        console.log('getCurrentPrestator() called');
        const result = this.getPrestator();
        console.log('getCurrentPrestator() returning:', result);
        return result;
    }

    async setGravityEnabled(enabled) {
        await this.updateSetting('timeline', 'gravityEnabled', enabled);
    }

    // Additional compatibility methods
    async setSetting(path, value) {
        console.log('setSetting called with:', path, value);
        const parts = path.split('.');
        if (parts.length === 2) {
            await this.updateSetting(parts[0], parts[1], value);
        } else {
            console.warn('setSetting expects path in format "section.key"');
        }
    }

    async setCurrentDate(date) {
        await this.updateSetting('ui', 'defaultViewDate', date);
    }

    // Status check
    isInitialized() {
        return this.initialized;
    }

    // Update provider ID and reinitialize settings
    async updateProviderId(newProviderId) {
        console.log('Updating provider ID from', this.clientId, 'to', newProviderId);
        
        if (newProviderId && newProviderId !== this.clientId) {
            // Save current settings before switching if they exist and are valid
            const currentSettings = this.settings;
            const hadValidSettings = currentSettings && currentSettings.prestator && currentSettings.prestator.id;
            
            const previousProviderId = this.clientId;
            this.clientId = newProviderId;
            console.log('Provider ID updated, reinitializing settings...');
            
            // Try to load existing settings for the new provider
            try {
                const existingSettings = await this.loadSettings();
                
                // If we successfully loaded existing settings, use them
                if (existingSettings && existingSettings.prestator && existingSettings.prestator.id === newProviderId) {
                    this.settings = existingSettings;
                    console.log('Loaded existing settings for provider:', newProviderId);
                } else {
                    // If no valid existing settings, but we had valid current settings, preserve user preferences
                    if (hadValidSettings) {
                        console.log('Preserving user settings for new provider:', newProviderId);
                        const preservedSettings = { ...currentSettings };
                        preservedSettings.prestator.id = newProviderId;
                        preservedSettings.prestator.name = this.generateProviderName(newProviderId);
                        this.settings = preservedSettings;
                        
                        // Save the preserved settings for the new provider
                        await this.saveSettings();
                    } else {
                        // No valid current settings, use defaults
                        this.settings = this.getDefaultSettings();
                    }
                }
                
                this.applySettingsToConfig();
                this.initialized = true;
                
            } catch (error) {
                console.error('Error loading settings for new provider, using fallback:', error);
                this.initializeFallback();
            }
            
            console.log('Settings reinitialized for provider:', this.clientId);
        } else if (newProviderId === this.clientId) {
            console.log('Same provider ID, preserving current settings without reinitialization');
            // Just update the prestator info to ensure consistency
            if (this.settings && this.settings.prestator) {
                this.settings.prestator.id = newProviderId;
                this.settings.prestator.name = this.generateProviderName(newProviderId);
                this.applySettingsToConfig();
            }
        }
    }

    // Debug function
    debugSettings() {
        console.log('=== SETTINGS DEBUG ===');
        console.log('Initialized:', this.initialized);
        console.log('Full settings:', JSON.stringify(this.settings, null, 2));
        console.log('Mobile section:', this.settings.mobile);
        console.log('Mobile bottom margin:', this.getSetting('mobile.bottomMargin'));
        console.log('=====================');
    }

    // Wait for initialization
    async waitForInitialization(timeout = 5000) {
        return new Promise((resolve, reject) => {
            if (this.initialized) {
                resolve(true);
                return;
            }

            const checkInterval = setInterval(() => {
                if (this.initialized) {
                    clearInterval(checkInterval);
                    clearTimeout(timeoutId);
                    resolve(true);
                }
            }, 100);

            const timeoutId = setTimeout(() => {
                clearInterval(checkInterval);
                reject(new Error('Settings initialization timeout'));
            }, timeout);
        });
    }
}

// Auto-initialize global instance
if (typeof window !== 'undefined') {
    window.settingsManagerServer = new SettingsManagerServer();
    
    // For backward compatibility, also expose as settingsManager
    window.settingsManager = window.settingsManagerServer;
}
