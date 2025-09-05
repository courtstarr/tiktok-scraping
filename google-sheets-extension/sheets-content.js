// Content script for Google Sheets integration

console.log("TikTok Google Sheets content script loaded");

let isAnalyzing = false;
let currentConfig = null;
let usernames = [];
let currentIndex = 0;
let results = {};

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Sheets content script received message:", message);

  switch (message.action) {
    case "startAnalysis":
      startAnalysis(message.config);
      sendResponse({ success: true });
      break;
    case "stopAnalysis":
      stopAnalysis();
      sendResponse({ success: true });
      break;
    case "updateSheetData":
      updateSheetData(message.data);
      sendResponse({ success: true });
      break;
    default:
      console.log("Unknown message action:", message.action);
      sendResponse({ success: false, error: "Unknown action" });
  }
  return true;
});

async function startAnalysis(config) {
  if (isAnalyzing) return;

  currentConfig = config;
  isAnalyzing = true;
  currentIndex = 0;
  results = {};

  try {
    // Debug: Log the page structure
    console.log("Page URL:", window.location.href);
    console.log("Page title:", document.title);
    console.log("Available elements:", {
      grids: document.querySelectorAll('[role="grid"]').length,
      rows: document.querySelectorAll('[role="row"]').length,
      cells: document.querySelectorAll('[role="gridcell"]').length,
      dataRows: document.querySelectorAll("[data-row-index]").length,
      dataCells: document.querySelectorAll("[data-col-index]").length,
    });

    // Extract usernames from the sheet
    usernames = await extractUsernames();

    if (usernames.length === 0) {
      sendStatusUpdate("❌ No usernames found in the sheet", "error");
      return;
    }

    sendStatusUpdate(
      `📊 Found ${usernames.length} usernames to analyze`,
      "info"
    );

    // Process each username
    for (let i = 0; i < usernames.length; i++) {
      if (!isAnalyzing) break; // Check if stopped

      currentIndex = i;
      const username = usernames[i];

      sendStatusUpdate(
        `🎯 Analyzing ${i + 1}/${usernames.length}: @${username}`,
        "info"
      );
      sendProgressUpdate(i, usernames.length);

      try {
        // Analyze the TikTok profile
        const analysisResult = await analyzeTikTokProfile(username);
        results[username] = analysisResult;

        // Update the sheet with results
        await updateSheetRow(
          i + currentConfig.startRow,
          username,
          analysisResult
        );

        sendStatusUpdate(
          `✅ @${username}: ${analysisResult.totalVideos || 0} videos analyzed`,
          "success"
        );

        // Delay between users
        if (i < usernames.length - 1) {
          await new Promise((resolve) =>
            setTimeout(resolve, currentConfig.delayMs)
          );
        }
      } catch (error) {
        console.error(`Error analyzing @${username}:`, error);
        results[username] = { error: error.message };

        // Update sheet with error
        await updateSheetRow(i + currentConfig.startRow, username, {
          error: error.message,
        });

        sendStatusUpdate(`❌ @${username}: ${error.message}`, "error");
      }
    }

    if (isAnalyzing) {
      sendStatusUpdate("✅ Analysis complete!", "success");
      sendAnalysisComplete();
    }
  } catch (error) {
    console.error("Analysis error:", error);
    sendStatusUpdate(`❌ Analysis failed: ${error.message}`, "error");
    sendAnalysisError(error.message);
  } finally {
    isAnalyzing = false;
  }
}

function stopAnalysis() {
  isAnalyzing = false;
  sendStatusUpdate("⏹️ Analysis stopped by user", "info");
}

