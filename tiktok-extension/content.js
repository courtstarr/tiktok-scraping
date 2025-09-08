// Function to parse view count string (e.g., "41.2M", "18.5K", "4921")
function parseViewCount(viewCountStr) {
  const cleanStr = viewCountStr.replace(/[^\d.KM]/g, "");

  if (cleanStr.includes("M")) {
    return parseFloat(cleanStr.replace("M", "")) * 1000000;
  } else if (cleanStr.includes("K")) {
    return parseFloat(cleanStr.replace("K", "")) * 1000;
  } else {
    return parseFloat(cleanStr) || 0;
  }
}

// Function to format number with commas
function formatNumber(num) {
  return num.toLocaleString();
}

// Function to extract video links from the current page
function extractVideoLinks() {
  const videoLinks = [];
  const linkElements = document.querySelectorAll('a[href*="/video/"]');

  for (const link of linkElements) {
    const href = link.href;
    const videoId = href.match(/\/video\/(\d+)/)?.[1];
    if (videoId) {
      videoLinks.push({
        url: href,
        videoId: videoId,
        element: link,
      });
    }
  }

  return videoLinks;
}

// Function to extract date from a video page
async function extractDateFromVideoPage(videoUrl) {
  return new Promise((resolve) => {
    // Open video in new tab
    const newWindow = window.open(videoUrl, "_blank");

    if (!newWindow) {
      resolve(null);
      return;
    }

    // Wait for page to load
    setTimeout(() => {
      try {
        // Look for date elements on the video page
        const dateSelectors = [
          '[data-e2e="browser-nickname"]', // Main date location - contains "21h ago", "2d ago", etc.
          '[data-e2e="video-views"] + span', // Date often appears near view count
          '[data-e2e="browse-video-desc"] + div', // Date in description area
          "time", // HTML time elements
          '[class*="time"]', // Elements with time in class name
          '[class*="date"]', // Elements with date in class name
        ];

        let dateText = null;
        for (const selector of dateSelectors) {
          const element = newWindow.document.querySelector(selector);
          if (element && element.textContent.trim()) {
            const text = element.textContent.trim();

            // For browser-nickname element, extract just the date part
            if (selector === '[data-e2e="browser-nickname"]') {
              // Look for patterns like "21h ago", "2d ago", "8-19", etc.
              const dateMatch = text.match(
                /(\d+[hdwm]\s+ago|\d+-\d+|\d+\/\d+\/\d+|\d{4}-\d{2}-\d{2})/
              );
              if (dateMatch) {
                dateText = dateMatch[1];
                break;
              }
            } else {
              // For other selectors, use the full text
              if (
                text.match(/\d+[hdwm]\s+ago|\d+\/\d+\/\d+|\d{4}-\d{2}-\d{2}/)
              ) {
                dateText = text;
                break;
              }
            }
          }
        }

        // If no specific date found, look for any text that might contain date info
        if (!dateText) {
          const allText = newWindow.document.body.textContent;
          const dateMatch = allText.match(
            /(\d+[hdwm]\s+ago|\d+-\d+|\d+\/\d+\/\d+|\d{4}-\d{2}-\d{2})/
          );
          if (dateMatch) {
            dateText = dateMatch[1];
          }
        }

        newWindow.close();
        resolve(dateText);
      } catch (error) {
        newWindow.close();
        resolve(null);
      }
    }, 2000); // Wait 2 seconds for page to load
  });
}

