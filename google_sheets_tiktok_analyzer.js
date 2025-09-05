const { google } = require("googleapis");
const { TikTokAnalytics } = require("./tiktok_scraper");
const fs = require("fs");
const path = require("path");

class GoogleSheetsTikTokAnalyzer {
  constructor() {
    this.sheets = null;
    this.tiktokAnalyzer = null;
    this.spreadsheetId = null;
    this.range = "A:Z"; // Default range - adjust as needed
  }

  async initialize(credentialsPath, spreadsheetId) {
    console.log("🔐 Initializing Google Sheets API...");

    // Load credentials
    const credentials = JSON.parse(fs.readFileSync(credentialsPath, "utf8"));

    // Create auth client
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    this.sheets = google.sheets({ version: "v4", auth });
    this.spreadsheetId = spreadsheetId;

    // Initialize TikTok analyzer
    this.tiktokAnalyzer = new TikTokAnalytics();
    await this.tiktokAnalyzer.initialize();

    console.log("✅ Google Sheets API initialized");
  }

  async readUsernames(
    sheetName = "Sheet1",
    usernameColumn = "A",
    startRow = 2
  ) {
    console.log(
      `📖 Reading usernames from column ${usernameColumn} starting at row ${startRow}...`
    );

    try {
      const range = `${sheetName}!${usernameColumn}${startRow}:${usernameColumn}`;
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: range,
      });

      const rows = response.data.values || [];
      const usernames = rows
        .map((row) => row[0]?.trim().replace("@", ""))
        .filter((username) => username && username.length > 0);

      console.log(`📊 Found ${usernames.length} usernames to analyze`);
      return usernames;
    } catch (error) {
      console.error("❌ Error reading usernames:", error.message);
      throw error;
    }
  }

  async writeResults(sheetName = "Sheet1", results, startRow = 2) {
    console.log("📝 Writing results to Google Sheet...");

    try {
      // Define the columns for results (matching your existing sheet structure)
      const headers = [
        "Username",
        "Posts Analyzed",
        "Posts 30d",
        "Views",
        "Avg Views",
        "Avg Views (Trim)",
        "Avg 30d",
        "Avg 30d (Trim)",
        "Status",
      ];

      // Prepare data for writing
      const values = [];

      for (const [username, data] of Object.entries(results)) {
        // Calculate trimmed averages (remove top and bottom 20% for more accurate averages)
        const views = (data.videos || [])
          .map((v) => v.views)
          .filter((v) => v > 0);
        const trimmedViews = this.calculateTrimmedAverage(views);

        const row = [
          username,
          data.error ? "ERROR" : (data.videos || []).length, // Posts Analyzed
          data.error ? "ERROR" : data.totalVideos || 0, // Posts 30d
          data.error
            ? "ERROR"
            : (data.videos || []).reduce((sum, v) => sum + (v.views || 0), 0), // Total Views
          data.error ? "ERROR" : data.avgViews || 0, // Avg Views
          data.error ? "ERROR" : trimmedViews, // Avg Views (Trim)
          data.error ? "ERROR" : data.avgViews || 0, // Avg 30d (same as avg views for 30-day period)
          data.error ? "ERROR" : trimmedViews, // Avg 30d (Trim)
          data.error ? "ERROR" : "SUCCESS", // Status
        ];
        values.push(row);
      }

      // Write headers if this is the first run
      const headerRange = `${sheetName}!A1:${String.fromCharCode(
        65 + headers.length - 1
      )}1`;
      await this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: headerRange,
        valueInputOption: "RAW",
        requestBody: {
          values: [headers],
        },
      });

      // Write data
      const dataRange = `${sheetName}!A${startRow}:${String.fromCharCode(
        65 + headers.length - 1
      )}${startRow + values.length - 1}`;
      await this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: dataRange,
        valueInputOption: "RAW",
        requestBody: {
          values: values,
        },
      });

      console.log(`✅ Results written to ${values.length} rows`);
    } catch (error) {
      console.error("❌ Error writing results:", error.message);
      throw error;
    }
  }

  async analyzeFromSheet(credentialsPath, spreadsheetId, options = {}) {
    const {
      sheetName = "Sheet1",
      usernameColumn = "A",
      startRow = 2,
      delayBetweenUsers = 5000,
    } = options;

    try {
      await this.initialize(credentialsPath, spreadsheetId);

      // Read usernames from sheet
      const usernames = await this.readUsernames(
        sheetName,
        usernameColumn,
        startRow
      );

      if (usernames.length === 0) {
        console.log("❌ No usernames found in the sheet");
        return;
      }

      console.log(
        `\n🎬 Starting analysis of ${usernames.length} TikTok profiles...`
      );
      console.log("⚠️  This will take several minutes. Please be patient...\n");

      const results = {};
      let processedCount = 0;

      for (const username of usernames) {
        console.log(
          `\n🎯 Processing ${processedCount + 1}/${
            usernames.length
          }: @${username}`
        );

        try {
          // Analyze the user
          const videos = await this.tiktokAnalyzer.scrapeUserProfile(username);
          const analytics = this.tiktokAnalyzer.calculateAnalytics(videos);

          // Include raw video data for trimmed average calculations
          results[username] = {
            ...analytics,
            videos: videos, // Include raw video data
          };

          console.log(
            `✅ @${username}: ${
              analytics.totalVideos
            } videos, ${analytics.avgViews.toLocaleString()} avg views`
          );
        } catch (error) {
          console.error(`❌ Error analyzing @${username}:`, error.message);
          results[username] = { error: error.message };
        }

        processedCount++;

        // Add delay between users to be respectful
        if (processedCount < usernames.length) {
          console.log(
            `⏳ Waiting ${delayBetweenUsers / 1000}s before next user...`
          );
          await new Promise((resolve) =>
            setTimeout(resolve, delayBetweenUsers)
          );
        }
      }

      // Write results back to sheet
      await this.writeResults(sheetName, results, startRow);

      console.log("\n📈 ANALYSIS COMPLETE!");
      console.log("=".repeat(50));

      // Display summary
      const successCount = Object.values(results).filter(
        (r) => !r.error
      ).length;
      const errorCount = Object.values(results).filter((r) => r.error).length;

      console.log(`✅ Successfully analyzed: ${successCount} users`);
      console.log(`❌ Errors: ${errorCount} users`);
      console.log(`📊 Total processed: ${processedCount} users`);
    } catch (error) {
      console.error("💥 Fatal error:", error.message);
      throw error;
    } finally {
      if (this.tiktokAnalyzer) {
        await this.tiktokAnalyzer.close();
      }
    }
  }

  calculateTrimmedAverage(values) {
    if (!values || values.length === 0) return 0;

    // Sort values
    const sorted = [...values].sort((a, b) => a - b);

    // Calculate trim amount (20% from each end)
    const trimCount = Math.floor(sorted.length * 0.2);

    // Remove top and bottom 20%
    const trimmed = sorted.slice(trimCount, sorted.length - trimCount);

    if (trimmed.length === 0) return 0;

    // Calculate average of trimmed values
    const sum = trimmed.reduce((acc, val) => acc + val, 0);
    return Math.round(sum / trimmed.length);
  }

  async close() {
    if (this.tiktokAnalyzer) {
      await this.tiktokAnalyzer.close();
    }
  }
}

