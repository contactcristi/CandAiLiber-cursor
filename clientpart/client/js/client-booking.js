/**
 * CLIENT BOOKING SYSTEM
 * Sistem de programare pentru clienți cu logică inteligentă de găsire intervale libere
 */

class ClientBookingSystem {
    constructor() {
        this.providerConfig = null;
        this.availableServices = [];
        this.selectedServices = [];
        this.suggestedSlot = null;
        this.alternativeSlots = [];
        this.selectedAlternative = null;
        this.currentStep = 1;
        this.customerData = {
            phone: '',
            name: '',
            verificationCode: ''
        };
        
        this.init();
    }

    async init() {
        console.log('[ClientBooking] Initializing client booking system...');
        
        try {
            // Load provider configuration and services
            await this.loadProviderConfig();
            
            // Find first available slot with default duration
            await this.findFirstAvailableSlot();
            
            // Bind events
            this.bindEvents();
            
        } catch (error) {
            console.error('[ClientBooking] Initialization failed:', error);
            this.showError('Eroare la inițializare. Te rugăm să reîncerci.');
        }
    }

    async loadProviderConfig() {
        try {
            // Load from window global configuration
            if (window.CLIENT_CONFIG) {
                console.log('[ClientBooking] Loading provider config from window.CLIENT_CONFIG');
                
                this.providerConfig = window.CLIENT_CONFIG;
                this.availableServices = this.providerConfig.services || [];
                
                console.log('[ClientBooking] Provider config loaded successfully from window');
                console.log('[ClientBooking] Provider:', this.providerConfig.provider.name);
                console.log('[ClientBooking] Services array:', this.availableServices);
                console.log('[ClientBooking] Number of services:', this.availableServices.length);
                
                // Log each service
                this.availableServices.forEach((service, index) => {
                    console.log(`[ClientBooking] Service ${index + 1}:`, service.name, `(${service.duration}min, ${service.price} ${service.currency})`);
                });
                
                return;
            }
            
            // Fallback: try to load from JSON file
            console.log('[ClientBooking] Trying to load provider config from ../data/provider-config.json');
            const response = await fetch('../data/provider-config.json');
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            this.providerConfig = await response.json();
            this.availableServices = this.providerConfig.services || [];
            
            console.log('[ClientBooking] Provider config loaded successfully from JSON');
            
        } catch (error) {
            console.error('[ClientBooking] Failed to load provider config:', error);
            console.error('[ClientBooking] Using hardcoded fallback services');
            
            // Hardcoded fallback
            this.providerConfig = {
                provider: {
                    id: 'cristi',
                    name: 'Salon Cristi',
                    booking_settings: {
                        default_duration: 60,
                        time_slot_step: 5,
                        min_advance_hours: 2,
                        max_advance_days: 14
                    }
                }
            };
            
            this.availableServices = [
                {
                    id: 'service_fallback',
                    name: 'Serviciu Standard',
                    duration: 60,
                    price: 100,
                    currency: 'RON',
                    active: true,
                    category: 'STANDARD'
                }
            ];
            
            console.log('[ClientBooking] Using fallback services:', this.availableServices.length);
        }
    }

    getMinimumServiceDuration() {
        if (this.availableServices.length === 0) return 30; // fallback
        return Math.min(...this.availableServices.filter(s => s.active).map(s => s.duration));
    }

    getCurrentDuration() {
        if (this.selectedServices.length > 0) {
            return this.selectedServices.reduce((total, service) => total + service.duration, 0);
        }
        return this.providerConfig.provider.booking_settings.default_duration;
    }

    async findFirstAvailableSlot(duration = null) {
        const searchDuration = duration || this.getCurrentDuration();
        
        console.log('[ClientBooking] Searching for first available slot with duration:', searchDuration, 'minutes');
        
        this.showLoader('Căutăm primul interval disponibil...');
        
        try {
            // Calculate search range
            const today = new Date();
            const currentDayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
            
            // Calculate days until end of next week
            let maxDays;
            if (currentDayOfWeek === 0) { // Sunday
                maxDays = 8; // Until next Sunday
            } else { // Monday-Saturday
                maxDays = 14; // Until next Sunday
            }
            
            console.log('[ClientBooking] Searching up to', maxDays, 'days ahead');
            
            // Search day by day
            for (let dayOffset = 0; dayOffset < maxDays; dayOffset++) {
                const searchDate = new Date(today);
                searchDate.setDate(today.getDate() + dayOffset);
                const dateStr = searchDate.toISOString().split('T')[0];
                
                console.log('[ClientBooking] Checking date:', dateStr);
                
                const availableSlot = await this.findSlotOnDate(dateStr, searchDuration);
                if (availableSlot) {
                    this.suggestedSlot = availableSlot;
                    this.displaySuggestedSlot();
                    this.hideLoader();
                    return;
                }
            }
            
            // No slots found
            this.hideLoader();
            this.showNoSlotsError();
            
        } catch (error) {
            console.error('[ClientBooking] Error finding available slot:', error);
            this.hideLoader();
            this.showError('Eroare la căutarea intervalelor disponibile.');
        }
    }