// Function to parse relative date (e.g., "2d ago", "3h ago", "8-19")
function parseRelativeDate(dateText) {
  if (!dateText) return null;

  const now = new Date();

  // Handle relative time formats like "21h ago", "2d ago"
  const relativeMatch = dateText.match(/(\d+)([hdwm])\s+ago/);
  if (relativeMatch) {
    const value = parseInt(relativeMatch[1]);
    const unit = relativeMatch[2];

    switch (unit) {
      case "h": // hours
        return new Date(now.getTime() - value * 60 * 60 * 1000);
      case "d": // days
        return new Date(now.getTime() - value * 24 * 60 * 60 * 1000);
      case "w": // weeks
        return new Date(now.getTime() - value * 7 * 24 * 60 * 60 * 1000);
      case "m": // months (approximate)
        return new Date(now.getTime() - value * 30 * 24 * 60 * 60 * 1000);
      default:
        return null;
    }
  }

  // Handle date formats like "8-19" (month-day)
  const monthDayMatch = dateText.match(/(\d+)-(\d+)/);
  if (monthDayMatch) {
    const month = parseInt(monthDayMatch[1]);
    const day = parseInt(monthDayMatch[2]);
    const currentYear = now.getFullYear();

    // Create date for this year
    const date = new Date(currentYear, month - 1, day);

    // If the date is in the future, assume it's from last year
    if (date > now) {
      date.setFullYear(currentYear - 1);
    }

    return date;
  }

  // Handle full date formats like "8/19/2023" or "2023-08-19"
  const fullDateMatch = dateText.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (fullDateMatch) {
    const month = parseInt(fullDateMatch[1]);
    const day = parseInt(fullDateMatch[2]);
    const year = parseInt(fullDateMatch[3]);
    return new Date(year, month - 1, day);
  }

  return null;
}

