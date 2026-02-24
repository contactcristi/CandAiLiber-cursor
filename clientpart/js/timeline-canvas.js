// Canvas Timeline Manager - Precise pixel control
// Lightweight debug logger wrapper (only logs when CONFIG.DEBUG.ENABLED true)
const __dbg = (...args) => {
    try {
        if (window.CONFIG && window.CONFIG.DEBUG && window.CONFIG.DEBUG.ENABLED) {
            console.log(...args);
        }
    } catch(e) { /* silent */ }
};

class CanvasTimelineManager {
    constructor() {
        console.log('🏗️ CanvasTimelineManager constructor called');
        console.trace('🏗️ Constructor call stack');
        
        __dbg('Initializing Responsive Canvas Timeline Manager...');
        
        // Get current date from settings if available, otherwise use today
        this.currentDate = (window.settingsManager && window.settingsManager.getCurrentDate) ? 
            window.settingsManager.getCurrentDate() : 
            (new Date().toLocaleDateString('en-CA'));
        
    __dbg('📅 Canvas Timeline initialized with date:', this.currentDate);
        
        this.slots = [];
        this.canvas = null;
        this.ctx = null;
        
        // Drag & Drop state
        this.isDragging = false;
        this.dragSlot = null;
        this.dragStartY = 0;
        this.dragOffset = { x: 0, y: 0 };
        this.isResizing = false;
        this.resizeHandle = null; // 'top' or 'bottom'
        this.isMoveMode = false; // New flag to track move mode from popup
    this.isAdjustMode = false; // New flag to track duration adjust mode
    this.ghostSlot = null; // Ghost slot for move/adjust preview
        this.ghostPosition = { x: 0, y: 0 }; // Ghost slot position
    this.adjustWorking = null; // { id, start_time, duration_minutes }
    this.adjustPreviewMap = null; // id -> start minutes (preview cascade)
    this.pauseMovePreviewMap = null; // id -> start minutes (PAUSE SUS preview when Gravity ON)
        
        // Dynamic dimensions - will be calculated based on window size
        this.canvasWidth = 0;
        this.canvasHeight = 0;
    this.pixelsPerMinute = 5; // 5 px = 1 min => 5-min slot ≈25px (mai multă claritate pentru sloturi scurte)
        this.leftMargin = 70; // Space for hour labels
        this.topPadding = 20; // Top padding for text visibility
        this.bottomPadding = 20; // Bottom padding
        this.slotWidth = 0; // Will be calculated
        this.resizeHandleHeight = 10; // Height of resize handles
        
        // Business hours - configurable
        this.startHour = CONFIG.TIMELINE?.START_HOUR || 0;
        this.endHour = CONFIG.TIMELINE?.END_HOUR || 24;
        this.totalHours = this.endHour - this.startHour;
        
    __dbg('Canvas Timeline Configuration:', {
            startHour: this.startHour,
            endHour: this.endHour,
            totalHours: this.totalHours,
            pixelsPerMinute: this.pixelsPerMinute,
            // reverseOrder eliminated: orientare unică
        });
        
        // Colors
        this.colors = {
            background: '#ffffff',
            hourLine: '#e0e0e0',
            quarterLine: '#f0f0f0',
            minuteLine: '#f8f8f8',
            hourText: '#666666',
            currentTimeLine: '#dc3545',
            slotAvailable: '#145826', // verde și mai închis
            slotBooked: '#007bff',
            slotPause: '#9aa0a6', // gri pentru PAUSE
            slotFixed: '#4285f4', // albastru pentru tichetele fixe
            slotConfirmed: '#4a148c', // mov închis pentru tichetele confirmate
            // Base border (fallback)
            slotBorder: '#ffffff',
            // Enhanced contrasting borders
            slotAvailableBorder: '#0f5e0f', // darker green
            slotBookedBorder: '#004a99',    // darker blue
            slotPauseBorder: '#6f757a',     // gri închis pentru contur
            slotFixedBorder: '#1a73e8',     // albastru închis pentru tichetele fixe
            slotConfirmedBorder: '#2e003e', // mov foarte închis pentru tichetele confirmate
            textWhite: '#ffffff',
            textDark: '#333333'
        };
        
    this.init();
    }
    
    init() {
        // Check if timeline is disabled
        if (window.TIMELINE_DISABLED) {
            console.log('🚫 Timeline initialization skipped - disabled by config auth manager');
            return;
        }
        
        // Check dependencies with retry for API
        if (typeof CONFIG === 'undefined') {
            console.error('CONFIG not loaded');
            return;
        }
        
        if (typeof api === 'undefined') {
            __dbg('API not ready yet, waiting...');
            setTimeout(() => this.init(), 100);
            return;
        }
        
    __dbg('All dependencies loaded, initializing canvas timeline...');
        this.createCanvas();
        this.setupEventListeners();
        this.drawTimeline();
        
        // Wait for settings manager to be ready before loading slots
        if (window.settingsManager && window.settingsManager.isInitialized && window.settingsManager.isInitialized()) {
            console.log('SettingsManager ready, loading slots immediately');
            this.loadSlots(true); // Force cache bust on initial load for fresh data
        } else {
            console.log('SettingsManager not ready, waiting for settingsLoaded event');
            window.addEventListener('settingsLoaded', () => {
                console.log('settingsLoaded event received, loading slots now');
                if (!window.disableLoadSlotsLoading) {
                    this.loadSlots(true);
                }
            }, { once: true });
        }
        
        this.startCurrentTimeUpdate();
        
        // Use global flag to prevent multiple PollingManager initialization
        if (window.POLLING_MANAGER_INITIALIZED) {
            console.log('⏸️ PollingManager already initialized globally, skipping');
            return;
        }
        
        // Initialize PollingManager only if not already running
        if (window.PollingManager && !window.PollingManager.intervalId) {
            if (CONFIG.UI && typeof CONFIG.UI.AUTO_REFRESH !== 'undefined') {
                console.log('🔄 PollingManager immediate initialization');
                window.POLLING_MANAGER_INITIALIZED = true;
                window.PollingManager.init(CONFIG.UI.AUTO_REFRESH, CONFIG.UI.REFRESH_INTERVAL || 180000);
                // No need to call start() manually - init() calls it automatically
            } else {
                console.log('⏸️ PollingManager deferred - will initialize when settings load');
                // Listen for settings loaded event instead of setTimeout
                window.addEventListener('settingsLoaded', () => {
                    if (!window.POLLING_MANAGER_INITIALIZED && window.PollingManager && !window.PollingManager.intervalId && CONFIG.UI && typeof CONFIG.UI.AUTO_REFRESH !== 'undefined') {
                        console.log('🔄 PollingManager initialization after settings loaded');
                        window.POLLING_MANAGER_INITIALIZED = true;
                        window.PollingManager.init(CONFIG.UI.AUTO_REFRESH, CONFIG.UI.REFRESH_INTERVAL || 180000);
                        // No need to call start() manually - init() calls it automatically
                    } else {
                        console.log('⏸️ PollingManager initialization skipped - already initialized');
                    }
                }, { once: true }); // Execute only once
            }
        } else if (window.PollingManager && window.PollingManager.intervalId) {
            console.log('⏸️ PollingManager already running, skipping initialization');
        }
    }

    // Update business hours and refresh timeline
    updateBusinessHours() {
        console.log('🕐 [updateBusinessHours] Called - updating business hours from CONFIG...');
        const oldStartHour = this.startHour;
        const oldEndHour = this.endHour;
        
        this.startHour = CONFIG.TIMELINE?.START_HOUR || 0;
        this.endHour = CONFIG.TIMELINE?.END_HOUR || 24;
        this.totalHours = this.endHour - this.startHour;
        
        console.log(`🕐 [updateBusinessHours] Business hours updated: ${oldStartHour}-${oldEndHour} → ${this.startHour}-${this.endHour} (${this.totalHours}h)`);
        
        // Recalculate dimensions for new hour range
        this.calculateDimensions();
        
        // Recreate canvas with new dimensions
        this.createCanvas();
        
        // Redraw everything (without loading slots - saveAndCloseSettings will do it)
        this.drawTimeline();
        // NOTE: Removed this.redraw() call to prevent duplicate loadSlots() in saveAndCloseSettings
        // this.redraw();
        
        console.log('✅ Timeline updated with new business hours');
    }
    
    createCanvas() {
        // Calculate responsive dimensions
        this.calculateDimensions();
        
        // Find or create canvas container
        let canvasContainer = document.getElementById('canvas-timeline-container');
        if (!canvasContainer) {
            console.error('Canvas container not found');
            return;
        }
        
        // Create canvas element (will apply HiDPI scaling below)
        canvasContainer.innerHTML = `
            <div id="timeline-scroll-container" style="text-align: center; padding: 10px; height: 100%; overflow: auto;">
                <canvas id="timeline-canvas" style="border: 1px solid #ddd; border-radius: 8px; background: white; pointer-events: none; width: 100%;"></canvas>
            </div>
        `;
        
        this.canvas = document.getElementById('timeline-canvas');
        if (!this.canvas) {
            console.error('Could not create canvas element');
            return;
        }
        
        // Set canvas dimensions with HiDPI awareness
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = Math.round(this.canvasWidth * dpr);
        this.canvas.height = Math.round(this.canvasHeight * dpr);
        this.canvas.style.width = this.canvasWidth + 'px';
        this.canvas.style.height = this.canvasHeight + 'px';
        this.canvas.style.maxWidth = '100%';
        
        this.ctx = this.canvas.getContext('2d');
        if (dpr !== 1) {
            this.ctx.scale(dpr, dpr);
            __dbg('🎯 HiDPI scaling applied', { dpr });
        }
        
    __dbg('Responsive Canvas created:', {
            width: this.canvasWidth,
            height: this.canvasHeight,
            pixelsPerMinute: this.pixelsPerMinute,
            businessHours: `${this.startHour}:00-${this.endHour}:00`
        });
        
        // Add resize listener
        window.addEventListener('resize', () => {
            this.calculateDimensions();
            this.resizeCanvas();
        });
    }
    
    calculateDimensions() {
        // Get container size
        const container = document.querySelector('.timeline-content');
        if (container) {
            this.canvasWidth = Math.max(300, container.clientWidth - 40); // Min width 300px
            this.canvasHeight = this.totalHours * 60 * this.pixelsPerMinute + this.topPadding + this.bottomPadding;
            this.slotWidth = this.canvasWidth - this.leftMargin - 20;
        } else {
            // Fallback dimensions
            this.canvasWidth = Math.min(800, window.innerWidth - 40);
            this.canvasHeight = this.totalHours * 60 * this.pixelsPerMinute + this.topPadding + this.bottomPadding;
            this.slotWidth = this.canvasWidth - this.leftMargin - 20;
        }
    }
    
    resizeCanvas() {
        if (!this.canvas) return;
        
        this.canvas.width = this.canvasWidth;
        this.canvas.height = this.canvasHeight;
        this.canvas.style.width = this.canvasWidth + 'px';
        this.canvas.style.height = this.canvasHeight + 'px';
        
        this.redraw();
    }
    
    drawTimeline() {
        if (!this.ctx) return;
        
        // Clear canvas
        this.ctx.fillStyle = this.colors.background;
        this.ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);
        
