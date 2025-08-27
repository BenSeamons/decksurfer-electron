// Global variables
let extractedLOs = [];
let sessionId = null;
let pythonPort = null;

document.addEventListener('DOMContentLoaded', async function() {
    try {
        // Get the Python server port from Electron
        pythonPort = await window.electronAPI.getPythonPort();
        console.log('Python server running on port:', pythonPort);

        toggleInputMethod();
        checkConnection();
    } catch (error) {
        console.error('Failed to initialize:', error);
        showError('Initialization Error', 'Failed to start the backend server.');
    }
});

async function checkConnection() {
    const statusEl = document.getElementById('connectionStatus');
    const textEl = document.getElementById('connectionText');

    try {
        const response = await fetch(`http://localhost:${pythonPort}/api/health`);
        const data = await response.json();

        if (response.ok && data.status === 'healthy') {
            statusEl.className = 'connection-status connected';
            textEl.textContent = `Backend connected! PDF: ${data.features?.pdf_processing ? 'Yes' : 'No'}, AI: ${data.features?.ai_embeddings ? 'Yes' : 'No'}`;
        } else {
            throw new Error('Health check failed');
        }
    } catch (error) {
        statusEl.className = 'connection-status disconnected';
        textEl.textContent = 'Backend connection failed - Retrying...';
        console.error('Connection error:', error);

        // Retry connection every 2 seconds
        setTimeout(checkConnection, 2000);
    }
}

function toggleInputMethod() {
    const method = document.getElementById('inputMethod').value;
    document.getElementById('csvInput').classList.toggle('hidden', method !== 'csv');
    document.getElementById('pdfInput').classList.toggle('hidden', method !== 'pdf');
    document.getElementById('textInput').classList.toggle('hidden', method !== 'text');
}

async function handleFileSelect(event, type) {
    const file = event.target.files[0];
    if (!file) return;

    const infoElement = document.getElementById(type + 'FileInfo');
    infoElement.innerHTML = `Uploading: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;

    const formData = new FormData();
    formData.append('file', file);

    try {
        const response = await fetch(`http://localhost:${pythonPort}/api/upload`, {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (response.ok) {
            sessionId = data.session_id;
            infoElement.innerHTML = `Selected: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB) - Uploaded successfully`;
        } else {
            throw new Error(data.error || 'Upload failed');
        }
    } catch (error) {
        infoElement.innerHTML = `Upload failed: ${error.message}`;
        showError('Upload Error', error.message);
    }
}

async function extractObjectives() {
    const method = document.getElementById('inputMethod').value;
    const extractBtn = document.getElementById('extractBtn');
    const statusIndicator = document.getElementById('statusIndicator');
    const statusText = document.getElementById('statusText');

    extractBtn.disabled = true;
    extractBtn.textContent = 'Extracting...';
    statusIndicator.classList.remove('hidden');
    statusIndicator.className = 'status-indicator';
    statusText.textContent = 'Processing learning objectives...';

    try {
        let requestData = {};

        if (method === 'text') {
            const textInput = document.getElementById('manualObjectives').value.trim();
            if (!textInput) {
                throw new Error('Please enter some learning objectives');
            }
            requestData.text = textInput;
        } else if (method === 'csv' || method === 'pdf') {
            if (!sessionId) {
                throw new Error('Please upload a file first');
            }
            requestData.session_id = sessionId;
        }

        const response = await fetch(`http://localhost:${pythonPort}/api/process/extract-los`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestData)
        });

        const data = await response.json();

        if (response.ok) {
            extractedLOs = data.learning_objectives;
            displayLOsPreview();
            statusIndicator.className = 'status-indicator status-success';
            statusText.textContent = `Successfully extracted ${data.count} learning objectives!`;

            showInfo('Success', `Extracted ${data.count} learning objectives!`);
        } else {
            throw new Error(data.error || 'Extraction failed');
        }
    } catch (error) {
        statusIndicator.className = 'status-indicator status-error';
        statusText.textContent = `Error: ${error.message}`;
        showError('Extraction Error', error.message);
    } finally {
        extractBtn.disabled = false;
        extractBtn.textContent = 'Extract Learning Objectives';
    }
}

function displayLOsPreview() {
    const previewEl = document.getElementById('losPreview');
    const listEl = document.getElementById('losPreviewList');
    const countEl = document.getElementById('losCount');

    listEl.innerHTML = '';
    extractedLOs.forEach((lo, index) => {
        const li = document.createElement('li');
        li.textContent = lo;
        li.style.marginBottom = '5px';
        listEl.appendChild(li);
    });

    countEl.textContent = extractedLOs.length;
    previewEl.classList.remove('hidden');
}

// Helper functions for Electron dialogs
async function showError(title, message) {
    await window.electronAPI.showError(title, message);
}

async function showInfo(title, message) {
    await window.electronAPI.showInfo(title, message);
}