async function extractUsernames() {
  console.log("Waiting for Google Sheets to fully load...");

  // Wait longer for Google Sheets to fully load
  await new Promise((resolve) => setTimeout(resolve, 10000));

  // Look for the specific header row to locate the actual data
  console.log(
    "Looking for header row: 'Username Posts Analyzed Posts 30d Views...'"
  );

  // Search for the header text to find the actual data area
  const headerText = "Username";
  const headerElements = Array.from(document.querySelectorAll("*")).filter(
    (el) => el.textContent && el.textContent.includes(headerText)
  );

  console.log(`Found ${headerElements.length} elements containing 'Username'`);

  if (headerElements.length === 0) {
    throw new Error(
      "Could not find the header row. Please make sure your sheet has the 'Username' header."
    );
  }

  // Find the parent container that holds the actual sheet data
  let dataContainer = null;
  for (const headerEl of headerElements) {
    // Look for a parent that contains multiple cells with our headers
    let parent = headerEl.parentElement;
    while (parent && parent !== document.body) {
      const text = parent.textContent || "";
      if (
        text.includes("Username") &&
        text.includes("Posts Analyzed") &&
        text.includes("Views") &&
        text.includes("Status")
      ) {
        dataContainer = parent;
        console.log("Found data container with all headers");
        break;
      }
      parent = parent.parentElement;
    }
    if (dataContainer) break;
  }

  if (!dataContainer) {
    throw new Error("Could not find the data container with all headers.");
  }

  // Extract usernames from the specified column
  const columnIndex = currentConfig.usernameColumn.charCodeAt(0) - 65; // A=0, B=1, etc.
  const startRow = currentConfig.startRow;

  const usernames = [];

  // Now look for actual data cells within the data container
  console.log("Looking for data cells within the data container...");

  // Get all text elements within the data container
  const allElements = dataContainer.querySelectorAll("*");
  const textElements = Array.from(allElements).filter((el) => {
    const text = el.textContent?.trim();
    return text && text.length > 0 && text.length < 100;
  });

  console.log(`Found ${textElements.length} text elements in data container`);

  // Look for elements that contain actual data (not headers)
  const dataCells = textElements.filter((el) => {
    const text = el.textContent.trim();
    // Skip header text and UI elements
    return (
      !text.includes("Username") &&
      !text.includes("Posts Analyzed") &&
      !text.includes("Posts 30d") &&
      !text.includes("Views") &&
      !text.includes("Avg Views") &&
      !text.includes("Status") &&
      !text.includes("Add more rows") &&
      !text.includes("Quotes") &&
      !text.includes("Data cleanup") &&
      !text.includes("Private") &&
      !text.includes("Sheet") &&
      !text.includes("Disclaimer") &&
      !text.includes("tab") &&
      !text.includes("replace") &&
      !text.includes("Replacing") &&
      !text.includes("Learn") &&
      text.length > 0
    );
  });

  console.log(`Found ${dataCells.length} potential data cells`);

  if (dataCells.length === 0) {
    throw new Error(
      "Could not find any data cells. Please make sure your sheet has data below the headers."
    );
  }

  const cells = dataCells;

  // Collect all the data we found and try to identify usernames
  console.log("Analyzing found data...");

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const text = cell.textContent.trim().replace("@", "");

    // Skip empty cells
    if (!text || text.length === 0) continue;

    console.log(`Data ${i}: "${text}"`);

    // Look for text that looks like usernames
    if (
      text.length > 0 &&
      text.length < 50 &&
      /^[a-zA-Z0-9._-]+$/.test(text) &&
      !text.match(/^\d+$/) && // Not just numbers
      !text.includes("ERROR") &&
      !text.includes("SUCCESS")
    ) {
      usernames.push(text);
      console.log("Found potential username:", text);
    }
  }

  // If we found usernames, use them. Otherwise, show what we found for debugging
  if (usernames.length === 0) {
    console.log("No usernames found. Here's what we found instead:");
    for (let i = 0; i < Math.min(cells.length, 20); i++) {
      const cell = cells[i];
      const text = cell.textContent.trim();
      console.log(`  Data ${i}: "${text}"`);
    }
  }

  console.log("Extracted usernames:", usernames);
  return usernames;
}

async function analyzeTikTokProfile(username) {
  console.log(`Requesting analysis for @${username}`);
  return new Promise((resolve) => {
    // Send message to background script to open TikTok profile
    chrome.runtime.sendMessage({
      action: "openTikTokProfile",
      username: username,
      callback: (result) => {
        console.log(`Received analysis result for @${username}:`, result);
        resolve(result);
      },
    });
  });
}

