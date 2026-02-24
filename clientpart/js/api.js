// API Client pentru Time Slot Manager
class TimeSlotAPI {
    constructor() {
        if (typeof CONFIG === 'undefined') {
            console.error('❌ CONFIG not loaded! Make sure config.js is included before api.js');
            throw new Error('Configuration not loaded');
        }
        
        this.baseUrl = CONFIG.API.BASE_URL;
        this.providerId = CONFIG.API.PROVIDER_ID;
        this.timeout = CONFIG.API.TIMEOUT;
        this.apiKey = null; // Se setează din auth
        this.timelineVersions = new Map(); // Store timeline versions for optimistic locking
        console.log(`🔗 API Client initialized for ${this.baseUrl} with provider: ${this.providerId}`);
        
        // Test API connectivity in background - don't block initialization
        setTimeout(() => this.testConnection(), 100);
    }
    
    // Method to update provider ID from settings
    updateProviderId(newProviderId) {
        this.providerId = newProviderId;
        console.log(`🔄 API Provider updated to: ${this.providerId}`);
    }
    
    // Method to set API key for authentication
    setApiKey(apiKey) {
        this.apiKey = apiKey;
        console.log(`🔑 API Key ${apiKey ? 'set' : 'cleared'}`);
    }
    
    // Get API key from auth manager if available
    getApiKey() {
        // Prima dată verificăm dacă avem key setat direct
        if (this.apiKey) {
            return this.apiKey;
        }
        
        // Încercăm să-l luăm din configAuthManager
        if (window.configAuthManager && window.configAuthManager.auth && window.configAuthManager.auth.apiKey) {
            return window.configAuthManager.auth.apiKey;
        }
        
        // Sau din sessionStorage (per-tab authentication)
        try {
            const authData = sessionStorage.getItem('auth');
            if (authData) {
                const auth = JSON.parse(authData);
                if (auth.apiKey) {
                    return auth.apiKey;
                }
            }
        } catch (e) {
            console.warn('Could not read API key from sessionStorage:', e);
        }
        
        return null;
    }
    
    /**
     * Get business hours parameters from CONFIG
     */
    getBusinessHoursParams() {
        const startHour = CONFIG.TIMELINE?.START_HOUR || 0;
        const endHour = CONFIG.TIMELINE?.END_HOUR || 24;
        return { start_hour: startHour, end_hour: endHour };
    }
    
    /**
     * Build URL with business hours parameters
     */
    buildUrlWithBusinessHours(baseUrl, additionalParams = {}) {
        const businessHours = this.getBusinessHoursParams();
        const allParams = { ...businessHours, ...additionalParams };
        
        const params = new URLSearchParams();
        Object.entries(allParams).forEach(([key, value]) => {
            if (value !== null && value !== undefined) {
                params.append(key, value);
            }
        });
        
        const paramString = params.toString();
        if (!paramString) {
            return baseUrl;
        }
        
        // Check if baseUrl already has parameters
        const separator = baseUrl.includes('?') ? '&' : '?';
        return `${baseUrl}${separator}${paramString}`;
    }
    
    /**
     * Add cache-busting parameter to endpoint
     */
    addCacheBuster(endpoint) {
        const timestamp = Date.now();
        const separator = endpoint.includes('?') ? '&' : '?';
        return `${endpoint}${separator}_cb=${timestamp}`;
    }
    
