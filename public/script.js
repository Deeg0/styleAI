const uploadArea = document.getElementById('uploadArea');
const imageInput = document.getElementById('imageInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const previewSection = document.getElementById('previewSection');
const previewImage = document.getElementById('previewImage');
const loading = document.getElementById('loading');
const resultsSection = document.getElementById('resultsSection');
const errorDiv = document.getElementById('error');

let selectedFile = null;

// Click to upload
uploadArea.addEventListener('click', () => {
    imageInput.click();
});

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
    
    selectedFile = file;
    
    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        previewSection.style.display = 'block';
        analyzeBtn.disabled = false;
        hideError();
    };
    reader.readAsDataURL(file);
}

// Analyze button click
analyzeBtn.addEventListener('click', async () => {
    if (!selectedFile) {
        showError('Please select an image first');
        return;
    }
    
    // Show loading, hide results
    loading.style.display = 'block';
    resultsSection.style.display = 'none';
    analyzeBtn.disabled = true;
    hideError();
    
    try {
        const formData = new FormData();
        formData.append('image', selectedFile);
        
        const response = await fetch('/api/analyze-clothing', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            const errorMsg = data.details ? `${data.error}: ${data.details}` : data.error;
            throw new Error(errorMsg || 'Failed to analyze image');
        }
        
        // Display results
        displayResults(data.data);
        
    } catch (error) {
        console.error('Error:', error);
        console.error('Full error:', error);
        let errorMessage = error.message || 'Failed to analyze image. Please try again.';
        if (error.message && error.message.includes('details')) {
            errorMessage = error.message;
        }
        showError(errorMessage);
    } finally {
        loading.style.display = 'none';
        analyzeBtn.disabled = false;
    }
});

function displayResults(data) {
    document.getElementById('productName').textContent = data.productName || 'Not specified';
    document.getElementById('price').textContent = data.price || 'Not specified';
    document.getElementById('brand').textContent = data.brand || 'Not specified';
    document.getElementById('category').textContent = data.category || 'Not specified';
    document.getElementById('color').textContent = data.color || 'Not specified';
    document.getElementById('description').textContent = data.description || 'Not specified';
    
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

function resetForm() {
    selectedFile = null;
    imageInput.value = '';
    previewSection.style.display = 'none';
    resultsSection.style.display = 'none';
    analyzeBtn.disabled = true;
    hideError();
}