async function updateSheetRow(rowIndex, username, analysisData) {
  console.log(`Updating row ${rowIndex} for @${username}`);

  // Try multiple row selectors
  const rowSelectors = [
    `[data-row-index="${rowIndex - 1}"]`,
    `[aria-rowindex="${rowIndex}"]`,
    `tr:nth-child(${rowIndex})`,
    `[role="row"]:nth-child(${rowIndex})`,
  ];

  let rowElement = null;
  for (const selector of rowSelectors) {
    rowElement = document.querySelector(selector);
    if (rowElement) {
      console.log("Found row with selector:", selector);
      break;
    }
  }

  if (!rowElement) {
    console.warn(`Could not find row ${rowIndex} for @${username}`);
    // Try to find any row and update cells by position
    const allRows = document.querySelectorAll(
      '[role="row"], tr, [data-row-index]'
    );
    if (allRows.length >= rowIndex) {
      rowElement = allRows[rowIndex - 1];
      console.log("Using fallback row selection");
    } else {
      console.error("No suitable row found");
      return;
    }
  }

  // Update the cells with analysis data
  const cellSelectors = [
    "[data-col-index]",
    "[aria-colindex]",
    "td",
    "[role='gridcell']",
  ];

  let cells = [];
  for (const selector of cellSelectors) {
    cells = rowElement.querySelectorAll(selector);
    if (cells.length > 0) {
      console.log(
        "Found cells with selector:",
        selector,
        "Count:",
        cells.length
      );
      break;
    }
  }

  if (cells.length === 0) {
    console.error("No cells found in row");
    return;
  }

  // Column mapping based on your sheet structure
  const columnMapping = {
    username: 0, // A
    postsAnalyzed: 1, // B
    posts30d: 2, // C
    views: 3, // D
    avgViews: 4, // E
    avgViewsTrim: 5, // F
    avg30d: 6, // G
    avg30dTrim: 7, // H
    status: 8, // I
  };

  // Update each cell
  for (const [key, colIndex] of Object.entries(columnMapping)) {
    let cell = null;

    // Try to find cell by column index
    for (const c of cells) {
      const cellColIndex = parseInt(
        c.getAttribute("data-col-index") ||
          c.getAttribute("aria-colindex") ||
          "0"
      );
      if (cellColIndex === colIndex) {
        cell = c;
        break;
      }
    }

    // Fallback: use array index
    if (!cell && cells[colIndex]) {
      cell = cells[colIndex];
    }

    if (cell) {
      let value = "";

      if (analysisData.error) {
        value = key === "status" ? "ERROR" : "ERROR";
      } else {
        switch (key) {
          case "username":
            value = username;
            break;
          case "postsAnalyzed":
            value = analysisData.videos ? analysisData.videos.length : 0;
            break;
          case "posts30d":
            value = analysisData.totalVideos || 0;
            break;
          case "views":
            value = analysisData.videos
              ? analysisData.videos.reduce((sum, v) => sum + (v.views || 0), 0)
              : 0;
            break;
          case "avgViews":
            value = analysisData.avgViews || 0;
            break;
          case "avgViewsTrim":
            value = calculateTrimmedAverage(analysisData.videos || []);
            break;
          case "avg30d":
            value = analysisData.avgViews || 0;
            break;
          case "avg30dTrim":
            value = calculateTrimmedAverage(analysisData.videos || []);
            break;
          case "status":
            value = "SUCCESS";
            break;
        }
      }

      console.log(`Updating cell ${key} (col ${colIndex}) with value:`, value);

      // Update cell content
      cell.textContent = value;

      // Trigger input event to ensure Google Sheets recognizes the change
      cell.dispatchEvent(new Event("input", { bubbles: true }));
      cell.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      console.warn(`Could not find cell for column ${colIndex} (${key})`);
    }
  }
}

function calculateTrimmedAverage(videos) {
  if (!videos || videos.length === 0) return 0;

  const views = videos.map((v) => v.views).filter((v) => v > 0);
  if (views.length === 0) return 0;

  // Sort values
  const sorted = [...views].sort((a, b) => a - b);

  // Calculate trim amount (20% from each end)
  const trimCount = Math.floor(sorted.length * 0.2);

  // Remove top and bottom 20%
  const trimmed = sorted.slice(trimCount, sorted.length - trimCount);

  if (trimmed.length === 0) return 0;

  // Calculate average of trimmed values
  const sum = trimmed.reduce((acc, val) => acc + val, 0);
  return Math.round(sum / trimmed.length);
}

function waitForElement(selector, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const element = document.querySelector(selector);
    if (element) {
      resolve(element);
      return;
    }

    const observer = new MutationObserver((mutations, obs) => {
      const element = document.querySelector(selector);
      if (element) {
        obs.disconnect();
        resolve(element);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Element ${selector} not found within ${timeout}ms`));
    }, timeout);
  });
}

// Helper functions to send messages to popup
function sendStatusUpdate(message, statusType) {
  chrome.runtime.sendMessage({
    type: "statusUpdate",
    message: message,
    statusType: statusType,
  });
}

function sendProgressUpdate(current, total) {
  chrome.runtime.sendMessage({
    type: "updateProgress",
    current: current,
    total: total,
  });
}

function sendAnalysisComplete() {
  chrome.runtime.sendMessage({
    type: "analysisComplete",
  });
}

function sendAnalysisError(error) {
  chrome.runtime.sendMessage({
    type: "analysisError",
    error: error,
  });
}