        // Draw timeline grid and hours
        for (let hour = this.startHour; hour <= this.endHour; hour++) {
            const y = this.getYForTime(hour, 0);
            
            // Skip if outside canvas
            if (y < 0 || y > this.canvasHeight) continue;
            
            // Hour line
            this.ctx.strokeStyle = this.colors.hourLine;
            this.ctx.lineWidth = hour === this.startHour || hour === this.endHour ? 2 : 1;
            this.ctx.beginPath();
            this.ctx.moveTo(this.leftMargin, y);
            this.ctx.lineTo(this.canvasWidth - 10, y);
            this.ctx.stroke();
            
            // Hour label
            this.ctx.fillStyle = this.colors.hourText;
            this.ctx.font = 'bold 14px Arial';
            this.ctx.textAlign = 'right';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(`${hour.toString().padStart(2, '0')}:00`, this.leftMargin - 10, y);
            
            // Quarter hour lines (15, 30, 45 minutes) - only if enough space
            if (this.pixelsPerMinute >= 1 && hour < this.endHour) {
                for (let quarter = 1; quarter < 4; quarter++) {
                    const quarterY = y + (quarter * 15 * this.pixelsPerMinute);
                    if (quarterY < this.canvasHeight) {
                        this.ctx.strokeStyle = this.colors.quarterLine;
                        this.ctx.lineWidth = 0.5;
                        this.ctx.beginPath();
                        this.ctx.moveTo(this.leftMargin, quarterY);
                        this.ctx.lineTo(this.canvasWidth - 10, quarterY);
                        this.ctx.stroke();
                    }
                }
            }
        }
    }
    
    getYForTime(hour, minute) {
    // Unică orientare: viitor sus (END_HOUR), trecut jos (START_HOUR)
    const minutesFromStart = ((hour - this.startHour) * 60) + minute;
    const totalMinutes = this.totalHours * 60;
    return this.topPadding + (totalMinutes * this.pixelsPerMinute) - (minutesFromStart * this.pixelsPerMinute);
    }
    
    getCurrentTimeY() {
        const now = new Date();
        const hour = now.getHours();
        const minute = now.getMinutes();
        
        // Check if current time is within configured business hours
        if (hour < this.startHour || hour > this.endHour) {
            return null; // Don't show line outside business hours
        }
        
        return this.getYForTime(hour, minute);
    }
    
    drawCurrentTimeLine() {
        // Check if canvas context is available
        if (!this.ctx) {
            console.warn('Canvas context not available for current time line');
            return;
        }
        
        // Check if timeline is disabled
        if (window.TIMELINE_DISABLED) {
            return;
        }
        
        // Only show NOW line if current date in timeline equals today
    const today = (typeof window.getLocalTodayYMD === 'function') ? window.getLocalTodayYMD() : (new Date().toLocaleDateString('en-CA'));
        const currentTimelineDate = window.settingsManager ? 
            window.settingsManager.getCurrentDate() : 
            this.currentDate;
        
        if (currentTimelineDate !== today) {
            return; // Don't show NOW line for past or future dates
        }
        
        const y = this.getCurrentTimeY();
        if (y === null) return;
        
        const now = new Date();
        const timeString = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        
        // Draw red dashed line
        this.ctx.strokeStyle = this.colors.currentTimeLine;
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 3]); // Dashed line
        this.ctx.beginPath();
        this.ctx.moveTo(this.leftMargin, y);
        this.ctx.lineTo(this.canvasWidth - 10, y);
        this.ctx.stroke();
        this.ctx.setLineDash([]); // Reset line dash
        
    // Draw time indicator pill (only time)
    const pillText = timeString;
    this.ctx.font = 'bold 14px Arial';
    const metrics = this.ctx.measureText(pillText);
    const textW = metrics.width;
    const padX = 14;
    const padY = 6;
    const pillW = textW + padX * 2;
    const pillH = 14 + padY * 2; // font size + vertical padding
    const pillX = this.canvasWidth - pillW - 5; // mut mai în dreapta (era 10)
    const pillY = y - pillH / 2;
    const r = pillH / 2; // fully rounded capsule
    this.ctx.fillStyle = this.colors.currentTimeLine;
    this.ctx.beginPath();
    this.ctx.moveTo(pillX + r, pillY);
    this.ctx.lineTo(pillX + pillW - r, pillY);
    this.ctx.quadraticCurveTo(pillX + pillW, pillY, pillX + pillW, pillY + r);
    this.ctx.lineTo(pillX + pillW, pillY + pillH - r);
    this.ctx.quadraticCurveTo(pillX + pillW, pillY + pillH, pillX + pillW - r, pillY + pillH);
    this.ctx.lineTo(pillX + r, pillY + pillH);
    this.ctx.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + pillH - r);
    this.ctx.lineTo(pillX, pillY + r);
    this.ctx.quadraticCurveTo(pillX, pillY, pillX + r, pillY);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.fillStyle = this.colors.textWhite;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    }
    
    drawSlots() {
        if (!Array.isArray(this.slots)) {
            __dbg('⚠️ Slots is not an array:', typeof this.slots, this.slots);
            return;
        }
        __dbg(`Drawing ${this.slots.length} slots on canvas...`);
        // Build preview positions map for adjust mode when Gravity is ON
        try {
            let gravityOn = false;
            if (this.isAdjustMode && this.ghostSlot) {
                if (window.settingsManager && window.settingsManager.isGravityEnabled) gravityOn = !!window.settingsManager.isGravityEnabled();
                else if (CONFIG.TIMELINE) gravityOn = !!CONFIG.TIMELINE.GRAVITY_ENABLED;
            }
            this.adjustPreviewMap = (this.isAdjustMode && gravityOn) ? this.computeAdjustPreviewMap(this.dragSlot, this.ghostSlot) : null;
        } catch(e) { this.adjustPreviewMap = null; }

        // Clear PAUSE move preview - simplified move mode
        this.pauseMovePreviewMap = null;
        const slotMetrics = [];
        this.slots.forEach((slot, index) => {
            // Skip the adjusted slot; it's represented by the ghost
            if (this.isAdjustMode && this.dragSlot && slot.id === this.dragSlot.id) return;
            __dbg(`Drawing slot ${index + 1}/${this.slots.length}:`, {
                id: slot.id?.substring(0, 8),
                start_time: slot.start_time,
                duration: slot.duration_minutes,
                type: slot.slot_type
            });
            // Pre-calc geometry for separators
            const effectiveStartStr = this.getPreviewStartFor(slot) || (slot.temp_start_time || slot.start_time);
            const effectiveEndStr = this.calculateEndTime(effectiveStartStr, slot.duration_minutes);
            const start = this.parseTime(effectiveStartStr);
            const end = this.parseTime(effectiveEndStr);
            const startY = this.getYForTime(start.hour, start.minute);
            const logicalEndY = this.getYForTime(end.hour, end.minute); // exact boundary between slots
            const height = Math.abs(logicalEndY - startY);
            const y = Math.min(startY, logicalEndY);
            const drawHeight = Math.max(height, 20);
            // Check if slot is confirmed via metadata  
            const isConfirmed = Array.isArray(slot.metadata) && slot.metadata.some(m => m.k === 'confirmed' && m.v === 'true');
            
            if (isConfirmed) {
                console.log(`🟣 [drawSlots] Slot ${slot.id} is CONFIRMED - applying purple color`, {
                    metadata: slot.metadata,
                    confirmedCheck: slot.metadata?.find(m => m.k === 'confirmed')
                });
            }
            
            slotMetrics.push({
                startMinutes: start.hour * 60 + start.minute,
                endMinutes: end.hour * 60 + end.minute,
                endY: logicalEndY,            // true temporal boundary
                bottomY: y + drawHeight,      // visual bottom (may exceed endY due to minHeight)
                color: (slot.slot_type === 'FIXED') ? this.colors.slotFixed :
                       (slot.slot_type === 'PAUSE') ? this.colors.slotPause :
                       (isConfirmed) ? this.colors.slotConfirmed :
                       (slot.slot_type === 'BOOKING' && slot.client_name) ? this.colors.slotBooked : this.colors.slotAvailable
            });
            const slotCopy = { ...slot, start_time: effectiveStartStr };
            this.drawSlot(slotCopy);
        });
        __dbg('Finished drawing all slots');
        this.drawSlotBoundaries(slotMetrics);
    }

    // Return preview start time string HH:MM if map has it
    getPreviewStartFor(slot) {
        try {
            if (!slot || !slot.id) return null;
            // Only adjust-mode cascade preview
            if (this.adjustPreviewMap) {
                const minAdj = this.adjustPreviewMap[slot.id];
                if (typeof minAdj === 'number') {
                    const h = Math.floor(minAdj / 60);
                    const m = minAdj % 60;
                    return `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}`;
                }
            }
            return null;
        } catch(e) { return null; }
    }

    drawSlotBoundaries(slotMetrics) {
        if (!slotMetrics.length) return;
        slotMetrics.sort((a,b) => a.startMinutes - b.startMinutes);
        const slotX = this.leftMargin + 5;
        const slotW = this.slotWidth - 10;
        for (let i=0; i<slotMetrics.length-1; i++) {
            const cur = slotMetrics[i];
            const next = slotMetrics[i+1];
            if (cur.endMinutes === next.startMinutes) {
                const boundaryY = Math.round(cur.endY) + 0.5;
                this.ctx.strokeStyle = '#ffffff';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.moveTo(slotX + 1, boundaryY);
                this.ctx.lineTo(slotX + slotW - 1, boundaryY);
                this.ctx.stroke();
            }
        }
    }
    
    drawSlot(slot) {
    __dbg('drawSlot called for:', {
            id: slot.id?.substring(0, 8),
            start_time: slot.start_time,
            duration: slot.duration_minutes,
            slot_type: slot.slot_type
        });
        
        // Use temporary values during drag/resize, otherwise use actual values
        const startTime = this.parseTime(slot.temp_start_time || slot.start_time);
        const duration = slot.temp_duration || slot.duration_minutes;
        const endTime = this.parseTime(this.calculateEndTime(slot.temp_start_time || slot.start_time, duration));
        
    __dbg('🕐 Parsed times:', {
            startTime,
            endTime,
            duration,
            businessHours: `${this.startHour}-${this.endHour}`
        });
        
        // Validate hours are within range
        if (startTime.hour < this.startHour || startTime.hour > this.endHour) {
            console.warn('⚠️ Slot outside business hours:', slot, {
                startHour: startTime.hour,
                businessStart: this.startHour,
                businessEnd: this.endHour
            });
            return;
        }
        
        const startY = this.getYForTime(startTime.hour, startTime.minute);
        const endY = this.getYForTime(endTime.hour, endTime.minute);
        
    __dbg('📍 Y positions calculated:', {
            startY,
            endY,
            canvasHeight: this.canvasHeight,
            topPadding: this.topPadding
        });
        
        if (startY === null || endY === null) {
            console.warn('Could not calculate Y position for slot:', slot);
            return;
        }
        
        const height = Math.abs(endY - startY);
        const y = Math.min(startY, endY);
        
    __dbg('📏 Slot dimensions:', {
            y,
            height,
            minHeight: 20,
            drawHeight: Math.max(height, 20)
        });
        
        // Ensure slot is visible on canvas
        if (y + height < 0 || y > this.canvasHeight) {
            console.warn('👁️ Slot outside visible area:', { y, height, canvasHeight: this.canvasHeight });
            return; // Slot is outside visible area
        }
        
    // Determine slot color based on type and booking status
    const isBooked = slot.slot_type === 'BOOKING' && !!slot.client_name;
    const isPause = slot.slot_type === 'PAUSE';
    const isFixed = slot.slot_type === 'FIXED';
    
    // Check if slot is confirmed via metadata
    const isConfirmed = Array.isArray(slot.metadata) && slot.metadata.some(m => m.k === 'confirmed' && m.v === 'true');
    
    let slotColor, borderColor;
    
    if (isPause) {
        slotColor = this.colors.slotPause;
        borderColor = this.colors.slotPauseBorder;
    } else if (isFixed) {
        slotColor = this.colors.slotFixed;
        borderColor = this.colors.slotFixedBorder;
    } else if (isConfirmed) {
        slotColor = this.colors.slotConfirmed;
        borderColor = this.colors.slotConfirmedBorder;
        console.log(`🟣 [drawSlot] Applying CONFIRMED colors to slot ${slot.id}:`, {
            slotColor,
            borderColor,
            metadata: slot.metadata
        });
    } else {
        slotColor = isBooked ? this.colors.slotBooked : this.colors.slotAvailable;
        borderColor = isBooked ? this.colors.slotBookedBorder : this.colors.slotAvailableBorder;
    }
        
        // Draw slot rectangle with hover effect
        if (this.dragSlot && this.dragSlot.id === slot.id && this.isDragging) {
            // Draw dragging slot with transparency
            this.ctx.globalAlpha = 0.7;
            this.ctx.fillStyle = slotColor;
        } else {
            this.ctx.globalAlpha = 1.0;
            this.ctx.fillStyle = slotColor;
        }
        
        // Ensure minimum height for visibility
        const minHeight = 20;
        const drawHeight = Math.max(height, minHeight);
        
        // Consistent rendering (rounded corners + top/bottom accent lines)
        const snappedY = Math.round(y) + 0.5;
        let snappedHeight = Math.round(drawHeight);
        if (snappedHeight < 1) snappedHeight = 1;
        const slotX = this.leftMargin + 5;
        const slotW = this.slotWidth - 10;

    const radius = Math.min(12, Math.floor(snappedHeight / 2));
        // Helper to draw rounded rect fill
        const drawRoundedFill = () => {
            const r = radius;
            this.ctx.beginPath();
            this.ctx.moveTo(slotX + r, snappedY);
            this.ctx.lineTo(slotX + slotW - r, snappedY);
            this.ctx.quadraticCurveTo(slotX + slotW, snappedY, slotX + slotW, snappedY + r);
            this.ctx.lineTo(slotX + slotW, snappedY + snappedHeight - r);
            this.ctx.quadraticCurveTo(slotX + slotW, snappedY + snappedHeight, slotX + slotW - r, snappedY + snappedHeight);
            this.ctx.lineTo(slotX + r, snappedY + snappedHeight);
            this.ctx.quadraticCurveTo(slotX, snappedY + snappedHeight, slotX, snappedY + snappedHeight - r);
            this.ctx.lineTo(slotX, snappedY + r);
            this.ctx.quadraticCurveTo(slotX, snappedY, slotX + r, snappedY);
            this.ctx.closePath();
            this.ctx.fillStyle = slotColor;
            this.ctx.fill();
        };

        drawRoundedFill();

    // (Per-slot accent lines removed; separators drawn in overlay pass)
        
        // Draw resize handles for slots taller than 30px
    // Resize grips removed (uniform appearance across all slot heights)
        
        this.ctx.globalAlpha = 1.0;
        
        // Draw slot text if there's enough space
    if (drawHeight >= 25) { // include și slotul de 5 minute (25px)
            // Prefer slot.client_name, fallback to metadata.client_name
            let clientName = slot.client_name ? slot.client_name.trim() : '';
            if (!clientName && Array.isArray(slot.metadata)) {
                const metaClient = slot.metadata.find(m => m && (m.k === 'client_name' || m.key === 'client_name' || m.name === 'client_name'));
                if (metaClient) clientName = (metaClient.v || metaClient.value || '').trim();
            }
            const displayStartTime = slot.temp_start_time || slot.start_time;
            // Always derive end time from current start + duration to avoid stale backend end_time during previews
            const displayEndTime = this.calculateEndTime(displayStartTime, duration);
            const timeDisplay = `${displayStartTime.substring(0, 5)}-${displayEndTime.substring(0, 5)}`;
            const showDuration = drawHeight >= 32;
            const showClientOnSlot = duration > 5; // hide client name for 5-min slots
            const linePrimary = `${timeDisplay}${showDuration ? '  (' + duration + ' min)' : ''}`;
            const showSecond = (!isPause) && showClientOnSlot && !!clientName; // no client badge for PAUSE

            // Layout
            const paddingLeft = this.leftMargin + 20;
            const lineHeight = 16;
            const lineGap = 4; // extra space between time and client name for visibility
            const totalTextHeight = showSecond ? ((lineHeight * 2) + lineGap) : lineHeight;
            const centerY = y + (drawHeight / 2);
            const firstLineY = centerY - totalTextHeight / 2;

            const slotFont = 'bold 13px Arial';
            this.ctx.font = slotFont;
            this.ctx.textAlign = 'left';
            this.ctx.textBaseline = 'top';

            // Shadow + main primary
            // Text fără umbră (cerință)
            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillText(linePrimary, paddingLeft, firstLineY);

            if (showSecond) {
                const secondLineY = firstLineY + lineHeight + lineGap;
                // Draw client name as white-on-black badge with padding and rounded corners
                const badgePadX = 6;
                const badgePadY = 2;
                const badgeFontPx = 13;
                this.ctx.font = `bold ${badgeFontPx}px Arial`;
                const metrics = this.ctx.measureText(clientName);
                const textW = metrics.width;
                const textH = badgeFontPx; // approximate text height
                const badgeW = Math.ceil(textW + badgePadX * 2);
                const badgeH = Math.ceil(textH + badgePadY * 2);
                const badgeX = paddingLeft;
                const badgeY = secondLineY;
                const r = 4;

                // Rounded rect background (black)
                this.ctx.save();
                this.ctx.beginPath();
                this.ctx.moveTo(badgeX + r, badgeY);
                this.ctx.lineTo(badgeX + badgeW - r, badgeY);
                this.ctx.quadraticCurveTo(badgeX + badgeW, badgeY, badgeX + badgeW, badgeY + r);
                this.ctx.lineTo(badgeX + badgeW, badgeY + badgeH - r);
                this.ctx.quadraticCurveTo(badgeX + badgeW, badgeY + badgeH, badgeX + badgeW - r, badgeY + badgeH);
                this.ctx.lineTo(badgeX + r, badgeY + badgeH);
                this.ctx.quadraticCurveTo(badgeX, badgeY + badgeH, badgeX, badgeY + badgeH - r);
                this.ctx.lineTo(badgeX, badgeY + r);
                this.ctx.quadraticCurveTo(badgeX, badgeY, badgeX + r, badgeY);
                this.ctx.closePath();
                this.ctx.fillStyle = '#000000';
                this.ctx.fill();
                // Optional subtle inner stroke for definition
                this.ctx.strokeStyle = 'rgba(255,255,255,0.2)';
                this.ctx.lineWidth = 1;
                this.ctx.stroke();

                // Text (white)
                this.ctx.fillStyle = '#FFFFFF';
                this.ctx.textAlign = 'left';
                this.ctx.textBaseline = 'top';
                this.ctx.fillText(clientName, badgeX + badgePadX, badgeY + badgePadY);
                this.ctx.restore();
            }
            // Persist font size for badge alignment
            slot.__computedFontPx = 13;
            
            // Show drag indicator during drag operations
            if ((this.isDragging || this.isResizing) && this.dragSlot && this.dragSlot.id === slot.id) {
                this.ctx.fillStyle = '#ffffff';
                this.ctx.font = 'bold 12px Arial';
                this.ctx.textAlign = 'center';
                
                let message = 'RESIZING';
                if (this.isDragging) {
                    message = this.isMoveMode ? 'CLICK TO PLACE' : 'MOVING';
                }
                
                this.ctx.fillText(message, this.leftMargin + (this.slotWidth / 2), y + drawHeight - 15);
            }
        }

        // Badge code_index (dreapta sus) – desenăm după rect și text pentru layering clar
        // Gravity flag: prefer explicit user setting; only fallback to config if settingsManager absent
        let gravityOn = false;
        if (window.settingsManager && window.settingsManager.isGravityEnabled) {
            gravityOn = !!window.settingsManager.isGravityEnabled();
        } else if (CONFIG.TIMELINE) {
            gravityOn = !!CONFIG.TIMELINE.GRAVITY_ENABLED;
        }
    // Suppress ticket number badge for PAUSE
    if (!isPause && gravityOn && Array.isArray(slot.metadata)) {
            const metaIdx = slot.metadata.find(m => m.k === 'code_index');
            if (metaIdx) {
                // 1) Leading zero for single digit
                let badgeText = String(metaIdx.v).padStart(2,'0');
                this.ctx.save();
        // Font standardizat pentru toate badge-urile (dimensiunea cea mai mică)
        let baseFont = slot.__computedFontPx || 13;
        let badgeFontPx = baseFont; // folosim întotdeauna dimensiunea mică
        let isLong = false; // forțăm să fie false pentru uniformitate
        
        this.ctx.font = `bold ${badgeFontPx}px Arial`;
        const textMetrics = this.ctx.measureText(badgeText);
        const textW = textMetrics.width;
        let badgeW, badgeH;
        
        // Folosim întotdeauna varianta mică (padding standardizat)
        const padX = 5, padY = 4;
        badgeW = textW + padX*2;
        badgeH = badgeFontPx + padY*2;
        // If very short slot reduce vertical size
        if (snappedHeight <= badgeH + 4) {
            const available = snappedHeight - 6;
            if (available > 0) {
                badgeH = Math.min(badgeH, available);
            }
        }
        
        // Pe mobil (sub 768px), poziționează numărul în colțul drept jos la aceeași distanță ca pinul
        let badgeX, badgeY;
        const isMobile = window.innerWidth < 768;
        const isShortSlot = snappedHeight <= 25; // slot de 5 minute
        
        if (isMobile) {
            // Aliniază cu pinul: 5px de marginea dreaptă, dar în colțul de jos
            badgeX = slotX + slotW - 5 - badgeW;
            // Pentru slot-uri de 5 minute, coboara numărul cu 3px mai jos
            const extraOffset = isShortSlot ? 3 : 0;
            badgeY = snappedY + snappedHeight - 5 - badgeH + extraOffset; // 5px de jos + 3px extra pentru slot-uri mici
        } else {
            // Desktop: păstrează poziționarea centrală originală
            const rightOffset = 55; // distanță până la marginea dreaptă (era 35, acum +20px mai în stânga)
            badgeX = slotX + slotW - rightOffset - badgeW;
            // fallback dacă nu încape (slot foarte îngust)
            if (badgeX < slotX + 2) {
                badgeX = slotX + slotW - badgeW - 4;
            }
            badgeY = snappedY + Math.max(2, Math.floor((snappedHeight - badgeH) / 2));
        }
        
        const rBadge = Math.min(8, Math.floor(badgeH/2));
        
        // Păstrează opacitatea normală pentru numărul din badge (transparența era doar pentru icon)
        const badgeOpacity = 0.75;
        
        this.ctx.beginPath();
        this.ctx.moveTo(badgeX + rBadge, badgeY);
        this.ctx.lineTo(badgeX + badgeW - rBadge, badgeY);
        this.ctx.quadraticCurveTo(badgeX + badgeW, badgeY, badgeX + badgeW, badgeY + rBadge);
        this.ctx.lineTo(badgeX + badgeW, badgeY + badgeH - rBadge);
        this.ctx.quadraticCurveTo(badgeX + badgeW, badgeY + badgeH, badgeX + badgeW - rBadge, badgeY + badgeH);
        this.ctx.lineTo(badgeX + rBadge, badgeY + badgeH);
        this.ctx.quadraticCurveTo(badgeX, badgeY + badgeH, badgeX, badgeY + badgeH - rBadge);
        this.ctx.lineTo(badgeX, badgeY + rBadge);
        this.ctx.quadraticCurveTo(badgeX, badgeY, badgeX + rBadge, badgeY);
        this.ctx.closePath();
        this.ctx.fillStyle = `rgba(0,0,0,${badgeOpacity})`;
        this.ctx.fill();
        this.ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        this.ctx.lineWidth = 1;
        this.ctx.stroke();
        this.ctx.fillStyle = '#ffffff';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2);
        this.ctx.restore();
            }
        }
        
        // Draw pin icon only for FIXED slots (visual indicator only)
        // Nu afișa iconul pe slot-urile de 5 minute (înălțime ≤ 25px)
        if (slot.slot_type === 'FIXED' && snappedHeight > 25) {
            this.ctx.save();
            const pinSize = 18;
            const pinX = slotX + slotW - 5 - pinSize; // 5px from right edge of slot
            const pinY = snappedY + 5; // 5px from top edge
            
            // Draw FontAwesome pin icon without background
            this.ctx.font = `900 ${pinSize}px "Font Awesome 6 Free"`;
            this.ctx.fillStyle = '#ffffff';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            
            // FontAwesome thumbtack icon for fixed slots
            const pinIcon = '\uf08d'; // fa-thumbtack for fixed slots
            this.ctx.fillText(pinIcon, pinX + pinSize/2, pinY + pinSize/2);
            
            this.ctx.restore();
        }        if (CONFIG.DEBUG?.ENABLED) {
            __dbg(`Canvas slot drawn:`, {
                id: slot.id.substring(0, 8) + '...',
                startTime: `${startTime.hour}:${startTime.minute.toString().padStart(2, '0')}`,
                endTime: `${endTime.hour}:${endTime.minute.toString().padStart(2, '0')}`,
                y: Math.round(y),
                height: Math.round(drawHeight),
                color: slotColor
            });
        }
    }
    
    // Utility: adjust hex color lightness by percentage (-100..100)
    adjustColor(hex, percent) {
        try {
            const raw = hex.replace('#','');
            if (raw.length !== 6) return hex;
            const num = parseInt(raw, 16);
            let r = (num >> 16) & 0xff;
            let g = (num >> 8) & 0xff;
            let b = num & 0xff;
            const factor = (100 + percent) / 100;
            r = Math.min(255, Math.max(0, Math.round(r * factor)));
            g = Math.min(255, Math.max(0, Math.round(g * factor)));
            b = Math.min(255, Math.max(0, Math.round(b * factor)));
            return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
        } catch(e) { return hex; }
    }

    redraw() {
        this.drawTimeline();
        this.drawSlots();
        this.drawCurrentTimeLine();
        
        // Draw ghost slot in move mode
    if ((this.isMoveMode || this.isAdjustMode) && this.ghostSlot) {
            this.drawGhostSlot();
        }
        
        // Draw move mode instruction
    if (this.isMoveMode || this.isAdjustMode) {
            this.drawMoveInstruction();
        }
    }
    
    // Draw instruction for move mode
    drawMoveInstruction() {
        // Don't show canvas instruction on mobile since we have the controls overlay
        if (this.isMobileDevice()) {
            return;
        }
        
        // Don't draw instruction text since we use buttons for all platforms
        return;
    }
    
    // Draw ghost slot that follows mouse or mobile button position
    drawGhostSlot() {
        // UNIFIED APPROACH: Always use button-based ghost positioning for all platforms
        if (this.ghostSlot) {
            this.drawMobileGhostSlot();
            return;
        }
        
        // No ghost slot to draw
        return;
    }

    // Draw ghost slot for mobile (position based on time, not mouse)
    drawMobileGhostSlot() {
        if (!this.ghostSlot) return;
        const startTime = this.parseTime(this.ghostSlot.start_time);
        const duration = this.ghostSlot.duration_minutes;
        const endTime = this.parseTime(this.calculateEndTime(this.ghostSlot.start_time, duration));
    __dbg('👻 DEBUG: Ghost slot positioning (same as drawSlot):', { startTime, endTime, duration, ghostStartTimeString: this.ghostSlot.start_time });
        const startY = this.getYForTime(startTime.hour, startTime.minute);
        const endY = this.getYForTime(endTime.hour, endTime.minute);
        const height = Math.abs(endY - startY);
        const y = Math.min(startY, endY);
    __dbg('👻 DEBUG: Ghost slot Y positions (same as drawSlot):', { startY, endY, height, finalY: y });
    const validation = this.validateGhostSlot(this.ghostSlot);
        this.lastGhostValidation = validation; // store for debugging
        this.drawGhostSlotVisual(y, height, validation.valid, startTime, endTime, validation.reasonCode);
    }

    // Draw ghost slot visual
    drawGhostSlotVisual(y, height, isValidPlacement, ghostStartTime, ghostEndTime, reasonCode) {
    const ghostColor = isValidPlacement ? '#1d7f32' : '#dc3545';
        const ghostAlpha = 0.8;
        this.ctx.globalAlpha = ghostAlpha;
        this.ctx.fillStyle = ghostColor;
        this.ctx.fillRect(this.leftMargin + 5, y, this.slotWidth - 10, height);
        this.ctx.globalAlpha = 1.0;
        this.ctx.strokeStyle = isValidPlacement ? '#ffffff' : '#000000';
        this.ctx.lineWidth = 4;
        this.ctx.setLineDash([8, 4]);
        this.ctx.strokeRect(this.leftMargin + 5, y, this.slotWidth - 10, height);
        this.ctx.setLineDash([]);
        if (height > 25) {
            const startTimeDisplay = `${Math.floor(ghostStartTime.hour).toString().padStart(2, '0')}:${Math.floor(ghostStartTime.minute).toString().padStart(2, '0')}`;
            const endTimeDisplay = `${Math.floor(ghostEndTime.hour).toString().padStart(2, '0')}:${Math.floor(ghostEndTime.minute).toString().padStart(2, '0')}`;
            const timeDisplay = `${startTimeDisplay}-${endTimeDisplay} (${this.ghostSlot.duration_minutes}min)`;
            const emoji = isValidPlacement ? '👻✅' : '👻❌';
            const status = isValidPlacement ? ' OK' : ` ${reasonCode || 'INVALID'}`;
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 13px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(emoji + ' ' + timeDisplay + status, this.leftMargin + (this.slotWidth / 2), y + height / 2);
        }
        this.ctx.globalAlpha = 1.0;

        // If adjusting with Gravity ON, preview cascade push/pull for future slots
        if (this.isAdjustMode) {
            let gravityOn = false;
            if (window.settingsManager && window.settingsManager.isGravityEnabled) {
                gravityOn = !!window.settingsManager.isGravityEnabled();
            } else if (CONFIG.TIMELINE) {
                gravityOn = !!CONFIG.TIMELINE.GRAVITY_ENABLED;
            }
            if (gravityOn && this.dragSlot) {
                const overlays = this.computeAdjustCascadePreview(this.dragSlot, this.ghostSlot);
                if (overlays && overlays.length) {
                    this.drawCascadeOverlays(overlays);
                }
            }
        }

        // If moving a PAUSE, always preview cascade push (regardless of Gravity setting)
        if (this.isMoveMode && this.dragSlot && this.dragSlot.slot_type === 'PAUSE') {
            // Removed special PAUSE preview - use standard validation
        } else if (this.isMoveMode) {
            // For normal slots, only show preview when Gravity is ON
            let gravityOn = false;
            if (window.settingsManager && window.settingsManager.isGravityEnabled) {
                gravityOn = !!window.settingsManager.isGravityEnabled();
            } else if (CONFIG.TIMELINE) {
                gravityOn = !!CONFIG.TIMELINE.GRAVITY_ENABLED;
            }
            if (gravityOn && this.dragSlot && this.dragSlot.slot_type !== 'PAUSE') {
                // Normal slot gravity preview logic would go here if needed
            }
        }
    }

    // Compute new positions for subsequent slots due to adjust delta (Gravity ON)
    // Returns array of { startMin, endMin, color }
    computeAdjustCascadePreview(originalSlot, ghostSlot) {
        try {
            const [oh, om] = originalSlot.start_time.split(':').map(Number);
            const oStart = oh * 60 + om;
            const oDur = parseInt(originalSlot.duration_minutes || 0, 10) || 0;
            const oEnd = oStart + oDur;
            const gDur = parseInt(ghostSlot.duration_minutes || 0, 10) || 0;
            const delta = gDur - oDur; // positive = extend (push), negative = shrink (pull)
            if (delta === 0) return [];
            const dayEndMin = (this.endHour * 60);

            // Collect subsequent slots in start order
            const later = (this.slots || []).filter(s => {
                if (!s || !s.start_time) return false;
                const [h, m] = s.start_time.split(':').map(Number);
                const st = h * 60 + m;
                return st >= oEnd && s.id !== originalSlot.id;
            }).sort((a, b) => {
                const [ah, am] = a.start_time.split(':').map(Number);
                const [bh, bm] = b.start_time.split(':').map(Number);
                return (ah * 60 + am) - (bh * 60 + bm);
            });

            const overlays = [];
            if (delta > 0) {
                // PUSH forward
                let remaining = delta;
                let cursorEnd = oEnd + delta; // new end of adjusted slot
                for (const s of later) {
                    const [h, m] = s.start_time.split(':').map(Number);
                    const sStart = h * 60 + m;
                    const sDur = parseInt(s.duration_minutes || 0, 10) || 0;
                    const sEnd = sStart + sDur;
                    // Stop at first barrier (PAUSE/FIXED/can_move=false)
                    const isBarrier = (s.can_move === false) || (s.slot_type === 'PAUSE') || (s.slot_type === 'FIXED');
                    if (isBarrier) break;
                    if (remaining <= 0) break;
                    const prevEnd = cursorEnd - remaining; // original end after previous pushes absorbed
                    const gap = Math.max(0, sStart - prevEnd);
                    if (gap >= remaining) {
                        // fits into gap, no move needed
                        remaining = 0;
                        break;
                    } else {
                        const moveBy = remaining - gap; // amount to push this slot
                        const newStart = sStart + moveBy;
                        const newEnd = newStart + sDur;
                        if (newEnd > dayEndMin) {
                            // Stop at end of day
                            break;
                        }
                        overlays.push({ startMin: newStart, endMin: newEnd, color: 'rgba(0,123,255,0.35)' });
                        remaining = remaining - gap;
                        cursorEnd = newEnd;
                    }
                }
            } else {
                // PULL backward (compact-pack preview): close ALL gaps after new end
                let cursorEnd = oEnd + delta; // new end after shrink
                for (const s of later) {
                    const [h, m] = s.start_time.split(':').map(Number);
                    const sStart = h * 60 + m;
                    const sDur = parseInt(s.duration_minutes || 0, 10) || 0;
                    if (s.can_move === false) {
                        // barrier: advance cursor beyond it
                        const barrierEnd = sStart + sDur;
                        cursorEnd = Math.max(cursorEnd, barrierEnd);
                        continue;
                    }
                    if (sStart > cursorEnd) {
                        const newStart = cursorEnd;
                        const newEnd = newStart + sDur;
                        overlays.push({ startMin: newStart, endMin: newEnd, color: 'rgba(40,167,69,0.35)' });
                        cursorEnd = newEnd;
                    } else {
                        cursorEnd = Math.max(cursorEnd, sStart + sDur);
                    }
                }
            }
            return overlays;
        } catch (e) {
            console.warn('computeAdjustCascadePreview error', e);
            return [];
        }
    }

    // Compute new positions for slots when moving a PAUSE (uses standard logic)
    computePauseMoveCascadePreview(originalPause, ghostPause) {
        // Simplified: No special preview for PAUSE - use standard validation
        return [];
    }

    // Build a preview map (id -> startMinutes) for PAUSE SUS move visualization
    computePauseMovePreviewMap(originalPause, ghostPause) {
        try {
            const overlays = this.computePauseMoveCascadePreview(originalPause, ghostPause) || [];
            const map = {};
            for (const ov of overlays) {
                if (ov.slotId && typeof ov.startMin === 'number') {
                    map[ov.slotId] = ov.startMin;
                }
            }
            __dbg('🧮 Built pauseMovePreviewMap from overlays:', map);
            return map;
        } catch (e) {
            console.warn('computePauseMovePreviewMap error', e);
            return null;
        }
    }

    drawCascadeOverlays(overlays) {
        try {
            const x = this.leftMargin + 5;
            const w = this.slotWidth - 10;
            for (const ov of overlays) {
                const sh = Math.floor(ov.startMin / 60);
                const sm = ov.startMin % 60;
                const eh = Math.floor(ov.endMin / 60);
                const em = ov.endMin % 60;
                const y1 = this.getYForTime(sh, sm);
                const y2 = this.getYForTime(eh, em);
                const y = Math.min(y1, y2);
                const h = Math.abs(y2 - y1);
                this.ctx.globalAlpha = 1;
                this.ctx.fillStyle = ov.color || 'rgba(0,123,255,0.35)';
                this.ctx.fillRect(x, y, w, h);
                this.ctx.setLineDash([6, 4]);
                this.ctx.strokeStyle = 'rgba(255,255,255,0.9)';
                this.ctx.lineWidth = 2;
                this.ctx.strokeRect(x, y, w, h);
                this.ctx.setLineDash([]);

                // Draw HH:MM label on overlay (centered)
                try {
                    const fmt = (hh, mm) => `${hh.toString().padStart(2,'0')}:${mm.toString().padStart(2,'0')}`;
                    const label = `${fmt(sh, sm)}-${fmt(eh, em)}`;
                    // Only draw if there is room
                    if (h >= 22) {
                        this.ctx.save();
                        this.ctx.font = 'bold 12px Arial';
                        const metrics = this.ctx.measureText(label);
                        const padX = 10, padY = 4;
                        const pillW = Math.ceil(metrics.width + padX * 2);
                        const pillH = 12 + padY * 2;
                        const pillX = x + Math.max(6, (w - pillW) / 2);
                        const pillY = y + Math.max(2, (h - pillH) / 2);
                        const r = Math.min(10, Math.floor(pillH / 2));
                        // Background pill (black)
                        this.ctx.beginPath();
                        this.ctx.moveTo(pillX + r, pillY);
                        this.ctx.lineTo(pillX + pillW - r, pillY);
                        this.ctx.quadraticCurveTo(pillX + pillW, pillY, pillX + pillW, pillY + r);
                        this.ctx.lineTo(pillX + pillW, pillY + pillH - r);
                        this.ctx.quadraticCurveTo(pillX + pillW, pillY + pillH, pillX + pillW - r, pillY + pillH);
                        this.ctx.lineTo(pillX + r, pillY + pillH);
                        this.ctx.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + pillH - r);
                        this.ctx.lineTo(pillX, pillY + r);
                        this.ctx.quadraticCurveTo(pillX, pillY, pillX + r, pillY);
                        this.ctx.closePath();
                        this.ctx.fillStyle = 'rgba(0,0,0,0.85)';
                        this.ctx.fill();
                        this.ctx.strokeStyle = 'rgba(255,255,255,0.85)';
                        this.ctx.lineWidth = 1;
                        this.ctx.stroke();
                        // Text
                        this.ctx.fillStyle = '#ffffff';
                        this.ctx.textAlign = 'center';
                        this.ctx.textBaseline = 'middle';
                        this.ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
                        this.ctx.restore();
                    }
                } catch(e) { /* silent label draw error */ }
            }
        } catch (e) {
            console.warn('drawCascadeOverlays error', e);
        }
    }

    // Build a map of slot.id -> previewStartMinutes reflecting cascade for adjust-mode
    computeAdjustPreviewMap(originalSlot, ghostSlot) {
        try {
            const map = {};
            const [oh, om] = originalSlot.start_time.split(':').map(Number);
            const oStart = oh * 60 + om;
            const oDur = parseInt(originalSlot.duration_minutes || 0, 10) || 0;
            const oEnd = oStart + oDur;
            const gDur = parseInt(ghostSlot.duration_minutes || 0, 10) || 0;
            const delta = gDur - oDur;
            if (delta === 0) return map;

            // Copy current starts
            const sorted = (this.slots || []).slice().sort((a,b)=>{
                const [ah,am]=a.start_time.split(':').map(Number);
                const [bh,bm]=b.start_time.split(':').map(Number);
                return (ah*60+am)-(bh*60+bm);
            });

            if (delta > 0) {
                // PUSH forward from oEnd
                let remaining = delta;
                let cursorEnd = oEnd + delta; // new end for adjusted slot
                for (const s of sorted) {
                    if (!s || !s.start_time || s.id === originalSlot.id) continue;
                    const [h,m] = s.start_time.split(':').map(Number);
                    const sStart = h*60+m;
                    const sDur = parseInt(s.duration_minutes||0,10)||0;
                    const sEnd = sStart + sDur;
                    if (sStart < oEnd) continue; // earlier slots unaffected
                    if (remaining <= 0) break;
                    const prevEnd = cursorEnd - remaining;
                    const gap = Math.max(0, sStart - prevEnd);
                    if (gap >= remaining) {
                        // no move required; all remaining fits before this slot
                        remaining = 0; break;
                    }
                    const moveBy = remaining - gap;
                    const newStart = sStart + moveBy;
                    map[s.id] = newStart;
                    remaining = remaining - gap;
                    cursorEnd = newStart + sDur;
                }
            } else {
                // PULL backward (compact-pack preview): close ALL gaps after new end
                let cursorEnd = oEnd + delta; // new end of adjusted slot
                for (const s of sorted) {
                    if (!s || !s.start_time || s.id === originalSlot.id) continue;
                    const [h,m] = s.start_time.split(':').map(Number);
                    const sStart = h*60+m;
                    const sDur = parseInt(s.duration_minutes||0,10)||0;
                    if (sStart < oEnd) continue; // earlier slots unaffected
                    // Respect non-movable barriers: if cannot move and cursor would pass it, jump cursor past it
                    if (s.can_move === false) {
                        const barrierEnd = sStart + sDur;
                        cursorEnd = Math.max(cursorEnd, barrierEnd);
                        continue;
                    }
                    if (sStart > cursorEnd) {
                        // Move up to close the gap entirely
                        map[s.id] = cursorEnd;
                        cursorEnd = cursorEnd + sDur;
                    } else {
                        // Already touching/overlapping, keep position and advance cursor
                        cursorEnd = Math.max(cursorEnd, sStart + sDur);
                    }
                }
            }
            return map;
        } catch(e) {
            console.warn('computeAdjustPreviewMap error', e);
            return null;
        }
    }

    // Central validation for ghost slot placement
    // Returns { valid, flags: { overlap, past, outsideBusiness, badIncrement, pastDay }, reasonCode }
    validateGhostSlot(slotLike) {
        try {
            if (!slotLike) return { valid: false, flags: {}, reasonCode: 'NO_SLOT' };

            const flags = { overlap: false, past: false, outsideBusiness: false, badIncrement: false, pastDay: false };

            // Determine working date
            const todayStr = (typeof window.getLocalTodayYMD === 'function') ? window.getLocalTodayYMD() : (new Date().toLocaleDateString('en-CA'));
            const currentDate = (window.settingsManager && window.settingsManager.getCurrentDate) ? window.settingsManager.getCurrentDate() : this.currentDate || todayStr;

            // Past whole day locked
            if (currentDate < todayStr) {
                flags.pastDay = true;
                return { valid: false, flags, reasonCode: 'PAST_DAY' };
            }

            // Parse start
            const startParts = slotLike.start_time.split(':');
            const sh = parseInt(startParts[0], 10);
            const sm = parseInt(startParts[1], 10);
            const duration = parseInt(slotLike.duration_minutes || 0, 10) || 0;
            const totalStartMin = sh * 60 + sm;
            const endTotalMin = totalStartMin + duration;
            const eh = Math.floor(endTotalMin / 60);
            const em = endTotalMin % 60;

            // 5-minute increment rule
            if (sm % 5 !== 0) {
                flags.badIncrement = true;
            }

            // Business hours check (inclusive start, end cannot pass this.endHour)
            if (sh < this.startHour || eh > this.endHour || (eh === this.endHour && em > 0)) {
                flags.outsideBusiness = true;
            }

            // Current-day past time rule (relaxed for adjust-mode on the same slot)
            if (currentDate === todayStr) {
                const now = new Date();
                const nowMinutes = now.getHours() * 60 + now.getMinutes();
                const TN = Math.ceil(nowMinutes / 5) * 5;
                if (this.isAdjustMode && this.dragSlot && slotLike.id === this.dragSlot.id) {
                    // If the original slot is still active (end > now), allow start in past but enforce end >= TN
                    try {
                        const [osh, osm] = (this.dragSlot.start_time || '00:00').split(':').map(Number);
                        const origStart = osh * 60 + osm;
                        const origEnd = origStart + parseInt(this.dragSlot.duration_minutes || 0, 10);
                        if (origEnd > nowMinutes) {
                            // Active slot: don't block by 'past' even if start < now
                            flags.past = false;
                            if (endTotalMin < TN) {
                                return { valid: false, flags: { ...flags, beforeTN: true }, reasonCode: 'BEFORE_TN' };
                            }
                        } else {
                            // Slot already fully in the past; keep default behavior
                            if (totalStartMin < nowMinutes) flags.past = true;
                        }
                    } catch(e) {
                        if (totalStartMin < nowMinutes) flags.past = true;
                    }
                } else {
                    if (totalStartMin < nowMinutes) {
                        flags.past = true;
                    }
                }
            }

            // Check for MOVE mode special handling
            const isPause = (slotLike.slot_type === 'PAUSE');
            const gravityOn = (window.settingsManager && window.settingsManager.isGravityEnabled)
                ? !!window.settingsManager.isGravityEnabled()
                : !!(CONFIG.TIMELINE && CONFIG.TIMELINE.GRAVITY_ENABLED);

            // MOVE MODE: Standard validation for all slot types
            if (this.isMoveMode && this.dragSlot && slotLike.id === this.dragSlot.id) {
                // All slots: Must find free space, no overlap allowed
                if (Array.isArray(this.slots)) {
                    for (const s of this.slots) {
                        if (!s || !s.start_time) continue;
                        if (slotLike.id && s.id === slotLike.id) continue; // same slot
                        const [h2, m2] = s.start_time.split(':').map(Number);
                        const sStart = h2 * 60 + m2;
                        const sEnd = sStart + parseInt(s.duration_minutes || 0, 10);
                        if (totalStartMin < sEnd && endTotalMin > sStart) {
                            flags.overlap = true;
                            break;
                        }
                    }
                }
            } else {
                // ADJUST MODE or other: Normal overlap check
                if (Array.isArray(this.slots)) {
                    for (const s of this.slots) {
                        if (!s || !s.start_time) continue;
                        if (slotLike.id && s.id === slotLike.id) continue; // same slot
                        const [h2, m2] = s.start_time.split(':').map(Number);
                        const sStart = h2 * 60 + m2;
                        const sEnd = sStart + parseInt(s.duration_minutes || 0, 10);
                        if (totalStartMin < sEnd && endTotalMin > sStart) {
                            flags.overlap = true;
                            break;
                        }
                    }
                }

                // If overlap and we're in adjust mode with Gravity ON, try cascade simulation
                let cascadeOk = false;
                if (flags.overlap && this.isAdjustMode) {
                    if (gravityOn && this.dragSlot && (parseInt(slotLike.duration_minutes||0,10) >= parseInt(this.dragSlot.duration_minutes||0,10))) {
                        const delta = parseInt(slotLike.duration_minutes,10) - parseInt(this.dragSlot.duration_minutes,10);
                        if (delta <= 0) {
                            cascadeOk = true; // shrinking is always fine
                        } else {
                            // Simulate push chain from original end forward
                            const [oh, om] = this.dragSlot.start_time.split(':').map(Number);
                            const origStart = oh*60 + om;
                            const origEnd = origStart + parseInt(this.dragSlot.duration_minutes||0,10);
                            // Build ordered list of subsequent slots (by start)
                            const later = (this.slots || []).filter(s => {
                                if (!s || !s.start_time) return false;
                                const [h,m] = s.start_time.split(':').map(Number);
                                const st = h*60+m;
                                return st >= origEnd && (!slotLike.id || s.id !== slotLike.id);
                            }).sort((a,b)=>{
                                const [ah,am] = a.start_time.split(':').map(Number);
                                const [bh,bm] = b.start_time.split(':').map(Number);
                                return (ah*60+am) - (bh*60+bm);
                            });
                            let remaining = delta;
                            let cursorEnd = origEnd;
                            for (const s of later) {
                                const [h,m] = s.start_time.split(':').map(Number);
                                const sStart = h*60+m;
                                const sEnd = sStart + parseInt(s.duration_minutes||0,10);
                                const gap = Math.max(0, sStart - cursorEnd);
                                if (gap >= remaining) { // we can absorb all push before this slot
                                    remaining = 0; break;
                                } else {
                                    remaining -= gap; // use up the gap, need to push this and next ones
                                    cursorEnd = sEnd; // chain continues from this end
                                }
                            }
                            const finalEnd = cursorEnd + remaining; // after pushing tail if any
                            const businessEnd = this.endHour * 60;
                            cascadeOk = finalEnd <= businessEnd;
                        }
                    }
                }

                // Apply cascade result for adjust mode
                if (flags.overlap && !cascadeOk && this.isAdjustMode) {
                    return { valid: false, flags, reasonCode: 'OVERLAP' };
                }
                if (cascadeOk) {
                    flags.overlap = false; // Override overlap if cascade is OK
                }
            }

            // Decide final validity
            const valid = !flags.pastDay && !flags.past && !flags.outsideBusiness && !flags.badIncrement && !flags.overlap;

            let reasonCode = null;
            if (!valid) {
                if (flags.pastDay) reasonCode = 'PAST_DAY';
                else if (flags.outsideBusiness) reasonCode = 'OUTSIDE_HOURS';
                else if (flags.past) reasonCode = 'IN_PAST';
                else if (flags.badIncrement) reasonCode = 'BAD_INCREMENT';
                else if (flags.overlap) reasonCode = 'OVERLAP';
            }

            return { valid, flags, reasonCode };
        } catch (e) {
            console.error('validateGhostSlot error', e);
            return { valid: false, flags: { error: true }, reasonCode: 'ERROR' };
        }
    }

    // --- Adjust Mode (duration +/-) ---
    startAdjustMode(slot) {
        __dbg('Starting adjust mode for slot:', slot?.id);
        if (!slot) return;
        // Initialize state
        this.isAdjustMode = true;
        this.isMoveMode = false;
        this.isDragging = false;
        this.isResizing = false;
        this.dragSlot = slot; // reuse for identity
        this.adjustWorking = { id: slot.id, start_time: slot.start_time, duration_minutes: slot.duration_minutes };
        this.ghostSlot = null;
        this.selectedSlotId = slot.id;

        // Create ghost copy for preview
        this.ghostSlot = {
            id: slot.id,
            start_time: slot.start_time,
            duration_minutes: slot.duration_minutes,
            slot_type: slot.slot_type,
            provider: slot.provider
        };

        this.showAdjustControls();
        this.redraw();
        this.setupAdjustCancelListener();
    }

    cancelAdjustMode() {
        this.isAdjustMode = false;
        this.adjustWorking = null;
        this.ghostSlot = null;
        this.dragSlot = null;
        this.hideAdjustControls();
        this.redraw();
    }

    setupAdjustCancelListener() {
        const onKey = (e) => {
            if (e.key === 'Escape') {
                this.cancelAdjustMode();
                document.removeEventListener('keydown', onKey);
            }
        };
        document.addEventListener('keydown', onKey);
    }

    showAdjustControls() {
        // Remove any existing controls first
        this.hideAdjustControls();
        const ctr = document.createElement('div');
        ctr.id = 'adjust-controls';
        ctr.style.cssText = `
            position: fixed !important;
            right: 0px !important;
            top: 50% !important;
            transform: translateY(-50%) !important;
            background: transparent !important;
            padding: 0;
            z-index: 99999 !important;
            display: flex !important;
            flex-direction: column;
            align-items: flex-end;
            gap: 20px;
        `;

        const arrows = document.createElement('div');
        arrows.style.cssText = 'display:flex; flex-direction:column; gap:15px; align-items:flex-end;';
        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex; flex-direction:column; gap:12px; align-items:flex-end; margin-top:40px;';

        // +5 minutes (increase duration) – green
        const plusBtn = document.createElement('button');
        plusBtn.innerHTML = '<span style="font-size:26px; font-weight:700">+5</span>';
        plusBtn.style.cssText = `
            width: 90px; height: 90px; border-radius: 50%; border: 2px solid white;
            background:#1d7f32; color:white; cursor:pointer; display:flex; align-items:center; justify-content:center;
            box-shadow: 0 4px 12px rgba(40,167,69,0.3);
        `;

        // -5 minutes (decrease duration) – blue
        const minusBtn = document.createElement('button');
        minusBtn.innerHTML = '<span style="font-size:26px; font-weight:700">-5</span>';
        minusBtn.style.cssText = `
            width: 90px; height: 90px; border-radius: 50%; border: 2px solid white;
            background:#007bff; color:white; cursor:pointer; display:flex; align-items:center; justify-content:center;
            box-shadow: 0 4px 12px rgba(0,123,255,0.3);
        `;

        // Save / Cancel
        const saveBtn = document.createElement('button');
        saveBtn.innerHTML = '<i class="fas fa-check"></i>';
        saveBtn.style.cssText = 'width:40px;height:40px;border-radius:8px;border:2px solid #fff;background:#1d7f32;color:#fff;display:none;align-items:center;justify-content:center;';
        const cancelBtn = document.createElement('button');
        cancelBtn.innerHTML = '<i class="fas fa-times"></i>';
        cancelBtn.style.cssText = 'width:40px;height:40px;border-radius:8px;border:2px solid #fff;background:#dc3545;color:#fff;display:flex;align-items:center;justify-content:center;';

        arrows.appendChild(plusBtn);
        arrows.appendChild(minusBtn);
        actions.appendChild(saveBtn);
        actions.appendChild(cancelBtn);
        ctr.appendChild(arrows);
        ctr.appendChild(actions);
        document.body.appendChild(ctr);

        const refreshAdjustButtons = () => {
            try {
                // Can increase duration by +5?
                const dur = parseInt(this.ghostSlot.duration_minutes || 0, 10) || 0;
                const testInc = { ...this.ghostSlot, duration_minutes: dur + 5 };
                const vInc = this.validateGhostSlot(testInc);
                plusBtn.disabled = !vInc.valid;
                plusBtn.style.opacity = vInc.valid ? '1' : '0.5';
                plusBtn.style.cursor = vInc.valid ? 'pointer' : 'not-allowed';

                // Can decrease duration by -5? keep minimum 5
                const nextDur = Math.max(5, dur - 5);
                const vDec = this.validateGhostSlot({ ...this.ghostSlot, duration_minutes: nextDur });
                minusBtn.disabled = !(nextDur < dur && vDec.valid);
                minusBtn.style.opacity = (!minusBtn.disabled) ? '1' : '0.5';
                minusBtn.style.cursor = (!minusBtn.disabled) ? 'pointer' : 'not-allowed';
            } catch(e) { /* ignore */ }
        };

        const step = (delta) => {
            if (!this.isAdjustMode || !this.ghostSlot) return;
            let dur = parseInt(this.ghostSlot.duration_minutes || 0, 10) + delta;
            // Dynamic minimum duration based on TN (next 5-min after now) when slot not yet passed
            try {
                const todayStr = (typeof window.getLocalTodayYMD === 'function') ? window.getLocalTodayYMD() : (new Date().toLocaleDateString('en-CA'));
                const currentDate = (window.settingsManager && window.settingsManager.getCurrentDate) ? window.settingsManager.getCurrentDate() : this.currentDate || todayStr;
                const now = new Date();
                const nowMin = now.getHours() * 60 + now.getMinutes();
                const TN = Math.ceil(nowMin / 5) * 5;
                const [sh, sm] = (this.dragSlot?.start_time || this.ghostSlot.start_time).split(':').map(Number);
                const startMin = sh * 60 + sm;
                const oldDur = parseInt(this.dragSlot?.duration_minutes || this.ghostSlot.duration_minutes || 0, 10) || 0;
                const origEndMin = startMin + oldDur;
                let minDur = 5;
                if (currentDate === todayStr && origEndMin > nowMin) {
                    // Can adjust active slot, but end may not go before TN
                    const minEnd = Math.max(TN, startMin + 5);
                    minDur = Math.max(5, minEnd - startMin);
                }
                dur = Math.max(minDur, dur);
            } catch(e) {
                dur = Math.max(5, dur);
            }
            // clamp to end of business hours
            const [sh, sm] = this.ghostSlot.start_time.split(':').map(Number);
            const startMin = sh * 60 + sm;
            const maxEndMin = this.endHour * 60; // end exclusive
            const maxDur = Math.max(5, maxEndMin - startMin);
            dur = Math.min(dur, maxDur);
            // round to 5
            dur = Math.round(dur / 5) * 5;
            // Validate candidate before applying
            const candidate = { ...this.ghostSlot, duration_minutes: dur };
            const v = this.validateGhostSlot(candidate);
            if (!v.valid) {
                refreshAdjustButtons();
                return;
            }
            this.ghostSlot.duration_minutes = dur;
            // Validate including overlap rules
            saveBtn.style.display = v.valid ? 'flex' : 'none';
            refreshAdjustButtons();
            // Force immediate overlay paint for better feedback
            this.redraw();
            this.drawGhostSlot();
        };

        const setupRepeat = (btn, delta) => {
            let pressed = false, t1, t2;
            const start = () => {
                if (pressed) return; pressed = true; step(delta);
                t1 = setTimeout(() => { if (!pressed) return; t2 = setInterval(() => step(delta), 140); }, 450);
            };
            const stop = () => { pressed = false; clearTimeout(t1); clearInterval(t2); };
            btn.addEventListener('mousedown', start);
            btn.addEventListener('mouseup', stop);
            btn.addEventListener('mouseleave', stop);
            btn.addEventListener('touchstart', (e)=>{ e.preventDefault(); start(); });
            btn.addEventListener('touchend', (e)=>{ e.preventDefault(); stop(); });
            btn.addEventListener('touchcancel', stop);
        };

    setupRepeat(plusBtn, +5);
    setupRepeat(minusBtn, -5);
        cancelBtn.addEventListener('click', ()=> this.cancelAdjustMode());
        saveBtn.addEventListener('click', ()=> this.applyAdjust());

        // Initial validation
        const v0 = this.validateGhostSlot(this.ghostSlot);
        saveBtn.style.display = v0.valid ? 'flex' : 'none';
    refreshAdjustButtons();
    }

    hideAdjustControls() {
        const el = document.getElementById('adjust-controls');
        if (el) el.remove();
    }

    async applyAdjust() {
        if (!this.isAdjustMode || !this.ghostSlot || !this.dragSlot) return;
        const updates = { duration_minutes: this.ghostSlot.duration_minutes };
        // Validate one more time client-side
        const v = this.validateGhostSlot(this.ghostSlot);
        if (!v.valid) { alert('Invalid duration: ' + (v.reasonCode || 'INVALID')); return; }

        // Gravity-aware routing: if gravity ON use unified optimize with update op, else legacy PUT update
        const gravityOn = (window.settingsManager && typeof window.settingsManager.isGravityEnabled === 'function')
            ? !!window.settingsManager.isGravityEnabled()
            : !!(CONFIG.TIMELINE && CONFIG.TIMELINE.GRAVITY_ENABLED);

        try {
            const perform = async () => {
                if (gravityOn && typeof api.optimizeUnified === 'function') {
                    const date = (window.settingsManager && window.settingsManager.getCurrentDate) ? window.settingsManager.getCurrentDate() : this.currentDate;
                    const oldDur = parseInt(this.dragSlot.duration_minutes || 0, 10) || 0;
                    const newDur = parseInt(updates.duration_minutes || 0, 10) || 0;
                    const delta = newDur - oldDur;
                    // Unified service expects type 'update' with 'data' payload
                    const ops = [{ type: 'update', id: this.dragSlot.id, data: { duration_minutes: newDur } }];
                    // Choose optimizer mode by delta: extend -> cascade, shrink -> compact, no change -> auto
                    const mode = delta > 0 ? 'cascade-only' : (delta < 0 ? 'compact-only' : 'auto');
                    try {
                        await api.optimizeUnified(date, { mode, persist: true, operations: ops });
                    } catch (unifiedErr) {
                        console.warn('Unified cascade adjust failed, fallback to legacy update + optimize:', unifiedErr?.message || unifiedErr);
                        await api.updateSlot(this.dragSlot.id, { duration_minutes: newDur });
                        await api.optimizeUnified(date, { mode: 'auto', persist: true });
                    }
                } else {
                    await api.updateSlot(this.dragSlot.id, updates);
                }
            };

            if (window.appLoader && typeof window.appLoader.wrap === 'function') {
                await window.appLoader.wrap(perform, 'Aplicăm ajustarea…');
            } else {
                await perform();
            }

            // Mark local change to prevent toast on this tab
            if (window.PollingManager && typeof window.PollingManager.markLocalChange === 'function') {
                window.PollingManager.markLocalChange();
            }

            // Refresh timeline
            this.cancelAdjustMode();
            await this.loadSlots(true, false); // Nu arăta loading indicator - deja avem din applyAdjust
        } catch (e) {
            console.error('Error applying adjust:', e);
            alert('Error applying adjust: ' + (e.message || 'Unknown error'));
        }
    }
    
    redraw() {
        this.drawTimeline();
        this.drawSlots();
        this.drawCurrentTimeLine();
        
    // Draw ghost slot in move/adjust mode
    if ((this.isMoveMode || this.isAdjustMode) && this.ghostSlot) {
            this.drawGhostSlot();
        }
        
    // Draw move/adjust mode instruction
    if (this.isMoveMode || this.isAdjustMode) {
            this.drawMoveInstruction();
        }
    }
    
    // Draw instruction for move mode
    drawMoveInstruction() {
        // Don't show canvas instruction on mobile since we have the controls overlay
        if (this.isMobileDevice()) {
            return;
        }
        
        // Don't draw instruction text since we use buttons for all platforms
        return;
    }
    
    // Draw ghost slot that follows mouse or mobile button position
    drawGhostSlot() {
        // UNIFIED APPROACH: Always use button-based ghost positioning for all platforms
        if (this.ghostSlot) {
            this.drawMobileGhostSlot();
            return;
        }
        
        // No ghost slot to draw
        return;
    }

    // Draw ghost slot for mobile (position based on time, not mouse)
    drawMobileGhostSlot() {
        if (!this.ghostSlot) return;
        const startTime = this.parseTime(this.ghostSlot.start_time);
        const duration = this.ghostSlot.duration_minutes;
        const endTime = this.parseTime(this.calculateEndTime(this.ghostSlot.start_time, duration));
    __dbg('👻 DEBUG: Ghost slot positioning (same as drawSlot):', { startTime, endTime, duration, ghostStartTimeString: this.ghostSlot.start_time });
        const startY = this.getYForTime(startTime.hour, startTime.minute);
        const endY = this.getYForTime(endTime.hour, endTime.minute);
        const height = Math.abs(endY - startY);
        const y = Math.min(startY, endY);
    __dbg('👻 DEBUG: Ghost slot Y positions (same as drawSlot):', { startY, endY, height, finalY: y });
        const validation = this.validateGhostSlot(this.ghostSlot);
        this.lastGhostValidation = validation; // store for debugging
        this.drawGhostSlotVisual(y, height, validation.valid, startTime, endTime, validation.reasonCode);
    }

    // Draw ghost slot visual
    drawGhostSlotVisual(y, height, isValidPlacement, ghostStartTime, ghostEndTime, reasonCode) {
    const ghostColor = isValidPlacement ? '#1d7f32' : '#dc3545';
        const ghostAlpha = 0.8;
        this.ctx.globalAlpha = ghostAlpha;
        this.ctx.fillStyle = ghostColor;
        this.ctx.fillRect(this.leftMargin + 5, y, this.slotWidth - 10, height);
        this.ctx.globalAlpha = 1.0;
        this.ctx.strokeStyle = isValidPlacement ? '#ffffff' : '#000000';
        this.ctx.lineWidth = 4;
        this.ctx.setLineDash([8, 4]);
        this.ctx.strokeRect(this.leftMargin + 5, y, this.slotWidth - 10, height);
        this.ctx.setLineDash([]);
        if (height > 25) {
            const startTimeDisplay = `${Math.floor(ghostStartTime.hour).toString().padStart(2, '0')}:${Math.floor(ghostStartTime.minute).toString().padStart(2, '0')}`;
            const endTimeDisplay = `${Math.floor(ghostEndTime.hour).toString().padStart(2, '0')}:${Math.floor(ghostEndTime.minute).toString().padStart(2, '0')}`;
            const timeDisplay = `${startTimeDisplay}-${endTimeDisplay} (${this.ghostSlot.duration_minutes}min)`;
            const emoji = isValidPlacement ? '👻✅' : '👻❌';
            const status = isValidPlacement ? ' OK' : ` ${reasonCode || 'INVALID'}`;
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 13px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(emoji + ' ' + timeDisplay + status, this.leftMargin + (this.slotWidth / 2), y + height / 2);
        }
        this.ctx.globalAlpha = 1.0;
    }
    
    // Check if ghost slot can be placed at the given position
    isGhostSlotPlacementValid(ghostStartTime, ghostEndTime) {
    __dbg('Validating ghost slot placement:', {
            ghostStart: `${ghostStartTime.hour}:${ghostStartTime.minute.toString().padStart(2, '0')}`,
            ghostEnd: `${ghostEndTime.hour}:${ghostEndTime.minute.toString().padStart(2, '0')}`,
            currentDate: this.currentDate
        });
        
        // Check if ghost slot is in the past
        const now = new Date();
        const currentTime = now.getHours() * 60 + now.getMinutes();
        const ghostStartMinutes = ghostStartTime.hour * 60 + ghostStartTime.minute;
        
    __dbg('⏰ Time validation:', {
            currentTime,
            ghostStartMinutes,
            isPast: ghostStartMinutes < currentTime
        });
        
    // If we're viewing today and ghost starts in the past, it's invalid
    const today = (typeof window.getLocalTodayYMD === 'function') ? window.getLocalTodayYMD() : (new Date().toLocaleDateString('en-CA'));
    const currentDate = this.currentDate || today;
        
    __dbg('📅 Date validation:', {
            today,
            currentDate,
            isToday: currentDate === today
        });
        
        if (currentDate === today && ghostStartMinutes < currentTime) {
            __dbg('Ghost slot is in the past!');
            return false;
        }
        
        // Check for overlaps with existing slots (excluding the slot being moved)
        const ghostStartTotal = ghostStartTime.hour * 60 + ghostStartTime.minute;
        const ghostEndTotal = ghostEndTime.hour * 60 + ghostEndTime.minute;
        
    __dbg('Checking overlaps with existing slots...');
        
        for (let slot of this.slots) {
            // Skip the slot that's being moved
            if (this.dragSlot && slot.id === this.dragSlot.id) {
                __dbg('⏭️ Skipping slot being moved:', slot.id?.substring(0, 8));
                continue;
            }
            
            // Parse existing slot times
            const slotStartTime = this.parseTime(slot.start_time);
            const slotStartTotal = slotStartTime.hour * 60 + slotStartTime.minute;
            const slotEndTotal = slotStartTotal + slot.duration_minutes;
            
            // Check for overlap: slots overlap if one starts before the other ends
            const hasOverlap = (ghostStartTotal < slotEndTotal) && (ghostEndTotal > slotStartTotal);
            
            __dbg('Checking overlap with slot:', {
                slotId: slot.id?.substring(0, 8),
                slotTime: `${slotStartTotal}-${slotEndTotal}`,
                ghostTime: `${ghostStartTotal}-${ghostEndTotal}`,
                hasOverlap
            });
            
            if (hasOverlap) {
                __dbg('Ghost slot overlap detected with:', {
                    existingSlot: slot.id?.substring(0, 8),
                    existingTime: `${slotStartTotal}-${slotEndTotal}`,
                    ghostTime: `${ghostStartTotal}-${ghostEndTotal}`
                });
                return false;
            }
        }
        
    __dbg('Ghost slot placement is valid');
        return true;
    }
    
    // Show visual feedback for invalid placement attempt
    showInvalidPlacementFeedback() {
        // Brief visual indication that placement is not allowed
        const originalInstruction = 'Use buttons to position slot';
        const errorInstruction = 'Invalid position - overlaps with existing slot or in past';
        
        // Temporarily change instruction text
        this.drawMoveInstructionWithText(errorInstruction, '#dc3545');
        
        // Reset after 2 seconds
        setTimeout(() => {
            if (this.isMoveMode) {
                this.redraw();
            }
        }, 2000);
    }
    
    // Draw move instruction with custom text and color
    drawMoveInstructionWithText(text, backgroundColor = 'rgba(0, 123, 255, 0.9)') {
        // Draw background
        this.ctx.fillStyle = backgroundColor;
        this.ctx.fillRect(10, 10, this.canvasWidth - 20, 30);
        
        // Draw text
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(text, this.canvasWidth / 2, 25);
    }
    
    async loadSlots(cacheBust = false, showLoader = true) {
        try {
            // RACE CONDITION FIX: Always wait for settings to be ready before loading slots
            if (!window.settingsManager || !window.settingsManager.isInitialized || !window.settingsManager.isInitialized()) {
                return new Promise((resolve) => {
                    window.addEventListener('settingsLoaded', async () => {
                        const result = await this.loadSlots(cacheBust, showLoader);
                        resolve(result);
                    }, { once: true });
                });
            }
            
            // Check if loading indicators are disabled during settings save
            if (window.disableLoadSlotsLoading) {
                showLoader = false;
            }
            
            const performLoadAndRefresh = async () => {
                // Get current date and provider from settings
                const currentDate = window.settingsManager ?
                    window.settingsManager.getCurrentDate() :
                    this.currentDate;

                const currentProvider = window.settingsManager ?
                    window.settingsManager.getCurrentPrestator().id :
                    CONFIG.API.PROVIDER_ID;

                // Skip loading if provider is not set or is default (not authenticated)
                if (!currentProvider || currentProvider === 'default-provider') {
                    console.log('⏳ [loadSlots] Skipping - waiting for authentication (provider:', currentProvider, ')');
                    return;
                }

                __dbg('Loading slots for canvas timeline...');
                __dbg('📅 Current date from settings:', currentDate);
                __dbg('🏢 Current provider from settings:', currentProvider);
                console.log(`🔍 [loadSlots] Loading slots for date: ${currentDate}, provider: ${currentProvider}`);
                console.log(`📱 [loadSlots] Device info: mobile=${window.innerWidth <= 768}, width=${window.innerWidth}, cacheBust=${cacheBust}`);

                // Update API provider if needed
                if (typeof api !== 'undefined' && api.updateProviderId) {
                    api.updateProviderId(currentProvider);
                }

                const response = await api.getSlots(currentDate, cacheBust);
                console.log(`📦 [loadSlots] API response for ${currentDate}:`, response);
                console.log(`🔍 [loadSlots] Full API request details:`, {
                    date: currentDate,
                    provider: currentProvider,
                    cacheBust: cacheBust,
                    endpoint: `/v1/provider/${currentProvider}/slots/date/${currentDate}${cacheBust ? '?_cb=' + Date.now() : ''}`,
                    mobile: window.innerWidth <= 768
                });

                // Extract slots from response
                this.slots = (response.data && response.data.slots) ? response.data.slots : [];
                console.log(`📊 [loadSlots] Extracted ${this.slots.length} slots for ${currentDate}`);
                console.log(`📋 [loadSlots] Slot details:`, this.slots.map(s => ({
                    id: s.id,
                    start_time: s.start_time,
                    duration: s.duration_minutes,
                    client: s.client_name,
                    type: s.slot_type,
                    confirmed: Array.isArray(s.metadata) && s.metadata.some(m => m.k === 'confirmed' && m.v === 'true'),
                    metadata: s.metadata
                })));

                if (this.slots.length === 0) {
                    console.warn(`⚠️ [loadSlots] No slots found for date: ${currentDate}`);
                } else {
                    console.log(`✅ [loadSlots] Found ${this.slots.length} slots for ${currentDate}:`, this.slots.map(s => ({
                        id: s.id,
                        start_time: s.start_time,
                        client: s.client_name || 'No client'
                    })));
                }
                // Normalize legacy metadata with {k:'code'} only
                this.slots.forEach(s => {
                    if (Array.isArray(s.metadata)) {
                        const hasIndex = s.metadata.some(m => m.k === 'code_index');
                        const legacy = s.metadata.find(m => m.k === 'code');
                        if (!hasIndex && legacy && legacy.v) {
                            let legacyCode = legacy.v;
                            let tail = legacyCode.split(/[-.]/).pop();
                            const parsed = parseInt(tail, 10);
                            if (!isNaN(parsed)) {
                                const dateObj = new Date(s.slot_date + 'T00:00:00');
                                const dd = String(dateObj.getDate()).padStart(2,'0');
                                const mm = String(dateObj.getMonth()+1).padStart(2,'0');
                                const formatted = parsed < 100 ? String(parsed).padStart(2,'0') : String(parsed);
                                const full = `${dd}.${mm}.${formatted}`;
                                s.metadata.push({ k: 'code_index', v: String(parsed) });
                                s.metadata.push({ k: 'code_full', v: full });
                                __dbg('🔄 Normalized legacy code -> code_index/code_full', legacyCode, '=>', full);
                            }
                        }
                    }
                });

                __dbg(`✅ Loaded ${this.slots.length} slots for ${currentDate}`);
                __dbg('🔍 DEBUG: Detailed slot data after reload:');
                this.slots.forEach((slot, index) => {
                    const metaSummary = Array.isArray(slot.metadata) ? slot.metadata.map(m=>`${m.k}:${m.v}`).join(',') : 'no-meta';
                    __dbg(`  Slot ${index + 1}:`, {
                        id: slot.id,
                        start_time: slot.start_time,
                        end_time: slot.end_time,
                        duration: slot.duration_minutes,
                        client: slot.client_name,
                        metadata: metaSummary
                    });

                    // Check if this is the slot we just moved
                    if (slot.id && slot.id.includes && slot.id.includes('slot_6894d5f2d4aec4')) {
                        __dbg('🎯 FOUND THE MOVED SLOT - checking if time updated:');
                        __dbg('   Expected new time: 15:00:00');
                        __dbg('   Actual time from server:', slot.start_time);
                        __dbg('   ✅ Time updated correctly:', slot.start_time === '15:00:00' ? 'YES' : 'NO');
                    }
                });

                __dbg('🎨 Redrawing canvas with updated slots...');
                this.redraw(); // Use redraw instead of just drawTimeline to include slots
                __dbg('✅ Canvas redrawn successfully');

                this.updateStats();

                // Auto-scroll to current time after loading
                this.scrollToCurrentTime();
            };

            // Verifică dacă există deja un loading indicator activ
            const hasActiveLoader = window.appLoader && (
                document.querySelector('.app-loader-overlay') ||
                document.querySelector('.loading-overlay') ||
                window.appLoader.isLoading === true
            );

            if (window.appLoader && typeof window.appLoader.wrap === 'function' && showLoader && !hasActiveLoader) {
                await window.appLoader.wrap(performLoadAndRefresh, 'Încarc programări...');
            } else {
                await performLoadAndRefresh();
            }
        } catch (error) {
            console.error('❌ Error loading slots:', error);
            this.slots = [];
            this.redraw(); // Use redraw instead of just drawTimeline

            // Auto-scroll to current time even on error
            this.scrollToCurrentTime();
        }
    }
    
    setupEventListeners() {
        if (!this.canvas) return;
        
        // Get the scrollable container
        const scrollContainer = document.getElementById('timeline-scroll-container');
        
        if (!scrollContainer) {
            console.error('Could not find scroll container');
            return;
        }
        
        // Add click listener to container to detect clicks on canvas
        scrollContainer.addEventListener('click', (e) => {
            // Check if click is on canvas area
            const canvasRect = this.canvas.getBoundingClientRect();
            const clickX = e.clientX;
            const clickY = e.clientY;
            
            if (clickX >= canvasRect.left && clickX <= canvasRect.right &&
                clickY >= canvasRect.top && clickY <= canvasRect.bottom) {
                
                // Convert to canvas coordinates
                const x = clickX - canvasRect.left;
                const y = clickY - canvasRect.top;
                
                // Check if click is on a slot
                const clickedSlot = this.getSlotAtPosition(x, y);
                
                if (clickedSlot) {
                    // Show slot actions popup
                    if (typeof showSlotActionsPopup === 'function') {
                        showSlotActionsPopup(clickedSlot.slot);
                    }
                }
            }
        });
        
        // Prevent context menu on canvas
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    
    handlePointerDown(e, type) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        // If we're in move mode, ignore mouse clicks - use buttons only
        if (this.isMoveMode && this.dragSlot) {
            e.preventDefault();
            e.stopPropagation();
            __dbg('🎮 In move mode - use arrow buttons to move slot');
            return; // Don't process mouse clicks during move mode
        }
        
        // Check if click/touch is on a slot
        const clickedSlot = this.getSlotAtPosition(x, y);
        
        if (clickedSlot) {
            console.log('Clicked on slot:', clickedSlot.slot.id, 'at coordinates:', x, y);
            
            console.log('Regular slot click, opening popup');
            // Prevent default behavior only for slot clicks
            e.preventDefault();
            e.stopPropagation();
            
            // Show slot actions popup instead of starting drag immediately
            if (typeof showSlotActionsPopup === 'function') {
                showSlotActionsPopup(clickedSlot.slot);
            } else {
                // Fallback to old behavior if popup function not available
                this.startSlotDrag(clickedSlot, x, y);
            }
        } else {
            // Allow default behavior for empty clicks to enable container scrolling
            // Don't prevent default - let the container handle the scroll
        }
    }
    
    handlePointerMove(e, type) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        // In move mode, ignore mouse movement - use buttons only
        if (this.isMoveMode && this.ghostSlot) {
            // Set default cursor for move mode
            this.canvas.style.cursor = 'default';
            return;
        }
        
        if (this.isDragging && this.dragSlot) {
            // Check if we're in move mode from popup
            if (this.isMoveMode) {
                // In move mode - just show visual feedback
                this.canvas.style.cursor = 'grabbing';
                this.redraw();
            } else if (this.dragOffset.x !== 0 || this.dragOffset.y !== 0) {
                // Traditional drag mode - update cursor and position
                this.canvas.style.cursor = 'grabbing';
                
                // Calculate new time position
                const newY = y - this.dragOffset.y;
                const newTime = this.getTimeForY(newY);
                
                if (newTime) {
                    // Update slot position in memory (temporary)
                    const newStartTime = `${newTime.hour.toString().padStart(2, '0')}:${newTime.minute.toString().padStart(2, '0')}`;
                    this.dragSlot.temp_start_time = newStartTime;
                    this.redraw();
                }
            }
            
        } else if (this.isResizing && this.dragSlot) {
            // Update cursor for resizing
            this.canvas.style.cursor = 'ns-resize';
            
            const deltaY = y - this.dragStartY;
            const deltaMinutes = deltaY * this.pixelsPerMinute;
            
            if (this.resizeHandle === 'bottom') {
                // Resize from bottom - change duration
                const newDuration = Math.max(5, this.dragSlot.duration_minutes + deltaMinutes);
                this.dragSlot.temp_duration = Math.round(newDuration);
            } else if (this.resizeHandle === 'top') {
                // Resize from top - change start time and duration
                const startTime = this.parseTime(this.dragSlot.start_time);
                const totalMinutes = startTime.hour * 60 + startTime.minute - deltaMinutes;
                const newHour = Math.floor(totalMinutes / 60);
                const newMinute = totalMinutes % 60;
                
                if (newHour >= CONFIG.TIMELINE.START_HOUR && newHour <= CONFIG.TIMELINE.END_HOUR) {
                    this.dragSlot.temp_start_time = `${newHour.toString().padStart(2, '0')}:${Math.round(newMinute).toString().padStart(2, '0')}`;
                    this.dragSlot.temp_duration = Math.max(5, this.dragSlot.duration_minutes + deltaMinutes);
                }
            }
            
            this.redraw();
            
        } else {
            // Update cursor based on hover
            const hoveredSlot = this.getSlotAtPosition(x, y);
            
            if (hoveredSlot) {
                const slotRect = this.getSlotRect(hoveredSlot.slot);
                const resizeHandle = this.getResizeHandle(y, slotRect);
                
                if (resizeHandle) {
                    this.canvas.style.cursor = 'ns-resize';
                } else {
                    this.canvas.style.cursor = 'grab';
                }
            } else if (x > this.leftMargin && x < this.canvasWidth - 10) {
                this.canvas.style.cursor = 'pointer';
            } else {
                this.canvas.style.cursor = 'default';
            }
        }
    }
    
    async handlePointerUp(e, type) {
        // Don't handle pointer up during move mode - it's handled by handlePointerDown
        if (this.isMoveMode) {
            return;
        }
        
        // Only handle traditional drag if we have temp_start_time from dragging
        if (this.isDragging && this.dragSlot && this.dragSlot.temp_start_time && (this.dragOffset.x !== 0 || this.dragOffset.y !== 0)) {
            // Commit the traditional drag operation
            try {
                const performDragAndRefresh = async () => {
                    await api.updateSlot(this.dragSlot.id, {
                        start_time: this.dragSlot.temp_start_time
                    });
                    __dbg('Slot moved successfully');
                    
                    // Mark local change to prevent toast on this tab
                    if (window.PollingManager && typeof window.PollingManager.markLocalChange === 'function') {
                        window.PollingManager.markLocalChange();
                    }
                    
                    await this.loadSlots(); // Reload to get fresh data
                };

                if (window.appLoader && typeof window.appLoader.wrap === 'function') {
                    await window.appLoader.wrap(performDragAndRefresh, 'Mutăm slotul…');
                } else {
                    await performDragAndRefresh();
                }
            } catch (error) {
                console.error('Error moving slot:', error);
                this.redraw(); // Revert visual changes
            }

        } else if (this.isResizing && this.dragSlot && this.dragSlot.temp_duration) {
            // Commit the resize operation
            try {
                const performResizeAndRefresh = async () => {
                    const updates = { duration_minutes: this.dragSlot.temp_duration };
                    if (this.dragSlot.temp_start_time) {
                        updates.start_time = this.dragSlot.temp_start_time;
                    }

                    await api.updateSlot(this.dragSlot.id, updates);
                    __dbg('Slot resized successfully');
                    
                    // Mark local change to prevent toast on this tab
                    if (window.PollingManager && typeof window.PollingManager.markLocalChange === 'function') {
                        window.PollingManager.markLocalChange();
                    }
                    
                    await this.loadSlots(); // Reload to get fresh data
                };

                if (window.appLoader && typeof window.appLoader.wrap === 'function') {
                    await window.appLoader.wrap(performResizeAndRefresh, 'Redimensionăm slotul…');
                } else {
                    await performResizeAndRefresh();
                }
            } catch (error) {
                console.error('Error resizing slot:', error);
                this.redraw(); // Revert visual changes
            }
        }
        
        // Reset drag state only if not in move mode from popup
        if (!this.isMoveMode && (this.dragOffset.x !== 0 || this.dragOffset.y !== 0)) {
            this.isDragging = false;
            this.isResizing = false;
            this.dragSlot = null;
            this.resizeHandle = null;
            this.canvas.style.cursor = 'default';
        }
    }
    
    getSlotAtPosition(x, y) {
        // Check if position is within timeline area
        if (x < this.leftMargin + 5 || x > this.canvasWidth - 15) {
            return null;
        }
        
        for (let slot of this.slots) {
            const slotRect = this.getSlotRect(slot);
            
            if (x >= slotRect.x && x <= slotRect.x + slotRect.width &&
                y >= slotRect.y && y <= slotRect.y + slotRect.height) {
                return { slot, rect: slotRect };
            }
        }
        
        return null;
    }
    
    getSlotRect(slot) {
        const startTime = this.parseTime(slot.temp_start_time || slot.start_time);
        const duration = slot.temp_duration || slot.duration_minutes;
        const endTime = this.parseTime(this.calculateEndTime(slot.temp_start_time || slot.start_time, duration));
        
        const startY = this.getYForTime(startTime.hour, startTime.minute);
        const endY = this.getYForTime(endTime.hour, endTime.minute);
        const height = Math.abs(endY - startY);
        const y = Math.min(startY, endY);
        
        return {
            x: this.leftMargin + 5,
            y: y,
            width: this.slotWidth - 10,
            height: height
        };
    }
    
    getResizeHandle(mouseY, slotRect) {
        const handleHeight = this.resizeHandleHeight;
        
        // Check top handle
        if (mouseY >= slotRect.y && mouseY <= slotRect.y + handleHeight) {
            return 'top';
        }
        
        // Check bottom handle
        if (mouseY >= slotRect.y + slotRect.height - handleHeight && 
            mouseY <= slotRect.y + slotRect.height) {
            return 'bottom';
        }
        
        return null;
    }
    
    getTimeForY(y) {
    // Unică orientare (viitor sus -> trecut jos inversat față de start)
    const adjustedY = y - this.topPadding;
    const totalMinutes = this.totalHours * 60;
    const minutesFromStart = totalMinutes - (adjustedY / this.pixelsPerMinute);
        
        const hour = Math.floor(minutesFromStart / 60) + this.startHour;
        const minute = Math.floor(minutesFromStart % 60);
        
        // Validate time range
        if (hour < this.startHour || hour > this.endHour || minute < 0 || minute >= 60) {
            return null;
        }
        
        return { hour, minute };
    }
    
    // Method to start drag from old handlePointerDown logic
    startSlotDrag(clickedSlot, x, y) {
        const slotRect = this.getSlotRect(clickedSlot.slot);
        const resizeHandle = this.getResizeHandle(y, slotRect);
        
        if (resizeHandle) {
            // Start resizing
            this.isResizing = true;
            this.resizeHandle = resizeHandle;
            this.dragSlot = clickedSlot.slot;
            this.dragStartY = y;
        } else {
            // Start dragging
            this.isDragging = true;
            this.dragSlot = clickedSlot.slot;
            this.dragOffset.x = x - slotRect.x;
            this.dragOffset.y = y - slotRect.y;
        }
        
        this.redraw();
    }
    
    // Method to be called from popup to start move mode
    startMoveMode(slot) {
    __dbg('Starting unified move mode for slot:', slot.id);
        
        // Set up move mode state
        this.isMoveMode = true;
        this.isDragging = false; // Don't set dragging for ghost mode
        this.dragSlot = slot;
        this.ghostSlot = { ...slot }; // Create a copy for the ghost
        this.ghostPosition = { x: 0, y: 0 };
        
        // UNIFIED APPROACH: Always show button controls for all platforms
    __dbg('🎮 Using button controls for both mobile and desktop');
        this.showMobileMoveControls();
        
        // Ensure ghost slot starts with exact same time as original slot
        // This ensures perfect overlay initially
        this.ghostSlot.start_time = slot.temp_start_time || slot.start_time;
        this.ghostSlot.duration_minutes = slot.temp_duration || slot.duration_minutes;
        
    __dbg('👻 DEBUG: Ghost initialized with:', {
            start_time: this.ghostSlot.start_time,
            duration: this.ghostSlot.duration_minutes,
            original_start: slot.start_time,
            original_duration: slot.duration_minutes
        });
        
        this.redraw();
        
        // Show instruction to user
    __dbg('� Ghost move mode active. Move mouse to see preview, click to place.');
        
        // Add temporary event listener for ESC key to cancel move
        this.setupMoveCancelListener();
    }
    
    // Setup listener for canceling move with ESC key
    setupMoveCancelListener() {
        const cancelMoveHandler = (e) => {
            if (e.key === 'Escape') {
                __dbg('🚫 Move mode canceled');
                this.cancelMoveMode();
                document.removeEventListener('keydown', cancelMoveHandler);
            }
        };
        
        document.addEventListener('keydown', cancelMoveHandler);
    }
    
    // Cancel move mode
    cancelMoveMode() {
        this.isMoveMode = false;
        this.isDragging = false;
        this.dragSlot = null;
        this.ghostSlot = null;
        this.ghostPosition = { x: 0, y: 0 };
    this.pauseMovePreviewMap = null;
        this.canvas.style.cursor = 'default';
        this.hideMobileMoveControls(); // Clean up mobile controls if active
        this.redraw();
    }

    // Check if device is mobile
    isMobileDevice() {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || 
               window.innerWidth <= 768;
    __dbg('🔍 DEBUG: Mobile device check:', {
            userAgent: navigator.userAgent,
            windowWidth: window.innerWidth,
            isMobile: isMobile
        });
        return isMobile;
    }

    // Show mobile move controls with +/- buttons
    showMobileMoveControls() {
    __dbg('🔍 DEBUG: showMobileMoveControls() called');
        
        // Remove any existing controls first
        this.hideMobileMoveControls();
        
        // Create mobile controls container
        const mobileControls = document.createElement('div');
        mobileControls.id = 'mobile-move-controls';
        mobileControls.style.cssText = `
            position: fixed !important;
            right: 0px !important;
            top: 50% !important;
            transform: translateY(-50%) !important;
            background: transparent !important;
            padding: 0;
            z-index: 99999 !important;
            display: flex !important;
            flex-direction: column;
            align-items: flex-end;
            gap: 20px;
            width: auto !important;
            height: auto !important;
            max-height: 90vh !important;
            overflow: visible !important;
        `;

    __dbg('🔍 DEBUG: Mobile controls element created');

        // Arrow buttons container - large round buttons at screen edge
        const arrowContainer = document.createElement('div');
        arrowContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 15px;
            align-items: flex-end;
        `;

        // Action buttons container - smaller square buttons centered below arrows
        const actionContainer = document.createElement('div');
        actionContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 12px;
            align-items: flex-end;
            margin-top: 40px;
        `;

        // Move UP button (+5 minutes - spre sfârșit de zi care e sus) - LARGE ROUND
        const moveUpBtn = document.createElement('button');
        moveUpBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
        moveUpBtn.style.cssText = `
            width: 80px;
            height: 80px;
            border-radius: 50%;
            border: 2px solid white;
            background: #1d7f32;
            color: white;
            font-size: 24px;
            font-weight: bold;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            user-select: none;
            box-shadow: 0 4px 12px rgba(40, 167, 69, 0.3);
        `;

        // Move DOWN button (-5 minutes - spre început de zi care e jos) - LARGE ROUND
        const moveDownBtn = document.createElement('button');
        moveDownBtn.innerHTML = '<i class="fas fa-arrow-down"></i>';
        moveDownBtn.style.cssText = `
            width: 80px;
            height: 80px;
            border-radius: 50%;
            border: 2px solid white;
            background: #007bff;
            color: white;
            font-size: 24px;
            font-weight: bold;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            user-select: none;
            box-shadow: 0 4px 12px rgba(0, 123, 255, 0.3);
        `;

        // Save button (shows only when valid position) - SMALL SQUARE
        const saveBtn = document.createElement('button');
        saveBtn.innerHTML = '<i class="fas fa-check"></i>';
        saveBtn.style.cssText = `
            width: 40px;
            height: 40px;
            border-radius: 8px;
            border: 2px solid white;
            background: #1d7f32;
            color: white;
            font-size: 16px;
            font-weight: bold;
            cursor: pointer;
            transition: all 0.2s ease;
            display: none;
            align-items: center;
            justify-content: center;
            user-select: none;
            box-shadow: 0 4px 12px rgba(40, 167, 69, 0.3);
        `;

        // Cancel button - SMALL SQUARE
        const cancelBtn = document.createElement('button');
        cancelBtn.innerHTML = '<i class="fas fa-times"></i>';
        cancelBtn.style.cssText = `
            width: 40px;
            height: 40px;
            border-radius: 8px;
            border: 2px solid white;
            background: #dc3545;
            color: white;
            font-size: 16px;
            font-weight: bold;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            user-select: none;
            box-shadow: 0 4px 12px rgba(220, 53, 69, 0.3);
        `;

        // Assemble controls
        arrowContainer.appendChild(moveUpBtn);
        arrowContainer.appendChild(moveDownBtn);
        
        actionContainer.appendChild(saveBtn);
        actionContainer.appendChild(cancelBtn);
        
        mobileControls.appendChild(arrowContainer);
        mobileControls.appendChild(actionContainer);
        
    document.body.appendChild(mobileControls);
    // Store refs for enabling/disabling based on cap
    this._moveUpBtn = moveUpBtn;
    this._moveDownBtn = moveDownBtn;
    this._mobileSaveBtn = saveBtn;
    __dbg('🔍 DEBUG: Mobile controls added to DOM:', mobileControls);
    __dbg('🔍 DEBUG: Controls should be visible at right side of screen');
    __dbg('🔍 DEBUG: Container dimensions:', {
            width: mobileControls.offsetWidth,
            height: mobileControls.offsetHeight,
            left: mobileControls.offsetLeft,
            top: mobileControls.offsetTop
        });
    __dbg('🔍 DEBUG: Body dimensions:', {
            width: document.body.offsetWidth,
            height: document.body.offsetHeight
        });

        // Force visibility check
        setTimeout(() => {
            const rect = mobileControls.getBoundingClientRect();
            __dbg('🔍 DEBUG: Controls position after DOM update:', rect);
            __dbg('🔍 DEBUG: Viewport:', {
                width: window.innerWidth,
                height: window.innerHeight
            });
        }, 100);

        // Setup button functionality with repeat
        this.setupMobileButtonRepeat(moveUpBtn, +5, saveBtn);  // UP = +5min (spre sfârșit)
        this.setupMobileButtonRepeat(moveDownBtn, -5, saveBtn); // DOWN = -5min (spre început)

        // Cancel button
        cancelBtn.addEventListener('click', () => {
            this.cancelMoveMode();
        });

        // Save button
        saveBtn.addEventListener('click', () => {
            this.moveSlotToNewTime(this.ghostSlot.start_time);
            this.hideMobileMoveControls();
        });

        // Update initial status
        this.updateMobileStatus(saveBtn);
        this.redraw(); // Show initial ghost
    }

    // Setup button repeat functionality (like Windows keyboard)
    setupMobileButtonRepeat(button, minuteIncrement, saveBtn) {
        let isPressed = false;
        let repeatTimeout;
        let repeatInterval;
        
        const moveGhost = () => {
            __dbg('👻 DEBUG: moveGhost called - current ghost time:', this.ghostSlot.start_time);
            const currentTime = this.ghostSlot.start_time;
            const [hours, minutes] = currentTime.split(':').map(Number);
            let totalMinutes = hours * 60 + minutes + minuteIncrement;
            
            // Clamp to business hours
            const minMinutes = this.startHour * 60;
            const maxMinutes = this.endHour * 60 - parseInt(this.ghostSlot.duration_minutes || 30);
            totalMinutes = Math.max(minMinutes, Math.min(maxMinutes, totalMinutes));
            
            // Build new time - simplified without complex validation
            const newHours = Math.floor(totalMinutes / 60);
            const newMinutes = totalMinutes % 60;
            const newTime = `${newHours.toString().padStart(2, '0')}:${newMinutes.toString().padStart(2, '0')}`;
            
            __dbg('👻 DEBUG: Ghost time updated from', currentTime, 'to', newTime);
            this.ghostSlot.start_time = newTime;
            this.updateMobileStatus(saveBtn);
            this.redraw();
        };

        const startRepeat = () => {
            __dbg('🎮 DEBUG: Button pressed - minuteIncrement:', minuteIncrement);
            if (isPressed) return;
            isPressed = true;
            
            // Immediate action
            moveGhost();
            
            // Initial delay (like keyboard repeat delay)
            repeatTimeout = setTimeout(() => {
                if (isPressed) {
                    // Start continuous repeat (like keyboard repeat rate)
                    repeatInterval = setInterval(() => {
                        if (isPressed) {
                            moveGhost();
                        }
                    }, 150); // 150ms repeat rate
                }
            }, 500); // 500ms initial delay
        };

        const stopRepeat = () => {
            isPressed = false;
            clearTimeout(repeatTimeout);
            clearInterval(repeatInterval);
        };

        // Mouse events
        button.addEventListener('mousedown', startRepeat);
        button.addEventListener('mouseup', stopRepeat);
        button.addEventListener('mouseleave', stopRepeat);

        // Touch events for mobile
        button.addEventListener('touchstart', (e) => {
            e.preventDefault();
            startRepeat();
        }, { passive: false });
        button.addEventListener('touchend', (e) => {
            e.preventDefault();
            stopRepeat();
        }, { passive: false });
        button.addEventListener('touchcancel', stopRepeat, { passive: true });
    }

    // Update mobile status display - simplified
    updateMobileStatus(saveBtn) {
        const validation = this.validateGhostSlot(this.ghostSlot);
        if (validation.valid) {
            saveBtn.style.display = 'flex';
        } else {
            saveBtn.style.display = 'none';
        }
        
        // Simplified: Keep buttons enabled for basic functionality
        if (this._moveUpBtn) {
            this._moveUpBtn.disabled = false;
            this._moveUpBtn.style.opacity = '1';
            this._moveUpBtn.style.cursor = 'pointer';
        }
        if (this._moveDownBtn) {
            this._moveDownBtn.disabled = false;
            this._moveDownBtn.style.opacity = '1';
            this._moveDownBtn.style.cursor = 'pointer';
        }
    }

    // Hide mobile move controls
    hideMobileMoveControls() {
        const mobileControls = document.getElementById('mobile-move-controls');
        if (mobileControls) {
            mobileControls.remove();
        }
    // Clear refs
    this._moveUpBtn = null;
    this._moveDownBtn = null;
    this._mobileSaveBtn = null;
    }

    // Check if slot position is valid (no conflicts)
    isValidSlotPosition(testSlot) {
    __dbg('🔍 DEBUG: isValidSlotPosition called for slot:', {
            id: testSlot.id,
            start_time: testSlot.start_time,
            duration: testSlot.duration_minutes
        });
        
        // Parse times directly here to debug
        const timeStr = testSlot.start_time;
        const [hours, minutes] = timeStr.split(':').map(Number);
        const testStart = hours * 60 + minutes;
        
        const testDuration = parseInt(testSlot.duration_minutes || 30);
        const testEnd = testStart + testDuration;
        
    __dbg('🔍 DEBUG: Test slot timing:', {
            timeStr: timeStr,
            hours: hours,
            minutes: minutes,
            start: testStart,
            duration: testDuration,
            end: testEnd
        });
        
        // Check against all existing slots (except the one being moved)
    __dbg('🔍 DEBUG: Checking against', this.slots.length, 'existing slots');
        
        for (const slot of this.slots) {
            __dbg('🔍 DEBUG: Comparing with slot:', {
                id: slot.id,
                start_time: slot.start_time,
                duration: slot.duration_minutes,
                isBeingMoved: slot.id === testSlot.id
            });
            
            if (slot.id === testSlot.id) {
                __dbg('🔍 DEBUG: Skipping slot being moved');
                continue; // Skip the slot being moved
            }
            
            // Parse existing slot time directly
            const existingTimeStr = slot.start_time;
            const [existingHours, existingMinutes] = existingTimeStr.split(':').map(Number);
            const slotStart = existingHours * 60 + existingMinutes;
            const slotDuration = parseInt(slot.duration_minutes || 30);
            const slotEnd = slotStart + slotDuration;
            
            __dbg('🔍 DEBUG: Slot timing comparison:', {
                existing: { start: slotStart, end: slotEnd, timeStr: existingTimeStr },
                test: { start: testStart, end: testEnd, timeStr: timeStr },
                overlap: (testStart < slotEnd) && (testEnd > slotStart)
            });
            
            // Check for overlap
            if ((testStart < slotEnd) && (testEnd > slotStart)) {
                __dbg('❌ DEBUG: Conflict found with slot', slot.id);
                return false; // Conflict found
            }
        }
        
    __dbg('✅ DEBUG: No conflicts found - position is valid');
        return true; // No conflicts
    }

    // Parse time string to minutes from start of day
    parseTime(timeString) {
    __dbg('🔍 DEBUG: parseTime called with:', timeString);
        const [hours, minutes] = timeString.split(':').map(Number);
        const result = hours * 60 + minutes;
    __dbg('🔍 DEBUG: parseTime result:', { hours, minutes, result });
        return result;
    }

    // Move slot to new time
    async moveSlotToNewTime(newStartTime) {
    __dbg('🔍 DEBUG: moveSlotToNewTime called with:', newStartTime);
    __dbg('🔍 DEBUG: dragSlot:', this.dragSlot);
        if (!this.dragSlot) { console.error('❌ No dragSlot available for moving'); return; }
        // Build a temp test slot for validation
        const testSlot = { ...this.dragSlot, start_time: newStartTime };
        const validation = this.validateGhostSlot(testSlot);
        if (!validation.valid) {
            console.warn('❌ Move blocked by validation:', validation);
            alert('Nu poti muta aici: ' + validation.reasonCode);
            return;
        }
        try {
            const performMoveAndRefresh = async () => {
                __dbg(`📤 Moving slot ${this.dragSlot.id} to ${newStartTime}`);
                __dbg(`📋 Original slot data:`, { id: this.dragSlot.id, originalTime: this.dragSlot.start_time, newTime: newStartTime, duration: this.dragSlot.duration_minutes });
                
                let result;
                
                // Standard move logic for all slot types
                const gravityOn = (window.settingsManager && typeof window.settingsManager.isGravityEnabled === 'function')
                    ? !!window.settingsManager.isGravityEnabled()
                    : !!(CONFIG.TIMELINE && CONFIG.TIMELINE.GRAVITY_ENABLED);
                
                if (gravityOn) {
                    // Gravity ON: Use unified move
                    __dbg('⚙️ Gravity ON -> unified move');
                    result = await api.moveSlotUnified(this.dragSlot.id, newStartTime);
                } else {
                    // Gravity OFF: Use legacy move
                    __dbg('⚙️ Gravity OFF -> legacy move');
                    result = await api.moveSlotLegacy(this.dragSlot.id, newStartTime);
                }
                
                __dbg('✅ Slot moved successfully:', result);
                __dbg('🔍 Full server response structure:', JSON.stringify(result, null, 2));
                __dbg('🔍 Response data field:', result.data);
                __dbg('🔍 Updated slot in response:', result.data ? result.data.slot : 'No slot in response');
                
                // Mark local change to prevent toast on this tab
                if (window.PollingManager && typeof window.PollingManager.markLocalChange === 'function') {
                    window.PollingManager.markLocalChange();
                }
                
                this.isMoveMode = false; this.isDragging = false; this.dragSlot = null; this.ghostSlot = null; this.ghostPosition = { x: 0, y: 0 }; this.canvas.style.cursor = 'default';
                this.pauseMovePreviewMap = null;
                this.hideMobileMoveControls();
                __dbg('⏱️ Waiting 500ms before reload to ensure server processing...');
                await new Promise(resolve => setTimeout(resolve, 500));
                __dbg('🔄 Reloading slots after move with cache-busting...');
                await this.loadSlots(true, false); // Nu arăta loading indicator - deja avem din moveSlotToNewTime
                __dbg('✅ Slots reloaded and redrawn after move');
                __dbg('🎨 Forcing additional redraw for immediate visual update...');
                this.redraw();
                __dbg('✅ Additional redraw completed');
            };

            if (window.appLoader && typeof window.appLoader.wrap === 'function') {
                await window.appLoader.wrap(performMoveAndRefresh, 'Mutăm slotul…');
            } else {
                // Fallback overlay if appLoader is not available
                if (window.app && typeof window.app.showLoading === 'function') {
                    window.app.showLoading('Mutăm slotul…');
                }
                await performMoveAndRefresh();
            }
        } catch (error) {
            console.error('❌ Error moving slot:', error);
            console.error('❌ Error details:', { name: error.name, message: error.message, stack: error.stack });
            alert('Error moving slot: ' + (error.message || 'Unknown error'));
            this.cancelMoveMode();
        } finally {
            // If we used the fallback overlay, hide it; appLoader.wrap handles its own lifecycle
            if (!(window.appLoader && typeof window.appLoader.wrap === 'function')) {
                if (window.app && typeof window.app.hideLoading === 'function') {
                    window.app.hideLoading();
                }
            }
        }
    }

    // Helper: build neighbor-by-neighbor push plan for PAUSE on Gravity OFF when moving JOS
    buildPauseMovePlanOFF(dragSlot, newStartTime) {
        try {
            if (!dragSlot || dragSlot.slot_type !== 'PAUSE') return { error: true, reason: 'NOT_PAUSE' };
            const parseHM = (t)=>{ const [h,m]=t.split(':').map(Number); return h*60+m; };
            const toHHMM = (min)=>{ const h=Math.floor(min/60); const m=min%60; return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`; };
            const origStart = parseHM(dragSlot.start_time);
            const newStart = parseHM(newStartTime);
            const dur = parseInt(dragSlot.duration_minutes||0,10)||0;
            if (newStart >= origStart) return { error: true, reason: 'NOT_DOWNWARD' };

            // Timeline snapshot
            const items = (this.slots||[]).filter(s=>s&&s.start_time).map(s=>({
                id: s.id,
                start: parseHM(s.start_time),
                dur: parseInt(s.duration_minutes||0,10)||0,
                type: s.slot_type,
                canMove: (s.can_move!==false)
            }));
            const dayStart = this.startHour*60, dayEnd = this.endHour*60;
            const todayStr = (typeof window.getLocalTodayYMD==='function')? window.getLocalTodayYMD(): (new Date().toLocaleDateString('en-CA'));
            const currentDate = (window.settingsManager && window.settingsManager.getCurrentDate)? window.settingsManager.getCurrentDate(): this.currentDate || todayStr;
            const now = new Date(); const nowMin = now.getHours()*60+now.getMinutes(); const TN = Math.ceil(nowMin/5)*5;
            const isToday = currentDate===todayStr;

            const pauseIdx = items.findIndex(x=>x.id===dragSlot.id);
            if (pauseIdx<0) return { error:true, reason:'PAUSE_NOT_FOUND' };
            items[pauseIdx].start = newStart;
            items[pauseIdx].dur = dur;

            // We'll push downward (earlier) only the slots that overlap below the PAUSE new position
            // Process potentially affected items by descending start time (closest below first)
            items.sort((a,b)=>a.start-b.start);
            const p = items.find(x=>x.id===dragSlot.id);
            const opsMap = new Map();

            for (let i=items.length-1;i>=0;i--){
                const s = items[i]; if (s.id===p.id) continue;
                const sEnd = s.start + s.dur; const pEnd = p.start + p.dur;
                const overlap = (p.start < sEnd) && (pEnd > s.start);
                if (!overlap) continue;
                // Barrier check
                const isBarrier = (s.type==='PAUSE') || (s.type==='FIXED') || (s.canMove===false);
                if (isBarrier) return { error:true, reason:'BARRIER' };
                // push this slot earlier exactly so that p.start == s.end (touching)
                const needed = sEnd - p.start;
                const newSStart = s.start - needed;
                if (newSStart < dayStart) return { error:true, reason:'OUTSIDE_HOURS' };
                if (isToday && newSStart < TN) return { error:true, reason:'BEFORE_TN' };
                s.start = newSStart; // apply in model for cascading to previous
                opsMap.set(s.id, toHHMM(newSStart));
            }

            // Finally, add move for PAUSE itself
            opsMap.set(dragSlot.id, toHHMM(newStart));

            // Build operations list (ensure PAUSE first to set anchor, though order shouldn't matter due to non-overlap after plan)
            const ops = [];
            ops.push({ type:'move', id: dragSlot.id, new_start_time: opsMap.get(dragSlot.id) });
            for (const [id,time] of opsMap.entries()){
                if (id===dragSlot.id) continue;
                ops.push({ type:'move', id, new_start_time: time });
            }
            return ops;
        } catch(e){
            console.warn('buildPauseMovePlanOFF error', e);
            return { error:true, reason:'EXCEPTION' };
        }
    }
    
    startCurrentTimeUpdate() {
        // Update current time line every minute (visual update only)
        setInterval(() => {
            this.redraw();
        }, 60000);
        
        // Auto-refresh is now handled by PollingManager - no longer needed here
        // setInterval(() => {
        //     __dbg('🔄 Auto-refreshing timeline slots...');
        //     this.loadSlots();
        // }, 180000); // Disabled - PollingManager handles this
        
        console.log('✅ Canvas timeline auto-refresh delegated to PollingManager');
        
        // Initial draw
        this.redraw();
    }
    
    scrollToCurrentTime() {
        // Only scroll to current time if viewing TODAY's timeline
        const today = (typeof window.getLocalTodayYMD === 'function') 
            ? window.getLocalTodayYMD() 
            : new Date().toISOString().split('T')[0];
        
        const currentTimelineDate = window.settingsManager?.getCurrentDate?.() || this.currentDate || today;
        
        if (currentTimelineDate !== today) {
            __dbg(`📍 Not scrolling - viewing ${currentTimelineDate}, not today (${today})`);
            return; // Don't scroll if not viewing today
        }
        
        // Get current time Y position
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const currentTimeY = this.getYForTime(currentHour, currentMinute);
        
        // Find the scrollable container
        const scrollContainer = document.getElementById('timeline-scroll-container');
        if (!scrollContainer) return;
        
        // Calculate scroll position to put current time near bottom but above buttons
        const containerHeight = scrollContainer.clientHeight;
        const desiredOffsetFromBottom = 150; // Space for buttons at bottom
        const targetScrollTop = currentTimeY - containerHeight + desiredOffsetFromBottom;
        
        // Smooth scroll to the calculated position
        scrollContainer.scrollTo({
            top: Math.max(0, targetScrollTop),
            behavior: 'smooth'
        });
        
    __dbg(`📍 Auto-scrolled to current time: ${currentHour}:${currentMinute.toString().padStart(2, '0')}`);
    }
    
    async changeDate(newDate) {
        console.log(`📅 [changeDate] Changing timeline date to: ${newDate}`);
        this.currentDate = newDate;
        
        // Save date to settings
        if (window.settingsManager && window.settingsManager.setCurrentDate) {
            window.settingsManager.setCurrentDate(newDate);
            console.log(`📅 [changeDate] Date saved to settings: ${newDate}`);
        }

        // Immediately reflect Today button visibility on date change
        if (typeof window.updateTodayButtonVisibility === 'function') {
            window.updateTodayButtonVisibility();
        }
        
        // Update gravity button state based on new date (hide for past, change style for future)
        if (typeof window.updateGravityButtonState === 'function') {
            window.updateGravityButtonState();
        }
        
        // Load slots for the new date - this already redraws the timeline
        console.log(`📅 [changeDate] Loading slots for date: ${newDate}`);
        await this.loadSlots();
        console.log(`📅 [changeDate] Slots loaded and timeline redrawn for: ${newDate}`);
        
        // Update header using the new system
        if (typeof updateTimelineHeader === 'function') {
            updateTimelineHeader();
        }
        // Ensure visibility stays correct after async work
        if (typeof window.updateTodayButtonVisibility === 'function') {
            window.updateTodayButtonVisibility();
        }
        // Ensure gravity button state is correct after async work
        if (typeof window.updateGravityButtonState === 'function') {
            window.updateGravityButtonState();
        }
    }
    
    updateStats() {
        const totalSlotsDisplay = document.getElementById('total-slots');
        if (totalSlotsDisplay && Array.isArray(this.slots)) {
            // Count only non-pause slots (actual tickets)
            const actualTickets = this.slots.filter(slot => slot.slot_type !== 'PAUSE').length;
            totalSlotsDisplay.textContent = `${actualTickets} tichete`;
        }
    }
    
    // Utility methods
    parseTime(timeString) {
        const [hour, minute] = timeString.split(':').map(Number);
        return { hour, minute };
    }
    
    calculateEndTime(startTimeString, durationMinutes) {
        const startTime = this.parseTime(startTimeString);
        const totalMinutes = startTime.hour * 60 + startTime.minute + durationMinutes;
        const endHour = Math.floor(totalMinutes / 60);
        const endMinute = totalMinutes % 60;
        return `${endHour.toString().padStart(2, '0')}:${endMinute.toString().padStart(2, '0')}`;
    }
    
    showError(message) {
        console.error('Canvas Timeline Error:', message);
        // Could add toast notification here
    }
}

// Initialize canvas timeline when DOM is ready  
let canvasTimeline;
let domContentLoadedCount = 0; // Counter to track how many times this fires

document.addEventListener('DOMContentLoaded', () => {
    domContentLoadedCount++;
    console.log(`🔍 DOMContentLoaded event fired #${domContentLoadedCount} for timeline-canvas.js`);
    
    // Wait a bit more for API to be fully initialized
    setTimeout(() => {
        console.log(`🔍 setTimeout executed #${domContentLoadedCount} in DOMContentLoaded`);
        
        // Check if timeline is disabled by config auth manager
        if (window.TIMELINE_DISABLED) {
            console.log('🚫 Timeline initialization disabled by config auth manager');
            return;
        }
        
        // Only create if not already exists to prevent multiple instances during settings save
        if (!window.canvasTimelineManager) {
            console.log(`Creating CanvasTimelineManager instance #${domContentLoadedCount}`);
            // Replace the regular timeline with canvas version
            canvasTimeline = new CanvasTimelineManager();
            
            // Make it available globally for app.js compatibility
            window.timeline = canvasTimeline;
            window.canvasTimelineManager = canvasTimeline; // Alias for compatibility
        } else {
            console.log('CanvasTimelineManager already exists - skipping recreation');
        }
        
        // TEST FUNCTION - Make available globally for debugging
        window.testMobileButtons = function() {
            __dbg('🔍 DEBUG: Testing mobile buttons from console...');
            if (canvasTimeline && typeof canvasTimeline.testShowMobileControls === 'function') {
                canvasTimeline.testShowMobileControls();
            } else {
                console.error('❌ Timeline not available or method missing');
            }
        };
        
        if (CONFIG.DEBUG.ENABLED) {
            __dbg('Canvas Timeline Manager initialized');
            __dbg('🔍 DEBUG: Use window.testMobileButtons() to test mobile controls');
        }
    }, 300);
});
