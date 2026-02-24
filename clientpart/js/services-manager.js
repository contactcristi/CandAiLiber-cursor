// services-manager.js
// Gestionare servicii persistente pe server cu API PHP

class ServicesManager {
    constructor(clientId = 'default') {
        // Try to get clientId from sessionStorage auth if not provided
        if (clientId === 'default') {
            try {
                const authData = sessionStorage.getItem('auth');
                if (authData) {
                    const auth = JSON.parse(authData);
                    if (auth.providerId) {
                        clientId = auth.providerId;
                        console.log('ServicesManager: Got clientId from sessionStorage:', clientId);
                    }
                }
            } catch (e) {
                console.warn('ServicesManager: Could not read auth from sessionStorage', e);
            }
        }
        
        this.clientId = clientId;
        // Use centralized API config if available
        if (window.API_CONFIG && window.API_CONFIG.CLIENT_API) {
            this.apiBase = window.API_CONFIG.CLIENT_API.BASE_URL;
        } else {
            // Fallback for backward compatibility
            this.apiBase = './api';
        }
        this.data = null;
        this.loaded = false;
        console.log('ServicesManager initialized with clientId:', this.clientId, 'API base:', this.apiBase);
    }

    // API Methods
    async load() {
        try {
            // Cache-busting: adaugă timestamp pentru a forța date fresh de pe server
            const cacheBust = `_cb=${Date.now()}`;
            const url = `${this.apiBase}/get-services.php?client=${this.clientId}&${cacheBust}`;
            console.log('🔍 ServicesManager loading from URL:', url);
            
            const response = await fetch(url, {
                method: 'GET',
                cache: 'no-store', // Dezactivează cache-ul browser-ului
                headers: {
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache'
                }
            });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            console.log('🔍 ServicesManager received data:', data);
            if (data.error) {
                throw new Error(data.error);
            }
            
            this.data = data;
            this.loaded = true;
            console.log('✅ Services loaded from server:', data.services.length, 'services');
            return data;
        } catch (e) {
            console.warn('⚠️ Cannot load services from server, using defaults', e);
            this.data = this.getDefaultData();
            this.loaded = true;
            return this.data;
        }
    }