    /**
     * Test API connection
     */
    async testConnection() {
        try {
            console.log('🧪 Testing API connectivity...');
            // Test against health endpoint to avoid redirect issues
            const testUrl = this.baseUrl.endsWith('/') 
                ? `${this.baseUrl}v1/health` 
                : `${this.baseUrl}/v1/health`;
            const testPromise = fetch(testUrl, { 
                method: 'HEAD',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            // Don't wait for the test - let it run in background
            testPromise
                .then(() => console.log('✅ API connection test successful'))
                .catch((error) => {
                    console.warn('⚠️ API connection test failed (non-blocking):', error.message);
                    console.log('🔄 Will attempt actual API calls anyway...');
                });
                
        } catch (error) {
            console.warn('⚠️ API connection test error (non-blocking):', error.message);
        }
    }
    
    /**
     * Makes HTTP request to API
     */
    async makeRequest(method, endpoint, data = null) {
        // Handle trailing slash in baseUrl and leading slash in endpoint
        const cleanEndpoint = endpoint.startsWith('/') ? endpoint.substring(1) : endpoint;
        const cleanBaseUrl = this.baseUrl.endsWith('/') ? this.baseUrl : `${this.baseUrl}/`;
        let url = `${cleanBaseUrl}${cleanEndpoint}`;
        
        // Cache-busting pentru GET requests - forțează date fresh
        if (method.toUpperCase() === 'GET') {
            const separator = url.includes('?') ? '&' : '?';
            url = `${url}${separator}_cb=${Date.now()}`;
        }
        
        const headers = {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache'
        };
        
        // Adaugă X-API-Key dacă este disponibil
        const apiKey = this.getApiKey();
        if (apiKey) {
            headers['X-API-Key'] = apiKey;
        }
        
        const options = {
            method: method.toUpperCase(),
            mode: 'cors',
            credentials: 'omit',
            cache: 'no-store', // Dezactivează cache-ul browser-ului
            headers: headers
        };
        
        if (data && (method.toUpperCase() === 'POST' || method.toUpperCase() === 'PUT')) {
            options.body = JSON.stringify(data);
        }
        
        if (CONFIG.DEBUG.LOG_API_CALLS) {
            console.log(`🔌 API ${method.toUpperCase()} ${url}`, data || '');
        }
        
        try {
            const response = await fetch(url, options);
            
            if (!response.ok) {
                let errorMessage = `HTTP ${response.status}`;
                let errorBody = '';
                
                try {
                    // Try to get error details from response body
                    const errorData = await response.json();
                    const showConflictLogs = !!(CONFIG.DEBUG && (CONFIG.DEBUG.LOG_API_CALLS || CONFIG.DEBUG.SHOW_CONFLICT_LOGS));
                    if (response.status !== 409 || showConflictLogs) {
                        console.log('🔍 Server error details:', errorData);
                    }
                    
                    if (errorData.message) {
                        errorMessage += `: ${errorData.message}`;
                    }
                    if (errorData.error) {
                        errorMessage += ` - ${errorData.error}`;
                    }
                    if (errorData.details) {
                        errorBody = JSON.stringify(errorData.details);
                    }
                    
                    // Special handling for 409 Conflict
                    if (response.status === 409) {
                        errorMessage = errorData.message || 'Slot conflict detected';
                        
                        // 🔒 OPTIMISTIC LOCKING ALERT
                        if (errorMessage.includes("Timeline version conflict")) {
                             alert("ATENȚIE: Cineva a modificat acest timeline între timp!\n\n" +
                                   "Salvarea a fost blocată pentru a nu suprascrie munca colegului.\n" +
                                   "Te rugăm să dai Refresh paginii și să reintroduci modificarea.");
                        }

                        if (showConflictLogs) {
                            if (errorData.conflicts) {
                                console.log('⚠️ Slot conflicts:', errorData.conflicts);
                            }
                            if (errorData.alternatives) {
                                console.log('💡 Alternative slots suggested:', errorData.alternatives);
                            }
                        }
                            // Preserve extra conflict data on error object
                            // (will be attached below after constructing the Error instance)
                            options.__lastConflictPayload = {
                                errorData
                            };
                    }
                    
                } catch (parseError) {
                    console.warn('Could not parse error response:', parseError);
                    errorMessage += `: ${response.statusText}`;
                }
                
                const error = new Error(errorMessage);
                error.status = response.status;
                error.body = errorBody;
                    // Attach structured data if we captured it (esp. for 409 conflicts)
                    if (typeof options.__lastConflictPayload !== 'undefined') {
                        const ed = options.__lastConflictPayload.errorData || {};
                        error.code = ed.error || ed.code;
                        error.conflict_details = ed.conflict_details || ed.conflicts || null;
                        error.alternatives = ed.alternatives || null;
                        error.raw = ed;
                    if (response.status === 409) {
                        error.isConflict = true; // flag so catch path can treat gracefully
                    }
                    }
                throw error;
            }
            
            const result = await response.json();
            
            if (CONFIG.DEBUG.LOG_API_CALLS) {
                console.log(`✅ API Response:`, result);
            }
            
            return result;
        } catch (error) {
            if (error.isConflict) {
                // Expected conflict; only log if debug enabled
                if (CONFIG.DEBUG && CONFIG.DEBUG.ENABLED) {
                    console.warn(`⚠️ API Conflict ${method.toUpperCase()} ${url}: ${error.message}`);
                }
            } else {
                console.error(`❌ API Error ${method.toUpperCase()} ${url}:`, error);
                console.error('🔍 Error details:', {
                    name: error.name,
                    message: error.message,
                    stack: error.stack,
                    url: url,
                    method: method,
                    options: options
                });
            }
            throw error;
        }
    }
    
    /**
     * Get slots for a specific date
     */
    async getSlots(date, cacheBust = true) { // Default to cache-busting for fresh data
        let endpoint = `/v1/provider/${this.providerId}/slots/date/${date}`;
        
        // Add cache-busting parameter (default enabled for fresh data)
        if (cacheBust) {
            endpoint = this.addCacheBuster(endpoint);
            console.log('🔄 Using cache-busting for fresh data');
        }
        
        try {
            const result = await this.makeRequest('GET', endpoint);
            
            // Store timeline version if available (Optimistic Locking)
            if (result && result.timeline_version) {
                this.timelineVersions.set(date, result.timeline_version);
                console.log(`🔒 Timeline version for ${date}: ${result.timeline_version}`);
            }

            // Reduced logging for cleaner console
            // console.log(`✅ Slots response structure:`, {
            //     hasData: !!result.data,
            //     hasSlots: !!result.slots,
            //     dataType: typeof result.data,
            //     dataLength: result.data?.length || result.slots?.length || 0,
            //     fullResponse: result
            // });
            return result;
        } catch (error) {
            console.error(`❌ Failed to get slots for date ${date}:`, error);
            throw error;
        }
    }
    
    /**
     * Get current time and availability from server
     */
    async getCurrentAvailability() {
        const baseEndpoint = `/v1/provider/${this.providerId}/availability/now`;
        const endpoint = this.buildUrlWithBusinessHours(baseEndpoint);
        
        try {
            const result = await this.makeRequest('GET', endpoint);
            return result;
        } catch (error) {
            console.error(`❌ Failed to get current availability:`, error);
            throw error;
        }
    }
    
    /**
     * Create a new time slot
     */
    async createSlot(slotData) {
        const baseEndpoint = `/v1/provider/${this.providerId}/slots?resolve_conflicts=alternatives`;
        const endpoint = this.buildUrlWithBusinessHours(baseEndpoint);

        if (this._creatingSlot) {
            console.warn('⚠️ createSlot re-entry detected; ignoring second invocation');
            return Promise.reject(new Error('Slot creation already in progress'));
        }
        this._creatingSlot = true;
        
        const slot_date = slotData.date;
        let codeIndex = null;
        let codeFull = null;
        const existingMeta = Array.isArray(slotData.metadata) ? [...slotData.metadata] : [];
        // Ensure client_name is persisted via metadata too, as backend schema has no explicit column
        const clientNameFromInput = (slotData.clientName !== undefined ? slotData.clientName : slotData.client_name) || null;
        if (clientNameFromInput) {
            const hasClientNameMeta = existingMeta.some(m => (m.k === 'client_name') || (m.key === 'client_name') || (m.name === 'client_name'));
            if (!hasClientNameMeta) {
                existingMeta.push({ k: 'client_name', v: String(clientNameFromInput) });
            }
        }
    const hasCode = existingMeta.some(m => m.k === 'code_index');
        let prevSeqValue = null;
    // Skip code_index generation for PAUSE
    const incomingType = slotData.slot_type || 'BOOKING';
    if (!hasCode && window.codeSequenceManager && incomingType !== 'PAUSE') {
            try {
                // Capture previous value BEFORE allocation
                try {
                    prevSeqValue = window.codeSequenceManager.cache?.[this.providerId]?.[slot_date];
                } catch(e) { prevSeqValue = null; }
                codeIndex = await window.codeSequenceManager.getNextIndex(this.providerId, slot_date, async (d) => {
                    const res = await this.getSlots(d);
                    const slots = res?.data?.slots || res?.slots || [];
                    return slots;
                });
                console.log('[SEQ] Generating new code sequence index', { provider: this.providerId, date: slot_date, codeIndex });
                const dateObj = new Date(slot_date + 'T00:00:00');
                const dd = String(dateObj.getDate()).padStart(2,'0');
                const mm = String(dateObj.getMonth()+1).padStart(2,'0');
                const formatted = codeIndex < 100 ? String(codeIndex).padStart(2,'0') : String(codeIndex);
                codeFull = `${dd}.${mm}.${formatted}`;
                existingMeta.push({ k: 'code_index', v: String(codeIndex) });
                existingMeta.push({ k: 'code_full', v: codeFull });
            } catch (e) {
                console.warn('⚠️ Failed to generate sequential code_index', e);
            }
        }

        // For PAUSE, ignore client_name and mark as immovable by gravity (user-only move)
        const slot = {
            slot_date,
            start_time: slotData.start_time || slotData.startTime,
            duration_minutes: slotData.duration_minutes || slotData.duration || CONFIG.SERVICE.DEFAULT_DURATION,
            slot_type: incomingType,
            service: {
                category: CONFIG.SERVICE.CATEGORY,
                name: CONFIG.SERVICE.NAME,
                duration: slotData.duration_minutes || slotData.duration || CONFIG.SERVICE.DEFAULT_DURATION
            },
            client_name: (incomingType === 'PAUSE') ? null : clientNameFromInput,
            notes: slotData.notes || '',
            created_via: 'dashboard',
            metadata: existingMeta,
            // Explicit control flags consumed by backend
            can_move: (incomingType === 'PAUSE') ? false : true,
            // Optimistic Locking
            expected_version: this.timelineVersions.get(slot_date) || null
        };

        console.log('📤 Creating slot with data:', slot);
        let result;
        try {
            result = await this.makeRequest('POST', endpoint, slot);
        } catch (err) {
            // On failure (e.g., conflict 409) revert sequence to previous value so we don't skip numbers
            if (codeIndex !== null && window.codeSequenceManager) {
                window.codeSequenceManager.revertIndex(this.providerId, slot_date, prevSeqValue ?? -1);
            }
            this._creatingSlot = false;
            throw err;
        }

    if (result?.success && result?.data?.id && (codeIndex !== null) && incomingType !== 'PAUSE') {
            try {
                const listRes = await this.getSlots(slot_date, true);
                const slots = listRes?.data?.slots || [];
                const duplicates = slots.filter(s => Array.isArray(s.metadata) && s.metadata.some(m => m.k === 'code_index' && m.v === String(codeIndex)));
                if (duplicates.length > 1) {
                    let maxIdx = codeIndex;
                    for (const s of slots) {
                        if (Array.isArray(s.metadata)) {
                            for (const m of s.metadata) {
                                if (m.k === 'code_index') {
                                    const num = parseInt(m.v, 10);
                                    if (!isNaN(num) && num > maxIdx) maxIdx = num;
                                }
                            }
                        }
                    }
                    const newIndex = maxIdx + 1;
                    const dateObj = new Date(slot_date + 'T00:00:00');
                    const dd = String(dateObj.getDate()).padStart(2,'0');
                    const mm = String(dateObj.getMonth()+1).padStart(2,'0');
                    const formatted = newIndex < 100 ? String(newIndex).padStart(2,'0') : String(newIndex);
                    const newFull = `${dd}.${mm}.${formatted}`;
                    const newMeta = [
                        { k: 'code_index', v: String(newIndex) },
                        { k: 'code_full', v: newFull }
                    ];
                    await this.updateSlot(result.data.id, { metadata: newMeta });
                    window.codeSequenceManager?.updateIndex(this.providerId, slot_date, newIndex);
                    console.log(`🔁 Resolved code_index collision. Old ${codeIndex} -> New ${newIndex}`);
                } else {
                    window.codeSequenceManager?.updateIndex(this.providerId, slot_date, codeIndex);
                }
            } catch (e) {
                console.warn('⚠️ Failed post-create collision check', e);
            }
        }

    this._creatingSlot = false;
    // After successful creation, auto-compact the day when Gravity is enabled
    try {
        const gravityOn = !!(window.settingsManager && typeof window.settingsManager.isGravityEnabled === 'function' && window.settingsManager.isGravityEnabled());
        if (gravityOn && result?.success) {
            try {
                await this.optimizeUnified(slot_date, { mode: 'compact-only', persist: true, operations: [] });
            } catch (unifiedErr) {
                console.warn('⚠️ Unified optimize after create failed, falling back to legacy optimize:', unifiedErr?.message || unifiedErr);
                // Fallback to legacy gravitational optimize
                try {
                    await this.optimizeTimeline(slot_date);
                } catch (legacyErr) {
                    console.warn('⚠️ Legacy optimize after create also failed:', legacyErr?.message || legacyErr);
                }
            }
        }
    } catch (e) {
        console.warn('⚠️ Post-create auto-compact encountered an error:', e?.message || e);
    }
    return result;
    }
    
    /**
     * Get availability suggestions
     */
    async getAvailabilitySuggestions(duration = null) {
        console.log(`🔍 Getting availability suggestions`);
        const baseEndpoint = `/v1/provider/${this.providerId}/availability/suggest`;
        
        const additionalParams = {};
        if (duration) {
            additionalParams.duration = duration;
        }
        
        const endpoint = this.buildUrlWithBusinessHours(baseEndpoint, additionalParams);
        
        try {
            const result = await this.makeRequest('GET', endpoint);
            console.log('✅ Availability suggestions response:', result);
            return result;
        } catch (error) {
            console.error(`❌ Failed to get availability suggestions:`, error);
            throw error;
        }
    }
    
    /**
     * Update an existing slot
     */
    async updateSlot(slotId, slotData) {
        const baseEndpoint = `/v1/provider/${this.providerId}/slots/${slotId}`;
        const endpoint = this.buildUrlWithBusinessHours(baseEndpoint);

        // Optimistic Locking: Attach expected_version if date is known
        if (slotData.slot_date && this.timelineVersions.has(slotData.slot_date)) {
            slotData.expected_version = this.timelineVersions.get(slotData.slot_date);
        } else if (window.settingsManager && typeof window.settingsManager.getCurrentDate === 'function') {
            // Fallback: Try to get date from current view
            const currentDate = window.settingsManager.getCurrentDate();
            if (currentDate && this.timelineVersions.has(currentDate)) {
                slotData.expected_version = this.timelineVersions.get(currentDate);
            }
        }

        return await this.makeRequest('PUT', endpoint, slotData);
    }
    
    /**
     * Move a slot to a new time using the legacy endpoint
     */
    async moveSlotLegacy(slotId, newStartTime) {
        const baseEndpoint = `/v1/provider/${this.providerId}/slots/${slotId}/move`;
        const endpoint = this.buildUrlWithBusinessHours(baseEndpoint);

        // Ensure time format is HH:MM:SS
        let formattedTime = newStartTime;
        if (newStartTime && !newStartTime.includes(':')) {
            // If just a number, assume it's hours
            formattedTime = `${String(newStartTime).padStart(2, '0')}:00:00`;
        } else if (newStartTime && newStartTime.split(':').length === 2) {
            // If HH:MM, add seconds
            const [h, m] = newStartTime.split(':');
            formattedTime = `${h.padStart(2, '0')}:${m.padStart(2, '0')}:00`;
        }

        const moveData = { new_time: formattedTime };
        return await this.makeRequest('POST', endpoint, moveData);
    }

    /**
     * Execute unified optimizer with arbitrary mode and operations
     */
    async executeUnifiedOperations(date, mode, operations = [], persist = true) {
        const safeDate = date || (window.getLocalTodayYMD ? window.getLocalTodayYMD() : new Date().toLocaleDateString('en-CA'));
        return await this.optimizeUnified(safeDate, { mode, persist, operations });
    }

    /**
     * Move a slot using the unified optimizer; default mode 'compact-only' unless overridden
     */
    async moveSlotUnified(slotId, newStartTime, dateOverride = null, modeOverride = 'compact-only') {
    const today = (window.getLocalTodayYMD ? window.getLocalTodayYMD() : new Date().toLocaleDateString('en-CA'));
        const currentDate = dateOverride
            || (window.settingsManager && typeof window.settingsManager.getCurrentDate === 'function' && window.settingsManager.getCurrentDate())
            || (document.getElementById('view-date') && document.getElementById('view-date').value)
            || today;

        // Normalize to HH:MM (seconds optional)
        let formattedTime = newStartTime;
        if (typeof newStartTime === 'number') {
            formattedTime = String(newStartTime).padStart(2, '0') + ':00';
        } else if (newStartTime && newStartTime.includes(':')) {
            const parts = newStartTime.split(':');
            if (parts.length === 1) formattedTime = parts[0].padStart(2, '0') + ':00';
            else if (parts.length === 2) formattedTime = parts[0].padStart(2, '0') + ':' + parts[1].padStart(2, '0');
            else formattedTime = parts[0].padStart(2, '0') + ':' + parts[1].padStart(2, '0') + ':' + parts[2].padStart(2, '0');
        } else if (typeof newStartTime === 'string' && newStartTime.trim() !== '') {
            formattedTime = `${newStartTime.trim().padStart(2, '0')}:00`;
        } else {
            throw new Error('Invalid newStartTime for moveSlotUnified');
        }

    const operations = [{ type: 'move', id: slotId, new_start_time: formattedTime }];
    const mode = modeOverride || 'compact-only';
    return await this.optimizeUnified(currentDate, { mode, persist: true, operations });
    }
    
    /**
     * Delete a slot
     */
    async deleteSlot(slotId) {
        const endpoint = `/v1/provider/${this.providerId}/slots/${slotId}`;
        return await this.makeRequest('DELETE', endpoint);
    }
    
    /**
     * Get next available slot starting from current time
     */
    async getNextAvailable(duration = null) {
        const dur = duration || CONFIG.SERVICE.DEFAULT_DURATION;
        
        // Obține ora curentă
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        
        // Formatează timpul curent pentru API
        const currentTime = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;
        
        const baseEndpoint = `/v1/provider/${this.providerId}/availability/next`;
        const additionalParams = {
            duration: dur,
            from_time: currentTime
        };
        
        const endpoint = this.buildUrlWithBusinessHours(baseEndpoint, additionalParams);
        return await this.makeRequest('GET', endpoint);
    }
    
    /**
     * Optimize timeline with gravitational algorithm
     */
    async optimizeTimeline(date) {
        const endpoint = `/v1/provider/${this.providerId}/gravitational-optimize`;
        const data = {
            date: date,
            direction: CONFIG.TIMELINE.GRAVITY_DIRECTION
        };
        return await this.makeRequest('POST', endpoint, data);
    }

    /**
     * Universal optimizer: optimized-slots (preview or persist)
     * options: { mode: 'compact-only'|'cascade-only'|'auto', persist: boolean, operations: [] }
     */
    async optimizeUnified(date, options = {}) {
        const mode = options.mode || 'compact-only';
        const persist = options.persist === undefined ? true : !!options.persist;
        const operations = Array.isArray(options.operations) ? options.operations : [];
        const persistFlag = persist ? 1 : 0;

        const params = new URLSearchParams({ mode, persist: String(persistFlag) });
        const baseEndpoint = `/v1/provider/${this.providerId}/optimized-slots/${date}?${params.toString()}`;
        const endpoint = this.buildUrlWithBusinessHours(baseEndpoint);
        const body = operations.length ? { operations } : {};
        return await this.makeRequest('POST', endpoint, body);
    }

    /**
     * Unified duration update via optimized-slots endpoint
     */
    async adjustDurationUnified(slotId, newDurationMinutes, dateOverride = null) {
        const today = (window.getLocalTodayYMD ? window.getLocalTodayYMD() : new Date().toLocaleDateString('en-CA'));
        const currentDate = dateOverride
            || (window.settingsManager && typeof window.settingsManager.getCurrentDate === 'function' && window.settingsManager.getCurrentDate())
            || (document.getElementById('view-date') && document.getElementById('view-date').value)
            || today;
    const operations = [{ type: 'update', id: slotId, data: { duration_minutes: newDurationMinutes } }];
        return await this.optimizeUnified(currentDate, { mode: 'auto', persist: true, operations });
    }
    
    /**
     * Health check
     */
    async healthCheck() {
        try {
            const endpoint = '/health';
            const result = await this.makeRequest('GET', endpoint);
            return { status: 'connected', data: result };
        } catch (error) {
            return { status: 'disconnected', error: error.message };
        }
    }
}

// Initialize API client after DOM is ready and settings are applied
let api;

document.addEventListener('DOMContentLoaded', function() {
    // Wait for settings to be applied
    setTimeout(() => {
        api = new TimeSlotAPI();
        console.log('API initialized with current provider:', api.providerId);
    }, 200);
});
