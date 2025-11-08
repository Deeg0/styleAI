// Theme Management
(function() {
    'use strict';

    const THEME_KEY = 'styleai-theme';
    const LIGHT_THEME_CLASS = 'light-theme';

    // Initialize theme on page load
    function initTheme() {
        const savedTheme = localStorage.getItem(THEME_KEY);
        const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
        
        // Default to saved theme, or system preference, or dark
        const isLight = savedTheme === 'light' || (!savedTheme && prefersLight);
        
        applyTheme(isLight);
        
        // Set toggle state if it exists
        const toggle = document.getElementById('themeToggle');
        if (toggle) {
            toggle.checked = isLight;
        }
    }

    // Apply theme to document
    function applyTheme(isLight) {
        const html = document.documentElement;
        const body = document.body;
        
        if (isLight) {
            html.classList.add(LIGHT_THEME_CLASS);
            body.classList.add(LIGHT_THEME_CLASS);
        } else {
            html.classList.remove(LIGHT_THEME_CLASS);
            body.classList.remove(LIGHT_THEME_CLASS);
        }
        
        // Save preference
        localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark');
    }

    // Handle theme toggle
    function setupThemeToggle() {
        const toggle = document.getElementById('themeToggle');
        if (toggle) {
            toggle.addEventListener('change', function(e) {
                applyTheme(e.target.checked);
            });
        }
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            initTheme();
            setupThemeToggle();
        });
    } else {
        initTheme();
        setupThemeToggle();
    }
})();

