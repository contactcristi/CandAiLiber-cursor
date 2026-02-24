// code-sequence-manager.js
// Gestionare index secvential per provider + zi pentru sloturi.
// Stocheaza ultimul index in localStorage si scaneaza API-ul pentru a determina max existent.

class CodeSequenceManager {
    constructor(storageKey = 'slotCodeSeq') {
        this.storageKey = storageKey;
        this.cache = this._load();
    }

    _load() {
        try {
            const raw = localStorage.getItem(this.storageKey);
            if (!raw) return {};
            return JSON.parse(raw) || {};
        } catch (e) {
            console.warn('⚠️ Cannot parse slotCodeSeq from localStorage', e);
            return {};
        }
    }

    _save() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.cache));
        } catch (e) {
            console.warn('⚠️ Cannot save slotCodeSeq to localStorage', e);
        }
    }

    _getProviderMap(providerId) {
        if (!this.cache[providerId]) this.cache[providerId] = {};
        return this.cache[providerId];
    }

    async getNextIndex(providerId, dateISO, fetchSlotsFn) {
        const provMap = this._getProviderMap(providerId);
        let hadCache = Object.prototype.hasOwnProperty.call(provMap, dateISO);
        let lastIndex = hadCache ? provMap[dateISO] : -1;
    console.log('[SEQ:getNextIndex] START', { providerId, dateISO, hadCache, cachedValue: provMap[dateISO] });

        if (!hadCache) {
            try {
                const slots = await fetchSlotsFn(dateISO);
                let maxFound = -1;
                if (Array.isArray(slots)) {
                    for (const s of slots) {
                        if (Array.isArray(s.metadata)) {
                            for (const m of s.metadata) {
                                if (m && m.k === 'code_index') {
                                    const num = parseInt(m.v, 10);
                                    if (!isNaN(num) && num > maxFound) maxFound = num;
                                } else if (m && m.k === 'code_full') {
                                    const parts = (m.v || '').split('.');
                                    const tail = parts[parts.length - 1];
                                    const num = parseInt(tail, 10);
                                    if (!isNaN(num) && num > maxFound) maxFound = num;
                                }
                            }
                        }
                    }
                }
                lastIndex = maxFound;
        console.log('[SEQ:getNextIndex] scan result', { maxFound });
            } catch (e) {
                console.warn('⚠️ Failed to scan existing slots for code_index, fallback to cache -1', e);
            }
        }

        const next = lastIndex + 1;
        provMap[dateISO] = next;
        this._save();
    console.log('[SEQ:getNextIndex] END', { providerId, dateISO, lastIndexBeforeIncrement: lastIndex, assignedNext: next });
        return next;
    }

    updateIndex(providerId, dateISO, newIndex) {
        const provMap = this._getProviderMap(providerId);
        if (!Number.isInteger(newIndex)) return;
        if (!provMap[dateISO] || newIndex > provMap[dateISO]) {
            provMap[dateISO] = newIndex;
            this._save();
        }
    }

    revertIndex(providerId, dateISO, previousValue) {
        const provMap = this._getProviderMap(providerId);
        if (previousValue === undefined || previousValue === null || previousValue === -1) {
            // Remove the key entirely (initial state)
            delete provMap[dateISO];
        } else {
            provMap[dateISO] = previousValue;
        }
        this._save();
        console.log('[SEQ:revert] Reverted sequence index', { providerId, dateISO, restored: previousValue });
    }
}

window.codeSequenceManager = new CodeSequenceManager();
