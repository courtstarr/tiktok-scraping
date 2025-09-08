// Popup script for TikTok Google Sheets Analyzer

let isRunning = false;
let currentAnalysis = null;

// DOM elements
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const status = document.getElementById("status");
const progress = document.getElementById("progress");
const progressBar = document.getElementById("progressBar");

// Configuration elements
const usernameColumn = document.getElementById("usernameColumn");
const startRow = document.getElementById("startRow");
const delayMs = document.getElementById("delayMs");

// Load saved configuration
chrome.storage.local.get(["config"], (result) => {
  if (result.config) {
    usernameColumn.value = result.config.usernameColumn || "A";
    startRow.value = result.config.startRow || 2;
    delayMs.value = result.config.delayMs || 5000;
  }
});

// Save configuration
function saveConfig() {
  const config = {
    usernameColumn: usernameColumn.value,
    startRow: parseInt(startRow.value),
    delayMs: parseInt(delayMs.value),
  };
  chrome.storage.local.set({ config });
}

// Event listeners
startBtn.addEventListener("click", startAnalysis);
stopBtn.addEventListener("click", stopAnalysis);

// Configuration change listeners
[usernameColumn, startRow, delayMs].forEach((element) => {
  element.addEventListener("change", saveConfig);
});

async function startAnalysis() {
  if (isRunning) return;

  // Save current configuration
  saveConfig();

  // Check if we're on a Google Sheets page
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab.url.includes("docs.google.com/spreadsheets")) {
    showStatus("❌ Please open a Google Sheet first", "error");
    return;
  }

  isRunning = true;
  startBtn.disabled = true;
  stopBtn.disabled = false;
  progress.classList.add("show");
  showStatus("🚀 Starting analysis...", "info");

  try {
    // First, inject the content script if it's not already loaded
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["sheets-content.js"],
      });
    } catch (injectError) {
      // Content script might already be loaded, that's okay
      console.log("Content script injection:", injectError.message);
    }

    // Wait a moment for the script to load
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Send message to content script to start analysis
    const response = await chrome.tabs.sendMessage(tab.id, {
      action: "startAnalysis",
      config: {
        usernameColumn: usernameColumn.value,
        startRow: parseInt(startRow.value),
        delayMs: parseInt(delayMs.value),
      },
    });

    if (response.success) {
      showStatus("✅ Analysis started successfully!", "success");
    } else {
      showStatus(`❌ Error: ${response.error}`, "error");
      resetUI();
    }
  } catch (error) {
    showStatus(`❌ Error: ${error.message}`, "error");
    resetUI();
  }
}

function stopAnalysis() {
  if (!isRunning) return;

  isRunning = false;
  resetUI();
  showStatus("⏹️ Analysis stopped", "info");

  // Send stop message to content script
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { action: "stopAnalysis" });
    }
  });
}

function resetUI() {
  isRunning = false;
  startBtn.disabled = false;
  stopBtn.disabled = true;
  progress.classList.remove("show");
  progressBar.style.width = "0%";
}

function showStatus(message, type = "info") {
  status.textContent = message;
  status.className = `status show ${type}`;
}

function updateProgress(current, total) {
  const percentage = (current / total) * 100;
  progressBar.style.width = `${percentage}%`;
  showStatus(`📊 Progress: ${current}/${total} users analyzed`, "info");
}

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "updateProgress":
      updateProgress(message.current, message.total);
      break;
    case "analysisComplete":
      showStatus("✅ Analysis complete!", "success");
      resetUI();
      break;
    case "analysisError":
      showStatus(`❌ Error: ${message.error}`, "error");
      resetUI();
      break;
    case "statusUpdate":
      showStatus(message.message, message.statusType || "info");
      break;
  }
});

// Initialize UI
resetUI();