    async findSlotOnDate(date, duration) {
        try {
            // Get existing slots for the date
            const response = await fetch(`${window.API_CONFIG.getVersionedUrl()}/provider/${this.providerConfig.provider.id}/slots/date/${date}`);
            
            if (!response.ok) {
                throw new Error(`API responded with status: ${response.status}`);
            }
            
            const data = await response.json();
            const existingSlots = data.data.slots || [];
            
            console.log('[ClientBooking] Found', existingSlots.length, 'existing slots on', date);
            
            // Calculate free intervals (same logic as in the provider interface)
            const freeIntervals = this.calculateFreeIntervals(existingSlots, date);
            
            // Find first suitable slot
            return this.findFirstSuitableSlot(freeIntervals, duration, date);
            
        } catch (error) {
            console.error('[ClientBooking] Error getting slots for date', date, ':', error);
            return null;
        }
    }

    calculateFreeIntervals(slots, date) {
        // Business hours from CONFIG.TIMELINE or defaults
        let startHour = 9;
        let endHour = 19;
        
        // Try to get timeline bounds from parent CONFIG if available
        if (typeof CONFIG !== 'undefined' && CONFIG.TIMELINE) {
            startHour = CONFIG.TIMELINE.START_HOUR || startHour;
            endHour = CONFIG.TIMELINE.END_HOUR || endHour;
        }
        
        const timelineStart = `${startHour.toString().padStart(2, '0')}:00:00`;
        const timelineEnd = `${endHour.toString().padStart(2, '0')}:00:00`;
        
        console.log('[ClientBooking] Timeline bounds for', date, ':', timelineStart, '-', timelineEnd, '(from CONFIG)');
        
        // Sort slots by start time
        const sortedSlots = slots
            .filter(slot => slot.start_time && slot.end_time)
            .sort((a, b) => a.start_time.localeCompare(b.start_time));
        
        const freeIntervals = [];
        let previousEndTime = timelineStart;
        
        if (sortedSlots.length === 0) {
            // Entire timeline is free
            freeIntervals.push({
                start_time: timelineStart,
                end_time: timelineEnd
            });
        } else {
            // Gap from timeline start to first slot
            if (sortedSlots[0].start_time > previousEndTime) {
                freeIntervals.push({
                    start_time: previousEndTime,
                    end_time: sortedSlots[0].start_time
                });
            }
            
            // Gaps between consecutive slots
            for (let i = 0; i < sortedSlots.length - 1; i++) {
                const currentSlotEnd = sortedSlots[i].end_time;
                const nextSlotStart = sortedSlots[i + 1].start_time;
                
                if (nextSlotStart > currentSlotEnd) {
                    freeIntervals.push({
                        start_time: currentSlotEnd,
                        end_time: nextSlotStart
                    });
                }
            }
            
            // Gap from last slot to timeline end
            const lastSlotEnd = sortedSlots[sortedSlots.length - 1].end_time;
            if (lastSlotEnd < timelineEnd) {
                freeIntervals.push({
                    start_time: lastSlotEnd,
                    end_time: timelineEnd
                });
            }
        }
        
        console.log('[ClientBooking] Calculated free intervals:', freeIntervals);
        return freeIntervals;
    }

