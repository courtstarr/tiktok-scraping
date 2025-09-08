// Background script for TikTok Google Sheets Analyzer

// Handle extension installation
chrome.runtime.onInstalled.addListener(() => {
  console.log("TikTok Google Sheets Analyzer installed");
});

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case "openTikTokProfile":
      openTikTokProfile(message.username, message.callback);
      break;
    case "updateSheetData":
      updateSheetData(message.data, message.callback);
      break;
  }
  return true; // Keep message channel open for async responses
});

async function openTikTokProfile(username, callback) {
  console.log(`Opening TikTok profile for @${username}`);

  try {
    // Create new tab for TikTok profile
    const tab = await chrome.tabs.create({
      url: `https://www.tiktok.com/@${username}`,
      active: false, // Open in background
    });

    console.log(`Created tab ${tab.id} for @${username}`);

    // Wait for page to load
    await new Promise((resolve) => {
      const listener = (tabId, changeInfo) => {
        if (tabId === tab.id && changeInfo.status === "complete") {
          console.log(`Tab ${tab.id} loaded for @${username}`);
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
    });

    // Wait a bit more for TikTok to fully load
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Inject analysis script
    console.log(`Injecting TikTok analysis script for @${username}`);
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["tiktok-content.js"],
    });

    // Wait for analysis to complete
    console.log(`Starting analysis for @${username}`);
    const analysisResult = await new Promise((resolve) => {
      const messageListener = (message, sender, sendResponse) => {
        console.log(
          `Received message from tab ${sender.tab.id}:`,
          message.type
        );
        if (sender.tab.id === tab.id && message.type === "analysisComplete") {
          console.log(`Analysis complete for @${username}:`, message.data);
          chrome.runtime.onMessage.removeListener(messageListener);
          resolve(message.data);
        }
      };
      chrome.runtime.onMessage.addListener(messageListener);

      // Send analysis request to content script
      chrome.tabs.sendMessage(tab.id, { action: "analyzeProfile" });

      // Timeout after 60 seconds
      setTimeout(() => {
        chrome.runtime.onMessage.removeListener(messageListener);
        resolve({ error: "Analysis timeout" });
      }, 60000);
    });

    // Close the tab
    console.log(`Closing tab ${tab.id} for @${username}`);
    await chrome.tabs.remove(tab.id);

    // Return result
    if (callback) {
      callback(analysisResult);
    }
  } catch (error) {
    console.error(`Error analyzing @${username}:`, error);
    if (callback) {
      callback({ error: error.message });
    }
  }
}

async function updateSheetData(data, callback) {
  try {
    // Get the active Google Sheets tab
    const [tab] = await chrome.tabs.query({
      active: true,
      url: "*://docs.google.com/spreadsheets/*",
    });

    if (!tab) {
      throw new Error("No Google Sheets tab found");
    }

    // Send update request to sheets content script
    const response = await chrome.tabs.sendMessage(tab.id, {
      action: "updateSheetData",
      data: data,
    });

    if (callback) {
      callback(response);
    }
  } catch (error) {
    console.error("Error updating sheet data:", error);
    if (callback) {
      callback({ error: error.message });
    }
  }
}
