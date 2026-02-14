// DOM  DOM Manipulation elements
const uploadArea = document.getElementById('uploadArea');
const imageInput = document.getElementById('imageInput');
const selectBtn = document.getElementById('selectBtn');
const imagePreview = document.getElementById('imagePreview');
const previewImage = document.getElementById('previewImage');
const imageName = document.getElementById('imageName');
const imageSize = document.getElementById('imageSize');
const imageDimensions = document.getElementById('imageDimensions');
const changeImageBtn = document.getElementById('changeImageBtn');
const analyzeBtn = document.getElementById('analyzeBtn');
const resultSection = document.getElementById('resultSection');
const resultCard = document.getElementById('resultCard');
const resultIcon = document.getElementById('resultIcon');
const resultTitle = document.getElementById('resultTitle');
const resultDescription = document.getElementById('resultDescription');
const progressBar = document.getElementById('progressBar');
const confidenceContainer = document.getElementById('confidenceContainer');
const confidenceValue = document.getElementById('confidenceValue');
const detailsContainer = document.getElementById('detailsContainer');
const detailsBtn = document.getElementById('detailsBtn');
const technicalDetails = document.getElementById('technicalDetails');
const detailsList = document.getElementById('detailsList');

// Possible server addresses
const API_URLS = [
    'http://localhost:5000',
    'http://127.0.0.1:5000', 
    'http://192.168.1.32:5000'
];

let API_URL = 'http://localhost:5000';

// Drag and drop events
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
    
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type.startsWith('image/')) {
        handleImageFile(files[0]);
    } else {
        showError('Please select a valid image file.');
    }
});

// File selection events
selectBtn.addEventListener('click', () => {
    imageInput.click();
});

imageInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleImageFile(e.target.files[0]);
    }
});

changeImageBtn.addEventListener('click', () => {
    imagePreview.style.display = 'none';
    uploadArea.style.display = 'block';//
    resultSection.style.display = 'none'; //dom reset
    technicalDetails.style.display = 'none';
    detailsBtn.textContent = 'Show Technical Details';
});

// Technical details
detailsBtn.addEventListener('click', () => {
    if (technicalDetails.style.display === 'none') {
        technicalDetails.style.display = 'block';
        detailsBtn.textContent = 'Hide Technical Details';
    } else {
        technicalDetails.style.display = 'none';
        detailsBtn.textContent = 'Show Technical Details';
    }
});

// Image file handling  // 2
function handleImageFile(file) {
    // Check file type
    if (!file.type.startsWith('image/')) {
        showError('Please select a valid image file.');
        return;
    }
    
    // Check file size (10MB maximum)// 3
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
        showError('The image size is too large. The maximum allowed is 10MB.');
        return;
    }
    
    // Display image information // 4
    imageName.textContent = file.name;
    imageSize.textContent = formatFileSize(file.size);
    
    // Create URL to display the image
    const imageURL = URL.createObjectURL(file);
    previewImage.src = imageURL;
    
    // Get image dimensions after loading
    previewImage.onload = function() {
        imageDimensions.textContent = `Dimensions: ${this.width} × ${this.height} px`;
    };
    
    // Show image preview and hide upload area
    uploadArea.style.display = 'none';//dom reset
    imagePreview.style.display = 'block';//dom reset
    resultSection.style.display = 'none';
    technicalDetails.style.display = 'none';
    detailsBtn.textContent = 'Show Technical Details';
}

// Image analysis  // 5
analyzeBtn.addEventListener('click', async () => {
    // Check if an image is selected
    const file = imageInput.files[0];
    if (!file) {
        showError('Please select an image first.');
        return;
    }
    
    // Show results section and prepare analysis interface
    resultSection.style.display = 'block';
    resultCard.className = 'result-card';
    resultIcon.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    resultTitle.textContent = 'Analyzing...';
    resultDescription.textContent = 'Please wait while the image is being analyzed';
    confidenceContainer.style.display = 'none';
    detailsContainer.style.display = 'none';
    technicalDetails.style.display = 'none';
    detailsBtn.textContent = 'Show Technical Details';
    
    try {
        // Send image to server // 6
        const formData = new FormData();
        formData.append('image', file);
        
        // Simulate progress
        let progress = 0;
        const progressInterval = setInterval(() => {
            progress += Math.random() * 15;
            if (progress > 90) {
                progress = 90;
                clearInterval(progressInterval);
            }
            progressBar.style.width = `${progress}%`;
        }, 300);
        
        // Try connecting to all addresses  // 1
        let response = null;
        let lastError = null;
        
        for (const url of API_URLS){ 
            try {
                console.log(`🔄 Attempting to connect to the server: ${url}`);
                //7
                response = await fetch(`${url}/analyze`, {
                    method: 'POST',
                    body: formData
                });
                
                if (response.ok) {
                    API_URL = url;
                    console.log(`✅ Successfully connected to the server: ${url}`);
                    break;
                }
            } catch (error) {
                lastError = error;
                console.log(`❌Failed to connect to the server:  ${url}`, error.message);
                continue;
            }
        }
        
        if (!response || !response.ok) {
            throw new Error(lastError?.message || `Failed to analyze the image: ${response?.status}`);
        }
        //7 to object
        const result = await response.json();
        
        // Complete progress bar
        clearInterval(progressInterval);
        progressBar.style.width = '100%';
        
        // Display result//8
        displayResult(result);
        
    } catch (error) {
        console.error('Error:', error);
        resultIcon.innerHTML = '<i class="fas fa-exclamation-triangle"></i>';
        resultTitle.textContent = 'Analysis Error';
        resultDescription.textContent = 'An error occurred while analyzing the image. Make sure the backend server is running.';
        
        // Show error details to user
        confidenceContainer.style.display = 'block';
        confidenceValue.textContent = '0%';
        detailsContainer.style.display = 'block';
        detailsList.innerHTML = `
            <li>${error.message}</li>
            <li>Make sure the server is running with: python app.py</li>
            <li>Open the browser at: http://localhost:8000</li>
        `;
    }
});