    findFirstSuitableSlot(freeIntervals, duration, date) {
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        
        // Calculate minimum start time (now + 2 hours or start of business hours)
        let minStartTime;
        if (date === today) {
            const minHours = now.getHours() + 2; // 2 hours from now
            const minMinutes = Math.ceil(now.getMinutes() / 5) * 5; // Round to next 5 minutes
            
            if (minHours >= 24) {
                return null; // Too late today
            }
            
            minStartTime = `${minHours.toString().padStart(2, '0')}:${minMinutes.toString().padStart(2, '0')}:00`;
        } else {
            // Use business hours from CONFIG or defaults for future dates
            let businessStartHour = 9;
            if (typeof CONFIG !== 'undefined' && CONFIG.TIMELINE) {
                businessStartHour = CONFIG.TIMELINE.START_HOUR || businessStartHour;
            }
            minStartTime = `${businessStartHour.toString().padStart(2, '0')}:00:00`;
        }
        
        console.log('[ClientBooking] Looking for slot on', date, 'after', minStartTime, 'with duration', duration);
        
        for (const interval of freeIntervals) {
            const intervalStart = this.timeToMinutes(interval.start_time);
            const intervalEnd = this.timeToMinutes(interval.end_time);
            const minStart = this.timeToMinutes(minStartTime);
            
            // Find effective start time within this interval
            const effectiveStart = Math.max(intervalStart, minStart);
            
            // Check if duration fits
            if (effectiveStart + duration <= intervalEnd) {
                const startTime = this.minutesToTime(effectiveStart);
                const endTime = this.minutesToTime(effectiveStart + duration);
                
                return {
                    date: date,
                    start_time: startTime,
                    end_time: endTime,
                    duration: duration,
                    interval_source: `${interval.start_time}-${interval.end_time}`
                };
            }
        }
        
        return null;
    }

    timeToMinutes(timeStr) {
        const [hours, minutes] = timeStr.split(':').map(Number);
        return hours * 60 + minutes;
    }

