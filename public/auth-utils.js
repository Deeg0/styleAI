// Authentication utilities for managing user sessions
(function() {
    'use strict';

    // Get auth token from storage
    function getAuthToken() {
        return localStorage.getItem('authToken') || sessionStorage.getItem('authToken');
    }

    // Store auth token
    function setAuthToken(token, rememberMe = false) {
        if (rememberMe) {
            localStorage.setItem('authToken', token);
        } else {
            sessionStorage.setItem('authToken', token);
        }
    }

    // Remove auth token
    function removeAuthToken() {
        localStorage.removeItem('authToken');
        sessionStorage.removeItem('authToken');
    }

    // Get current user info
    async function getCurrentUser() {
        const token = getAuthToken();
        if (!token) {
            return null;
        }

        try {
            const response = await fetch('/api/auth/me', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                // Token invalid, remove it
                removeAuthToken();
                return null;
            }

            const data = await response.json();
            return data.user || null;
        } catch (error) {
            console.error('Error fetching user:', error);
            return null;
        }
    }

    // Check if user is authenticated
    async function isAuthenticated() {
        const token = getAuthToken();
        if (!token) {
            return false;
        }

        const user = await getCurrentUser();
        return user !== null;
    }

    // Custom confirmation dialog
    function showConfirmDialog(message, title = 'Confirm') {
        return new Promise((resolve) => {
            // Create overlay
            const overlay = document.createElement('div');
            overlay.className = 'confirm-dialog-overlay';
            
            // Create dialog
            const dialog = document.createElement('div');
            dialog.className = 'confirm-dialog';
            
            dialog.innerHTML = `
                <h3>${title}</h3>
                <p>${message}</p>
                <div class="confirm-dialog-buttons">
                    <button class="confirm-dialog-btn confirm-dialog-btn-cancel">Cancel</button>
                    <button class="confirm-dialog-btn confirm-dialog-btn-confirm">Confirm</button>
                </div>
            `;
            
            overlay.appendChild(dialog);
            document.body.appendChild(overlay);
            
            // Get buttons
            const cancelBtn = dialog.querySelector('.confirm-dialog-btn-cancel');
            const confirmBtn = dialog.querySelector('.confirm-dialog-btn-confirm');
            
            // Handle cancel
            const handleCancel = () => {
                overlay.remove();
                resolve(false);
            };
            
            // Handle confirm
            const handleConfirm = () => {
                overlay.remove();
                resolve(true);
            };
            
            // Add event listeners
            cancelBtn.addEventListener('click', handleCancel);
            confirmBtn.addEventListener('click', handleConfirm);
            
            // Close on overlay click (outside dialog)
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    handleCancel();
                }
            });
            
            // Close on Escape key
            const handleEscape = (e) => {
                if (e.key === 'Escape') {
                    handleCancel();
                    document.removeEventListener('keydown', handleEscape);
                }
            };
            document.addEventListener('keydown', handleEscape);
        });
    }

    // Logout user
    async function logout() {
        // Show custom confirmation dialog
        const confirmed = await showConfirmDialog('Are you sure you want to logout?', 'Logout');
        if (!confirmed) {
            return; // User cancelled, don't logout
        }

        try {
            const token = getAuthToken();
            if (token) {
                await fetch('/api/auth/logout', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });
            }
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            removeAuthToken();
            window.location.href = '/index.html';
        }
    }

    // Immediately hide login/signup buttons if token exists
    function hideAuthButtonsImmediately() {
        const token = getAuthToken();
        if (token) {
            // Try to hide buttons if they exist
            const loginBtn = document.querySelector('.login-header-btn');
            const signupBtn = document.querySelector('.signup-header-btn');
            if (loginBtn) loginBtn.style.display = 'none';
            if (signupBtn) signupBtn.style.display = 'none';
            
            // Also hide the entire auth-buttons container if it only contains login/signup buttons
            const authButtons = document.querySelector('.auth-buttons');
            if (authButtons && authButtons.querySelector('.login-header-btn, .signup-header-btn')) {
                // Buttons exist, they'll be replaced by updateAuthUI
            }
        }
    }

    // Update UI based on auth state
    async function updateAuthUI() {
        // Immediately hide buttons if we have a token
        hideAuthButtonsImmediately();
        
        const user = await getCurrentUser();
        const authButtons = document.querySelector('.auth-buttons');
        
        if (!authButtons) {
            return; // No auth buttons on this page
        }

        if (user && user.id) {
            // User is logged in - completely remove login/signup buttons, show user info
            authButtons.innerHTML = `
                <div class="user-info" style="display: flex; align-items: center; gap: 12px;">
                    <a href="/settings-account.html" class="user-avatar-link" style="text-decoration: none; cursor: pointer;" title="My Account">
                        <div class="user-avatar" style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%); display: flex; align-items: center; justify-content: center; color: var(--primary-foreground); font-weight: 600; font-size: 0.9em; transition: all 0.3s ease;">
                            ${user.username.charAt(0).toUpperCase()}
                        </div>
                    </a>
                    <span class="user-name" style="color: var(--foreground); font-weight: 500;">${user.username}</span>
                    <button class="logout-btn" onclick="authUtils.logout()" title="Logout" style="display: flex; align-items: center; gap: 6px; padding: 6px 12px; background: transparent; border: 1px solid var(--border); border-radius: var(--radius); color: var(--muted-foreground); cursor: pointer; transition: all 0.3s ease; font-size: 0.85em; font-family: inherit;">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                            <polyline points="16 17 21 12 16 7"></polyline>
                            <line x1="21" y1="12" x2="9" y2="12"></line>
                        </svg>
                        Logout
                    </button>
                </div>
            `;
        } else {
            // User is not logged in - show login/signup buttons
            const currentPath = window.location.pathname;
            const isLoginPage = currentPath.includes('login.html');
            const isSignupPage = currentPath.includes('signup.html');
            
            authButtons.innerHTML = `
                <a href="/login.html" class="login-header-btn ${isLoginPage ? 'active' : ''}" title="Login">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                        <polyline points="10 17 15 12 10 7"></polyline>
                        <line x1="15" y1="12" x2="3" y2="12"></line>
                    </svg>
                    <span class="login-btn-text">Login</span>
                </a>
                <a href="/signup.html" class="signup-header-btn ${isSignupPage ? 'active' : ''}" title="Sign Up">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                        <circle cx="9" cy="7" r="4"></circle>
                        <line x1="19" y1="8" x2="19" y2="14"></line>
                        <line x1="22" y1="11" x2="16" y2="11"></line>
                    </svg>
                    <span class="signup-btn-text">Sign Up</span>
                </a>
            `;
        }
    }

    // Expose functions globally
    window.authUtils = {
        getAuthToken,
        setAuthToken,
        removeAuthToken,
        getCurrentUser,
        isAuthenticated,
        logout,
        updateAuthUI
    };

    // Auto-update UI when DOM is ready
    function initAuthUI() {
        // Hide buttons immediately if token exists
        hideAuthButtonsImmediately();
        // Then update the full UI
        updateAuthUI();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAuthUI);
    } else {
        initAuthUI();
    }
    
    // Also try to hide buttons immediately (in case DOM is already ready)
    setTimeout(hideAuthButtonsImmediately, 0);
})();