// Function to format date for display
function formatDate(date) {
  if (!date) return "Unknown";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Function to detect and remove outliers using IQR method
function removeOutliers(viewCounts) {
  if (viewCounts.length < 4) {
    // Return the original array as both outliers and trimmed when not enough data
    return { outliers: [], trimmed: viewCounts };
  }

  const sorted = [...viewCounts].sort((a, b) => a - b);
  const q1Index = Math.floor(sorted.length * 0.25);
  const q3Index = Math.floor(sorted.length * 0.75);
  const q1 = sorted[q1Index];
  const q3 = sorted[q3Index];
  const iqr = q3 - q1;
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;

  const outliers = viewCounts.filter(
    (count) => count < lowerBound || count > upperBound
  );
  const trimmed = viewCounts.filter(
    (count) => count >= lowerBound && count <= upperBound
  );

  console.log("Outlier detection:");
  console.log(`- Q1: ${q1}, Q3: ${q3}, IQR: ${iqr}`);
  console.log(`- Bounds: ${lowerBound} to ${upperBound}`);
  console.log(`- Outliers found: ${outliers.length}`, outliers);
  console.log(`- Trimmed dataset: ${trimmed.length} values`);

  return { outliers, trimmed };
}

// Function to get all non-pinned video links
function getAllNonPinnedVideoLinks() {
  console.log("Looking for video elements...");
  const viewCountElements = document.querySelectorAll(
    '[data-e2e="video-views"]'
  );
  console.log(`Found ${viewCountElements.length} view count elements`);

  const videoLinks = [];

  for (let i = 0; i < viewCountElements.length; i++) {
    const element = viewCountElements[i];
    const postContainer = element.closest('[data-e2e="user-post-item"]');

    if (postContainer) {
      const pinnedBadge = postContainer.querySelector(
        '[data-e2e="video-card-badge"]'
      );
      if (pinnedBadge && pinnedBadge.textContent.trim() === "Pinned") {
        console.log(`Skipping pinned video at index ${i}`);
        continue; // Skip pinned posts
      }

      const videoLink = postContainer.querySelector('a[href*="/video/"]');
      if (videoLink) {
        const videoId = videoLink.href.match(/\/video\/(\d+)/)?.[1];
        if (videoId) {
          const viewCount = parseViewCount(element.textContent.trim());
          console.log(
            `Video ${i}: ID ${videoId}, Views: ${element.textContent.trim()} -> ${viewCount}`
          );
          videoLinks.push({
            index: i,
            videoId: videoId,
            url: videoLink.href,
            viewCount: viewCount,
          });
        } else {
          console.log(`Video ${i}: No video ID found in ${videoLink.href}`);
        }
      } else {
        console.log(`Video ${i}: No video link found in post container`);
      }
    } else {
      console.log(`Video ${i}: No post container found`);
    }
  }

  console.log(`Total video links found: ${videoLinks.length}`);
  return videoLinks;
}

// Function to find the cutoff index for videos posted in the last 30 days using binary search
async function find30DayCutoff(videoLinks) {
  if (videoLinks.length === 0) return 0;

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  console.log("30 days ago date:", thirtyDaysAgo.toDateString());

  let left = 0;
  let right = videoLinks.length - 1;
  let cutoffIndex = 0;

  // Check the first video (most recent)
  const firstVideo = videoLinks[0];
  console.log("Checking first video (most recent):", firstVideo.videoId);
  const firstDate = await getVideoDate(firstVideo.url);
  console.log(
    "First video date:",
    firstDate ? firstDate.toDateString() : "null"
  );

  if (firstDate && firstDate >= thirtyDaysAgo) {
    console.log("First video is within 30 days");
    // First video is within 30 days, check the last video
    const lastVideo = videoLinks[videoLinks.length - 1];
    console.log("Checking last video (oldest):", lastVideo.videoId);
    const lastDate = await getVideoDate(lastVideo.url);
    console.log(
      "Last video date:",
      lastDate ? lastDate.toDateString() : "null"
    );

    if (lastDate && lastDate < thirtyDaysAgo) {
      console.log("Last video is older than 30 days, doing binary search...");
      // Last video is older than 30 days, do binary search
      while (left <= right) {
        const mid = Math.floor((left + right) / 2);
        const midVideo = videoLinks[mid];
        console.log(
          `Binary search: checking video ${mid} (${midVideo.videoId})`
        );
        const midDate = await getVideoDate(midVideo.url);
        console.log(
          "Mid video date:",
          midDate ? midDate.toDateString() : "null"
        );

        if (midDate && midDate >= thirtyDaysAgo) {
          // This video is within 30 days, check the next one
          cutoffIndex = mid + 1;
          left = mid + 1;
          console.log(
            `Video ${mid} is within 30 days, moving right to ${left}`
          );
        } else {
          // This video is older than 30 days, check earlier
          right = mid - 1;
          console.log(
            `Video ${mid} is older than 30 days, moving left to ${right}`
          );
        }
      }
    } else {
      // All videos are within 30 days
      cutoffIndex = videoLinks.length;
      console.log("All videos are within 30 days");
    }
  } else {
    // First video is older than 30 days, no recent videos
    cutoffIndex = 0;
    console.log("First video is older than 30 days, no recent videos");
  }

  console.log("Final cutoff index:", cutoffIndex);
  return cutoffIndex;
}

// Helper function to get video date
async function getVideoDate(videoUrl) {
  try {
    const dateText = await extractDateFromVideoPage(videoUrl);
    return dateText ? parseRelativeDate(dateText) : null;
  } catch (error) {
    return null;
  }
}

// Function to calculate average view count with 30-day analysis
async function calculateAverageViewCount() {
  const videoLinks = getAllNonPinnedVideoLinks();
  console.log("Total non-pinned video links found:", videoLinks.length);

  if (videoLinks.length === 0) {
    console.log("No video links found");
    return {
      average: 0,
      total: 0,
      count: 0,
      last30DaysCount: 0,
      last30DaysAverage: 0,
    };
  }

  // Find cutoff for last 30 days using binary search
  console.log("Starting binary search for 30-day cutoff...");
  const cutoffIndex = await find30DayCutoff(videoLinks);
  const last30DaysVideos = videoLinks.slice(0, cutoffIndex);
  console.log("Cutoff index:", cutoffIndex);
  console.log("Videos in last 30 days:", last30DaysVideos.length);

  // Calculate stats for all videos
  const allViewCounts = videoLinks
    .map((v) => v.viewCount)
    .filter((count) => count > 0);
  const total = allViewCounts.reduce((sum, count) => sum + count, 0);
  const average = allViewCounts.length > 0 ? total / allViewCounts.length : 0;

  // Detect outliers and calculate trimmed averages
  const allOutlierAnalysis = removeOutliers(allViewCounts);
  const allTrimmedAverage =
    allOutlierAnalysis.trimmed.length > 0
      ? allOutlierAnalysis.trimmed.reduce((sum, count) => sum + count, 0) /
        allOutlierAnalysis.trimmed.length
      : 0;

  // Calculate stats for last 30 days only
  const last30DaysViewCounts = last30DaysVideos
    .map((v) => v.viewCount)
    .filter((count) => count > 0);
  const last30DaysTotal = last30DaysViewCounts.reduce(
    (sum, count) => sum + count,
    0
  );
  const last30DaysAverage =
    last30DaysViewCounts.length > 0
      ? last30DaysTotal / last30DaysViewCounts.length
      : 0;

  // Detect outliers in last 30 days
  const last30DaysOutlierAnalysis = removeOutliers(last30DaysViewCounts);
  const last30DaysTrimmedAverage =
    last30DaysOutlierAnalysis.trimmed.length > 0
      ? last30DaysOutlierAnalysis.trimmed.reduce(
          (sum, count) => sum + count,
          0
        ) / last30DaysOutlierAnalysis.trimmed.length
      : 0;

  console.log("Final analysis results:");
  console.log("- Total videos analyzed:", allViewCounts.length);
  console.log("- Videos in last 30 days:", last30DaysVideos.length);
  console.log("- Total views (all):", total);
  console.log("- Average views (all):", average);
  console.log("- Average views (all, trimmed):", allTrimmedAverage);
  console.log("- Outliers in all videos:", allOutlierAnalysis.outliers.length);
  console.log("- Total views (last 30 days):", last30DaysTotal);
  console.log("- Average views (last 30 days):", last30DaysAverage);
  console.log(
    "- Average views (last 30 days, trimmed):",
    last30DaysTrimmedAverage
  );
  console.log(
    "- Outliers in last 30 days:",
    last30DaysOutlierAnalysis.outliers.length
  );

  return {
    average: average,
    total: total,
    count: allViewCounts.length,
    last30DaysCount: last30DaysVideos.length,
    last30DaysAverage: last30DaysAverage,
    allTrimmedAverage: allTrimmedAverage,
    last30DaysTrimmedAverage: last30DaysTrimmedAverage,
    allOutliers: allOutlierAnalysis.outliers,
    last30DaysOutliers: last30DaysOutlierAnalysis.outliers,
    videos: videoLinks.map((v) => ({
      views: v.viewCount,
      url: v.url,
      videoId: v.videoId,
    })),
  };
}

// Function to run analysis automatically
async function runAutoAnalysis() {
  try {
    console.log("Starting automatic TikTok analysis...");
    console.log("Current URL:", window.location.href);
    console.log("Page loaded, DOM ready:", document.readyState);

    // Wait a bit more for TikTok's dynamic content to load
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const result = await calculateAverageViewCount();
    console.log("Analysis result:", result);

    if (result.count === 0) {
      console.log("No view counts found on this page.");

      // Extract username from URL
      const username =
        window.location.pathname.split("/@")[1]?.split("/")[0] || "unknown";

      // Send error back to analyzer
      const errorData = {
        type: "TIKTOK_ANALYSIS_RESULT",
        username: username,
        data: { error: "No view counts found on this page" },
      };

      localStorage.setItem(
        `tiktok_analysis_${username}`,
        JSON.stringify(errorData)
      );
      window.postMessage(errorData, "*");
      if (window.opener) {
        window.opener.postMessage(errorData, "*");
      }
      return;
    }

    // Extract username from URL
    const username =
      window.location.pathname.split("/@")[1]?.split("/")[0] || "unknown";

    console.log(`Analysis complete for @${username}:`, result);

    // Send result back to analyzer via localStorage and postMessage
    const analysisData = {
      type: "TIKTOK_ANALYSIS_RESULT",
      username: username,
      data: {
        average: result.average,
        total: result.total,
        count: result.count,
        last30DaysCount: result.last30DaysCount,
        last30DaysAverage: result.last30DaysAverage,
        allTrimmedAverage: result.allTrimmedAverage,
        last30DaysTrimmedAverage: result.last30DaysTrimmedAverage,
        videos: result.videos || [],
      },
    };

    // Store in localStorage for the analyzer to pick up
    localStorage.setItem(
      `tiktok_analysis_${username}`,
      JSON.stringify(analysisData)
    );

    // Also try postMessage
    window.postMessage(analysisData, "*");

    // Try to communicate with parent window
    if (window.opener) {
      window.opener.postMessage(analysisData, "*");
    }

    console.log("Results sent to analyzer");
  } catch (error) {
    console.error("Error in auto analysis:", error);
    console.error("Error stack:", error.stack);

    // Send error back to analyzer
    const username =
      window.location.pathname.split("/@")[1]?.split("/")[0] || "unknown";

    const errorData = {
      type: "TIKTOK_ANALYSIS_RESULT",
      username: username,
      data: { error: error.message },
    };

    localStorage.setItem(
      `tiktok_analysis_${username}`,
      JSON.stringify(errorData)
    );
    window.postMessage(errorData, "*");
    if (window.opener) {
      window.opener.postMessage(errorData, "*");
    }
  }
}

// Function to add the analyze button (for manual use)
function addAnalyzeButton() {
  // Check if button already exists
  if (document.getElementById("tiktok-analyzer-btn")) {
    return;
  }

  // Create button
  const button = document.createElement("button");
  button.id = "tiktok-analyzer-btn";
  button.textContent = "Analyze View Counts";
  button.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 10000;
    background: #ff0050;
    color: white;
    border: none;
    padding: 12px 20px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: bold;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    transition: all 0.3s ease;
  `;

  // Add hover effect
  button.addEventListener("mouseenter", () => {
    button.style.background = "#e6004a";
    button.style.transform = "translateY(-2px)";
  });

  button.addEventListener("mouseleave", () => {
    button.style.background = "#ff0050";
    button.style.transform = "translateY(0)";
  });

  // Add click handler
  button.addEventListener("click", async () => {
    // Show loading state
    button.textContent = "Analyzing...";
    button.disabled = true;

    try {
      const result = await calculateAverageViewCount();

      if (result.count === 0) {
        alert("No view counts found on this page.");
        return;
      }

      const avgFormatted = formatNumber(Math.round(result.average));
      const totalFormatted = formatNumber(Math.round(result.total));
      const last30DaysAvgFormatted = formatNumber(
        Math.round(result.last30DaysAverage)
      );
      const allTrimmedAvgFormatted = formatNumber(
        Math.round(result.allTrimmedAverage)
      );
      const last30DaysTrimmedAvgFormatted = formatNumber(
        Math.round(result.last30DaysTrimmedAverage)
      );

      // Create analysis
      let analysisText =
        `TikTok View Count Analysis:\n\n` +
        `Posts analyzed: ${result.count}\n` +
        `Posts in last 30 days: ${result.last30DaysCount}\n` +
        `Total views: ${totalFormatted}\n\n` +
        `Average views (all): ${avgFormatted}\n` +
        `Average views (all, no outliers): ${allTrimmedAvgFormatted}\n` +
        `Average views (last 30 days): ${last30DaysAvgFormatted}\n` +
        `Average views (last 30 days, no outliers): ${last30DaysTrimmedAvgFormatted}`;

      // Add outlier information if any
      if (result.allOutliers.length > 0) {
        analysisText += `\n\nOutliers detected (${result.allOutliers.length}):\n`;
        result.allOutliers.forEach((outlier, index) => {
          analysisText += `${index + 1}. ${formatNumber(outlier)} views\n`;
        });
      }

      alert(analysisText);
    } catch (error) {
      alert("Error analyzing view counts: " + error.message);
    } finally {
      // Reset button state
      button.textContent = "Analyze View Counts";
      button.disabled = false;
    }
  });

  // Add to page
  document.body.appendChild(button);
}

// Wait for page to load and run auto-analysis
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    // Wait a bit for TikTok to load, then run analysis
    setTimeout(runAutoAnalysis, 3000);
    addAnalyzeButton(); // Also add button for manual use
  });
} else {
  // Page already loaded, run analysis after a delay
  setTimeout(runAutoAnalysis, 3000);
  addAnalyzeButton();
}

// Also run analysis when navigating (for SPA behavior)
let lastUrl = location.href;
new MutationObserver(() => {
  const url = location.href;
  if (url !== lastUrl) {
    lastUrl = url;
    // Small delay to let the page render, then run analysis
    setTimeout(() => {
      runAutoAnalysis();
      addAnalyzeButton();
    }, 2000);
  }
}).observe(document, { subtree: true, childList: true });
