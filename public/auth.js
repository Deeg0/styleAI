// Authentication JavaScript
(function() {
    'use strict';

    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    const errorDiv = document.getElementById('error');

    function showError(message) {
        if (errorDiv) {
            errorDiv.textContent = message;
            errorDiv.style.display = 'block';
            setTimeout(() => {
                errorDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 100);
        }
    }

    function hideError() {
        if (errorDiv) {
            errorDiv.style.display = 'none';
        }
    }

    // Login form handler
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            hideError();

            const emailOrUsername = document.getElementById('emailOrUsername').value.trim();
            const password = document.getElementById('password').value;
            const rememberMe = document.getElementById('rememberMe').checked;

            if (!emailOrUsername || !password) {
                showError('Please fill in all fields');
                return;
            }

            const submitBtn = loginForm.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Logging in...';

            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ emailOrUsername, password, rememberMe })
                });

                const contentType = response.headers.get('content-type');
                if (!contentType || !contentType.includes('application/json')) {
                    const text = await response.text();
                    throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}`);
                }

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || 'Login failed');
                }

                // Store user session
                if (data.token && window.authUtils) {
                    window.authUtils.setAuthToken(data.token, rememberMe);
                } else if (data.token) {
                    // Fallback if authUtils not loaded
                    if (rememberMe) {
                        localStorage.setItem('authToken', data.token);
                    } else {
                        sessionStorage.setItem('authToken', data.token);
                    }
                }

                // Redirect to home page
                window.location.href = '/index.html';

            } catch (error) {
                console.error('Login error:', error);
                showError(error.message || 'Failed to login. Please try again.');
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });
    }

    // Signup form handler - COMPLETELY REWRITTEN
    if (signupForm) {
        signupForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            hideError();

            // Get form inputs
            const usernameEl = document.getElementById('username');
            const emailEl = document.getElementById('email');
            const passwordEl = document.getElementById('password');
            const confirmPasswordEl = document.getElementById('confirmPassword');
            const agreeTermsEl = document.getElementById('agreeTerms');

            // Check elements exist
            if (!usernameEl || !emailEl || !passwordEl || !confirmPasswordEl || !agreeTermsEl) {
                showError('Form error. Please refresh the page.');
                return;
            }

            // Get values
            const username = usernameEl.value.trim();
            const email = emailEl.value.trim();
            const password = passwordEl.value;
            const confirmPassword = confirmPasswordEl.value;
            const agreeTerms = agreeTermsEl.checked;

            // Validate fields
            if (!username) {
                showError('Username is required');
                return;
            }

            if (!email) {
                showError('Email is required');
                return;
            }

            if (!password) {
                showError('Password is required');
                return;
            }

            if (!confirmPassword) {
                showError('Please confirm your password');
                return;
            }

            if (password.length < 6) {
                showError('Password must be at least 6 characters');
                return;
            }

            if (password !== confirmPassword) {
                showError('Passwords do not match');
                return;
            }

            if (!agreeTerms) {
                showError('You must agree to the Terms of Service and Privacy Policy');
                return;
            }

            // Get submit button
            const submitBtn = signupForm.querySelector('button[type="submit"]');
            if (!submitBtn) {
                showError('Form error. Please refresh the page.');
                return;
            }

            // Disable button
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Creating account...';

            try {
                // Prepare request data
                const requestData = {
                    username: username,
                    email: email,
                    password: password
                };

                // Send request
                const response = await fetch('/api/auth/signup', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(requestData)
                });

                // Get response text first
                const responseText = await response.text();
                console.log('Server response status:', response.status);
                console.log('Server response text:', responseText);
                
                // Try to parse as JSON
                let data;
                try {
                    data = JSON.parse(responseText);
                } catch (parseErr) {
                    console.error('Failed to parse response as JSON:', parseErr);
                    throw new Error(`Server returned invalid response: ${responseText.substring(0, 100)}`);
                }

                // Check if request failed
                if (!response.ok) {
                    const errorMsg = data.error || data.message || `Signup failed (${response.status})`;
                    console.error('Server error response:', data);
                    throw new Error(errorMsg);
                }

                // Check for token
                if (!data.token) {
                    throw new Error('No authentication token received');
                }

                // Store token
                if (window.authUtils && typeof window.authUtils.setAuthToken === 'function') {
                    window.authUtils.setAuthToken(data.token, false);
                } else {
                    sessionStorage.setItem('authToken', data.token);
                }

                // Success - redirect
                window.location.href = '/index.html';

            } catch (error) {
                console.error('Signup error:', error);
                showError(error.message || 'Failed to create account. Please try again.');
            } finally {
                // Re-enable button
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });

        // Real-time password confirmation validation
        const confirmPasswordInput = document.getElementById('confirmPassword');
        const passwordInput = document.getElementById('password');
        
        if (confirmPasswordInput && passwordInput) {
            confirmPasswordInput.addEventListener('input', function() {
                if (confirmPasswordInput.value && passwordInput.value !== confirmPasswordInput.value) {
                    confirmPasswordInput.setCustomValidity('Passwords do not match');
                } else {
                    confirmPasswordInput.setCustomValidity('');
                }
            });
        }
    }
})();
