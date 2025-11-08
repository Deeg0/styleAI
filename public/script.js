const uploadArea = document.getElementById('uploadArea');
const imageInput = document.getElementById('imageInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const previewSection = document.getElementById('previewSection');
const previewImage = document.getElementById('previewImage');
const loading = document.getElementById('loading');
const resultsSection = document.getElementById('resultsSection');
const errorDiv = document.getElementById('error');
const singleModeBtn = document.getElementById('singleModeBtn');
const compareModeBtn = document.getElementById('compareModeBtn');
const singleUploadSection = document.getElementById('singleUploadSection');
const compareSection = document.getElementById('compareSection');
const compareBtn = document.getElementById('compareBtn');
const compareResultsSection = document.getElementById('compareResultsSection');

let selectedFile = null;
let compareFiles = { file1: null, file2: null };
let isCompareMode = false;
let retryCount = 0;
const MAX_RETRIES = 3;

// Mode switching
if (singleModeBtn && compareModeBtn) {
    singleModeBtn.addEventListener('click', () => {
        isCompareMode = false;
        singleModeBtn.classList.add('active');
        compareModeBtn.classList.remove('active');
        singleUploadSection.style.display = 'block';
        compareSection.style.display = 'none';
        resetForm();
    });

    compareModeBtn.addEventListener('click', () => {
        isCompareMode = true;
        compareModeBtn.classList.add('active');
        singleModeBtn.classList.remove('active');
        singleUploadSection.style.display = 'none';
        compareSection.style.display = 'block';
        resetForm();
    });
}

// Comparison mode file handling
function setupCompareUploads() {
    const uploadArea1 = document.getElementById('uploadArea1');
    const uploadArea2 = document.getElementById('uploadArea2');
    const imageInput1 = document.getElementById('imageInput1');
    const imageInput2 = document.getElementById('imageInput2');

    if (uploadArea1 && imageInput1) {
        uploadArea1.addEventListener('click', () => imageInput1.click());
        imageInput1.addEventListener('change', (e) => handleCompareFileSelect(e.target.files[0], 1));
        
        uploadArea1.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea1.classList.add('dragover');
        });
        uploadArea1.addEventListener('dragleave', () => uploadArea1.classList.remove('dragover'));
        uploadArea1.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea1.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                handleCompareFileSelect(file, 1);
            }
        });
    }

    if (uploadArea2 && imageInput2) {
        uploadArea2.addEventListener('click', () => imageInput2.click());
        imageInput2.addEventListener('change', (e) => handleCompareFileSelect(e.target.files[0], 2));
        
        uploadArea2.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea2.classList.add('dragover');
        });
        uploadArea2.addEventListener('dragleave', () => uploadArea2.classList.remove('dragover'));
        uploadArea2.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea2.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                handleCompareFileSelect(file, 2);
            }
        });
    }

    if (compareBtn) {
        compareBtn.addEventListener('click', handleCompare);
    }
}

function handleCompareFileSelect(file, num) {
    if (!file || !file.type.startsWith('image/')) {
        showError('Please select an image file');
        return;
    }

    // Compress image for better performance
    compressImage(file).then(compressedFile => {
        compareFiles[`file${num}`] = compressedFile;
        const preview = document.getElementById(`preview${num}`);
        const previewImg = document.getElementById(`previewImage${num}`);
        const uploadArea = document.getElementById(`uploadArea${num}`);
        
        if (preview && previewImg && uploadArea) {
            const reader = new FileReader();
            reader.onload = (e) => {
                previewImg.src = e.target.result;
                preview.style.display = 'block';
                uploadArea.style.display = 'none';
                updateCompareButton();
                hideError();
            };
            reader.readAsDataURL(compressedFile);
        }
    }).catch(err => {
        console.error('Image compression error:', err);
        // Fallback to original file
        compareFiles[`file${num}`] = file;
        const preview = document.getElementById(`preview${num}`);
        const previewImg = document.getElementById(`previewImage${num}`);
        const uploadArea = document.getElementById(`uploadArea${num}`);
        
        if (preview && previewImg && uploadArea) {
            const reader = new FileReader();
            reader.onload = (e) => {
                previewImg.src = e.target.result;
                preview.style.display = 'block';
                uploadArea.style.display = 'none';
                updateCompareButton();
                hideError();
            };
            reader.readAsDataURL(file);
        }
    });
}

