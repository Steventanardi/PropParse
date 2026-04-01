/**
 * PropParse Lite — Main Application
 * Orchestrates UI interactions, parsing pipeline, and export
 */

import { Parser } from './parser.js';
import { Exporter } from './export.js';

// ─── State ─────────────────────────────────────────
let parser = null;
let listings = [];
let serverReady = false;

// ─── DOM Refs ──────────────────────────────────────
const inputText = document.getElementById('input-text');
const btnParse = document.getElementById('btn-parse');
const btnClear = document.getElementById('btn-clear');
const btnUpload = document.getElementById('btn-upload');
const btnExportCSV = document.getElementById('btn-export-csv');
const btnExportJSON = document.getElementById('btn-export-json');
const btnServerToggle = document.getElementById('btn-server-toggle');
const fileInput = document.getElementById('file-input');
const dropzone = document.getElementById('dropzone');
const dropzoneOverlay = document.getElementById('dropzone-overlay');
const emptyState = document.getElementById('empty-state');
const loadingState = document.getElementById('loading-state');
const resultsTableWrap = document.getElementById('results-table-wrap');
const resultsBody = document.getElementById('results-body');
const indicatorDot = document.getElementById('indicator-dot');
const indicatorText = document.getElementById('indicator-text');
const parseMode = document.getElementById('parse-mode');
const statCount = document.getElementById('stat-count');
const statTime = document.getElementById('stat-time');
const resultsPanel = document.getElementById('results-panel');

// ─── Initialize ────────────────────────────────────
async function init() {
  parser = new Parser(8321);

  // Check if we're running in Tauri
  const isTauri = Boolean(window.__TAURI_INTERNALS__);

  if (isTauri) {
    // Try to start the LLM server
    try {
      const { invoke } = window.__TAURI_INTERNALS__;
      const status = await invoke('start_llm_server');
      updateServerStatus(status.status, status.message);

      if (status.status === 'ready') {
        parser.setLLMAvailable(true);
        serverReady = true;
      }
    } catch (e) {
      console.warn('Could not start LLM server:', e);
      updateServerStatus('offline', 'LLM not available — Regex mode');
    }
  } else {
    // Running in browser dev mode — check if a llama-server is running
    const healthy = await parser.checkHealth();
    if (healthy) {
      parser.setLLMAvailable(true);
      serverReady = true;
      updateServerStatus('ready', 'LLM Server Connected');
    } else {
      updateServerStatus('offline', 'Regex Only Mode');
    }
  }

  updateParseMode();
  bindEvents();
}

// ─── Server Status ─────────────────────────────────
function updateServerStatus(status, message) {
  indicatorDot.className = 'indicator-dot';

  switch (status) {
    case 'ready':
      indicatorDot.classList.add('ready');
      indicatorText.textContent = 'AI Ready';
      break;
    case 'starting':
      indicatorDot.classList.add('starting');
      indicatorText.textContent = 'Starting...';
      break;
    case 'error':
      indicatorDot.classList.add('error');
      indicatorText.textContent = 'Error';
      break;
    default:
      indicatorText.textContent = 'Offline';
  }
}

function updateParseMode() {
  if (serverReady) {
    parseMode.textContent = 'Mode: AI + Regex (Hybrid)';
    parseMode.style.color = '#a78bfa';
  } else {
    parseMode.textContent = 'Mode: Regex Only';
    parseMode.style.color = '';
  }
}

// ─── Event Bindings ────────────────────────────────
function bindEvents() {
  // Parse button
  btnParse.addEventListener('click', handleParse);

  // Clear button
  btnClear.addEventListener('click', () => {
    inputText.value = '';
    inputText.focus();
  });

  // Upload button
  btnUpload.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', handleFileUpload);

  // Export buttons
  btnExportCSV.addEventListener('click', () => Exporter.exportCSV(listings));
  btnExportJSON.addEventListener('click', () => Exporter.exportJSON(listings));

  // Server toggle
  btnServerToggle.addEventListener('click', handleServerToggle);

  // Drag and drop
  dropzone.addEventListener('dragenter', handleDragEnter);
  dropzone.addEventListener('dragover', handleDragOver);
  dropzone.addEventListener('dragleave', handleDragLeave);
  dropzone.addEventListener('drop', handleDrop);

  // Keyboard shortcut: Ctrl+Enter to parse
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleParse();
    }
  });

  // Click-to-copy on table cells
  resultsBody.addEventListener('click', handleCellClick);
}