// Main execution function
async function main() {
  console.log("🎬 Google Sheets TikTok Analyzer");
  console.log("================================\n");

  // Configuration - UPDATE THESE VALUES
  const CONFIG = {
    credentialsPath: "./credentials.json", // Path to your Google API credentials
    spreadsheetId: "YOUR_SPREADSHEET_ID_HERE", // Your Google Sheet ID
    sheetName: "Sheet1", // Name of the sheet tab
    usernameColumn: "A", // Column containing usernames
    startRow: 2, // Row where usernames start (assuming row 1 has headers)
    delayBetweenUsers: 5000, // 5 seconds delay between users
  };

  // Check if credentials file exists
  if (!fs.existsSync(CONFIG.credentialsPath)) {
    console.error("❌ Credentials file not found!");
    console.log("\n📋 Setup Instructions:");
    console.log(
      "1. Go to Google Cloud Console (https://console.cloud.google.com/)"
    );
    console.log("2. Create a new project or select existing one");
    console.log("3. Enable Google Sheets API");
    console.log("4. Create credentials (Service Account)");
    console.log('5. Download the JSON key file and save as "credentials.json"');
    console.log("6. Share your Google Sheet with the service account email");
    console.log("7. Update the spreadsheetId in this script");
    return;
  }

  if (CONFIG.spreadsheetId === "YOUR_SPREADSHEET_ID_HERE") {
    console.error("❌ Please update the spreadsheetId in the script!");
    console.log("\n📋 To get your Spreadsheet ID:");
    console.log("1. Open your Google Sheet in the browser");
    console.log(
      "2. Copy the ID from the URL: https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit"
    );
    console.log('3. Replace "YOUR_SPREADSHEET_ID_HERE" in this script');
    return;
  }

  const analyzer = new GoogleSheetsTikTokAnalyzer();

  try {
    await analyzer.analyzeFromSheet(
      CONFIG.credentialsPath,
      CONFIG.spreadsheetId,
      {
        sheetName: CONFIG.sheetName,
        usernameColumn: CONFIG.usernameColumn,
        startRow: CONFIG.startRow,
        delayBetweenUsers: CONFIG.delayBetweenUsers,
      }
    );
  } catch (error) {
    console.error("💥 Error:", error.message);
  } finally {
    await analyzer.close();
    console.log("\n✅ Analysis complete!");
  }
}

// Export for use as module
module.exports = { GoogleSheetsTikTokAnalyzer };

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}