function updateCompareButton() {
    if (compareBtn) {
        compareBtn.disabled = !(compareFiles.file1 && compareFiles.file2);
    }
}

function removeCompareImage(num) {
    compareFiles[`file${num}`] = null;
    const preview = document.getElementById(`preview${num}`);
    const uploadArea = document.getElementById(`uploadArea${num}`);
    const previewImg = document.getElementById(`previewImage${num}`);
    
    if (preview) preview.style.display = 'none';
    if (uploadArea) uploadArea.style.display = 'block';
    if (previewImg) previewImg.src = '';
    updateCompareButton();
}

// Make removeCompareImage available globally
window.removeCompareImage = removeCompareImage;

// Image compression for performance
function compressImage(file, maxWidth = 1920, quality = 0.8) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = (height * maxWidth) / width;
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob((blob) => {
                    if (blob) {
                        resolve(new File([blob], file.name, { type: file.type }));
                    } else {
                        reject(new Error('Compression failed'));
                    }
                }, file.type, quality);
            };
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// Click to upload
if (uploadArea) {
    uploadArea.addEventListener('click', () => {
        imageInput.click();
    });
}

// File input change
imageInput.addEventListener('change', (e) => {
    handleFileSelect(e.target.files[0]);
});

// Drag and drop
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        handleFileSelect(file);
    } else {
        showError('Please upload an image file');
    }
});

function handleFileSelect(file) {
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
        showError('Please select an image file');
        return;
    }

    // Check file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
        showError('Image size must be less than 10MB. Compressing...');
        // Try to compress large files
        compressImage(file).then(compressedFile => {
            selectedFile = compressedFile;
            showPreview(compressedFile);
        }).catch(() => {
            showError('File is too large. Please use a smaller image.');
        });
        return;
    }
    
    // Compress image for better performance
    compressImage(file).then(compressedFile => {
        selectedFile = compressedFile;
        showPreview(compressedFile);
    }).catch(() => {
        // Fallback to original file if compression fails
        selectedFile = file;
        showPreview(file);
    });
}

function showPreview(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        previewSection.style.display = 'block';
        if (analyzeBtn) analyzeBtn.disabled = false;
        hideError();
    };
    reader.readAsDataURL(file);
}

// Analyze button click with improved error handling and loading
if (analyzeBtn) {
    analyzeBtn.addEventListener('click', () => analyzeImage(selectedFile));
}