    async save() {
        if (!this.loaded || !this.data) {
            console.warn('⚠️ Cannot save: data not loaded');
            return false;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/save-services.php?client=${this.clientId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(this.data)
            });
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const result = await response.json();
            if (result.error) {
                throw new Error(result.error);
            }
            
            console.log('✅ Services saved to server:', result.count, 'services');
            return true;
        } catch (e) {
            console.error('❌ Cannot save services to server', e);
            return false;
        }
    }

    getDefaultData() {
        return {
            services: [],
            categories: ['STANDARD', 'PREMIUM', 'VIP'],
            lastUpdated: new Date().toISOString(),
            version: '1.0'
        };
    }

    // Helper method to ensure data is loaded
    async ensureLoaded() {
        if (!this.loaded) {
            await this.load();
        }
    }

    // CRUD Operations (now async)
    async getAll() {
        await this.ensureLoaded();
        return this.data.services.filter(service => service.active !== false);
    }

    async getAllIncludingInactive() {
        await this.ensureLoaded();
        return this.data.services;
    }

    async getById(id) {
        await this.ensureLoaded();
        return this.data.services.find(service => service.id === id);
    }

    async getByCategory(category) {
        const all = await this.getAll();
        return all.filter(service => service.category === category);
    }

    async add(serviceData) {
        await this.ensureLoaded();
        
        // Validare locală
        if (!serviceData.name || !serviceData.name.trim()) {
            throw new Error('Numele serviciului este obligatoriu');
        }
        
        try {
            const response = await fetch(`${this.apiBase}/service.php?client=${this.clientId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(serviceData)
            });
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const result = await response.json();
            if (result.error) {
                throw new Error(result.error);
            }
            
            // Update local data
            this.data.services.push(result.service);
            console.log('✅ Service added via API:', result.service);
            return result.service;
        } catch (e) {
            console.error('❌ API add failed, using local fallback', e);
            // Fallback to local add
            const service = {
                id: this.generateId(),
                name: serviceData.name || '',
                duration: parseInt(serviceData.duration) || 30,
                price: parseFloat(serviceData.price) || 0,
                category: serviceData.category || 'STANDARD',
                active: serviceData.active !== false,
                created_at: new Date().toISOString(),
                ...serviceData
            };
            
            this.data.services.push(service);
            await this.save();
            return service;
        }
    }

    async update(id, updateData) {
        await this.ensureLoaded();
        const index = this.data.services.findIndex(service => service.id === id);
        if (index === -1) {
            throw new Error('Serviciul nu a fost găsit');
        }

        // Păstrează câmpurile existente și suprascrie cu noile date
        this.data.services[index] = {
            ...this.data.services[index],
            ...updateData,
            updated_at: new Date().toISOString()
        };

        this.save();
        return this.data.services[index];
    }

    async delete(id) {
        await this.ensureLoaded();
        const index = this.data.services.findIndex(service => service.id === id);
        if (index === -1) {
            throw new Error('Serviciul nu a fost găsit');
        }

        this.data.services.splice(index, 1);
        await this.save();
        return true;
    }

    // Soft delete
    async deactivate(id) {
        return await this.update(id, { active: false });
    }

    async activate(id) {
        return await this.update(id, { active: true });
    }

    // Categories management
    getCategories() {
        return this.data.categories || [];
    }

    async addCategory(category) {
        await this.ensureLoaded();
        if (!this.data.categories.includes(category)) {
            this.data.categories.push(category);
            await this.save();
        }
    }

    async removeCategory(category) {
        await this.ensureLoaded();
        const index = this.data.categories.indexOf(category);
        if (index > -1) {
            this.data.categories.splice(index, 1);
            // Update services în categoria ștearsă
            this.data.services.forEach(service => {
                if (service.category === category) {
                    service.category = 'STANDARD';
                }
            });
            await this.save();
        }
    }

    // Import/Export
    async exportToJson() {
        await this.ensureLoaded();
        return JSON.stringify(this.data, null, 2);
    }

    async importFromJson(jsonString) {
        try {
            const importedData = JSON.parse(jsonString);
            
            if (!importedData.services || !Array.isArray(importedData.services)) {
                throw new Error('Format JSON invalid - lipsește array-ul de servicii');
            }

            // Validare servicii
            const validServices = importedData.services.filter(service => {
                return service.name && typeof service.name === 'string' &&
                       typeof service.duration === 'number' &&
                       typeof service.price === 'number';
            });

            if (validServices.length === 0) {
                throw new Error('Nu au fost găsite servicii valide în JSON');
            }

            // Regenerează ID-uri pentru a evita conflictele
            validServices.forEach(service => {
                service.id = this.generateId();
                service.imported_at = new Date().toISOString();
            });

            // Merge cu serviciile existente
            this.data.services = [...this.data.services, ...validServices];
            
            // Merge categorii
            if (importedData.categories && Array.isArray(importedData.categories)) {
                importedData.categories.forEach(cat => this.addCategory(cat));
            }

            await this.save();
            return validServices.length;
        } catch (e) {
            throw new Error(`Eroare la import: ${e.message}`);
        }
    }

    async importFromUrl(url) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            const jsonString = await response.text();
            return await this.importFromJson(jsonString);
        } catch (e) {
            throw new Error(`Eroare la încărcarea din URL: ${e.message}`);
        }
    }

    // Helpers
    generateId() {
        return 'service_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Update client ID for provider-specific services
    async updateClientId(newClientId) {
        if (this.clientId === newClientId) {
            console.log('ServicesManager: Client ID unchanged:', newClientId);
            return;
        }
        
        console.log('ServicesManager: Updating client ID from', this.clientId, 'to', newClientId);
        this.clientId = newClientId;
        
        // Reload services for the new provider
        this.loaded = false;
        this.data = null;
        
        try {
            await this.load();
            console.log('✅ ServicesManager: Switched to provider', newClientId, 'with', this.data.services.length, 'services');
            
            // Update service dropdown in Add Ticket popup
            if (typeof populateServiceDropdown === 'function') {
                await populateServiceDropdown();
                console.log('✅ ServicesManager: Updated service dropdown for provider', newClientId);
            }
        } catch (error) {
            console.error('❌ ServicesManager: Failed to load services for provider', newClientId, error);
        }
    }

    // Stats
    async getStats() {
        const services = await this.getAll();
        return {
            total: services.length,
            byCategory: this.data.categories.map(cat => ({
                category: cat,
                count: services.filter(s => s.category === cat).length
            })),
            avgDuration: services.length > 0 ? 
                Math.round(services.reduce((sum, s) => sum + s.duration, 0) / services.length) : 0,
            avgPrice: services.length > 0 ? 
                Math.round(services.reduce((sum, s) => sum + s.price, 0) / services.length) : 0
        };
    }

    // Search
    async search(query) {
        const searchTerm = query.toLowerCase().trim();
        if (!searchTerm) return await this.getAll();
        
        const all = await this.getAll();
        return all.filter(service => 
            service.name.toLowerCase().includes(searchTerm) ||
            service.category.toLowerCase().includes(searchTerm)
        );
    }

    // Format pentru dropdown
    async getDropdownOptions() {
        const all = await this.getAll();
        return all.map(service => ({
            value: service.id,
            text: `${service.name} (${service.duration} min - ${service.price} RON)`,
            duration: service.duration,
            price: service.price,
            service: service
        }));
    }
}

// Inițializare globală cu auto-load
window.servicesManager = new ServicesManager();
window.servicesManager.load().then(() => {
    console.log('✅ Services Manager initialized and loaded from server');
}).catch(err => {
    console.warn('⚠️ Services Manager initialized with defaults:', err.message);
});
