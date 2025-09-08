# Google Sheets TikTok Analyzer Setup Guide

This guide will help you set up the Google Sheets integration for analyzing TikTok profiles.

## Prerequisites

1. Node.js installed
2. A Google account
3. A Google Sheet with TikTok usernames

## Step 1: Install Dependencies

```bash
npm install
```

## Step 2: Set Up Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Google Sheets API:
   - Go to "APIs & Services" > "Library"
   - Search for "Google Sheets API"
   - Click on it and press "Enable"

## Step 3: Create Service Account

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "Service Account"
3. Fill in the service account details:
   - Name: `tiktok-analyzer`
   - Description: `Service account for TikTok analysis`
4. Click "Create and Continue"
5. Skip the optional steps and click "Done"

## Step 4: Generate API Key

1. In the Credentials page, find your service account
2. Click on the service account email
3. Go to the "Keys" tab
4. Click "Add Key" > "Create new key"
5. Choose "JSON" format
6. Download the JSON file and save it as `credentials.json` in your project folder

## Step 5: Prepare Your Google Sheet

1. Create a new Google Sheet or use an existing one
2. Add usernames in column A (starting from row 2, with row 1 as headers)
3. Example format:
   ```
   A1: Username
   A2: mrbeast
   A3: charlidamelio
   A4: addisonre
   ```

## Step 6: Share Sheet with Service Account

1. Open your Google Sheet
2. Click "Share" button
3. Add the service account email (found in your credentials.json file)
4. Give it "Editor" permissions
5. Click "Send"

## Step 7: Get Spreadsheet ID

1. Open your Google Sheet in the browser
2. Copy the ID from the URL:
   ```
   https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit
   ```
3. Replace `YOUR_SPREADSHEET_ID_HERE` in the script with this ID

## Step 8: Configure the Script

Edit `google_sheets_tiktok_analyzer.js` and update the CONFIG object:

```javascript
const CONFIG = {
  credentialsPath: "./credentials.json", // Path to your credentials file
  spreadsheetId: "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms", // Your actual spreadsheet ID
  sheetName: "Sheet1", // Name of the sheet tab
  usernameColumn: "A", // Column containing usernames
  startRow: 2, // Row where usernames start
  delayBetweenUsers: 5000, // 5 seconds delay between users
};
```

## Step 9: Run the Analysis

```bash
node google_sheets_tiktok_analyzer.js
```

## Output Columns

The script will write the following data to your Google Sheet (matching your existing structure):

| Column | Description                                          |
| ------ | ---------------------------------------------------- |
| A      | Username                                             |
| B      | Posts Analyzed (total videos scraped)                |
| C      | Posts 30d (videos from last 30 days)                 |
| D      | Views (total views across all videos)                |
| E      | Avg Views (average views per video)                  |
| F      | Avg Views (Trim) (trimmed average, removes outliers) |
| G      | Avg 30d (same as avg views for 30-day period)        |
| H      | Avg 30d (Trim) (trimmed average for 30-day period)   |
| I      | Status (SUCCESS/ERROR)                               |

## Troubleshooting

### Common Issues:

1. **"Credentials file not found"**

   - Make sure `credentials.json` is in the project folder
   - Check the file path in the CONFIG object

2. **"Permission denied"**

   - Make sure you shared the sheet with the service account email
   - Check that the service account has "Editor" permissions

3. **"Spreadsheet not found"**

   - Verify the spreadsheet ID is correct
   - Make sure the sheet is accessible

4. **"No usernames found"**
   - Check that usernames are in the correct column
   - Verify the startRow is correct
   - Make sure usernames don't have extra spaces

### Rate Limiting:

- The script includes delays between users to avoid rate limiting
- If you get rate limited, increase the `delayBetweenUsers` value
- Consider running smaller batches of usernames

## Security Notes

- Never commit `credentials.json` to version control
- Add `credentials.json` to your `.gitignore` file
- The service account has limited permissions to only your specific sheet

## Example Usage

```javascript
const {
  GoogleSheetsTikTokAnalyzer,
} = require("./google_sheets_tiktok_analyzer");

const analyzer = new GoogleSheetsTikTokAnalyzer();

await analyzer.analyzeFromSheet("./credentials.json", "your-spreadsheet-id", {
  sheetName: "Sheet1",
  usernameColumn: "A",
  startRow: 2,
  delayBetweenUsers: 5000,
});
```