async function analyzeImage(file, retryAttempt = 0) {
    if (!file) {
        showError('Please select an image first');
        return;
    }
    
    // Show loading with progress
    showLoading('Analyzing your outfit with AI...', retryAttempt);
    if (resultsSection) resultsSection.style.display = 'none';
    if (compareResultsSection) compareResultsSection.style.display = 'none';
    if (analyzeBtn) analyzeBtn.disabled = true;
    hideError();
    
    try {
        // Load preferences
        const preferences = window.StyleAIPreferences ? window.StyleAIPreferences.getAllPreferences() : {};
        
        const formData = new FormData();
        formData.append('image', file);
        formData.append('preferences', JSON.stringify(preferences));
        
        // Add timeout to fetch
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout
        
        const response = await fetch('/api/analyze-clothing', {
            method: 'POST',
            body: formData,
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errorMsg = errorData.details ? `${errorData.error}: ${errorData.details}` : errorData.error || 'Failed to analyze image';
            throw new Error(errorMsg);
        }
        
        const data = await response.json();
        
        if (!data || !data.data) {
            throw new Error('Invalid response from server');
        }
        
        // Display results
        displayResults(data.data);
        retryCount = 0; // Reset retry count on success
        
    } catch (error) {
        console.error('Error:', error);
        
        // Handle timeout
        if (error.name === 'AbortError') {
            showError('Request timed out. The analysis is taking longer than expected.', true);
            return;
        }
        
        // Handle network errors with retry
        if ((error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) && retryAttempt < MAX_RETRIES) {
            retryCount = retryAttempt + 1;
            showError(`Connection error. Retrying... (${retryCount}/${MAX_RETRIES})`, true);
            setTimeout(() => {
                analyzeImage(file, retryAttempt + 1);
            }, 2000 * (retryAttempt + 1)); // Exponential backoff
            return;
        }
        
        // Show error with retry button
        let errorMessage = error.message || 'Failed to analyze image. Please try again.';
        if (error.message && error.message.includes('details')) {
            errorMessage = error.message;
        }
        showError(errorMessage, retryAttempt < MAX_RETRIES);
        
    } finally {
        hideLoading();
        if (analyzeBtn) analyzeBtn.disabled = false;
    }
}

// Comparison handler
async function handleCompare() {
    if (!compareFiles.file1 || !compareFiles.file2) {
        showError('Please upload both outfits to compare');
        return;
    }
    
    showLoading('Analyzing both outfits...', 0);
    if (compareResultsSection) compareResultsSection.style.display = 'none';
    if (compareBtn) compareBtn.disabled = true;
    hideError();
    
    try {
        const preferences = window.StyleAIPreferences ? window.StyleAIPreferences.getAllPreferences() : {};
        
        // Analyze both images in parallel
        const [result1, result2] = await Promise.all([
            analyzeImageForCompare(compareFiles.file1, preferences),
            analyzeImageForCompare(compareFiles.file2, preferences)
        ]);
        
        displayCompareResults(result1, result2);
        retryCount = 0;
        
    } catch (error) {
        console.error('Comparison error:', error);
        showError(error.message || 'Failed to compare outfits. Please try again.', true);
    } finally {
        hideLoading();
        if (compareBtn) compareBtn.disabled = false;
    }
}

async function analyzeImageForCompare(file, preferences) {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('preferences', JSON.stringify(preferences));
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    
    const response = await fetch('/api/analyze-clothing', {
        method: 'POST',
        body: formData,
        signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Analysis failed');
    }
    
    const data = await response.json();
    return data.data;
}

function displayCompareResults(data1, data2) {
    if (!compareResultsSection) return;
    
    // Display outfit 1
    const result1Div = document.getElementById('compareResult1');
    if (result1Div) {
        result1Div.innerHTML = createCompareResultHTML(data1);
    }
    
    // Display outfit 2
    const result2Div = document.getElementById('compareResult2');
    if (result2Div) {
        result2Div.innerHTML = createCompareResultHTML(data2);
    }
    
    // Hide summary section (removed per user request)
    const summaryDiv = document.getElementById('compareSummary');
    if (summaryDiv) {
        summaryDiv.style.display = 'none';
    }
    
    compareResultsSection.style.display = 'block';
    compareResultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function createCompareResultHTML(data) {
    let html = '';
    
    // Style Score
    const score = data.styleScore || 0;
    html += `<div class="compare-score">`;
    html += `<div class="compare-score-value">${score}</div>`;
    html += `<div class="compare-score-label">Style Score</div>`;
    html += `</div>`;
    
    // Color Match Score
    if (data.colorMatchScore !== undefined && data.colorMatchScore !== null) {
        const colorMatchScore = data.colorMatchScore || 0;
        html += `<div class="compare-color-match">`;
        html += `<div class="compare-color-match-value">${colorMatchScore}</div>`;
        html += `<div class="compare-color-match-label">Color Match Score</div>`;
        html += `</div>`;
    }
    
    // Clothing Items Count
    const itemsCount = data.clothingItems ? data.clothingItems.length : 0;
    html += `<div class="compare-items-count">${itemsCount} items detected</div>`;
    
    return html;
}

// Improved loading display with progress bar
let progressInterval = null;

function showLoading(message = 'Analyzing your outfit with AI...', retryAttempt = 0) {
    if (!loading) return;
    
    const loadingText = loading.querySelector('p');
    if (loadingText) {
        loadingText.textContent = retryAttempt > 0 ? `${message} (Retry ${retryAttempt}/${MAX_RETRIES})` : message;
    }
    
    loading.style.display = 'block';
    
    // Reset and animate progress bar
    const progressBarFill = document.getElementById('progressBarFill');
    const progressPercentage = document.getElementById('progressPercentage');
    
    if (progressBarFill && progressPercentage) {
        // Reset progress
        progressBarFill.style.width = '0%';
        progressPercentage.textContent = '0%';
        
        // Clear any existing interval
        if (progressInterval) {
            clearInterval(progressInterval);
        }
        
        // Simulate progress (0% to 99% over time) - exactly 50 seconds
        let currentProgress = 0;
        const targetProgress = 99; // Stop at 99% until actual completion
        const increment = 0.495; // Increase by 0.495% each interval
        const intervalTime = 250; // Update every 250ms (99 / 0.495 * 250ms = 50 seconds)
        
        progressInterval = setInterval(() => {
            if (currentProgress < targetProgress) {
                currentProgress += increment;
                if (currentProgress > targetProgress) {
                    currentProgress = targetProgress;
                }
                progressBarFill.style.width = `${currentProgress}%`;
                progressPercentage.textContent = `${Math.round(currentProgress)}%`;
            }
        }, intervalTime);
    }
}

function hideLoading() {
    if (loading) {
        // Complete the progress bar to 100% before hiding
        const progressBarFill = document.getElementById('progressBarFill');
        const progressPercentage = document.getElementById('progressPercentage');
        
        if (progressBarFill && progressPercentage) {
            // Clear interval
            if (progressInterval) {
                clearInterval(progressInterval);
                progressInterval = null;
            }
            
            // Complete to 100%
            progressBarFill.style.width = '100%';
            progressPercentage.textContent = '100%';
            
            // Hide after a brief delay to show completion
            setTimeout(() => {
                loading.style.display = 'none';
                // Reset for next time
                progressBarFill.style.width = '0%';
                progressPercentage.textContent = '0%';
            }, 300);
        } else {
            loading.style.display = 'none';
        }
    }
}

// Improved error display with retry
function showError(message, showRetry = false) {
    if (!errorDiv) return;
    
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    
    // Add retry button if applicable
    if (showRetry && retryCount < MAX_RETRIES) {
        const retryBtn = document.createElement('button');
        retryBtn.className = 'retry-btn';
        retryBtn.textContent = 'Retry';
        retryBtn.onclick = () => {
            if (isCompareMode && compareFiles.file1 && compareFiles.file2) {
                handleCompare();
            } else if (selectedFile) {
                analyzeImage(selectedFile, retryCount);
            }
        };
        
        // Remove existing retry button if any
        const existingRetry = errorDiv.querySelector('.retry-btn');
        if (existingRetry) existingRetry.remove();
        
        errorDiv.appendChild(retryBtn);
    }
}

function displayResults(data) {
    // Load display preferences
    const displayPrefs = window.StyleAIPreferences ? 
        window.StyleAIPreferences.getPreference('display', 'sections', {
            styleScore: true,
            clothingItems: true,
            recommendations: true,
            colorMatch: true
        }) : {
            styleScore: true,
            clothingItems: true,
            recommendations: true,
            colorMatch: true
        };
    
    // Display style score (if enabled)
    const styleScoreCard = document.querySelector('.style-score-card');
    if (styleScoreCard) {
        styleScoreCard.style.display = displayPrefs.styleScore ? 'block' : 'none';
    }
    
    if (displayPrefs.styleScore) {
        const styleScore = data.styleScore || 0;
        document.getElementById('styleScore').textContent = styleScore;
        const styleScoreFill = document.getElementById('styleScoreFill');
        styleScoreFill.style.width = `${styleScore}%`;
        
        // Set color based on score
        if (styleScore >= 80) {
            styleScoreFill.style.background = 'linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%)';
        } else if (styleScore >= 60) {
            styleScoreFill.style.background = 'linear-gradient(135deg, hsl(45, 93%, 65%) 0%, hsl(45, 93%, 55%) 100%)';
        } else {
            styleScoreFill.style.background = 'linear-gradient(135deg, hsl(0, 84%, 68%) 0%, hsl(0, 84%, 58%) 100%)';
        }
    }

    // Display color match score (if available)
    const colorMatchCard = document.getElementById('colorMatchCard');
    if (colorMatchCard) {
        // Show color match score if it exists (respect display preference if set)
        const hasColorMatchScore = data.colorMatchScore !== undefined && data.colorMatchScore !== null;
        const shouldShowColorMatch = hasColorMatchScore && (displayPrefs.colorMatch !== false);
        
        console.log('Color match score check:', {
            hasColorMatchScore,
            colorMatchScore: data.colorMatchScore,
            displayPrefsColorMatch: displayPrefs.colorMatch,
            shouldShowColorMatch
        });
        
        if (shouldShowColorMatch) {
            const colorMatchScore = data.colorMatchScore || 0;
            colorMatchCard.style.display = 'block';
            
            const colorMatchScoreEl = document.getElementById('colorMatchScore');
            if (colorMatchScoreEl) {
                colorMatchScoreEl.textContent = colorMatchScore;
            }
            
            const colorMatchFill = document.getElementById('colorMatchFill');
            if (colorMatchFill) {
                colorMatchFill.style.width = `${colorMatchScore}%`;
                
                // Set color based on color match score
                let colorMatchDescription = '';
                if (colorMatchScore >= 80) {
                    colorMatchFill.style.background = 'linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%)';
                    colorMatchDescription = 'Excellent color coordination';
                } else if (colorMatchScore >= 60) {
                    colorMatchFill.style.background = 'linear-gradient(135deg, hsl(45, 93%, 65%) 0%, hsl(45, 93%, 55%) 100%)';
                    colorMatchDescription = 'Good color matching';
                } else if (colorMatchScore >= 40) {
                    colorMatchFill.style.background = 'linear-gradient(135deg, hsl(45, 93%, 65%) 0%, hsl(45, 93%, 55%) 100%)';
                    colorMatchDescription = 'Average color coordination';
                } else {
                    colorMatchFill.style.background = 'linear-gradient(135deg, hsl(0, 84%, 68%) 0%, hsl(0, 84%, 58%) 100%)';
                    colorMatchDescription = 'Poor color matching';
                }
                
                const colorMatchDescriptionEl = document.getElementById('colorMatchDescription');
                if (colorMatchDescriptionEl) {
                    colorMatchDescriptionEl.textContent = colorMatchDescription;
                }
            }
        } else {
            colorMatchCard.style.display = 'none';
        }
    }
    
    // Display clothing items (if enabled)
    const clothingItemsSection = document.querySelector('.clothing-items-section');
    if (clothingItemsSection) {
        clothingItemsSection.style.display = displayPrefs.clothingItems ? 'block' : 'none';
    }
    
    if (displayPrefs.clothingItems) {
        const clothingItemsList = document.getElementById('clothingItemsList');
        if (data.clothingItems && data.clothingItems.length > 0) {
            clothingItemsList.innerHTML = data.clothingItems.map(item => {
                const fitClass = item.fit === 'matches' ? 'fit-correct' : 'fit-too-big';
                const fitIcon = item.fit === 'matches' ? '✓' : '✗';
                
                return `
                    <div class="clothing-item">
                        <div class="clothing-item-header">
                            <span class="clothing-item-name">${item.item}</span>
                            <span class="fit-badge ${fitClass}">${fitIcon} ${item.fit}</span>
                        </div>
                        <div class="clothing-item-details">
                            <div class="clothing-product-name">${item.productName}</div>
                            ${item.brand && item.brand !== 'Unknown Brand' ? `<div class="clothing-brand">${item.brand}</div>` : ''}
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            clothingItemsList.innerHTML = '<div class="no-items">No clothing items detected</div>';
        }
    }
    
    // Display recommendations (if enabled)
    const recommendationsSection = document.querySelector('.recommendations-section');
    if (recommendationsSection) {
        recommendationsSection.style.display = displayPrefs.recommendations ? 'block' : 'none';
    }
    
    if (displayPrefs.recommendations) {
        const recommendationsList = document.getElementById('recommendationsList');
        if (data.recommendations && data.recommendations.length > 0) {
            recommendationsList.innerHTML = data.recommendations.map(rec => 
                `<li>${rec}</li>`
            ).join('');
        } else {
            recommendationsList.innerHTML = '<li>No specific recommendations available</li>';
        }
    }
    
    resultsSection.style.display = 'block';
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showError(message) {
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
}

function hideError() {
    errorDiv.style.display = 'none';
}

function removeImage() {
    selectedFile = null;
    imageInput.value = '';
    previewSection.style.display = 'none';
    previewImage.src = '';
    analyzeBtn.disabled = true;
    hideError();
}

function resetForm() {
    selectedFile = null;
    compareFiles = { file1: null, file2: null };
    
    if (imageInput) imageInput.value = '';
    if (previewSection) previewSection.style.display = 'none';
    if (previewImage) previewImage.src = '';
    if (resultsSection) resultsSection.style.display = 'none';
    if (compareResultsSection) compareResultsSection.style.display = 'none';
    if (analyzeBtn) analyzeBtn.disabled = true;
    if (compareBtn) compareBtn.disabled = false;
    
    // Reset comparison previews
    for (let i = 1; i <= 2; i++) {
        const preview = document.getElementById(`preview${i}`);
        const previewImg = document.getElementById(`previewImage${i}`);
        const uploadArea = document.getElementById(`uploadArea${i}`);
        if (preview) preview.style.display = 'none';
        if (previewImg) previewImg.src = '';
        if (uploadArea) uploadArea.style.display = 'block';
    }
    
    hideError();
    retryCount = 0;
}

// Initialize comparison mode on page load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupCompareUploads);
} else {
    setupCompareUploads();
}