// Display analysis result //9
function displayResult(result) {
    // Check if there's an error in the result
    if (result.error) {
        resultIcon.innerHTML = '<i class="fas fa-exclamation-triangle"></i>';
        resultTitle.textContent = 'Analysis Error';
        resultDescription.textContent = result.error;
        confidenceContainer.style.display = 'block';
        confidenceValue.textContent = '0%';
        return;
    }
    
    const isReal = result.prediction === 'real';
    const confidence = (result.confidence * 100).toFixed(2);
    const modelUsed = result.model_used || 'real';
    
    if (isReal) { //10
        resultCard.classList.add('result-real');
        resultIcon.innerHTML = '<i class="fas fa-check-circle"></i>';
        resultTitle.textContent = 'Fake Image';
        resultDescription.textContent = 'Evidence indicates that the image was altered using AI.';
    } else {//11
        resultCard.classList.add('result-fake');
        resultIcon.innerHTML = '<i class="fas fa-exclamation-triangle"></i>';
        resultTitle.textContent = 'Real Image';
        resultDescription.textContent = 'The image was analyzed and no signs of manipulation were found.';
    }
    
    confidenceContainer.style.display = 'block';
    detailsContainer.style.display = 'block';
    confidenceValue.textContent = `${confidence}%`;
    
    // Add technical details
    detailsList.innerHTML = '';
    const details = [
        `Analysis Model: ${modelUsed === 'real' ? 'Advanced CNN' : 'Experimental Model'}`,
        `Confidence Level: ${confidence}%`,
        `Raw Result: ${(result.raw_score * 100).toFixed(2)}%`,
        `Analysis Method: ${modelUsed === 'real' ? 'AI-powered analysis' : 'Experimental analysis'}`,
        `Status: ${modelUsed === 'real' ? 'Real Model' : 'Experimental Mode'}`
    ];

    if (result.image_info) {
        details.push(`Image Dimensions: ${result.image_info.width} × ${result.image_info.height}`);
        details.push(`File Size: ${formatFileSize(result.image_info.file_size)}`);
    }

    // Add additional information based on result
    if (isReal) {
        details.push('Recommendation: The image is reliable for use.');
    } else {
        details.push('Recommendation: Use caution when using this image.');
    }
    
    details.forEach(detail => {
        const li = document.createElement('li');
        li.textContent = detail;
        detailsList.appendChild(li);
    });
}

// Format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Function to display errors
function showError(message) {
    alert(message);
}

// Function to check if server is running
async function checkServerHealth() {
    for (const url of API_URLS) {
        try {
            const response = await fetch(`${url}/health`);
            if (response.ok) {
                const data = await response.json();
                console.log(`✅ Server is healthy: ${url}`, data);
                showNotification(`✅ Server Connected: ${url}`, 'success');
                return url;
            }
        } catch (error) {
            console.warn(`❌ Server unavailable: ${url}`, error.message);
        }
    }
    
    showNotification('❌ Server is not connected. Make sure the backend is running.', 'error');
    return null;
}

// Function to display notifications
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    const bgColor = type === 'success' ? '#48bb78' : type === 'error' ? '#f56565' : '#4299e1';
    
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${bgColor};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        z-index: 10000;
        max-width: 400px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        font-family: 'Tajawal', sans-serif;
    `;
    
    notification.innerHTML = message;
    document.body.appendChild(notification);
    
    // Hide message after 5 seconds
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

// Initialize the application
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Fake Image Detector app loaded');
    
    // Check server health after page load
    setTimeout(async () => {
        const workingServer = await checkServerHealth();
        if (workingServer) {
            API_URL = workingServer;
        }
    }, 1000);
});

console.log('✅ script.js loaded successfully');