    minutesToTime(minutes) {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:00`;
    }

    displaySuggestedSlot() {
        if (!this.suggestedSlot) return;
        
        console.log('[ClientBooking] Displaying suggested slot:', this.suggestedSlot);
        
        // Format date for display
        const date = new Date(this.suggestedSlot.date);
        const dateOptions = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        const formattedDate = date.toLocaleDateString('ro-RO', dateOptions);
        
        // Format time for display (remove seconds)
        const timeDisplay = this.suggestedSlot.start_time.substring(0, 5);
        
        // Update UI elements
        document.getElementById('suggested-date').textContent = formattedDate;
        document.getElementById('suggested-time').textContent = timeDisplay;
        document.getElementById('suggested-duration').textContent = 
            `Durata medie estimată ${this.getCurrentDuration()} minute (serviciu standard)`;
        
        // Format next appointment text
        const shortDate = date.toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit' });
        document.getElementById('suggested-service').textContent = 
            `Următoarea programare: ${shortDate} la ora ${timeDisplay.substring(0, 5)}`;
        
        // Update book button
        document.getElementById('book-time-display').textContent = timeDisplay;
        
        // Show appointment card and book button
        document.getElementById('main-appointment').style.display = 'block';
        document.getElementById('btn-book-appointment').style.display = 'block';
    }

    showLoader(message = 'Se încarcă...') {
        const loader = document.getElementById('initial-loader');
        const loaderText = loader.querySelector('.loader-text');
        loaderText.textContent = message;
        loader.classList.add('active');
        
        // Hide other elements
        document.getElementById('main-appointment').style.display = 'none';
        document.getElementById('error-state').style.display = 'none';
    }

    hideLoader() {
        document.getElementById('initial-loader').classList.remove('active');
    }

    showError(message) {
        console.error('[ClientBooking] Error:', message);
        
        // Show error in UI
        document.getElementById('error-state').style.display = 'block';
        document.getElementById('error-state').querySelector('p').textContent = message;
        document.getElementById('main-appointment').style.display = 'none';
        
        // Also show a temporary error notification
        const existingError = document.querySelector('.error-notification');
        if (existingError) {
            existingError.remove();
        }
        
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-notification alert alert-danger';
        errorDiv.style.cssText = 'position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 1050; max-width: 90%;';
        errorDiv.textContent = message;
        
        document.body.appendChild(errorDiv);
        
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.remove();
            }
        }, 5000);
    }

    goToScreen(step) {
        // Hide all screens
        document.querySelectorAll('.screen').forEach(screen => {
            screen.style.display = 'none';
        });

        // Show selected screen
        document.getElementById(`screen-${step}`).style.display = 'block';

        // Update step indicator
        this.updateStepIndicator(step);

        // Update back button visibility
        const backButton = document.getElementById('back-button');
        if (step === 1) {
            backButton.style.display = 'none';
        } else {
            backButton.style.display = 'block';
        }

        this.currentStep = step;
        console.log('[ClientBooking] Switched to screen:', step);
    }

    updateStepIndicator(activeStep) {
        document.querySelectorAll('.step').forEach((step, index) => {
            const stepNumber = index + 1;
            step.classList.remove('active', 'completed');
            
            if (stepNumber === activeStep) {
                step.classList.add('active');
            } else if (stepNumber < activeStep) {
                step.classList.add('completed');
            }
        });
    }

    getCurrentDuration() {
        if (this.selectedServices.length > 0) {
            return this.selectedServices.reduce((sum, service) => sum + service.duration, 0);
        }
        return 60; // Default duration
    }

    getMinimumServiceDuration() {
        if (this.selectedServices.length > 0) {
            return Math.min(...this.selectedServices.map(s => s.duration));
        }
        return 5; // Default minimum
    }

    // Utility methods for time calculations
    timeToMinutes(timeString) {
        const [hours, minutes] = timeString.split(':').map(Number);
        return hours * 60 + minutes;
    }

    minutesToTime(totalMinutes) {
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('ro-RO', {
            weekday: 'long',
            year: 'numeric',
            month: 'long', 
            day: 'numeric'
        });
    }

    formatTime(timeString) {
        return timeString.substring(0, 5); // Remove seconds
    }

    showNoSlotsError() {
        const errorCard = document.getElementById('error-state');
        errorCard.style.display = 'block';
        errorCard.querySelector('h5').textContent = 'Nu am găsit intervale disponibile';
        errorCard.querySelector('p').textContent = 
            'Ne pare rău, dar nu am găsit niciun interval liber în următoarele zile. Te rugăm să ne contactezi direct pentru o programare.';
        document.getElementById('main-appointment').style.display = 'none';
    }

    bindEvents() {
        // Choose services button
        document.getElementById('btn-choose-services').addEventListener('click', () => {
            this.goToServicesScreen();
        });

        // Other date button
        document.getElementById('btn-other-date').addEventListener('click', () => {
            this.goToAlternativesScreen();
        });

        // Book appointment button
        document.getElementById('btn-book-appointment').addEventListener('click', () => {
            this.goToFinalBookingScreen();
        });

        // Back button
        document.getElementById('back-button').addEventListener('click', () => {
            this.goBack();
        });

        // Services screen events
        document.getElementById('btn-update-appointment').addEventListener('click', () => {
            this.updateAppointmentWithServices();
        });

        // Alternatives screen events
        document.getElementById('btn-confirm-alternative').addEventListener('click', () => {
            this.confirmAlternativeSelection();
        });

        // Final booking screen events
        document.getElementById('btn-send-sms').addEventListener('click', () => {
            this.sendSMSVerification();
        });

        document.getElementById('btn-verify-sms').addEventListener('click', () => {
            this.verifySMSAndBook();
        });

        document.getElementById('btn-request-callback').addEventListener('click', () => {
            this.requestCallback();
        });

        // SMS code input events
        this.setupSMSInputs();
    }

    setupSMSInputs() {
        const inputs = document.querySelectorAll('.code-input');
        inputs.forEach((input, index) => {
            input.addEventListener('input', (e) => {
                const value = e.target.value;
                if (value.length === 1 && index < inputs.length - 1) {
                    inputs[index + 1].focus();
                }
                
                // Check if all inputs are filled
                const allFilled = Array.from(inputs).every(inp => inp.value.length === 1);
                if (allFilled) {
                    document.getElementById('btn-verify-sms').style.display = 'block';
                }
            });

            input.addEventListener('keydown', (e) => {
                if (e.key === 'Backspace' && !input.value && index > 0) {
                    inputs[index - 1].focus();
                }
            });
        });
    }

    goToServicesScreen() {
        this.populateServicesScreen();
        this.goToScreen(2);
    }

    populateServicesScreen() {
        const servicesList = document.getElementById('services-list');
        
        if (!servicesList) {
            console.error('[ClientBooking] ERROR: services-list element not found in DOM!');
            return;
        }
        
        servicesList.innerHTML = '';

        console.log('[ClientBooking] Populating services screen...');
        console.log('[ClientBooking] Available services:', this.availableServices);
        console.log('[ClientBooking] Number of services:', this.availableServices.length);
        
        if (!this.availableServices || this.availableServices.length === 0) {
            console.error('[ClientBooking] ERROR: No services available!');
            servicesList.innerHTML = '<div class="alert alert-warning">Nu sunt servicii disponibile</div>';
            return;
        }

        const activeServices = this.availableServices.filter(service => service.active !== false);
        console.log('[ClientBooking] Active services:', activeServices.length);

        if (activeServices.length === 0) {
            console.error('[ClientBooking] ERROR: No active services!');
            servicesList.innerHTML = '<div class="alert alert-warning">Nu sunt servicii active</div>';
            return;
        }

        activeServices.forEach((service, index) => {
            console.log(`[ClientBooking] Creating service item ${index + 1}:`, service.name);
            
            const serviceItem = document.createElement('div');
            serviceItem.className = 'service-item';
            serviceItem.dataset.serviceId = service.id;
            
            const isSelected = this.selectedServices.find(s => s.id === service.id);
            if (isSelected) {
                serviceItem.classList.add('selected');
            }

            serviceItem.innerHTML = `
                <div class="service-name">${service.name}</div>
                <div class="service-details">
                    <span class="service-duration">${service.duration} min</span>
                    <span class="service-price">${service.price} ${service.currency || 'RON'}</span>
                </div>
            `;

            serviceItem.addEventListener('click', () => {
                console.log('[ClientBooking] Service clicked:', service.name);
                this.toggleService(service);
            });

            servicesList.appendChild(serviceItem);
        });

        console.log('[ClientBooking] Services screen populated successfully with', activeServices.length, 'services');
        this.updateSelectionSummary();
    }

    toggleService(service) {
        const existingIndex = this.selectedServices.findIndex(s => s.id === service.id);
        
        if (existingIndex !== -1) {
            // Remove service
            this.selectedServices.splice(existingIndex, 1);
        } else {
            // Add service
            this.selectedServices.push(service);
        }

        console.log('[ClientBooking] Selected services:', this.selectedServices.map(s => s.name));

        // Update UI
        this.populateServicesScreen();
        this.updateSelectionSummary();
    }

    updateSelectionSummary() {
        const summaryDiv = document.getElementById('selection-summary');
        const updateButton = document.getElementById('btn-update-appointment');

        if (this.selectedServices.length === 0) {
            summaryDiv.style.display = 'none';
            updateButton.style.display = 'none';
            return;
        }

        summaryDiv.style.display = 'block';
        updateButton.style.display = 'block';

        const totalDuration = this.selectedServices.reduce((sum, s) => sum + s.duration, 0);
        const totalPrice = this.selectedServices.reduce((sum, s) => sum + s.price, 0);

        document.getElementById('selected-count').textContent = this.selectedServices.length;
        document.getElementById('total-duration').textContent = totalDuration;
        document.getElementById('total-price').textContent = totalPrice;
    }

    async updateAppointmentWithServices() {
        console.log('[ClientBooking] Updating appointment with selected services');
        
        const loader = document.getElementById('services-loader');
        loader.classList.add('active');

        try {
            // Find new slot with updated duration
            await this.findFirstAvailableSlot();
            
            // Go back to main screen
            this.goToScreen(1);
            
        } catch (error) {
            console.error('[ClientBooking] Error updating appointment:', error);
            this.showError('Eroare la actualizarea programării.');
        } finally {
            loader.classList.remove('active');
        }
    }

    async goToAlternativesScreen() {
        this.goToScreen(3);
        await this.loadAlternatives();
    }

    async loadAlternatives() {
        console.log('[ClientBooking] Loading alternatives...');
        
        const loader = document.getElementById('alternatives-loader');
        const list = document.getElementById('alternatives-list');
        const noAlts = document.getElementById('no-alternatives');
        
        loader.classList.add('active');
        list.style.display = 'none';
        noAlts.style.display = 'none';

        try {
            const duration = this.getCurrentDuration();
            const alternatives = await this.findAllAlternatives(duration);
            
            if (alternatives.length === 0) {
                noAlts.style.display = 'block';
            } else {
                this.alternativeSlots = alternatives;
                this.populateAlternatives();
                list.style.display = 'block';
            }
            
        } catch (error) {
            console.error('[ClientBooking] Error loading alternatives:', error);
            noAlts.style.display = 'block';
        } finally {
            loader.classList.remove('active');
        }
    }

    async findAllAlternatives(duration) {
        const alternatives = [];
        const today = new Date();
        const currentDayOfWeek = today.getDay();
        
        const maxDays = currentDayOfWeek === 0 ? 8 : 14;
        
        for (let dayOffset = 0; dayOffset < maxDays; dayOffset++) {
            const searchDate = new Date(today);
            searchDate.setDate(today.getDate() + dayOffset);
            const dateStr = searchDate.toISOString().split('T')[0];
            
            const dayAlternatives = await this.findAllSlotsOnDate(dateStr, duration);
            alternatives.push(...dayAlternatives);
        }
        
        return alternatives;
    }

    async findAllSlotsOnDate(date, duration) {
        try {
            const response = await fetch(`${window.API_CONFIG.getVersionedUrl()}/provider/${this.providerConfig.provider.id}/slots/date/${date}`);
            
            if (!response.ok) return [];
            
            const data = await response.json();
            const existingSlots = data.data.slots || [];
            const freeIntervals = this.calculateFreeIntervals(existingSlots, date);
            
            return this.getAllSlotsInIntervals(freeIntervals, duration, date);
            
        } catch (error) {
            console.error('[ClientBooking] Error getting slots for date', date, ':', error);
            return [];
        }
    }

    getAllSlotsInIntervals(freeIntervals, duration, date) {
        const slots = [];
        const minServiceDuration = this.getMinimumServiceDuration();
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        
        let minStartTime;
        if (date === today) {
            const minHours = now.getHours() + 2;
            const minMinutes = Math.ceil(now.getMinutes() / 5) * 5;
            if (minHours >= 24) return [];
            minStartTime = `${minHours.toString().padStart(2, '0')}:${minMinutes.toString().padStart(2, '0')}:00`;
        } else {
            let businessStartHour = 9;
            if (typeof CONFIG !== 'undefined' && CONFIG.TIMELINE) {
                businessStartHour = CONFIG.TIMELINE.START_HOUR || businessStartHour;
            }
            minStartTime = `${businessStartHour.toString().padStart(2, '0')}:00:00`;
        }

        for (const interval of freeIntervals) {
            const intervalStart = this.timeToMinutes(interval.start_time);
            const intervalEnd = this.timeToMinutes(interval.end_time);
            const minStart = this.timeToMinutes(minStartTime);
            
            const effectiveStart = Math.max(intervalStart, minStart);
            
            // Generate slots with minimum service duration steps
            for (let slotStart = effectiveStart; slotStart + duration <= intervalEnd; slotStart += minServiceDuration) {
                const startTime = this.minutesToTime(slotStart);
                const endTime = this.minutesToTime(slotStart + duration);
                
                slots.push({
                    date: date,
                    start_time: startTime,
                    end_time: endTime,
                    duration: duration,
                    interval_source: interval
                });
            }
        }
        
        return slots;
    }

    populateAlternatives() {
        const list = document.getElementById('alternatives-list');
        list.innerHTML = '';

        // Group alternatives by date
        const groupedByDate = this.alternativeSlots.reduce((groups, slot) => {
            const date = slot.date;
            if (!groups[date]) groups[date] = [];
            groups[date].push(slot);
            return groups;
        }, {});

        Object.keys(groupedByDate).forEach(date => {
            const slots = groupedByDate[date];
            
            const dateGroup = document.createElement('div');
            dateGroup.className = 'date-group';
            
            // Format date header
            const dateObj = new Date(date);
            const dateHeader = dateObj.toLocaleDateString('ro-RO', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            });
            
            dateGroup.innerHTML = `
                <div class="date-header">${dateHeader}</div>
                <div class="intervals-grid" id="intervals-${date}"></div>
                <div class="times-grid" id="times-${date}" style="display: none;"></div>
            `;
            
            list.appendChild(dateGroup);
            
            // Group slots by interval for this date
            const intervals = this.groupSlotsByInterval(slots);
            this.populateIntervalsForDate(date, intervals);
        });
    }

    groupSlotsByInterval(slots) {
        const intervals = {};
        
        slots.forEach(slot => {
            const intervalKey = `${slot.interval_source.start_time}-${slot.interval_source.end_time}`;
            if (!intervals[intervalKey]) {
                intervals[intervalKey] = {
                    interval: slot.interval_source,
                    slots: []
                };
            }
            intervals[intervalKey].slots.push(slot);
        });
        
        return intervals;
    }

    populateIntervalsForDate(date, intervals) {
        const intervalsGrid = document.getElementById(`intervals-${date}`);
        
        Object.values(intervals).forEach(intervalData => {
            const intervalCard = document.createElement('div');
            intervalCard.className = 'interval-card';
            
            const startTime = intervalData.interval.start_time.substring(0, 5);
            const endTime = intervalData.interval.end_time.substring(0, 5);
            const duration = this.timeToMinutes(intervalData.interval.end_time) - this.timeToMinutes(intervalData.interval.start_time);
            
            intervalCard.innerHTML = `
                <div class="interval-time">${startTime} - ${endTime}</div>
                <div class="interval-duration">${duration} min disponibile</div>
            `;
            
            intervalCard.addEventListener('click', () => {
                this.selectInterval(date, intervalData);
            });
            
            intervalsGrid.appendChild(intervalCard);
        });
    }

    selectInterval(date, intervalData) {
        // Hide all interval grids and show times for selected
        document.querySelectorAll('.intervals-grid').forEach(grid => grid.style.display = 'grid');
        document.querySelectorAll('.times-grid').forEach(grid => grid.style.display = 'none');
        
        // Clear previous selections
        document.querySelectorAll('.interval-card').forEach(card => card.classList.remove('selected'));
        document.querySelectorAll('.time-slot').forEach(slot => slot.classList.remove('selected'));
        
        // Mark selected interval
        event.target.closest('.interval-card').classList.add('selected');
        
        // Show times for this interval
        const timesGrid = document.getElementById(`times-${date}`);
        timesGrid.style.display = 'grid';
        timesGrid.innerHTML = '';
        
        intervalData.slots.forEach(slot => {
            const timeSlot = document.createElement('div');
            timeSlot.className = 'time-slot';
            timeSlot.textContent = slot.start_time.substring(0, 5);
            
            timeSlot.addEventListener('click', () => {
                this.selectTimeSlot(slot, timeSlot);
            });
            
            timesGrid.appendChild(timeSlot);
        });
    }

    selectTimeSlot(slot, element) {
        document.querySelectorAll('.time-slot').forEach(el => el.classList.remove('selected'));
        element.classList.add('selected');
        
        this.selectedAlternative = slot;
        
        // Update summary
        const altSummary = document.getElementById('selected-alternative');
        const confirmButton = document.getElementById('btn-confirm-alternative');
        const confirmDisplay = document.getElementById('confirm-time-display');
        
        const date = new Date(slot.date);
        const formattedDate = date.toLocaleDateString('ro-RO', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        
        document.getElementById('alt-selected-date').textContent = formattedDate;
        document.getElementById('alt-selected-time').textContent = slot.start_time.substring(0, 5);
        document.getElementById('alt-selected-duration').textContent = `Durata: ${slot.duration} minute`;
        
        const shortDate = date.toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit' });
        confirmDisplay.textContent = `${shortDate} ora ${slot.start_time.substring(0, 5)}`;
        
        altSummary.style.display = 'block';
        confirmButton.style.display = 'block';
    }

    confirmAlternativeSelection() {
        if (!this.selectedAlternative) return;
        
        // Update the main suggested slot
        this.suggestedSlot = this.selectedAlternative;
        
        // Go back to main screen
        this.goToScreen(1);
        
        // Update display
        this.displaySuggestedSlot();
    }

    goToFinalBookingScreen() {
        this.populateFinalBookingSummary();
        this.goToScreen(4);
    }

    populateFinalBookingSummary() {
        if (!this.suggestedSlot) return;
        
        const date = new Date(this.suggestedSlot.date);
        const formattedDate = date.toLocaleDateString('ro-RO', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        
        document.getElementById('final-date').textContent = formattedDate;
        document.getElementById('final-time').textContent = this.suggestedSlot.start_time.substring(0, 5);
        document.getElementById('final-duration').textContent = `${this.suggestedSlot.duration} minute`;
        
        if (this.selectedServices.length > 0) {
            const serviceNames = this.selectedServices.map(s => s.name).join(', ');
            const totalPrice = this.selectedServices.reduce((sum, s) => sum + s.price, 0);
            
            document.getElementById('final-services').textContent = serviceNames;
            document.getElementById('final-price').textContent = `${totalPrice} RON`;
        } else {
            document.getElementById('final-services').textContent = 'Serviciu standard';
            document.getElementById('final-price').textContent = '- RON';
        }
    }

    async sendSMSVerification() {
        const phone = document.getElementById('client-phone').value;
        const name = document.getElementById('client-name').value;
        
        if (!phone || !phone.match(/^07[0-9]{8}$/)) {
            alert('Te rugăm să introduci un număr de telefon valid (07xxxxxxxx).');
            return;
        }
        
        this.customerData.phone = phone;
        this.customerData.name = name;
        
        console.log('[ClientBooking] Sending SMS verification to:', phone);
        
        try {
            // TODO: Implement SMS API call
            await this.sendSMS(phone);
            
            // Show SMS verification section
            document.getElementById('sms-verification').style.display = 'block';
            document.getElementById('btn-send-sms').style.display = 'none';
            
        } catch (error) {
            console.error('[ClientBooking] SMS sending failed:', error);
            alert('Eroare la trimiterea SMS-ului. Te rugăm să încerci din nou.');
        }
    }

    async sendSMS(phone) {
        // Empty function as requested - external SMS API implementation
        console.log('[ClientBooking] SMS API call would be made here for phone:', phone);
        
        // Simulate API call delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // For demo purposes, we'll just proceed
        return { success: true };
    }

    async verifySMSAndBook() {
        const inputs = document.querySelectorAll('.code-input');
        const code = Array.from(inputs).map(input => input.value).join('');
        
        if (code.length !== 5) {
            alert('Te rugăm să introduci codul complet de 5 caractere.');
            return;
        }
        
        this.customerData.verificationCode = code;
        
        console.log('[ClientBooking] Verifying SMS code and creating booking...');
        
        try {
            // Create the booking
            await this.createBooking();
            
            // Show success message
            document.getElementById('success-message').style.display = 'block';
            document.getElementById('btn-verify-sms').style.display = 'none';
            
        } catch (error) {
            console.error('[ClientBooking] Booking creation failed:', error);
            
            // Check if it's a no-availability error
            if (error.message.includes('no availability')) {
                this.showNoAvailabilityFlow();
            } else {
                alert('Eroare la crearea programării. Te rugăm să încerci din nou.');
            }
        }
    }

    async createBooking() {
        if (!this.suggestedSlot) {
            throw new Error('No slot selected');
        }
        
        console.log('[ClientBooking] Creating booking for slot:', this.suggestedSlot);
        
        const bookingData = {
            date: this.suggestedSlot.date,
            start_time: this.suggestedSlot.start_time.substring(0, 5),
            duration_minutes: this.suggestedSlot.duration,
            slot_type: 'BOOKING',
            client_name: this.customerData.name || 'Client',
            client_phone: this.customerData.phone,
            services: this.selectedServices.map(s => s.id),
            verification_code: this.customerData.verificationCode
        };
        
        const response = await fetch(`${window.API_CONFIG.getVersionedUrl()}/provider/${this.providerConfig.provider.id}/slots`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(bookingData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || 'Booking failed');
        }
        
        return await response.json();
    }

    showNoAvailabilityFlow() {
        document.getElementById('no-availability-message').style.display = 'block';
        document.getElementById('btn-request-callback').style.display = 'block';
        document.getElementById('btn-verify-sms').style.display = 'none';
        document.getElementById('sms-verification').style.display = 'none';
    }

    async requestCallback() {
        const phone = document.getElementById('callback-phone').value;
        const name = document.getElementById('callback-name').value;
        const service = document.getElementById('callback-service').value;
        
        if (!phone || !phone.match(/^07[0-9]{8}$/)) {
            alert('Te rugăm să introduci un număr de telefon valid.');
            return;
        }
        
        console.log('[ClientBooking] Requesting callback for:', { phone, name, service });
        
        try {
            // Store callback request (could be sent to an endpoint)
            const callbackData = {
                phone: phone,
                name: name,
                service: service,
                requested_services: this.selectedServices,
                timestamp: new Date().toISOString()
            };
            
            // TODO: Send to backend endpoint for callback requests
            console.log('[ClientBooking] Callback request data:', callbackData);
            
            // Show success message
            document.getElementById('success-message').style.display = 'block';
            document.getElementById('success-message').querySelector('h4').textContent = 'Cerere înregistrată!';
            document.getElementById('success-message').querySelector('p').textContent = 
                'Îți mulțumim! Am înregistrat cererea ta și te vom contacta în cel mai scurt timp pentru a găsi o perioadă potrivită.';
            
            document.getElementById('btn-request-callback').style.display = 'none';
            document.getElementById('no-availability-message').style.display = 'none';
            
        } catch (error) {
            console.error('[ClientBooking] Callback request failed:', error);
            alert('Eroare la înregistrarea cererii. Te rugăm să ne contactezi direct.');
        }
    }

    goBack() {
        if (this.currentStep > 1) {
            this.goToScreen(this.currentStep - 1);
        }
    }

    goToScreen(screenNumber) {
        // Update step indicator
        this.updateStepIndicator(screenNumber);
        
        // Hide all screens
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        
        // Show target screen
        document.getElementById(`screen-${screenNumber}`).classList.add('active');
        
        this.currentStep = screenNumber;
        console.log('[ClientBooking] Switched to screen', screenNumber);
    }

    updateStepIndicator(currentStep) {
        for (let i = 1; i <= 4; i++) {
            const step = document.getElementById(`step-${i}`);
            step.classList.remove('active', 'completed');
            
            if (i < currentStep) {
                step.classList.add('completed');
            } else if (i === currentStep) {
                step.classList.add('active');
            }
        }
    }
}

// Initialize the booking system when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.clientBooking = new ClientBookingSystem();
});
