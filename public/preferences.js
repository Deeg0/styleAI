// Preferences Management System
(function() {
    'use strict';

    const PREF_KEYS = {
        ANALYSIS: 'styleai-analysis-preferences',
        PRIVACY: 'styleai-privacy-preferences',
        DISPLAY: 'styleai-display-preferences',
        LANGUAGE: 'styleai-language-preferences',
        ADVANCED: 'styleai-advanced-preferences'
    };

    // Default preferences
    const DEFAULT_PREFS = {
        analysis: {
            scoringStrictness: 'balanced',
            focusAreas: ['fit', 'style', 'trends'],
            recommendationsCount: 3
        },
        privacy: {
            autoDeleteImages: false,
            dataUsage: 'standard'
        },
        display: {
            sections: {
                styleScore: true,
                clothingItems: true,
                recommendations: true,
                colorMatch: true
            }
        },
        language: {
            language: 'en',
            dateFormat: 'MM/DD/YYYY'
        },
        advanced: {
            debugMode: false
        }
    };

    // Load preferences from localStorage
    function loadPreferences(key) {
        try {
            const stored = localStorage.getItem(key);
            return stored ? JSON.parse(stored) : null;
        } catch (e) {
            console.error('Error loading preferences:', e);
            return null;
        }
    }

    // Save preferences to localStorage
    function savePreferences(key, preferences) {
        try {
            localStorage.setItem(key, JSON.stringify(preferences));
            return true;
        } catch (e) {
            console.error('Error saving preferences:', e);
            return false;
        }
    }

    // Get preference value with default fallback
    function getPreference(category, key, defaultValue = null) {
        const prefs = loadPreferences(PREF_KEYS[category.toUpperCase()]);
        if (prefs && prefs[key] !== undefined) {
            return prefs[key];
        }
        return defaultValue !== null ? defaultValue : (DEFAULT_PREFS[category]?.[key]);
    }

    // Set preference value
    function setPreference(category, key, value) {
        const prefKey = PREF_KEYS[category.toUpperCase()];
        let prefs = loadPreferences(prefKey) || DEFAULT_PREFS[category] || {};
        prefs[key] = value;
        savePreferences(prefKey, prefs);
    }

    // Initialize settings pages
    function initSettingsPage() {
        const path = window.location.pathname;

        if (path.includes('settings-analysis')) {
            initAnalysisPreferences();
        } else if (path.includes('settings-privacy')) {
            initPrivacyPreferences();
        } else if (path.includes('settings-display')) {
            initDisplayPreferences();
        } else if (path.includes('settings-language')) {
            initLanguagePreferences();
        } else if (path.includes('settings-advanced')) {
            initAdvancedPreferences();
        }
    }

    // Initialize Analysis Preferences page
    function initAnalysisPreferences() {
        // Load and set scoring strictness
        const strictness = getPreference('analysis', 'scoringStrictness', 'balanced');
        const strictnessRadio = document.querySelector(`input[name="scoringStrictness"][value="${strictness}"]`);
        if (strictnessRadio) strictnessRadio.checked = true;

        // Load and set focus areas
        const focusAreas = getPreference('analysis', 'focusAreas', ['fit', 'style', 'trends']);
        focusAreas.forEach(area => {
            const checkbox = document.getElementById(`focus${area.charAt(0).toUpperCase() + area.slice(1)}`);
            if (checkbox) checkbox.checked = true;
        });

        // Load and set recommendations count
        const recCount = getPreference('analysis', 'recommendationsCount', 3);
        const recInput = document.getElementById('recommendationsCount');
        if (recInput) recInput.value = recCount;

        // Save on change
        document.querySelectorAll('input[name="scoringStrictness"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                setPreference('analysis', 'scoringStrictness', e.target.value);
            });
        });

        document.querySelectorAll('input[name="focusAreas"]').forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                const selected = Array.from(document.querySelectorAll('input[name="focusAreas"]:checked'))
                    .map(cb => cb.value);
                setPreference('analysis', 'focusAreas', selected);
            });
        });

        const recInputEl = document.getElementById('recommendationsCount');
        if (recInputEl) {
            recInputEl.addEventListener('change', (e) => {
                const value = Math.max(3, Math.min(10, parseInt(e.target.value) || 3));
                setPreference('analysis', 'recommendationsCount', value);
                e.target.value = value;
            });
        }
    }

    // Initialize Privacy Preferences page
    function initPrivacyPreferences() {
        // Load and set auto-delete images
        const autoDelete = getPreference('privacy', 'autoDeleteImages', false);
        const autoDeleteToggle = document.getElementById('autoDeleteImages');
        if (autoDeleteToggle) autoDeleteToggle.checked = autoDelete;

        // Load and set data usage
        const dataUsage = getPreference('privacy', 'dataUsage', 'standard');
        const dataUsageRadio = document.querySelector(`input[name="dataUsage"][value="${dataUsage}"]`);
        if (dataUsageRadio) dataUsageRadio.checked = true;

        // Clear history button
        const clearHistoryBtn = document.getElementById('clearHistoryBtn');
        if (clearHistoryBtn) {
            clearHistoryBtn.addEventListener('click', () => {
                if (confirm('Are you sure you want to clear all analysis history? This cannot be undone.')) {
                    // Clear analysis history from localStorage
                    const keys = Object.keys(localStorage);
                    keys.forEach(key => {
                        if (key.startsWith('styleai-analysis-') || key.startsWith('styleai-history-')) {
                            localStorage.removeItem(key);
                        }
                    });
                    alert('Analysis history cleared successfully.');
                }
            });
        }

        // Save on change
        if (autoDeleteToggle) {
            autoDeleteToggle.addEventListener('change', (e) => {
                setPreference('privacy', 'autoDeleteImages', e.target.checked);
            });
        }

        document.querySelectorAll('input[name="dataUsage"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                setPreference('privacy', 'dataUsage', e.target.value);
            });
        });
    }

    // Initialize Display Preferences page
    function initDisplayPreferences() {
        // Load and set display sections
        const sections = getPreference('display', 'sections', {
            styleScore: true,
            clothingItems: true,
            recommendations: true,
            colorMatch: true
        });
        Object.keys(sections).forEach(section => {
            const checkbox = document.getElementById(`display${section.charAt(0).toUpperCase() + section.slice(1)}`);
            if (checkbox) checkbox.checked = sections[section];
        });

        // Load and set theme toggle state
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            const savedTheme = localStorage.getItem('styleai-theme');
            const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
            const isLight = savedTheme === 'light' || (!savedTheme && prefersLight);
            themeToggle.checked = isLight;
        }

        // Save on change
        document.querySelectorAll('input[name="displaySections"]').forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                const sections = {
                    styleScore: document.getElementById('displayStyleScore')?.checked || false,
                    clothingItems: document.getElementById('displayClothingItems')?.checked || false,
                    recommendations: document.getElementById('displayRecommendations')?.checked || false,
                    colorMatch: document.getElementById('displayColorMatch')?.checked || false
                };
                setPreference('display', 'sections', sections);
            });
        });
    }

    // Initialize Language Preferences page
    function initLanguagePreferences() {
        // Load and set language
        const language = getPreference('language', 'language', 'en');
        const languageSelect = document.getElementById('languageSelect');
        if (languageSelect) languageSelect.value = language;

        // Load and set date format
        const dateFormat = getPreference('language', 'dateFormat', 'MM/DD/YYYY');
        const dateFormatRadio = document.querySelector(`input[name="dateFormat"][value="${dateFormat}"]`);
        if (dateFormatRadio) dateFormatRadio.checked = true;

        // Save on change
        if (languageSelect) {
            languageSelect.addEventListener('change', (e) => {
                setPreference('language', 'language', e.target.value);
            });
        }

        document.querySelectorAll('input[name="dateFormat"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                setPreference('language', 'dateFormat', e.target.value);
            });
        });
    }

    // Initialize Advanced Preferences page
    function initAdvancedPreferences() {
        // Load and set debug mode
        const debugMode = getPreference('advanced', 'debugMode', false);
        const debugToggle = document.getElementById('debugMode');
        if (debugToggle) debugToggle.checked = debugMode;

        // Check API status
        checkAPIStatus();

        // Reset preferences button
        const resetBtn = document.getElementById('resetPreferencesBtn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (confirm('Are you sure you want to reset ALL preferences to default values? This cannot be undone.')) {
                    Object.keys(PREF_KEYS).forEach(key => {
                        localStorage.removeItem(PREF_KEYS[key]);
                    });
                    // Also reset theme
                    localStorage.removeItem('styleai-theme');
                    alert('All preferences have been reset. The page will reload.');
                    window.location.reload();
                }
            });
        }

        // Save on change
        if (debugToggle) {
            debugToggle.addEventListener('change', (e) => {
                setPreference('advanced', 'debugMode', e.target.checked);
            });
        }
    }

    // Check API status
    async function checkAPIStatus() {
        const statusEl = document.getElementById('apiStatus');
        if (!statusEl) return;

        try {
            const response = await fetch('/api/test-key');
            const data = await response.json();
            if (data.success) {
                statusEl.textContent = 'Connected';
                statusEl.className = 'status-indicator';
            } else {
                statusEl.textContent = 'Error';
                statusEl.className = 'status-indicator error';
            }
        } catch (error) {
            statusEl.textContent = 'Offline';
            statusEl.className = 'status-indicator warning';
        }
    }

    // Get all preferences for API requests
    function getAllPreferences() {
        return {
            analysis: loadPreferences(PREF_KEYS.ANALYSIS) || DEFAULT_PREFS.analysis,
            display: loadPreferences(PREF_KEYS.DISPLAY) || DEFAULT_PREFS.display,
            advanced: loadPreferences(PREF_KEYS.ADVANCED) || DEFAULT_PREFS.advanced
        };
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSettingsPage);
    } else {
        initSettingsPage();
    }

    // Export functions for use in other scripts
    window.StyleAIPreferences = {
        getPreference,
        setPreference,
        getAllPreferences,
        loadPreferences,
        savePreferences
    };
})();