// ─── Parse Handler ─────────────────────────────────
async function handleParse() {
  const text = inputText.value.trim();
  if (!text) return;

  // Show loading
  btnParse.classList.add('parsing');
  btnParse.querySelector('span').textContent = 'Parsing...';
  emptyState.classList.add('hidden');
  resultsTableWrap.classList.add('hidden');
  loadingState.classList.remove('hidden');

  const startTime = performance.now();

  try {
    listings = await parser.parseBatch(text);

    const totalTime = Math.round(performance.now() - startTime);

    // Update stats
    statCount.textContent = `${listings.length} listing${listings.length !== 1 ? 's' : ''} parsed`;
    statTime.textContent = `${totalTime}ms`;

    // Show results
    loadingState.classList.add('hidden');

    if (listings.length > 0) {
      renderTable(listings);
      resultsTableWrap.classList.remove('hidden');
      resultsTableWrap.classList.add('has-data');
      btnExportCSV.disabled = false;
      btnExportJSON.disabled = false;

      // Success flash
      resultsPanel.classList.remove('success-flash');
      void resultsPanel.offsetWidth; // Trigger reflow
      resultsPanel.classList.add('success-flash');
    } else {
      emptyState.classList.remove('hidden');
    }
  } catch (error) {
    console.error('Parse error:', error);
    loadingState.classList.add('hidden');
    emptyState.classList.remove('hidden');
  } finally {
    btnParse.classList.remove('parsing');
    btnParse.querySelector('span').textContent = 'Parse Messages';
  }
}

// ─── Render Table ──────────────────────────────────
function renderTable(data) {
  resultsBody.innerHTML = '';

  data.forEach((listing, index) => {
    const row = document.createElement('tr');
    row.classList.add('new-row');
    // Stagger animation
    row.style.animationDelay = `${index * 60}ms`;

    const fields = [
      index + 1,
      listing.location,
      listing.property_type,
      listing.land_size,
      listing.building_size,
      listing.bedrooms,
      listing.bathrooms,
      listing.price,
      listing.contact,
      listing.notes,
    ];

    fields.forEach((val, i) => {
      const td = document.createElement('td');
      const displayVal = (val === undefined || val === null || val === '') ? '—' : val;
      td.textContent = displayVal;
      if (displayVal === '—') td.classList.add('empty-cell');
      if (i > 0) td.title = `Click to copy: ${displayVal}`;
      row.appendChild(td);
    });

    resultsBody.appendChild(row);
  });
}

// ─── Cell Click to Copy ────────────────────────────
function handleCellClick(e) {
  const td = e.target.closest('td');
  if (!td || td.cellIndex === 0) return; // Skip row number

  const text = td.textContent;
  if (text === '—') return;

  navigator.clipboard.writeText(text).then(() => {
    const toast = document.createElement('span');
    toast.className = 'copy-toast';
    toast.textContent = 'Copied!';
    td.appendChild(toast);
    setTimeout(() => toast.remove(), 800);
  });
}

// ─── File Upload Handler ───────────────────────────
function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    inputText.value = event.target.result;
  };
  reader.readAsText(file);

  // Reset input so same file can be re-uploaded
  fileInput.value = '';
}

// ─── Drag & Drop Handlers ──────────────────────────
function handleDragEnter(e) {
  e.preventDefault();
  e.stopPropagation();
  dropzone.classList.add('dragging');
}

function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
}

function handleDragLeave(e) {
  e.preventDefault();
  e.stopPropagation();
  // Check if we actually left the dropzone
  if (!dropzone.contains(e.relatedTarget)) {
    dropzone.classList.remove('dragging');
  }
}

function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  dropzone.classList.remove('dragging');

  const file = e.dataTransfer.files[0];
  if (file && file.type === 'text/plain') {
    const reader = new FileReader();
    reader.onload = (event) => {
      inputText.value = event.target.result;
    };
    reader.readAsText(file);
  } else {
    // Maybe it's a text drag
    const text = e.dataTransfer.getData('text/plain');
    if (text) {
      inputText.value += (inputText.value ? '\n\n' : '') + text;
    }
  }
}

// ─── Server Toggle ─────────────────────────────────
async function handleServerToggle() {
  const isTauri = Boolean(window.__TAURI_INTERNALS__);
  if (!isTauri) {
    // In browser mode, just re-check health
    const healthy = await parser.checkHealth();
    if (healthy) {
      parser.setLLMAvailable(true);
      serverReady = true;
      updateServerStatus('ready', 'LLM Server Connected');
    } else {
      parser.setLLMAvailable(false);
      serverReady = false;
      updateServerStatus('offline', 'Regex Only Mode');
    }
    updateParseMode();
    return;
  }

  const { invoke } = window.__TAURI_INTERNALS__;

  if (serverReady) {
    // Stop server
    try {
      await invoke('stop_llm_server');
      parser.setLLMAvailable(false);
      serverReady = false;
      updateServerStatus('stopped', 'Server stopped');
    } catch (e) {
      console.error('Failed to stop server:', e);
    }
  } else {
    // Start server
    updateServerStatus('starting', 'Starting...');
    try {
      const status = await invoke('start_llm_server');
      if (status.status === 'ready') {
        parser.setLLMAvailable(true);
        serverReady = true;
      }
      updateServerStatus(status.status, status.message);
    } catch (e) {
      console.error('Failed to start server:', e);
      updateServerStatus('error', 'Failed to start');
    }
  }

  updateParseMode();
}

// ─── Boot ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
